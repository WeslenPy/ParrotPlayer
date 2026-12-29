//! Installs an update of the MSI, which is for all users and needs permission.
//!
//! The updater of Tauri ends the app before Windows asks for it, so a refusal
//! would leave the user without the app. Here Windows asks while the app is
//! still open, and a copy of the app, without privileges, waits for the
//! installer and opens the app again whether it worked or not.

use std::{
    ffi::{OsStr, OsString},
    fs::{self, File, OpenOptions},
    io::{self, Read},
    os::windows::{
        ffi::{OsStrExt, OsStringExt},
        fs::OpenOptionsExt,
        io::{AsRawHandle, FromRawHandle, OwnedHandle},
        process::CommandExt,
    },
    path::{Path, PathBuf},
    process::{Command, Stdio},
};

use windows_sys::Win32::{
    Foundation::{
        ERROR_CANCELLED, ERROR_INSTALL_ALREADY_RUNNING, ERROR_INSTALL_USEREXIT,
        ERROR_SUCCESS_REBOOT_INITIATED, ERROR_SUCCESS_REBOOT_REQUIRED, HANDLE, HANDLE_FLAG_INHERIT,
        SetHandleInformation, WAIT_OBJECT_0,
    },
    Storage::FileSystem::FILE_SHARE_READ,
    System::{
        SystemInformation::GetSystemDirectoryW,
        Threading::{CREATE_NO_WINDOW, GetExitCodeProcess, INFINITE, WaitForSingleObject},
    },
    UI::{
        Shell::{
            SEE_MASK_FLAG_NO_UI, SEE_MASK_NOASYNC, SEE_MASK_NOCLOSEPROCESS, SHELLEXECUTEINFOW,
            ShellExecuteExW,
        },
        WindowsAndMessaging::SW_SHOWNORMAL,
    },
};

use super::FAILURE;

/// First argument of the copy that waits for the installer.
const FINISH: &str = "--finish-update";
const HELPER: &str = "updater.exe";

fn wide(text: impl AsRef<OsStr>) -> Vec<u16> {
    text.as_ref().encode_wide().chain(Some(0)).collect()
}

/// Not taken from the environment, because the program runs as administrator.
fn system_program(name: &str) -> io::Result<PathBuf> {
    let mut buffer = [0_u16; 260];
    // SAFETY: the size given is that of the buffer.
    let length = unsafe { GetSystemDirectoryW(buffer.as_mut_ptr(), buffer.len() as u32) } as usize;
    if length == 0 || length >= buffer.len() {
        return Err(io::Error::last_os_error());
    }
    Ok(PathBuf::from(OsString::from_wide(&buffer[..length])).join(name))
}

/// Starts a program. With the verb "runas" Windows asks for permission first,
/// and this returns after the answer: `None` if the user refused.
fn launch(verb: &str, program: &Path, parameters: &OsStr) -> io::Result<Option<OwnedHandle>> {
    let (verb, program, parameters) = (wide(verb), wide(program), wide(parameters));
    let mut info = SHELLEXECUTEINFOW {
        cbSize: size_of::<SHELLEXECUTEINFOW>() as u32,
        // An error is ours to show; the question of "runas" still appears.
        fMask: SEE_MASK_NOCLOSEPROCESS | SEE_MASK_NOASYNC | SEE_MASK_FLAG_NO_UI,
        lpVerb: verb.as_ptr(),
        lpFile: program.as_ptr(),
        lpParameters: parameters.as_ptr(),
        nShow: SW_SHOWNORMAL,
        ..Default::default()
    };
    // SAFETY: the strings end in zero and outlive the call.
    if unsafe { ShellExecuteExW(&mut info) } == 0 {
        let error = io::Error::last_os_error();
        return if error.raw_os_error() == Some(ERROR_CANCELLED as i32) {
            Ok(None)
        } else {
            Err(error)
        };
    }
    if info.hProcess.is_null() {
        return Err(io::Error::other("the installer did not start"));
    }
    // SAFETY: the mask makes the process handle ours to close.
    Ok(Some(unsafe { OwnedHandle::from_raw_handle(info.hProcess) }))
}

/// Lets the next process that we start use the same handle.
fn share(handle: &impl AsRawHandle) -> io::Result<()> {
    // SAFETY: the handle is open for as long as it is borrowed.
    let done = unsafe {
        SetHandleInformation(
            handle.as_raw_handle(),
            HANDLE_FLAG_INHERIT,
            HANDLE_FLAG_INHERIT,
        )
    };
    if done == 0 {
        return Err(io::Error::last_os_error());
    }
    Ok(())
}

fn exit_code(process: &OwnedHandle) -> io::Result<u32> {
    let mut code = 0;
    // SAFETY: the handle is open for as long as it is borrowed.
    let known = unsafe {
        WaitForSingleObject(process.as_raw_handle(), INFINITE) == WAIT_OBJECT_0
            && GetExitCodeProcess(process.as_raw_handle(), &mut code) != 0
    };
    if known {
        Ok(code)
    } else {
        Err(io::Error::last_os_error())
    }
}

/// Files that exist only during the installation.
struct Files {
    msi: PathBuf,
    helper: PathBuf,
}

impl Files {
    fn delete(&self) {
        let _ = fs::remove_file(&self.msi);
        let _ = fs::remove_file(&self.helper);
    }

