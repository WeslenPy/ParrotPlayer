package com.parrotplayer.app

import android.Manifest
import android.app.Activity
import android.content.ComponentName
import android.content.Intent
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import android.provider.Settings
import android.webkit.WebView
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.MimeTypes
import androidx.media3.common.Player
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import app.tauri.PermissionState
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.Permission
import app.tauri.annotation.PermissionCallback
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSArray
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import com.google.common.util.concurrent.ListenableFuture
import java.io.File

@InvokeArg
class MediaArgs {
  lateinit var key: String
  lateinit var uri: String
  var hls: Boolean = false
  var title: String? = null
  var artist: String? = null
  var album: String? = null
  var artwork: String? = null
}

@InvokeArg
class LoadArgs {
  lateinit var media: MediaArgs
  var startAt: Double = 0.0
}

@InvokeArg
class NextArgs {
  var media: MediaArgs? = null
}

@InvokeArg
class SeekArgs {
  var position: Double = 0.0
}

@InvokeArg
class ThemeArgs {
  var light: Boolean = false
}

private const val VISIBLE_TICK_MS = 500L
private const val HIDDEN_TICK_MS = 5000L

@TauriPlugin(
  permissions = [
    Permission(strings = [Manifest.permission.READ_MEDIA_AUDIO], alias = "audio"),
    Permission(strings = [Manifest.permission.READ_EXTERNAL_STORAGE], alias = "storage")
  ]
)
class PlayerPlugin(private val activity: Activity) : Plugin(activity) {
  private val main = Handler(Looper.getMainLooper())
  private var connection: ListenableFuture<MediaController>? = null
  private var visible = true

