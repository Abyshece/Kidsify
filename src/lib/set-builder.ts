import type { ArtName } from "./art";
import { hits, isFeast, SONGS, type Song } from "./catalog";
import { AGES, isAge, isMoment, LANGS, momentOf, type AgeKey, type Lang, type MomentKey, type SongMoment } from "./moments";

export type Wish = { moment: MomentKey; langs: Lang[]; age: AgeKey };

/** Where the music starts and ends in a video, in seconds. An end of 0 = not known. */
export type Cut = readonly [from: number, to: number];

/** A song in a set, as the player needs it. */
export type Cue = {
  id: string;
  title: string;
  artist: string;
  lang: Lang;
  /** what it is about, for the picture next to it; none for videos added by link */
  moment?: SongMoment;
  /** what it is about, as a picture */
  art?: ArtName;
  /** its place in the hit parade */
  place?: number;
  /** how often its video was watched on YouTube */
  views?: number;
  /** it has its own stops, so the freeze dance leaves it alone */
  stops?: boolean;
  youtube: string[];
  /** for the videos where we know it */
  cuts?: Record<string, Cut>;
};

export const SET_SIZE = 24;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function toCue(s: Song): Cue {
  return { id: s.id, title: s.title, artist: s.artist, lang: s.lang, moment: s.moments[0], ...(s.art ? { art: s.art } : {}), ...(s.views ? { views: s.views } : {}), ...(s.moments[0] === "freeze" ? { stops: true } : {}), youtube: s.youtube, ...(s.cuts ? { cuts: s.cuts } : {}) };
}

const suits = (s: Song, age: AgeKey) => s.age[0] <= AGES[age][1] && s.age[1] >= AGES[age][0];

function targetEnergy(moment: MomentKey, slot: number) {
  const e = momentOf(moment).energy;
  if (e === undefined) return null;
  if (typeof e === "number") return e + Math.sin(slot / 2.5) * 0.8;
  const t = Math.min(slot / 9, 1); // there after about half an hour
  return e[0] + (e[1] - e[0]) * t;
}

export type SetResult = { cues: Cue[]; seed: number; offset: number; own: number };

export function buildSet(
  wish: Wish,
  { exclude = [], never = [], seed = Math.floor(Math.random() * 2147483647), offset = 0, count = SET_SIZE, first }: { exclude?: string[]; never?: string[]; seed?: number; offset?: number; count?: number; first?: string } = {},
): SetResult {
  const rand = mulberry32(seed + offset * 7919);
  const m = wish.moment;
  const played = new Map(exclude.map((id, i) => [id, i])); // later = more recent
  const out = new Set(never);
  const fits = SONGS.filter((s) => !out.has(s.id) && wish.langs.includes(s.lang) && suits(s, wish.age) && !isFeast(s, m));
  if (m === "hits") {
    // the real order, from number one down; songs that were heard lately stay in
    const board = hits(wish.langs).map((s, i) => ({ s, place: i + 1 }));
    const all = board.filter(({ s }) => fits.includes(s));
    const start = board.find(({ s }) => s.id === first);
    const list = start ? [start, ...all.slice(offset).filter(({ s }) => s !== start.s)] : all.slice(offset);
    const cues = list.slice(0, count).map(({ s, place }) => ({ ...toCue(s), place }));
    return { cues, seed, offset: offset + cues.length, own: all.length };
  }
  // the freeze dance stops any lively song
  const wanted: SongMoment[] = m === "freeze" ? ["freeze", "party", "move"] : [m as SongMoment];
  const own = m === "surprise" || m === "fav" ? fits.filter((s) => s.moments[0] !== "sleep") : fits.filter((s) => wanted.some((w) => s.moments.includes(w)) && (m !== "freeze" || s.energy >= 5));
  const ownFresh = own.filter((s) => !played.has(s.id));

  let pool = ownFresh.map((s) => ({ s, malus: 0 }));
  if (pool.length < count) {
    // Not enough left. Small children love repeats, so the songs heard longest ago come back first,
    // together with songs from the nearest moments.
    const again = own.filter((s) => played.has(s.id)).map((s) => ({ s, malus: 6 + (3 * played.get(s.id)!) / Math.max(1, exclude.length) }));
    const near = momentOf(m).next.flatMap((n, i) =>
      fits.filter((s) => s.moments[0] === n && !own.includes(s) && !played.has(s.id) && (m !== "sleep" || s.energy <= 3)).map((s) => ({ s, malus: 8 + i })),
    );
    pool = pool.concat(again, near);
  }

  const chosen: Song[] = [];
  const works = new Set<string>();
  const both = wish.langs.length === 2;
  const opener = SONGS.find((s) => s.id === first); // somebody picked a song: it starts, the rest follows
  if (opener) {
    chosen.push(opener);
    works.add(opener.work);
  }
  while (chosen.length < count && pool.length) {
    const target = targetEnergy(m, offset + chosen.length);
    const deShare = chosen.length ? chosen.filter((s) => s.lang === "de").length / chosen.length : 0.5;
    const recent = chosen.slice(-5);
    let best = -Infinity;
    let at = 0;
    pool.forEach(({ s, malus }, i) => {
      // the most watched songs come first; what played lately waits, so it isn't the same list each time
      let score = rand() * 0.15 - malus + s.pop * 0.08;
      if (m !== "surprise" && s.moments[0] !== m && malus < 6) score -= 3;
      if (target !== null) score -= Math.abs(s.energy - target) * (m === "sleep" ? 0.6 : 0.15); // calm matters most at bedtime
      if (recent.some((r) => r.artist === s.artist)) score -= 1.8;
      if (both) score += (s.lang === "de" ? 1 : -1) * (0.5 - deShare) * 3;
      if (score > best) {
        best = score;
        at = i;
      }
    });
    const { s } = pool.splice(at, 1)[0];
    if (works.has(s.work)) continue; // another recording of a song that is in already
    works.add(s.work);
    chosen.push(s);
  }
  return { cues: chosen.map(toCue), seed, offset: offset + chosen.length, own: own.length };
}

/** Validates untrusted input from the client. Returns null if invalid. */
export function parseWish(x: unknown): Wish | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  const langs = Array.isArray(o.langs) ? LANGS.filter((l) => (o.langs as unknown[]).includes(l)) : [];
  if (!isMoment(o.moment) || !isAge(o.age) || !langs.length) return null;
  return { moment: o.moment, langs, age: o.age };
}

/** Finds songs by title or artist, best matches first. */
export function searchSongs(query: string, limit = 12): Cue[] {
  const plain = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f'’!?.,()]/g, "").replace(/ß/g, "ss");
  const words = plain(query).split(/\s+/).filter(Boolean).slice(0, 8);
  if (!words.length) return [];
  return SONGS.map((s) => {
    const title = plain(s.title);
    const all = `${title} ${plain(s.artist)}`;
    if (!words.every((w) => all.includes(w))) return null;
    return { s, rank: (title.startsWith(words[0]) ? 0 : 2) + (all.split(/\s+/).some((x) => x.startsWith(words[0])) ? 0 : 1) - s.pop / 200 };
  })
    .filter((x) => !!x)
    .sort((x, y) => x.rank - y.rank)
    .slice(0, limit)
    .map(({ s }) => toCue(s));
}
