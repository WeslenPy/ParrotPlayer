package com.parrotplayer.app

import android.app.Activity
import android.util.Log
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import com.yausername.youtubedl_android.YoutubeDL
import com.yausername.youtubedl_android.YoutubeDLRequest
import java.io.File
import java.util.concurrent.Executors

@InvokeArg
class RunArgs {
  lateinit var id: String
  lateinit var args: Array<String>
}

@InvokeArg
class CancelArgs {
  lateinit var id: String
}

/** Runs yt-dlp with the Python that ships in the app. Only Rust calls it. */
@TauriPlugin
class YtDlpPlugin(activity: Activity) : Plugin(activity) {
  private val context = activity.applicationContext
  private val background = Executors.newCachedThreadPool()

  /** Where the library keeps yt-dlp. */
  private val program =
    File(File(context.noBackupFilesDir, YoutubeDL.baseName), YoutubeDL.ytdlpDirName)

  /** Exists while yt-dlp overwrites itself. */
  private val updating = File(context.noBackupFilesDir, "ytdlp-updating")

  /** Unpacks Python and yt-dlp the first time. */
  @Synchronized
  private fun ready(): YoutubeDL {
    val ytdlp = YoutubeDL.getInstance()
    if (!prepared) {
      // The app was closed in the middle of an update.
      if (updating.exists()) discard()
      ytdlp.init(context)
      prepared = true
    }
    return ytdlp
  }

  /** Drops a copy that may be damaged, so that the bundled one takes over. */
  private fun discard() {
    program.deleteRecursively()
    updating.delete()
  }

  private fun execute(args: RunArgs): JSObject {
    val request = YoutubeDLRequest(emptyList()).addCommands(args.args.toList())
    return JSObject().put("out", ready().execute(request, args.id).out)
  }

  private fun answer(invoke: Invoke, action: () -> JSObject) = background.execute {
    try {
      invoke.resolve(action())
    } catch (error: YoutubeDL.CanceledException) {
      invoke.reject("canceled")
    } catch (error: Throwable) {
      Log.w("YtDlp", error)
      // For a failed run this is what yt-dlp wrote to its error output.
      invoke.reject(error.message ?: error.toString())
    }
  }

  @Command
  fun prepare(invoke: Invoke) = answer(invoke) {
    ready()
    JSObject()
  }

  @Command
  fun run(invoke: Invoke) {
    val args = invoke.parseArgs(RunArgs::class.java)
    answer(invoke) { execute(args) }
  }

  @Command
  fun update(invoke: Invoke) {
    val args = invoke.parseArgs(RunArgs::class.java)
    answer(invoke) {
      ready()
      updating.createNewFile()
      try {
        execute(args).also { updating.delete() }
      } catch (error: YoutubeDL.CanceledException) {
        restore()
        throw error
      } catch (error: Exception) {
        // It ended by itself, so the file is whole.
        updating.delete()
        throw error
      }
    }
  }

  @Synchronized
  private fun restore() {
    discard()
    YoutubeDL.getInstance().init_ytdlp(context, program)
  }

  @Command
  fun cancel(invoke: Invoke) {
    val args = invoke.parseArgs(CancelArgs::class.java)
    answer(invoke) {
      YoutubeDL.getInstance().destroyProcessById(args.id)
      JSObject()
    }
  }

  private companion object {
    var prepared = false
  }
}
