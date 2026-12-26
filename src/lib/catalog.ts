import songsJson from "@/data/songs.json";
import type { Lang, SongMoment } from "./moments";

export type Song = {
  id: string;
  title: string;
  artist: string;
  lang: Lang;
  moments: SongMoment[]; // the first one is what the song is mainly about
  age: [number, number];
  energy: number; // 1 (lullaby) … 10 (jumping around)
  pop: number; // 0–100: how well known it is
  work: string; // the same for all recordings of one song
  youtube: string[]; // first is preferred, the rest are fallbacks
  sec?: number; // length, where we know it
};

export const SONGS = songsJson as unknown as Song[];

/** The songs for a moment, the best known first and those that are about it before those that also fit. */
export function songsFor(lang: Lang, moment: SongMoment) {
  const rank = (s: Song) => s.pop + (s.moments[0] === moment ? 25 : 0);
  return SONGS.filter((s) => s.lang === lang && s.moments.includes(moment)).sort((a, b) => rank(b) - rank(a) || a.title.localeCompare(b.title));
}
