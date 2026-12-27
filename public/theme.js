/*
 * Applies the saved theme before the first paint; src/lib/theme.ts takes over
 * later. A separate file because the CSP does not allow inline scripts.
 */
try {
  const saved = JSON.parse(localStorage.getItem("parrotplayer.preferences"));
  if (saved?.state?.theme === "light") document.documentElement.classList.remove("dark");
} catch {
  // Unreadable preferences: stay on the default, dark.
}
