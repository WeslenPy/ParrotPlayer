package com.parrotplayer.app

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.appcompat.app.AppCompatActivity
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.Plugin
import java.io.File
import java.util.concurrent.Executors

@InvokeArg
class OfferArgs {
  /** Null when there is nothing to install without being asked. */
  var path: String? = null
}

@InvokeArg
class InstallArgs {
  lateinit var path: String
}

@InvokeArg
class DownloadingArgs {
  var active: Boolean = false
}

/** Installs new versions of the app. Only Rust calls it. */
@TauriPlugin
class UpdaterPlugin(private val activity: Activity) : Plugin(activity) {
  private val background = Executors.newSingleThreadExecutor()

  /** Waits for the user to come back from the settings. */
  private var waiting: File? = null

  /** To be installed while the app is not in use. */
  @Command
  fun offer(invoke: Invoke) {
    AppUpdate.offer(activity, invoke.parseArgs(OfferArgs::class.java).path)
    invoke.resolve()
  }

  @Command
  fun downloading(invoke: Invoke) {
    AppUpdate.downloading = invoke.parseArgs(DownloadingArgs::class.java).active
    invoke.resolve()
  }

  /** Answers when the user gives up or it fails; a success ends the app. */
  @Command
  fun install(invoke: Invoke) {
    val file = File(invoke.parseArgs(InstallArgs::class.java).path)
    activity.runOnUiThread {
      AppUpdate.answer(null)
      AppUpdate.asked = invoke
      if (AppUpdate.isAllowed(activity)) {
        start(file)
      } else {
        waiting = file
        activity.startActivity(
          Intent(
            Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
            Uri.fromParts("package", activity.packageName, null)
          )
        )
      }
    }
  }

  private fun start(file: File) = background.execute {
    try {
      AppUpdate.install(activity.applicationContext, file)
    } catch (error: Exception) {
      AppUpdate.answer(error.message ?: error.toString())
    }
  }

  override fun onResume(activity: AppCompatActivity) {
    AppUpdate.visible = true
    UpdateJob.cancel(activity)
    val file = waiting ?: return
    waiting = null
    if (AppUpdate.isAllowed(activity)) start(file) else AppUpdate.answer(null)
  }

  override fun onStop(activity: AppCompatActivity) {
    AppUpdate.visible = false
    if (AppUpdate.offered(activity) != null) UpdateJob.schedule(activity)
  }
}

/** What the plugin, the job and the receiver share. */
object AppUpdate {
  private const val PREFERENCES = "app-update"
  private const val PATH = "path"

  /** False also in a process started just for the job. */
  @Volatile var visible = false
  @Volatile var downloading = false

  /** The request of the user, until it has an answer. */
  @Volatile var asked: Invoke? = null

  /** Null `error` when there is nothing to tell. */
  @Synchronized
  fun answer(error: String?) {
    val invoke = asked ?: return
    asked = null
    if (error == null) invoke.resolve() else invoke.reject(error)
  }

  /** Kept on disk because the system may end the app before the job runs. */
  fun offer(context: Context, path: String?) =
    context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE).edit().putString(PATH, path).apply()

  fun offered(context: Context): File? =
    context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
      .getString(PATH, null)?.let(::File)?.takeIf(File::isFile)

  /** Older versions have one switch for all apps, which the installer explains. */
  fun isAllowed(context: Context) =
    Build.VERSION.SDK_INT < Build.VERSION_CODES.O || context.packageManager.canRequestPackageInstalls()

  /** Hands the APK to the system, which answers to `UpdateReceiver`. */
  fun install(context: Context, file: File) {
    val installer = context.packageManager.packageInstaller
    // Left by attempts that the user did not confirm.
    installer.mySessions.forEach { runCatching { installer.abandonSession(it.sessionId) } }
    val id = installer.createSession(UpdateReceiver.parameters(context, file.length()))
    try {
      installer.openSession(id).use { session ->
        session.openWrite("app", 0, file.length()).use { output ->
          file.inputStream().use { it.copyTo(output) }
          session.fsync(output)
        }
        session.commit(UpdateReceiver.sender(context, id))
      }
    } catch (error: Exception) {
      runCatching { installer.abandonSession(id) }
      throw error
    }
  }
}
