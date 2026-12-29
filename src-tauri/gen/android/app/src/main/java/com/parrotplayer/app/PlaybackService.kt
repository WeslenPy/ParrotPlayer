package com.parrotplayer.app

import android.app.PendingIntent
import android.content.Intent
import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.ForwardingSimpleBasePlayer
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture

/** Keeps music playing, with its notification, while the app is not visible. */
class PlaybackService : MediaSessionService() {
  private var session: MediaSession? = null
    set(value) {
      field = value
      current = value
    }

  @OptIn(UnstableApi::class)
  override fun onCreate() {
    super.onCreate()
    val player = ExoPlayer.Builder(this)
      .setAudioAttributes(
        AudioAttributes.Builder()
          .setUsage(C.USAGE_MEDIA)
          .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
          .build(),
        /* handleAudioFocus= */ true
      )
      // Pause when headphones are unplugged.
      .setHandleAudioBecomingNoisy(true)
      .setWakeMode(C.WAKE_MODE_NETWORK)
      .build()
    val open = PendingIntent.getActivity(
      this,
      0,
      Intent(this, MainActivity::class.java),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )
    session = MediaSession.Builder(this, SkippablePlayer(player))
      .setSessionActivity(open)
      .build()
  }

  override fun onGetSession(controllerInfo: MediaSession.ControllerInfo) = session

  /** The queue lives in the interface, which dies with the task. */
  override fun onTaskRemoved(rootIntent: Intent?) = pauseAllPlayersAndStopSelf()

  override fun onDestroy() {
    session?.run {
      player.release()
      release()
    }
    session = null
    super.onDestroy()
  }

  companion object {
    /** Receives next (1) and previous (-1), since the interface owns the queue. */
    var onSkip: ((Int) -> Unit)? = null

    private var current: MediaSession? = null

    /** Also while it loads. Only for the main thread. */
    val isPlaying: Boolean
      get() = current?.player?.run {
        playWhenReady && (playbackState == Player.STATE_READY || playbackState == Player.STATE_BUFFERING)
      } ?: false
  }
}

/** Always offers next and previous, and hands them over to the interface. */
@OptIn(UnstableApi::class)
private class SkippablePlayer(player: Player) : ForwardingSimpleBasePlayer(player) {
  override fun getState(): State {
    val state = super.getState()
    val commands = state.availableCommands.buildUpon()
      .add(Player.COMMAND_SEEK_TO_NEXT)
      .add(Player.COMMAND_SEEK_TO_PREVIOUS)
      .build()
    return state.buildUpon().setAvailableCommands(commands).build()
  }

  override fun handleSeek(
    mediaItemIndex: Int,
    positionMs: Long,
    seekCommand: Int
  ): ListenableFuture<*> {
    val direction = when (seekCommand) {
      Player.COMMAND_SEEK_TO_NEXT, Player.COMMAND_SEEK_TO_NEXT_MEDIA_ITEM -> 1
      Player.COMMAND_SEEK_TO_PREVIOUS, Player.COMMAND_SEEK_TO_PREVIOUS_MEDIA_ITEM -> -1
      else -> return super.handleSeek(mediaItemIndex, positionMs, seekCommand)
    }
    PlaybackService.onSkip?.invoke(direction)
    return Futures.immediateVoidFuture()
  }
}
