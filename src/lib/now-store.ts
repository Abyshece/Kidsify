import type { Cue } from "./set-builder";

// The parents' area sits in the page header, the music plays inside the page. This connects them.
export type NowPlaying = {
  cue: Cue;
  addNext: (cue: Cue) => void;
  ban: () => void;
  /** from now on the song starts at the place where it is; returns that second */
  startHere: () => number;
  startFirst: () => void;
};

let now: NowPlaying | null = null;
const listeners = new Set<() => void>();
export const nowStore = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  get: () => now,
  server: (): NowPlaying | null => null,
  set(next: NowPlaying | null) {
    now = next;
    for (const fn of listeners) fn();
  },
};
