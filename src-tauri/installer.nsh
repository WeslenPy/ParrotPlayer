; An update closes the app, but not a yt-dlp that it may have left running,
; whose file could then not be replaced.
!macro NSIS_HOOK_PREINSTALL
  nsis_tauri_utils::KillProcessCurrentUser "parrotplayer-yt-dlp.exe"
  Pop $R0
  ${If} $R0 = 0
    Sleep 500
  ${EndIf}
!macroend
