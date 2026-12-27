/** Long enough for the parrot to hop, dance a little and sing. */
const MIN_VISIBLE = 2000;
/** Opens the app anyway if loading the saved data gets stuck. */
const MAX_WAIT = 5000;
/** Same as the transition in public/splash.css. */
const FADE = 300;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Removes the splash screen of index.html once `loading` settles. */
export async function hideSplashAfter(loading: Promise<unknown>) {
  const settled = loading.then(
    () => {},
    () => {},
  );
  await Promise.race([settled, wait(MAX_WAIT)]);
  // performance.now() counts from the start of the page load.
  await wait(Math.max(0, MIN_VISIBLE - performance.now()));
  const splash = document.getElementById("splash");
  if (!splash) return;
  splash.classList.add("leaving");
  await wait(FADE);
  splash.remove();
}
