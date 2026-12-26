// What children do all day, and what each moment needs. Safe to use in the browser:
// the song list itself (catalog.ts) stays on the server.

import type { ArtName } from "./art";
import type { LookName } from "./looks";

export type Lang = "de" | "en";
export const LANGS: Lang[] = ["de", "en"];

/** The moments a song can belong to, as written in data/songs.tsv. */
export type SongMoment =
  | "wake" | "teeth" | "bath" | "eat" | "tidy" | "potty" | "car" | "sleep"
  | "party" | "move" | "freeze" | "animals" | "wheels" | "learn" | "silly" | "classics" | "feel" | "out" | "movie"
  | "birthday" | "xmas" | "halloween" | "easter" | "lantern";
/** `surprise` takes songs from everywhere, `hits` the most watched ones in order, `fav` plays the hearts of this device. */
export type MomentKey = SongMoment | "surprise" | "fav" | "hits";
/** What has a song list of its own on /songs. */
export type ListKey = SongMoment | "hits";

/** What the screen offers besides the music. */
export type Activity =
  | "sleep" // timer, the music gets quieter, dark screen
  | "teeth" // two minutes, step by step
  | "potty" // a button for "done!"
  | "tidy" // the room is done before the clock is
  | "dance"; // freeze dance and "dance like a frog"

export type Moment = {
  key: MomentKey;
  art: ArtName;
  color: string;
  look: LookName;
  activity?: Activity;
  /** how lively, 1 (lullaby) to 10; two numbers: from the first song to the last */
  energy?: number | [number, number];
  /** where to look when there are no more songs of its own */
  next: SongMoment[];
  /** the weeks in which it belongs to the season, as [month, day] */
  season?: [[number, number], [number, number]];
};
export type Section = { key: "day" | "top" | "play" | "feast"; moments: Moment[] };

export const SECTIONS: Section[] = [
  {
    key: "day",
    moments: [
      { key: "wake", art: "sun", color: "#ffb52e", look: "sunrise", energy: [3, 6], next: ["classics", "move"] },
      { key: "teeth", art: "toothbrush", color: "#3cc9c0", look: "water", activity: "teeth", next: ["bath", "wake"] },
      { key: "eat", art: "spaghetti", color: "#ff8a4c", look: "sunrise", next: ["silly", "classics"] },
      { key: "potty", art: "toilet", color: "#7f8cff", look: "water", activity: "potty", next: ["bath", "silly"] },
      { key: "tidy", art: "broom", color: "#5cc46a", look: "meadow", activity: "tidy", energy: 6, next: ["move", "party"] },
      { key: "car", art: "car", color: "#3f9bff", look: "day", next: ["classics", "party"] },
      { key: "bath", art: "bath", color: "#35b6e6", look: "water", next: ["silly", "animals"] },
      { key: "sleep", art: "moon", color: "#4c4fb8", look: "night", activity: "sleep", energy: [2.5, 1], next: ["feel"] },
      { key: "fav", art: "heart", color: "#ff8fb0", look: "hearts", next: [] },
    ],
  },
  { key: "top", moments: [{ key: "hits", art: "trophy", color: "#ffb020", look: "party", activity: "dance", next: [] }] },
  {
    key: "play",
    moments: [
      { key: "party", art: "party", color: "#ff5a9e", look: "party", activity: "dance", energy: 8, next: ["move", "silly"] },
      { key: "freeze", art: "hand", color: "#7a5cff", look: "party", activity: "dance", energy: 7.5, next: ["party", "move"] },
      { key: "move", art: "kangaroo", color: "#3dbf8f", look: "meadow", activity: "dance", energy: 6.5, next: ["party", "animals"] },
      { key: "animals", art: "lion", color: "#ffc247", look: "meadow", next: ["classics", "silly"] },
      { key: "wheels", art: "fire-engine", color: "#4aa8ff", look: "day", next: ["learn", "classics"] },
      { key: "learn", art: "abacus", color: "#9b7bff", look: "lilac", next: ["classics", "animals"] },
      { key: "silly", art: "zany", color: "#ff7a6b", look: "sunrise", next: ["party", "animals"] },
      { key: "classics", art: "carousel", color: "#58b8f0", look: "day", next: ["animals", "learn"] },
      { key: "feel", art: "teddy", color: "#ff9bb5", look: "hearts", energy: 3, next: ["classics", "sleep"] },
      { key: "out", art: "rainbow", color: "#4fbf6b", look: "meadow", next: ["animals", "move"] },
      { key: "movie", art: "popcorn", color: "#8a6bff", look: "lilac", next: ["party", "feel"] },
      { key: "surprise", art: "gift", color: "#ff6f61", look: "party", next: [] },
    ],
  },
  {
    key: "feast",
    moments: [
      { key: "birthday", art: "cake", color: "#ff8fc7", look: "party", activity: "dance", next: ["party", "move"] },
      { key: "easter", art: "chick", color: "#8fd06a", look: "meadow", next: ["animals", "out"], season: [[2, 25], [4, 28]] },
      { key: "halloween", art: "pumpkin", color: "#6a4bb0", look: "spooky", next: ["silly", "party"], season: [[10, 1], [11, 1]] },
      { key: "lantern", art: "lantern", color: "#d9553a", look: "lantern", next: ["out", "feel"], season: [[10, 20], [11, 20]] },
      { key: "xmas", art: "tree", color: "#2fa866", look: "winter", next: ["feel", "classics"], season: [[11, 22], [1, 6]] },
    ],
  },
];
export const MOMENTS = SECTIONS.flatMap((s) => s.moments);
const BY_KEY = new Map(MOMENTS.map((m) => [m.key as string, m]));
export const momentOf = (key: MomentKey) => BY_KEY.get(key)!;
/** The picture of a song. */
export const artOf = (song: { art?: ArtName; moment?: SongMoment }): ArtName => song.art ?? (song.moment ? momentOf(song.moment).art : "headphones");
export const isMoment = (x: unknown): x is MomentKey => typeof x === "string" && BY_KEY.has(x);