    /// Returns the package locked against changes, so that what the
    /// administrator installs is what `verify` has seen.
    fn prepare(
        &self,
        bytes: &[u8],
        verify: impl FnOnce(&[u8]) -> Result<(), String>,
    ) -> Result<File, String> {
        let text = |e: io::Error| e.to_string();
        fs::copy(std::env::current_exe().map_err(text)?, &self.helper).map_err(text)?;
        fs::write(&self.msi, bytes).map_err(text)?;
        let mut locked = OpenOptions::new()
            .read(true)
            .share_mode(FILE_SHARE_READ)
            .open(&self.msi)
            .map_err(text)?;
        let mut written = Vec::new();
        locked.read_to_end(&mut written).map_err(text)?;
        verify(&written)?;
        Ok(locked)
    }
}

/// Runs `leave`, which must end the app, once the installer has permission.
/// Returns without an error when the user refuses.
pub fn install(
    dir: &Path,
    version: &str,
    bytes: &[u8],
    verify: impl FnOnce(&[u8]) -> Result<(), String>,
    leave: impl FnOnce(),
) -> Result<(), String> {
    let files = Files {
        msi: dir.join(format!("{version}.msi")),
        helper: dir.join(HELPER),
    };
    let started = files.prepare(bytes, verify).and_then(|locked| {
        let mut parameters = OsString::from("/i \"");
        parameters.push(&files.msi);
        // Shows a progress bar and asks nothing.
        parameters.push("\" /passive /norestart");
        let installer = system_program("msiexec.exe")
            .and_then(|program| launch("runas", &program, &parameters))
            .map_err(|e| e.to_string())?;
        Ok(installer.map(|installer| (locked, installer)))
    });
    let (locked, installer) = match started {
        Ok(Some(started)) => started,
        refused_or_failed => {
            files.delete();
            return refused_or_failed.map(|_| ());
        }
    };
    // From here on the installer runs, and the app has to get out of its way.
    if let Err(error) = wait_outside(&files.helper, dir, &locked, &installer) {
        eprintln!("the app will not reopen by itself: {error}");
    }
    leave();
    Ok(())
}

/// Starts the copy that waits. It also keeps the package locked.
fn wait_outside(
    helper: &Path,
    dir: &Path,
    locked: &File,
    installer: &OwnedHandle,
) -> io::Result<()> {
    share(locked)?;
    share(installer)?;
    Command::new(helper)
        .arg(FINISH)
        .arg((installer.as_raw_handle() as usize).to_string())
        .arg(std::env::current_exe()?)
        .current_dir(dir)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map(|_| ())
}

/// The bundled yt-dlp would keep its file in use.
pub fn stop_ytdlp() {
    if let Ok(program) = system_program("taskkill.exe") {
        let _ = Command::new(program)
            .args(["/F", "/IM", "parrotplayer-yt-dlp.exe"])
            .creation_flags(CREATE_NO_WINDOW)
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status();
    }
}

/// What to tell the user, if anything.
fn explain(code: u32) -> Option<String> {
    match code {
        0 | ERROR_SUCCESS_REBOOT_REQUIRED | ERROR_SUCCESS_REBOOT_INITIATED => None,
        ERROR_INSTALL_USEREXIT => None,
        ERROR_INSTALL_ALREADY_RUNNING => {
            Some("O Windows está instalando outro programa. Tente de novo em instantes.".into())
        }
        code => Some(format!(
            "O instalador do Windows parou com o código {code}. A versão anterior continua funcionando."
        )),
    }
}

/// The job of the copy. Returns false in the app itself.
pub fn finish() -> bool {
    let mut args = std::env::args_os().skip(1);
    if args.next().is_none_or(|first| first != FINISH) {
        return false;
    }
    let installer = args
        .next()
        .and_then(|arg| arg.to_str()?.parse::<usize>().ok());
    let (Some(installer), Some(app)) = (installer, args.next().map(PathBuf::from)) else {
        return true;
    };
    // SAFETY: inherited from the app, which passes it only to this process.
    let installer = unsafe { OwnedHandle::from_raw_handle(installer as HANDLE) };
    if let Some(failure) = exit_code(&installer).ok().and_then(explain) {
        // It runs from the folder of the updates.
        let _ = fs::write(FAILURE, failure);
    }
    let mut command = Command::new(&app);
    if let Some(folder) = app.parent() {
        command.current_dir(folder);
    }
    if let Err(error) = command.spawn() {
        eprintln!("could not reopen the app: {error}");
    }
    true
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn learns_how_a_program_ended() {
        let cmd = system_program("cmd.exe").unwrap();
        let process = launch("open", &cmd, OsStr::new("/c exit 7"))
            .unwrap()
            .unwrap();
        assert_eq!(exit_code(&process).unwrap(), 7);
        assert!(launch("open", Path::new("C:\\no\\such.exe"), OsStr::new("")).is_err());
    }

    #[test]
    fn only_tells_real_failures() {
        for fine in [0, 1602, 1641, 3010] {
            assert_eq!(explain(fine), None);
        }
        assert!(explain(1603).unwrap().contains("1603"));
        assert!(explain(1618).is_some());
    }

    #[test]
    fn locks_the_package_that_was_verified() {
        let dir = std::env::temp_dir().join(format!("parrot-msi-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let files = Files {
            msi: dir.join("1.0.0.msi"),
            helper: dir.join(HELPER),
        };
        let locked = files
            .prepare(b"package", |bytes| {
                assert_eq!(bytes, b"package");
                Ok(())
            })
            .unwrap();
        assert!(fs::write(&files.msi, "other").is_err());
        assert!(fs::remove_file(&files.msi).is_err());
        assert_eq!(fs::read(&files.msi).unwrap(), b"package");
        drop(locked);
        assert!(files.prepare(b"package", |_| Err("bad".into())).is_err());
        files.delete();
        fs::remove_dir(dir).unwrap();
    }
}
