package com.parrotplayer.app

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.os.Build
import android.util.Log
import java.io.File
import java.util.concurrent.TimeUnit
import kotlin.concurrent.thread

/**
 * Installs the new version some time after the user leaves the app, because it
 * ends the app. A job and not a timer: Android freezes apps in background.
 */
class UpdateJob : JobService() {
  override fun onStartJob(parameters: JobParameters): Boolean {
    val file = AppUpdate.offered(this) ?: return false
    if (AppUpdate.visible || !AppUpdate.isAllowed(this) || !isNewer(file)) return false
    if (PlaybackService.isPlaying || AppUpdate.downloading) {
      schedule(this)
      return false
    }
    thread {
      try {
        AppUpdate.install(applicationContext, file)
      } catch (error: Exception) {
        Log.w("UpdateJob", error)
      }
      jobFinished(parameters, false)
    }
    return true
  }

  /** The system answers the installation by itself, with or without the job. */
  override fun onStopJob(parameters: JobParameters) = false

  /** The file stays until the app opens, and must not be installed twice. */
  @Suppress("DEPRECATION")
  private fun isNewer(file: File): Boolean {
    val new = packageManager.getPackageArchiveInfo(file.path, 0) ?: return false
    return new.versionCode > packageManager.getPackageInfo(packageName, 0).versionCode
  }

  companion object {
    private const val ID = 1
    private val DELAY = TimeUnit.MINUTES.toMillis(5)

    private fun scheduler(context: Context) = context.getSystemService(JobScheduler::class.java)

    /** Before Android 12 every update has to be confirmed on screen. */
    fun schedule(context: Context) {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return
      scheduler(context).schedule(
        JobInfo.Builder(ID, ComponentName(context, UpdateJob::class.java))
          .setMinimumLatency(DELAY)
          .build()
      )
    }

    fun cancel(context: Context) = scheduler(context).cancel(ID)
  }
}