/** Songs for these days are only played when somebody asks for them. */
export const FEASTS: SongMoment[] = ["birthday", "xmas", "halloween", "easter", "lantern"];

/** The moments with a song list of their own, the hits first. */
export const LISTED = MOMENTS.filter((m) => m.key !== "fav" && m.key !== "surprise")
  .map((m) => m.key as ListKey)
  .sort((a, b) => Number(b === "hits") - Number(a === "hits"));

export type AgeKey = "mini" | "kita" | "school";
export const AGES: Record<AgeKey, [number, number]> = { mini: [0, 2], kita: [3, 5], school: [6, 9] };
export const isAge = (x: unknown): x is AgeKey => typeof x === "string" && x in AGES;

/** Chosen freely, or the season of this very day? */
export function inSeason(m: Moment, day: Date) {
  if (!m.season) return false;
  const at = ([month, date]: [number, number]) => month * 100 + date;
  const now = at([day.getMonth() + 1, day.getDate()]);
  const [from, to] = m.season.map(at);
  return from <= to ? now >= from && now <= to : now >= from || now <= to;
}

/** What most children do at this hour. */
export function momentAt(day: Date): MomentKey {
  const h = day.getHours() + day.getMinutes() / 60;
  if (h < 5) return "sleep";
  if (h < 8.5) return "wake";
  if (h < 11.5) return "move";
  if (h < 13) return "eat";
  if (h < 14.5) return "feel";
  if (h < 17) return "party";
  if (h < 18) return "tidy";
  if (h < 18.75) return "eat";
  if (h < 19.25) return "teeth";
  return "sleep";
}

/** Minutes the sleep timer and the tidy-up clock offer; 0 = no end. */
export const SLEEP_MINUTES = [15, 30, 60, 0] as const;
export const TIDY_MINUTES = [3, 5, 10] as const;
/** Two minutes: chewing surfaces, outsides, insides (KAI). */
export const TEETH_STEPS = [30, 45, 45] as const;

export function fmtTime(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
