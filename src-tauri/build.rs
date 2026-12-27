use tauri_build::{Attributes, DefaultPermissionRule, InlinedPlugin};

fn main() {
    // Recent Android devices use 16 KB pages; NDK 27 still aligns to 4 KB.
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("android") {
        println!("cargo:rustc-link-arg-cdylib=-Wl,-z,max-page-size=16384");
    }

    // Commands implemented in PlayerPlugin.kt.
    let player = InlinedPlugin::new()
        .commands(&[
            "load",
            "next",
            "play",
            "pause",
            "stop",
            "seek",
            "request_audio",
            "settings",
            "background",
            "theme",
            "register_listener",
            "registerListener",
            "remove_listener",
        ])
        .default_permission(DefaultPermissionRule::AllowAllCommands);
    tauri_build::try_build(Attributes::new().plugin("player", player))
        .expect("failed to run tauri-build");
}
