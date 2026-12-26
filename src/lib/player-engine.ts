// Two-deck YouTube player. Songs play from where the music starts to where it ends and melt into each other.
//
// Deck A and deck B are two YouTube IFrame players. While one plays ("live"), the
// other loads the next song muted, waits until YouTube reports PLAYING (so the video is
// really buffered), pauses and goes back to the start ("ready"). Shortly before the live
// song ends both decks crossfade with an equal-power curve (sin/cos), for as long as the
// listener likes it, and the old deck preloads the song after that.
//
// Many videos begin with a logo or somebody saying hello and end with "subscribe". A "cut"
// says where the music is. All positions the outside sees are counted from there.
//
// The queue can change while it plays (play next, remove, other songs), so songs are
// tracked by a "uid" that stays with them; positions in the queue are looked up when needed.
//
// For children there is more: a limit for the volume, a volume that sinks while they fall
// asleep, and the freeze dance, which stops the music for a few seconds.
//
// On iPhone/iPad web pages can't set the volume, so a single player is used and
// songs switch with a short gap instead of a fade.

import type { Cue, Cut } from "./set-builder";

type YTPlayer = {
  loadVideoById(o: { videoId: string; startSeconds?: number }): void;
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  setVolume(v: number): void;
  getVolume(): number;
  getCurrentTime(): number;
  getDuration(): number;
  getVideoData?(): { video_id?: string };
  getPlayerState?(): number;
  destroy(): void;
};
type YTNamespace = {
  Player: new (
    el: HTMLElement,
    opts: {
      width: number | string;
      height: number | string;
      host?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: () => void;
        onStateChange?: (e: { data: number }) => void;
        onError?: (e: { data: number }) => void;
        onAutoplayBlocked?: () => void;
      };
    },
  ) => YTPlayer;
};

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;

/** Loads the YouTube IFrame API once. Call only after the user agreed to load YouTube. */
export function loadYouTubeApi(): Promise<YTNamespace> {
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve(window.YT!);
    };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.async = true;
    s.onerror = () => {
      apiPromise = null;
      reject(new Error("youtube_api_failed"));
    };
    document.head.appendChild(s);
  });
  return apiPromise;
}

