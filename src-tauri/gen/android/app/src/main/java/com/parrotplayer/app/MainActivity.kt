package com.parrotplayer.app

import android.graphics.Color
import android.os.Bundle
import android.view.View
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    // Dark until the interface loads and tells which theme is in use.
    applyTheme(light = false)
    super.onCreate(savedInstanceState)

    // Keep the page clear of system bars, cutouts and the keyboard. Doing it
    // here works on every webview, unlike CSS safe-area variables.
    ViewCompat.setOnApplyWindowInsetsListener(findViewById<View>(android.R.id.content)) { view, insets ->
      val area = insets.getInsets(
        WindowInsetsCompat.Type.systemBars() or
          WindowInsetsCompat.Type.displayCutout() or
          WindowInsetsCompat.Type.ime()
      )
      view.setPadding(area.left, area.top, area.right, area.bottom)
      WindowInsetsCompat.CONSUMED
    }
  }

  /** Colors the area behind the system bars and picks icons that stand out on it. */
  fun applyTheme(light: Boolean) {
    // The scrim is for old versions, where the navigation icons are always light.
    val style =
      if (light) SystemBarStyle.light(Color.TRANSPARENT, Color.argb(0x80, 0x1b, 0x1b, 0x1b))
      else SystemBarStyle.dark(Color.TRANSPARENT)
    enableEdgeToEdge(style, style)
    window.setBackgroundDrawableResource(
      if (light) R.color.app_background_light else R.color.app_background
    )
  }
}
