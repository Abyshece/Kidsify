import songsJson from "@/data/songs.json";
import type { ArtName } from "./art";
import type { Cut } from "./set-builder";
import { FEASTS, type Lang, type ListKey, type SongMoment } from "./moments";

export type Song = {
  id: string;
  title: string;
  artist: string;
  lang: Lang;
  moments: SongMoment[]; // the first one is what the song is mainly about
  age: [number, number];
  energy: number; // 1 (lullaby) … 10 (jumping around)
  pop: number; // 0–100: how often it was watched, compared with other songs in its language
  views?: number; // on YouTube, for the most watched of its videos
  work: string; // the same for all recordings of one song
  youtube: string[]; // first is preferred, the rest are fallbacks
  cuts?: Record<string, Cut>; // where the music starts and ends in a video, where we know it
  art?: ArtName; // what it is about, when the title says so; otherwise the picture of its moment
  sec?: number; // length, where we know it
};

export const SONGS = songsJson as unknown as Song[];

const HITS = 100;
const byViews = (a: Song, b: Song) => (b.views ?? 0) - (a.views ?? 0) || b.pop - a.pop || a.title.localeCompare(b.title);
/** Christmas in July is only right when it was asked for. */
export const isFeast = (s: Song, asked?: string) => FEASTS.some((f) => f !== asked && (f === "birthday" ? s.moments[0] === f : s.moments.includes(f)));

/** Pop songs for bigger children start later than this. */
const CHILD = 3;

/** The hit parade: the most watched recording of each children's song, from number one down. */
export function hits(langs: Lang[]) {
  const works = new Set<string>();
  return SONGS.filter((s) => langs.includes(s.lang))
    .sort((a, b) => b.pop - a.pop || byViews(a, b))
    .filter((s) => !!s.views && s.age[0] <= CHILD && !isFeast(s) && !works.has(s.work) && works.add(s.work));
}

/** The songs of a list, the most watched first. */
export function songsFor(lang: Lang, list: ListKey) {
  return list === "hits" ? hits([lang]).slice(0, HITS) : SONGS.filter((s) => s.lang === lang && s.moments.includes(list)).sort(byViews);
}
