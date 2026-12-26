// Real glass costs a lot of graphics power. Where a device can't keep up while music plays,
// the glass stops bending what is behind it (see globals.css). It is measured, not guessed.

const KEY = "kidsify.lite";
const WATCH_MS = 3000;
const SMOOTH_FPS = 40;

const goLite = () => (document.documentElement.dataset.lite = "true");

/** Counts how many pictures a second the device manages. Returns a function that stops counting. */
export function watchSpeed() {
  if (document.documentElement.dataset.lite) return () => {};
  try {
    if (sessionStorage.getItem(KEY)) {
      goLite();
      return () => {};
    }
  } catch {}
  let frames = 0;
  let from = 0;
  let id = requestAnimationFrame(function count(t) {
    from ||= t;
    frames++;
    if (t - from < WATCH_MS) return void (id = requestAnimationFrame(count));
    // a page in the background gets no frames at all, that says nothing
    if (document.visibilityState !== "visible" || (frames * 1000) / (t - from) >= SMOOTH_FPS) return;
    goLite();
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {}
  });
  return () => cancelAnimationFrame(id);
}
