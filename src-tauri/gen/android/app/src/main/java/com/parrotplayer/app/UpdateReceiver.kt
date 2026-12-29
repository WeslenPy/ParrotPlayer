package com.parrotplayer.app

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentSender
import android.content.pm.PackageInstaller
import android.content.pm.PackageInstaller.SessionParams
import android.os.Build

/** Hears from the system how the installation is going. */
class UpdateReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    when (intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)) {
      PackageInstaller.STATUS_PENDING_USER_ACTION -> confirm(context, intent)
      PackageInstaller.STATUS_SUCCESS, PackageInstaller.STATUS_FAILURE_ABORTED -> AppUpdate.answer(null)
      else -> AppUpdate.answer(
        intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE) ?: "O Android recusou a atualização"
      )
    }
  }

  private fun confirm(context: Context, intent: Intent) {
    @Suppress("DEPRECATION")
    val question = intent.getParcelableExtra<Intent>(Intent.EXTRA_INTENT)
    // Nothing pops up over another app; the user is asked on the next tap.
    if (question != null && AppUpdate.visible) {
      context.startActivity(question.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    } else {
      val id = intent.getIntExtra(PackageInstaller.EXTRA_SESSION_ID, -1)
      runCatching { context.packageManager.packageInstaller.abandonSession(id) }
      AppUpdate.answer(null)
    }
  }

  companion object {
    fun parameters(context: Context, size: Long) =
      SessionParams(SessionParams.MODE_FULL_INSTALL).apply {
        setAppPackageName(context.packageName)
        setSize(size)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
          setRequireUserAction(SessionParams.USER_ACTION_NOT_REQUIRED)
        }
      }

    fun sender(context: Context, session: Int): IntentSender {
      // The system fills in the result, so it has to be mutable.
      val mutable = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) PendingIntent.FLAG_MUTABLE else 0
      return PendingIntent.getBroadcast(
        context,
        session,
        Intent(context, UpdateReceiver::class.java),
        PendingIntent.FLAG_UPDATE_CURRENT or mutable
      ).intentSender
    }
  }
}