  private val audioPermission =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) "audio" else "storage"

  private val tick = object : Runnable {
    override fun run() {
      val player = controller() ?: return
      sendState(player)
      if (player.isPlaying) main.postDelayed(this, if (visible) VISIBLE_TICK_MS else HIDDEN_TICK_MS)
    }
  }

  override fun load(webView: WebView) {
    PlaybackService.onSkip = { direction ->
      trigger("skip", JSObject().put("direction", direction))
    }
    connect()
  }

  private fun connect(): ListenableFuture<MediaController> {
    connection?.let(MediaController::releaseFuture)
    val token = SessionToken(activity, ComponentName(activity, PlaybackService::class.java))
    val future = MediaController.Builder(activity, token).buildAsync()
    connection = future
    future.addListener(
      { controller()?.addListener(Listener()) },
      ContextCompat.getMainExecutor(activity)
    )
    return future
  }

  override fun onResume(activity: AppCompatActivity) {
    visible = true
    main.removeCallbacks(tick)
    main.post(tick)
  }

  override fun onStop(activity: AppCompatActivity) {
    visible = false
  }

  override fun onDestroy(activity: AppCompatActivity) {
    main.removeCallbacks(tick)
    PlaybackService.onSkip = null
    controller()?.stop()
    connection?.let(MediaController::releaseFuture)
    connection = null
  }

  /** The connected controller, or null while connecting or after a failure. */
  private fun controller(): MediaController? =
    connection?.takeIf { it.isDone && !it.isCancelled }?.let { runCatching { it.get() }.getOrNull() }

  /** Runs on the main thread, as Media3 requires, once the service is ready. */
  private fun withPlayer(invoke: Invoke, action: (MediaController) -> Unit) {
    main.post {
      // Connect again if the service refused the connection or died.
      val lost = connection?.let { it.isDone && controller()?.isConnected != true } ?: true
      val future = if (lost) connect() else connection!!
      future.addListener(
        {
          try {
            action(future.get())
            invoke.resolve()
          } catch (error: Exception) {
            invoke.reject(error.message ?: error.toString())
          }
        },
        ContextCompat.getMainExecutor(activity)
      )
    }
  }

  private inner class Listener : Player.Listener {
    override fun onMediaItemTransition(item: MediaItem?, reason: Int) {
      val advanced = reason == Player.MEDIA_ITEM_TRANSITION_REASON_AUTO ||
        reason == Player.MEDIA_ITEM_TRANSITION_REASON_REPEAT
      if (!advanced || item == null) return
      trigger("advanced", JSObject().put("key", item.mediaId))
      controller()?.let {
        if (it.currentMediaItemIndex > 0) it.removeMediaItems(0, it.currentMediaItemIndex)
      }
    }

    override fun onEvents(player: Player, events: Player.Events) {
      main.removeCallbacks(tick)
      main.post(tick)
    }
  }

  private fun sendState(player: Player) {
    val item = player.currentMediaItem ?: return
    val duration = player.duration
    trigger(
      "state",
      JSObject()
        .put("key", item.mediaId)
        .put("playing", player.isPlaying)
        .put("loading", player.playWhenReady && player.playbackState == Player.STATE_BUFFERING)
        .put("ended", player.playbackState == Player.STATE_ENDED)
        .put("failed", player.playerError != null)
        .put("position", player.currentPosition / 1000.0)
        .put(
          "duration",
          if (duration == C.TIME_UNSET || player.isCurrentMediaItemLive) 0.0 else duration / 1000.0
        )
    )
  }

  private fun toUri(location: String): Uri =
    if (location.startsWith("/")) Uri.fromFile(File(location)) else Uri.parse(location)

  private fun toItem(media: MediaArgs) = MediaItem.Builder()
    .setMediaId(media.key)
    .setUri(toUri(media.uri))
    .setMimeType(if (media.hls) MimeTypes.APPLICATION_M3U8 else null)
    .setMediaMetadata(
      MediaMetadata.Builder()
        .setTitle(media.title)
        .setArtist(media.artist)
        .setAlbumTitle(media.album)
        .setArtworkUri(media.artwork?.let(::toUri))
        .build()
    )
    .build()

  @Command
  fun load(invoke: Invoke) {
    val args = invoke.parseArgs(LoadArgs::class.java)
    withPlayer(invoke) {
      it.setMediaItem(toItem(args.media), (args.startAt * 1000).toLong())
      it.prepare()
      it.play()
    }
  }

  @Command
  fun next(invoke: Invoke) {
    val args = invoke.parseArgs(NextArgs::class.java)
    withPlayer(invoke) {
      val following = it.currentMediaItemIndex + 1
      it.replaceMediaItems(following, it.mediaItemCount, listOfNotNull(args.media?.let(::toItem)))
    }
  }

  @Command
  fun play(invoke: Invoke) = withPlayer(invoke) {
    if (it.playbackState == Player.STATE_ENDED) it.seekTo(0)
    it.play()
  }

  @Command
  fun pause(invoke: Invoke) = withPlayer(invoke) { it.pause() }

  @Command
  fun stop(invoke: Invoke) = withPlayer(invoke) {
    it.stop()
    it.clearMediaItems()
  }

  @Command
  fun seek(invoke: Invoke) {
    val args = invoke.parseArgs(SeekArgs::class.java)
    withPlayer(invoke) { it.seekTo((args.position * 1000).toLong()) }
  }

  @Command
  fun background(invoke: Invoke) {
    activity.moveTaskToBack(true)
    invoke.resolve()
  }

  @Command
  fun theme(invoke: Invoke) {
    val args = invoke.parseArgs(ThemeArgs::class.java)
    activity.runOnUiThread {
      (activity as? MainActivity)?.applyTheme(args.light)
      invoke.resolve()
    }
  }

  @Command
  fun settings(invoke: Invoke) {
    activity.startActivity(
      Intent(
        Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
        Uri.fromParts("package", activity.packageName, null)
      )
    )
    invoke.resolve()
  }

  /** Mobile data comes first, since a VPN may report what it runs over as well. */
  @Command
  fun network(invoke: Invoke) {
    val manager = activity.getSystemService(ConnectivityManager::class.java)
    val active = manager.getNetworkCapabilities(manager.activeNetwork)
    val kind = when {
      active == null -> "none"
      active.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> "mobile"
      else -> "wifi"
    }
    invoke.resolve(JSObject().put("kind", kind))
  }

  private fun hasAudioAccess() = getPermissionState(audioPermission) == PermissionState.GRANTED

  @Command
  fun audioAccess(invoke: Invoke) = invoke.resolve(JSObject().put("granted", hasAudioAccess()))

  @Command
  fun requestAudio(invoke: Invoke) {
    if (hasAudioAccess()) audioAccess(invoke)
    else requestPermissionForAlias(audioPermission, invoke, "onAudioPermission")
  }

  @PermissionCallback
  fun onAudioPermission(invoke: Invoke) = audioAccess(invoke)

  /** Music indexed by Android. Tags and covers are read later, from the files. */
  @Command
  fun audioFiles(invoke: Invoke) {
    val paths = JSArray()
    if (hasAudioAccess()) {
      @Suppress("DEPRECATION")
      val path = MediaStore.Audio.Media.DATA
      activity.contentResolver.query(
        MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
        arrayOf(path),
        "${MediaStore.Audio.Media.IS_MUSIC} != 0",
        null,
        null
      )?.use { rows ->
        while (rows.moveToNext()) rows.getString(0)?.let(paths::put)
      }
    }
    invoke.resolve(JSObject().put("paths", paths))
  }
}
