// Everything Kidsify remembers lives in this browser. Nothing of it is sent anywhere, except
// what a request for songs needs: moment, languages, age group and the songs to leave out.

import type { AgeKey, Lang } from "./moments";
import type { ArtName } from "./art";
import type { Cue, Cut } from "./set-builder";

/** A value in localStorage that components can follow with useSyncExternalStore. */
function stored<T>(name: string, empty: T, read: (x: unknown) => T) {
  const key = `kidsify.${name}`;
  const listeners = new Set<() => void>();
  let cache: T | undefined;
  return {
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    get: (): T => {
      if (cache === undefined) {
        try {
          const raw = localStorage.getItem(key);
          cache = raw === null ? empty : read(JSON.parse(raw));
        } catch {
          cache = empty;
        }
      }
      return cache;
    },
    server: () => empty,
    set(next: T) {
      cache = next;
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // private mode or storage full: it is only remembered until the page closes
      }
      for (const fn of listeners) fn();
    },
  };
}

export type Settings = {
  /** a parent has agreed to load YouTube */
  consent: boolean;
  /** null = the language of the page */
  langs: Lang[] | null;
  age: AgeKey;
  /** loudest the music gets, 20–100 */
  volume: number;
  /** 0 = no timer */
  sleepMin: number;
  tidyMin: number;
  /** seconds two songs overlap, 0 = not at all */
  fade: number;
  /** skip greetings, logos and "subscribe" */
  trim: boolean;
};
export const FADES = [0, 2, 4, 8] as const;
const DEFAULTS: Settings = { consent: false, langs: null, age: "kita", volume: 100, sleepMin: 30, tidyMin: 5, fade: 4, trim: true };
const list = <T,>(x: unknown) => (Array.isArray(x) ? (x as T[]) : []);

export const settings = stored<Settings>("settings", DEFAULTS, (x) => ({ ...DEFAULTS, ...(x as Partial<Settings>) }));
export const change = (by: Partial<Settings>) => settings.set({ ...settings.get(), ...by });

/** Favourite songs, the newest first. */
export const hearts = stored<Cue[]>("hearts", [], list<Cue>);
const MAX_HEARTS = 200;
export const isHeart = (id: string) => hearts.get().some((c) => c.id === id);
export function toggleHeart({ id, title, artist, lang, moment, art, stops, youtube, cuts }: Cue) {
  const rest = hearts.get().filter((c) => c.id !== id);
  const on = rest.length === hearts.get().length;
  hearts.set(on ? [{ id, title, artist, lang, moment, art, stops, youtube, cuts }, ...rest].slice(0, MAX_HEARTS) : rest);
  return on;
}

/** Songs the parents don't want to hear again. */
export type Banned = { id: string; title: string; artist: string };
export const never = stored<Banned[]>("never", [], list<Banned>);
export function ban({ id, title, artist }: Banned) {
  never.set([{ id, title, artist }, ...never.get().filter((b) => b.id !== id)]);
  hearts.set(hearts.get().filter((c) => c.id !== id));
}
export const unban = (id: string) => never.set(never.get().filter((b) => b.id !== id));

/** Where a parent said a video should start, in seconds. */
export const starts = stored<Record<string, number>>("starts", {}, (x) => (x && typeof x === "object" ? (x as Record<string, number>) : {}));
export function startAt(video: string, sec: number | null) {
  const next = { ...starts.get() };
  if (sec === null) delete next[video];
  else next[video] = Math.round(sec * 10) / 10;
  starts.set(next);
}
/** Where the music starts and ends: what a parent said counts more than what we know. */
export function cutOf(cue: Cue, video: string): Cut {
  const [from, to] = (settings.get().trim && cue.cuts?.[video]) || [0, 0];
  return [starts.get()[video] ?? from, to];
}

/** Stickers in the order they were won. */
export const stickers = stored<ArtName[]>("stickers", [], list<ArtName>);

/** What the bear wears. */
export const FURS = ["honey", "choco", "snow", "rose", "lilac", "sky", "mint"] as const;
export const HATS = ["crown", "tophat", "cap", "bow", "strawhat", "gradcap"] as const satisfies ArtName[];
export const SPECS = ["sunglasses", "glasses"] as const satisfies ArtName[];
export type Outfit = { fur: (typeof FURS)[number]; hat: (typeof HATS)[number] | null; specs: (typeof SPECS)[number] | null };
const BARE: Outfit = { fur: "honey", hat: null, specs: null };
export const outfit = stored<Outfit>("outfit", BARE, (x) => ({ ...BARE, ...(x as Partial<Outfit>) }));

/** What is open beside the music. */
export type Corner = "songs" | "band" | "draw";
export const corner = stored<Corner>("corner", "songs", (x) => (x === "band" || x === "draw" ? x : "songs"));

/** What played lately, the newest last, so that tomorrow's songs aren't today's again. */
export const recent = stored<string[]>("recent", [], list<string>);
const MAX_RECENT = 120;
export const notePlayed = (id: string) => recent.set([...recent.get().filter((x) => x !== id), id].slice(-MAX_RECENT));