export function isIOS() {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

const UNSTARTED = -1; // also while an ad runs
const PLAYING = 1;
const BUFFERING = 3;
const PAUSED = 2;
const ENDED = 0;
const RETRY_MORE_MS = 10_000;
const FADE_SEC = 4; // unless somebody chose another one
const FADE_PART = 1 / 4; // a fade never takes more than this part of a song
const QUICK_FADE_MS = 900; // when somebody skips
const LATE_FADE_MS = 1500; // when the next song wasn't loaded in time
const HARD_CUT_MS = 1;
const FADE_STEP_MS = 40;
const TICK_MS = 200;
const LOAD_TIMEOUT_MS = 20000; // in the background, while another song plays
const HANG_MS = 8000; // YouTube sometimes never delivers a video; asked again, it comes at once
const SILENT_TIMEOUT_MS = 8000; // nothing is playing: ask for a tap, the browser may be waiting for one
const PATIENCE_MS = 30000; // then keep waiting, it may be an ad or slow internet
const STALL_MS = 10000; // live video stuck buffering for this long: move on
const AD_MS = 60000; // the same while YouTube shows an ad
// YouTube refuses about every second request (error 150), by chance, and plays the same video when asked again
const REFUSALS = 8;
const ASK_AGAIN_MS = 250; // a little longer after every refusal
const GONE = [2, 100]; // wrong address, removed or private: no use in asking again
const SECOND_DECK_MS = 1500; // the second player waits until the first song is running
const END_FADE_MS = 3000;
const ASK_FOR_MORE_AT = 6; // songs left in the queue
const LONG_SEC = 7 * 60; // longer videos fade out early, unless the set may run on (sleep)
const LONG_PLAYS_SEC = 6 * 60;
const CUT_MIN_SEC = 20; // less music than this between start and end: the cut can't be right
const BACK_MS = 5000; // a jump that YouTube hasn't loaded by then is taken back
const WAIT_MS = 700; // a song that stands still for this long is shown as loading
const SEEK_MS = 2000; // for this long after a jump the player may still report the old position
// freeze dance: seconds of dancing between two stops, seconds of standing still
const DANCE_SEC = [12, 28] as const;
const FREEZE_SEC = [3.5, 6] as const;
const between = ([a, b]: readonly [number, number]) => a + Math.random() * (b - a);

/** A song in the queue. `asked`: somebody wanted it, so it stays when the songs around it change. */
export type QueueCue = Cue & { uid: number; asked?: boolean };
let nextUid = 1;
export const enqueue = (cue: Cue, asked = false): QueueCue => ({ ...cue, uid: nextUid++, ...(asked ? { asked } : {}) });

export type DeckId = "A" | "B";
type DeckState = "empty" | "loading" | "ready" | "live";
type Deck = {
  id: DeckId;
  player: YTPlayer;
  state: DeckState;
  uid: number; // which song it holds, 0 = none
  src: number; // which of the cue's youtube ids is loaded
  cut: Cut; // where the music starts and ends in that video
  retried: boolean;
  refused: number; // how often YouTube said no to this song
  waited: boolean; // a tap was asked for already
  goLive: boolean; // start audibly as soon as it plays (hard cut / first song)
  loadTimer?: ReturnType<typeof setTimeout>;
};

/** blocked: the browser wants a tap before it lets a page make sound. frozen: the freeze dance stopped the music */
export type EngineStatus = "idle" | "loading" | "blocked" | "playing" | "frozen" | "paused" | "ended";
export type EngineSnapshot = {
  status: EngineStatus;
  index: number;
  liveDeck: DeckId | null;
  fading: boolean;
  /** position in the queue of the song each deck holds (-1 = none) */
  deckCue: Record<DeckId, number>;
  /** the queue; a new array whenever it changes */
  queue: readonly QueueCue[];
};
export const IDLE_SNAPSHOT: EngineSnapshot = {
  status: "idle", index: -1, liveDeck: null, fading: false, deckCue: { A: -1, B: -1 }, queue: [],
};
/** Where the song is, in seconds. It changes all the time, so it is separate: only the progress bar follows it. */
export type EngineTime = { position: number; duration: number; /** the song should play, but stands still */ waiting: boolean };
export const NO_TIME: EngineTime = { position: 0, duration: 0, waiting: false };
const TIME_STEP_SEC = 0.5;

export type EngineEvent =
  | { type: "play"; cue: QueueCue }
  | { type: "freeze" }
  | { type: "unavailable"; cue: QueueCue };

type Options = {
  single: boolean;
  /** long recordings may play to their end */
  long?: boolean;
  /** Where the music starts and ends in a video. */
  cutOf?: (cue: Cue, video: string) => Cut;
  onEvent: (e: EngineEvent) => void;
  /** The queue is getting short. If this fails, it is asked again a little later. */
  onNeedMore: () => Promise<void>;
};

const PLAYER_VARS = {
  controls: 0,
  disablekb: 1,
  fs: 0,
  iv_load_policy: 3,
  playsinline: 1,
  rel: 0,
  autoplay: 0,
};

export class PlayerEngine {
  private decks: Partial<Record<DeckId, Deck>> = {};
  private cues: QueueCue[] = [];
  private failed = new Set<number>(); // uids
  private uid = 0; // the song that is playing
  private live: DeckId | null = null;
  private pending: { uid: number; fadeMs: number } | null = null;
  private fadeTimer?: ReturnType<typeof setInterval>;
  private fadeDone?: () => void;
  private tickTimer?: ReturnType<typeof setInterval>;
  private status: EngineStatus = "idle";
  private askedMoreAt = -1;
  private lastPos = -1;
  private lastMoved = 0;
  private listeners = new Set<(s: EngineSnapshot) => void>();
  private timeListeners = new Set<() => void>();
  private clock = NO_TIME;
  private snap: EngineSnapshot = IDLE_SNAPSHOT;
  private wakeLock: { release(): Promise<void> } | null = null;
  private destroyed = false;
  private limit = 100; // what the parents allow
  private fadeSec = FADE_SEC;
  private trip: { from: number; to: number } | null = null; // the last jump, until the song goes on from there
  private sought: { to: number; at: number } | null = null; // a jump the player hasn't confirmed yet
  private dim = 1; // sinks towards 0 while a child falls asleep
  private freezeDance = false;
  private danced = 0; // ms of dancing since the last stop
  private danceFor = between(DANCE_SEC) * 1000;
  private thaw?: ReturnType<typeof setTimeout>;
  private spare: HTMLElement | null = null; // where the second player will go

  private constructor(private opts: Options) {}

  static async create(elA: HTMLElement, elB: HTMLElement | null, opts: Options) {
    await loadYouTubeApi();
    const engine = new PlayerEngine(opts);
    engine.spare = opts.single ? null : elB;
    await engine.addDeck("A", elA);
    document.addEventListener("visibilitychange", engine.onVisibility);
    return engine;
  }

  private addDeck(id: DeckId, el: HTMLElement) {
    return new Promise<void>((resolve) => {
      const deck: Deck = { id, player: null as unknown as YTPlayer, state: "empty", uid: 0, src: 0, cut: [0, 0], retried: false, refused: 0, waited: false, goLive: false };
      deck.player = new window.YT!.Player(el, {
        width: "100%",
        height: "100%",
        host: "https://www.youtube-nocookie.com",
        playerVars: { ...PLAYER_VARS, origin: window.location.origin },
        events: {
          onReady: () => {
            if (this.destroyed) return deck.player.destroy();
            this.decks[id] = deck;
            resolve();
          },
          onStateChange: (e) => this.onState(deck, e.data),
          onError: (e) => this.onError(deck, e.data),
          onAutoplayBlocked: () => this.onBlocked(deck),
        },
      });
    });
  }

  /** The second player, for blending from song to song. It comes later, so that the first song starts sooner. */
  private addSecondDeck() {
    const el = this.spare;
    if (!el) return;
    this.spare = null;
    setTimeout(() => {
      if (!this.destroyed) void this.addDeck("B", el).then(() => !this.destroyed && this.preloadNext());
    }, SECOND_DECK_MS);
  }

  // ---------- public API ----------

  subscribe(fn: (s: EngineSnapshot) => void) {
    this.listeners.add(fn);
    fn(this.snap);
    return () => this.listeners.delete(fn);
  }

  get snapshot() {
    return this.snap;
  }

  subscribeTime(fn: () => void) {
    this.timeListeners.add(fn);
    return () => this.timeListeners.delete(fn);
  }

  get time() {
    return this.clock;
  }

  /** Replaces the queue and starts playing at `index`. Must be called from a click. */
  start(cues: QueueCue[], index = 0) {
    this.cues = cues.slice();
    this.failed.clear();
    clearTimeout(this.thaw);
    this.dim = 1;
    this.askedMoreAt = -1;
    this.pending = null;
    this.stopFade();
    for (const d of Object.values(this.decks)) {
      if (!d) continue;
      clearTimeout(d.loadTimer);
      d.player.pauseVideo();
      d.state = "empty";
    }
    this.live = null;
    this.uid = 0;
    this.requestWakeLock();
    this.startTick();
    this.load(this.decks.A!, this.cues[index].uid, true);
  }

  // ---------- changing the queue while it plays ----------

  append(cues: QueueCue[]) {
    this.setQueue([...this.cues, ...cues]);
  }

  /** Puts a song right after the current one, behind other wishes that are already waiting. */
  playNext(cue: QueueCue) {
    let at = this.index + 1;
    while (this.cues[at]?.asked) at++;
    this.setQueue(this.cues.toSpliced(at, 0, cue));
    if (this.status !== "ended") return;
    // the set was over: carry on with this one
    for (const d of Object.values(this.decks)) if (d) d.state = "empty";
    this.live = null;
    this.load(this.decks.A!, cue.uid, true);
  }

  remove(uid: number) {
    if (uid === this.uid) return;
    this.setQueue(this.cues.filter((c) => c.uid !== uid));
  }

  /** New songs from here on. What is playing and what somebody asked for stays. */
  replaceUpcoming(cues: QueueCue[]) {
    const kept = this.cues.slice(this.index + 1).filter((c) => c.asked);
    this.setQueue([...this.cues.slice(0, this.index + 1), ...kept, ...cues]);
  }

  private setQueue(cues: QueueCue[]) {
    this.cues = cues;
    if (this.pending && this.indexOf(this.pending.uid) < 0) this.pending = null;
    if (this.status !== "ended") this.preloadNext();
    this.emit();
  }

  togglePause() {
    const live = this.liveDeck();
    if (this.status === "blocked") {
      const d = Object.values(this.decks).find((x) => x?.goLive) ?? this.decks.A!;
      this.setStatus("loading");
      this.armLoadTimer(d);
      d.player.playVideo();
      return;
    }
    if (!live) return;
    if (this.status === "paused" || this.status === "frozen") {
      this.unfreeze();
      live.player.playVideo();
      this.setStatus("playing");
      this.requestWakeLock();
    } else if (this.status === "playing") {
      this.finishFadeNow();
      this.liveDeck()?.player.pauseVideo();
      this.setStatus("paused");
    }
  }

  skip() {
    this.wake();
    // a second tap while a song is still on its way means the one after that
    const coming = this.pending?.uid ?? Object.values(this.decks).find((d) => d.state === "loading" && d.goLive)?.uid;
    if (!coming) return this.next(this.quick);
    const n = this.nextPlayable(coming);
    if (n) this.jumpTo(n);
  }

  /** The same song once more, from the start. */
  again() {
    if (!this.live) return;
    this.wake();
    this.seek(0);
  }

  /** Goes to this second of the music. A paused song stays paused. */
  seek(sec: number) {
    this.finishFadeNow();
    const live = this.liveDeck();
    if (!live || live.state !== "live" || this.status === "ended") return;
    const { duration, position } = this.clock;
    const to = Math.max(0, duration ? Math.min(sec, duration - 0.5) : sec);
    // the song was about to end and isn't any more
    this.pending = null;
    this.sought = { to, at: Date.now() };
    this.trip = { from: this.trip?.from ?? position, to };
    live.player.seekTo(live.cut[0] + to, true);
    this.lastMoved = Date.now();
    this.emit();
    this.preloadNext();
  }

  /** The video that is playing and how far it is, counted from its very beginning. */
  get video() {
    const live = this.liveDeck();
    const id = live && this.cueOf(live.uid)?.youtube[live.src];
    return id ? { id, at: live.cut[0] + this.positionOf(live) } : null;
  }

  jumpTo(uid: number, fadeMs = this.quick) {
    if (this.indexOf(uid) < 0) return;
    this.wake();
    this.finishFadeNow();
    if (this.opts.single || !this.live || !this.decks.B) {
      this.load(this.decks.A!, uid, true);
      return;
    }
    const idle = this.idleDeck()!;
    if (idle.state === "ready" && idle.uid === uid) {
      this.crossfade(this.liveDeck()!, idle, fadeMs);
    } else {
      this.pending = { uid, fadeMs };
      this.load(idle, uid, false);
    }
  }

  /** The loudest the music may get, 0–100. No effect on iPhone and iPad. */
  setLimit(limit: number) {
    this.limit = limit;
    this.applyVolume();
  }

  /** For how many seconds two songs overlap, 0 = not at all. No effect on iPhone and iPad. */
  setFade(sec: number) {
    this.fadeSec = Math.max(0, sec);
  }

  /** 1 = normal, towards 0 = quieter. */
  setDim(dim: number) {
    this.dim = Math.max(0, Math.min(1, dim));
    this.applyVolume();
  }

  /** Stops the music now and then, for a few seconds. */
  setFreezeDance(on: boolean) {
    this.freezeDance = on;
    this.danced = 0;
    if (!on && this.status === "frozen") this.togglePause();
  }

  /** Fades out and ends the set. */
  finish(fadeMs = END_FADE_MS) {
    this.wake();
    this.finishFadeNow();
    this.endSet(fadeMs);
  }

  destroy() {
    this.destroyed = true;
    clearInterval(this.tickTimer);
    clearTimeout(this.thaw);
    this.stopFade();
    document.removeEventListener("visibilitychange", this.onVisibility);
    for (const d of Object.values(this.decks)) {
      if (!d) continue;
      clearTimeout(d.loadTimer);
      try {
        d.player.destroy();
      } catch {}
    }
    this.releaseWakeLock();
    this.listeners.clear();
    this.timeListeners.clear();
  }

  // ---------- volume and freeze dance ----------

  /** The volume a song plays at when nothing is fading. */
  private get full() {
    return Math.round(this.limit * this.dim);
  }

  private applyVolume() {
    if (!this.fadeTimer && this.status !== "loading") this.liveDeck()?.player.setVolume(this.full);
  }

  private freeze() {
    this.liveDeck()?.player.pauseVideo();
    this.setStatus("frozen");
    this.opts.onEvent({ type: "freeze" });
    this.thaw = setTimeout(() => this.status === "frozen" && this.togglePause(), between(FREEZE_SEC) * 1000);
  }

  private unfreeze() {
    clearTimeout(this.thaw);
    this.danced = 0;
    this.danceFor = between(DANCE_SEC) * 1000;
  }

  /** Makes sure the live song runs before something else happens to it. */
  private wake() {
    if (this.status !== "paused" && this.status !== "frozen") return;
    this.unfreeze();
    this.liveDeck()?.player.playVideo();
    this.status = "playing";
  }

  // ---------- loading ----------

  private load(deck: Deck, uid: number, goLive: boolean) {
    clearTimeout(deck.loadTimer);
    deck.uid = uid;
    deck.src = 0;
    deck.retried = false;
    deck.refused = 0;
    deck.waited = false;
    deck.goLive = goLive;
    deck.state = "loading";
    if (goLive) this.setStatus("loading");
    this.loadSource(deck);
  }

  private loadSource(deck: Deck) {
    const cue = this.cueOf(deck.uid);
    const videoId = cue?.youtube[deck.src];
    if (!cue || !videoId) return this.unavailable(deck);
    if (deck.goLive) {
      deck.player.unMute();
      deck.player.setVolume(0);
    } else {
      deck.player.mute();
    }
    deck.cut = this.opts.cutOf?.(cue, videoId) ?? [0, 0];
    deck.player.loadVideoById({ videoId, startSeconds: deck.cut[0] });
    this.armLoadTimer(deck);
  }

  private armLoadTimer(deck: Deck) {
    clearTimeout(deck.loadTimer);
    deck.loadTimer = setTimeout(() => this.onLoadTimeout(deck), deck.goLive ? SILENT_TIMEOUT_MS : deck.retried ? LOAD_TIMEOUT_MS : HANG_MS);
  }

  /** The browser refused to start sound without a fresh tap. Wait for one instead of trying song after song. */
  private onBlocked(deck: Deck) {
    if (this.destroyed || deck.state !== "loading" || !deck.goLive) return;
    clearTimeout(deck.loadTimer);
    this.setStatus("blocked");
  }

  private onLoadTimeout(deck: Deck) {
    if (deck.state !== "loading") return;
    if (!navigator.onLine) return this.loadSource(deck); // no network: wait, don't burn through the queue
    const hangs = !deck.goLive || deck.player.getPlayerState?.() === BUFFERING; // otherwise it may be an ad, or the browser wants a tap
    if (hangs && !deck.retried && !deck.waited) {
      deck.retried = true;
      this.loadSource(deck);
    } else if (deck.goLive && !deck.waited) {
      deck.waited = true;
      this.setStatus("blocked");
      deck.loadTimer = setTimeout(() => this.onLoadTimeout(deck), PATIENCE_MS);
    } else {
      deck.src++;
      deck.retried = false;
      this.loadSource(deck);
    }
  }

  private onError(deck: Deck, code: number) {
    if (this.destroyed) return;
    if (deck.state === "live") {
      // a live video broke mid-song: move on
      this.next(0);
      return;
    }
    if (deck.state !== "loading") return;
    clearTimeout(deck.loadTimer);
    deck.retried = false;
    const sources = this.cueOf(deck.uid)?.youtube.length ?? 0;
    if (GONE.includes(code) || deck.refused >= REFUSALS) {
      deck.src++; // this video won't play here; try the next source
      return this.loadSource(deck);
    }
    deck.refused++;
    deck.loadTimer = setTimeout(() => {
      if (deck.state !== "loading") return;
      deck.src = (deck.src + 1) % Math.max(1, sources);
      this.loadSource(deck);
    }, ASK_AGAIN_MS * (1 + deck.refused / 5));
  }

  private unavailable(deck: Deck) {
    clearTimeout(deck.loadTimer);
    const cue = this.cueOf(deck.uid);
    if (cue) this.opts.onEvent({ type: "unavailable", cue });
    this.failed.add(deck.uid);
    const next = this.nextPlayable(deck.uid);
    deck.state = "empty";
    if (!next) {
      if (!this.liveDeck()) this.endSet();
      return;
    }
    if (this.pending && this.pending.uid === deck.uid) this.pending.uid = next;
    this.load(deck, next, deck.goLive);
  }

  private onState(deck: Deck, state: number) {
    if (this.destroyed) return;
    if (state === PLAYING && deck.state === "loading") {
      const planned = this.cueOf(deck.uid);
      if (!planned) return this.unavailable(deck); // it was taken off the list while it loaded
      // the queue may have changed while this deck was loading: ignore news about the previous video
      const video = deck.player.getVideoData?.().video_id;
      if (video && video !== planned.youtube[deck.src]) return;
      clearTimeout(deck.loadTimer);
      if (deck.goLive) this.goLive(deck);
      else {
        // preloaded: hold it at the start
        deck.player.pauseVideo();
        deck.player.seekTo(deck.cut[0], true);
        deck.state = "ready";
        if (this.pending && this.pending.uid === deck.uid && this.liveDeck()) {
          const { fadeMs } = this.pending;
          this.pending = null;
          this.crossfade(this.liveDeck()!, deck, fadeMs);
        }
      }
    } else if (deck.state !== "live" || deck.id !== this.live || this.fadeTimer) {
      return;
    } else if (state === ENDED) {
      this.next(0);
    } else if (state === PAUSED && this.status === "playing") {
      this.setStatus("paused"); // somebody tapped the video itself
    } else if (state === PLAYING && (this.status === "paused" || this.status === "frozen")) {
      this.unfreeze();
      this.setStatus("playing");
    }
  }

  private goLive(deck: Deck) {
    const prev = this.liveDeck();
    if (prev && prev !== deck) {
      prev.player.pauseVideo();
      prev.state = "empty";
    }
    deck.goLive = false;
    deck.state = "live";
    deck.player.unMute();
    deck.player.setVolume(this.full);
    this.live = deck.id;
    this.uid = deck.uid;
    this.sought = null;
    this.trip = null;
    this.setStatus("playing");
    this.opts.onEvent({ type: "play", cue: this.cueOf(this.uid)! });
    this.addSecondDeck();
    this.preloadNext();
  }

  private preloadNext() {
    if (this.opts.single || this.liveDeck()?.state !== "live") return;
    const idle = this.idleDeck();
    // busy with a switch already; this runs again once it is done
    if (!idle || this.fadeTimer || this.pending || idle.goLive) return;
    const n = this.nextPlayable(this.uid);
    if (!n || (idle.uid === n && (idle.state === "ready" || idle.state === "loading"))) return;
    this.load(idle, n, false);
  }

  // ---------- transitions ----------

  private next(fadeMs: number) {
    this.finishFadeNow();
    const n = this.nextPlayable(this.uid);
    if (!n) return this.endSet();
    if (this.opts.single || !this.live || !this.decks.B) {
      this.load(this.decks.A!, n, true);
      return;
    }
    const idle = this.idleDeck()!;
    if (idle.state === "ready" && idle.uid === n) {
      this.crossfade(this.liveDeck()!, idle, fadeMs);
    } else {
      // next song isn't buffered yet: keep the current one going until it is
      this.pending = { uid: n, fadeMs: Math.min(fadeMs, LATE_FADE_MS) };
      if (!(idle.state === "loading" && idle.uid === n)) this.load(idle, n, false);
      if (fadeMs === 0) {
        // the live video ended or broke: hand over without waiting for a fade
        this.pending = null;
        if (idle.state === "loading" && idle.uid === n) {
          idle.goLive = true; // already on its way, start audibly as soon as it plays
          this.armLoadTimer(idle);
          this.setStatus("loading");
        } else this.load(idle, n, true);
      }
    }
  }

  private crossfade(from: Deck, to: Deck, fadeMs: number) {
    this.stopFade();
    to.player.setVolume(0);
    to.player.unMute();
    to.player.playVideo();
    to.state = "live";
    from.state = "live";
    this.live = to.id;
    this.uid = to.uid;
    this.sought = null;
    this.trip = null;
    this.setStatus("playing");
    this.opts.onEvent({ type: "play", cue: this.cueOf(this.uid)! });

    const start = performance.now(); // browsers slow timers down in the background, so the clock counts, not the steps
    const done = () => {
      clearInterval(this.fadeTimer);
      this.fadeTimer = undefined;
      this.fadeDone = undefined;
      to.player.setVolume(this.full);
      from.player.pauseVideo();
      from.player.mute();
      from.state = "empty";
      this.emit();
      this.preloadNext();
    };
    this.fadeDone = done;
    this.fadeTimer = setInterval(() => {
      const p = Math.min(1, (performance.now() - start) / Math.max(1, fadeMs));
      to.player.setVolume(Math.round(this.full * Math.sin((p * Math.PI) / 2)));
      from.player.setVolume(Math.round(this.full * Math.cos((p * Math.PI) / 2)));
      if (p >= 1) done();
    }, FADE_STEP_MS);
    this.emit();
  }

  private finishFadeNow() {
    this.fadeDone?.();
  }

  private stopFade() {
    clearInterval(this.fadeTimer);
    this.fadeTimer = undefined;
    this.fadeDone = undefined;
  }

  private endSet(fadeMs = END_FADE_MS) {
    const live = this.liveDeck();
    if (!live) return this.setStatus("ended");
    const steps = fadeMs / FADE_STEP_MS;
    let k = 0;
    this.stopFade();
    this.fadeTimer = setInterval(() => {
      k++;
      live.player.setVolume(Math.round(this.full * (1 - k / steps)));
      if (k >= steps) {
        this.stopFade();
        live.player.pauseVideo();
        this.setStatus("ended");
        this.releaseWakeLock();
      }
    }, FADE_STEP_MS);
  }

  // ---------- clock ----------

  private startTick() {
    clearInterval(this.tickTimer);
    this.tickTimer = setInterval(() => this.tick(), TICK_MS);
  }

  private tick() {
    const live = this.liveDeck();
    if (!live || live.state !== "live" || this.status !== "playing") return this.emit();
    const pos = this.positionOf(live);
    const length = this.lengthOf(live);
    if (!this.fadeTimer) {
      // small fingers may have tapped the video and muted it
      if (live.player.isMuted()) live.player.unMute();
      if (live.player.getVolume() !== this.full) live.player.setVolume(this.full);
      const lead = this.opts.single ? 0 : Math.min(this.fadeSec, length * FADE_PART);
      const now = Date.now();
      if (pos !== this.lastPos) {
        this.lastPos = pos;
        this.lastMoved = now;
        if (this.trip && Math.abs(pos - this.trip.to) > 0.1) this.trip = null;
      }
      if (length > 0 && pos >= length - lead) this.next(this.opts.single ? 0 : Math.max(HARD_CUT_MS, lead * 1000));
      else if (this.trip && now - this.lastMoved > BACK_MS) {
        // the old place is still loaded, so the song goes on at once
        const { from } = this.trip;
        this.seek(from);
        this.trip = null;
      } else if (navigator.onLine && now - this.lastMoved > (live.player.getPlayerState?.() === UNSTARTED ? AD_MS : STALL_MS)) {
        this.lastMoved = now;
        this.next(this.opts.single ? 0 : this.quick); // stuck buffering
      }
      this.danced += TICK_MS;
      if (this.freezeDance && this.danced >= this.danceFor && pos > 4 && pos < length - 10 && !this.cueOf(this.uid)?.stops) return this.freeze();
    }
    const left = this.cues.length - 1 - this.index;
    if (left <= ASK_FOR_MORE_AT && this.askedMoreAt !== this.cues.length) {
      this.askedMoreAt = this.cues.length;
      this.opts.onNeedMore().catch(() => setTimeout(() => (this.askedMoreAt = -1), RETRY_MORE_MS));
    }
    this.emit();
  }

  /** Seconds of music in the video, 0 while it isn't known. It ends where the cut says, or just before the video does. */
  private lengthOf(deck: Deck) {
    const dur = deck.player.getDuration?.() || 0;
    if (dur <= 0) return 0;
    const [from, to] = deck.cut;
    const length = Math.max(1, (to > from + CUT_MIN_SEC && to < dur ? to : dur - 1.5) - from);
    return !this.opts.long && length > LONG_SEC ? LONG_PLAYS_SEC : length;
  }

  /** How far the song is, in seconds since the music started. */
  private positionOf(deck: Deck) {
    const position = Math.max(0, (deck.player.getCurrentTime?.() || 0) - deck.cut[0]);
    if (!this.sought) return position;
    if (Math.abs(position - this.sought.to) > 2 && Date.now() - this.sought.at < SEEK_MS) return this.sought.to;
    this.sought = null;
    return position;
  }

  /** How long the change takes when somebody skips. */
  private get quick() {
    return this.fadeSec ? QUICK_FADE_MS : HARD_CUT_MS;
  }

  // ---------- helpers ----------

  private liveDeck() {
    return this.live ? this.decks[this.live] : undefined;
  }

  private idleDeck() {
    if (this.opts.single) return undefined;
    return this.live === "A" ? this.decks.B : this.decks.A;
  }

  private get index() {
    return this.uid ? this.indexOf(this.uid) : -1;
  }

  private indexOf(uid: number) {
    return this.cues.findIndex((c) => c.uid === uid);
  }

  private cueOf(uid: number) {
    return this.cues.find((c) => c.uid === uid);
  }

  private heldCue(id: DeckId) {
    const d = this.decks[id];
    return d && d.state !== "empty" ? this.indexOf(d.uid) : -1;
  }

  /** uid of the next song after `uid` that hasn't failed, 0 if there is none */
  private nextPlayable(uid: number) {
    const at = this.indexOf(uid);
    return this.cues.slice((at < 0 ? this.index : at) + 1).find((c) => !this.failed.has(c.uid))?.uid ?? 0;
  }

  private setStatus(s: EngineStatus) {
    this.status = s;
    this.lastMoved = Date.now();
    this.emit();
  }

  private emit() {
    const live = this.liveDeck();
    const duration = live ? this.lengthOf(live) : 0;
    const position = live ? Math.min(this.positionOf(live), duration || Number.POSITIVE_INFINITY) : 0;
    const was = this.clock;
    const waiting = this.status === "playing" && !this.fadeTimer && live?.state === "live" && Date.now() - this.lastMoved > WAIT_MS;
    if (duration !== was.duration || waiting !== was.waiting || Math.abs(position - was.position) >= TIME_STEP_SEC) {
      this.clock = { position, duration, waiting };
      for (const fn of this.timeListeners) fn();
    }
    const old = this.snap;
    const next: EngineSnapshot = {
      status: this.status,
      index: this.index,
      liveDeck: this.live,
      fading: !!this.fadeTimer,
      deckCue: { A: this.heldCue("A"), B: this.heldCue("B") },
      queue: this.cues,
    };
    // this runs five times a second: only pass on what is news, or the whole screen is worked out again each time
    if (
      next.status === old.status && next.index === old.index && next.liveDeck === old.liveDeck && next.fading === old.fading &&
      next.queue === old.queue && next.deckCue.A === old.deckCue.A && next.deckCue.B === old.deckCue.B
    )
      return;
    this.snap = next;
    for (const fn of this.listeners) fn(next);
  }

  private onVisibility = () => {
    if (document.visibilityState === "visible" && this.status === "playing") this.requestWakeLock();
  };

  private async requestWakeLock() {
    try {
      const nav = navigator as Navigator & { wakeLock?: { request(type: "screen"): Promise<{ release(): Promise<void> }> } };
      if (nav.wakeLock && !this.wakeLock) {
        this.wakeLock = await nav.wakeLock.request("screen");
        (this.wakeLock as unknown as EventTarget).addEventListener?.("release", () => (this.wakeLock = null));
      }
    } catch {
      // not supported or not allowed (e.g. battery saver); music still plays
    }
  }

  private releaseWakeLock() {
    this.wakeLock?.release().catch(() => {});
    this.wakeLock = null;
  }
}
