"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Dict } from "@/i18n";
import { fmt, fmtViews } from "@/i18n/format";
import type { ArtName } from "@/lib/art";
import { ban, corner, hearts, notePlayed, settings, toggleHeart, type Corner } from "@/lib/local";
import { watchSpeed } from "@/lib/lite";
import { artOf, fmtTime, momentAt, momentOf, type Lang, type MomentKey } from "@/lib/moments";
import { nowStore } from "@/lib/now-store";
import { enqueue, IDLE_SNAPSHOT, isIOS, NO_TIME, PlayerEngine, type DeckId, type EngineEvent, type QueueCue } from "@/lib/player-engine";
import type { Cue } from "@/lib/set-builder";
import { winSticker } from "@/lib/stickers";
import { fetchSet, type SongSet } from "./app";
import { Art } from "./art";
import { LiquidButton } from "./glass/liquid-button";
import { LiquidTabs } from "./glass/liquid-tabs";
import { MomentTile } from "./home";
import { Icon } from "./icon";
import { Lock } from "./lock";
import { Band, Drawing } from "./playground";
import { SearchSheet } from "./search-sheet";
import { Stage } from "./stage";
import { NewSticker } from "./sticker-book";

/** Falling asleep: for this long the music sinks before it stops, and the screen goes dark this soon after a touch. */
const SINK_SEC = 10 * 60;
const SINK_TO = 0.3;
const DARK_AFTER_MS = 15_000;
const TEETH_SEC = 120;
const STOPS_FOR_STICKER = 5;
const CORNERS = [["songs", "note"], ["band", "drum"], ["draw", "palette"]] as const satisfies [Corner, ArtName][];

/** What suits after a moment is over. */
function after(moment: MomentKey): MomentKey[] {
  const now = momentAt(new Date());
  return [now === "teeth" ? "sleep" : now, "party", "feel", "surprise"].filter((m, i, all): m is MomentKey => m !== moment && all.indexOf(m) === i).slice(0, 3);
}

/** The only thing that follows the song from second to second. */
function Progress({ engine, label }: { engine: PlayerEngine | null; label: string }) {
  const subscribe = useCallback((fn: () => void) => engine?.subscribeTime(fn) ?? (() => {}), [engine]);
  const { position, duration } = useSyncExternalStore(subscribe, () => engine?.time ?? NO_TIME, () => NO_TIME);
  const part = duration ? Math.min(1, position / duration) : 0;
  return (
    <div className="progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(part * 100)} aria-valuetext={fmtTime(position)}>
      <i style={{ transform: `translateX(${(part - 1) * 100}%)` }} />
    </div>
  );
}

export function Player({ dict, lang, set, onMoment, onHome }: { dict: Dict; lang: Lang; set: SongSet; onMoment: (m: MomentKey) => void; onHome: () => void }) {
  const p = dict.player;
  const moment = momentOf(set.moment);
  const { activity } = moment;
  const mountA = useRef<HTMLDivElement>(null);
  const mountB = useRef<HTMLDivElement>(null);
  const [engine, setEngine] = useState<PlayerEngine | null>(null);
  const [creating, setCreating] = useState(false);
  const [single, setSingle] = useState(false);
  const [message, setMessage] = useState("");
  const [searching, setSearching] = useState(false);
  const [locked, setLocked] = useState(false);
  const [freezing, setFreezing] = useState(set.moment === "freeze");
  const [turn, setTurn] = useState(0); // next "dance like a …"
  const [spent, setSpent] = useState(0); // seconds of music since the clock started
  const [dark, setDark] = useState(false);
  const messageTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const mounted = useRef(false);
  const more = useRef({ seed: set.seed, offset: set.offset });
  const [won, setWon] = useState<ArtName | null>(null); // the sticker of this set
  const stops = useRef(0);
  const s = useSyncExternalStore(settings.subscribe, settings.get, settings.server);
  const loved = useSyncExternalStore(hearts.subscribe, hearts.get, hearts.server);
  // falling asleep and brushing teeth need no toys
  const toys = activity !== "sleep" && activity !== "teeth";
  const wanted = useSyncExternalStore(corner.subscribe, corner.get, corner.server);
  const open: Corner = toys ? wanted : "songs";

  const subscribe = useCallback((fn: () => void) => engine?.subscribe(fn) ?? (() => {}), [engine]);
  const snap = useSyncExternalStore(subscribe, () => engine?.snapshot ?? IDLE_SNAPSHOT, () => IDLE_SNAPSHOT);
  const queue: readonly QueueCue[] = snap.queue.length ? snap.queue : set.cues;
  const started = snap.index >= 0;
  const busy = creating || snap.status === "loading";
  const sounding = snap.status === "playing";
  const over = snap.status === "ended";

  const say = useCallback((text: string) => {
    setMessage(text);
    clearTimeout(messageTimer.current);
    messageTimer.current = setTimeout(() => setMessage(""), 6000);
  }, []);

  /** One sticker for each time, however often the button is pressed. */
  const rewarded = useRef(false);
  const reward = useCallback(() => {
    if (rewarded.current) return;
    rewarded.current = true;
    setWon(winSticker());
  }, []);

  // Next.js keeps this page alive when you navigate away, so forget the destroyed engine:
  // coming back and pressing Play then creates a new one.
  useEffect(() => {
    if (!engine) return;
    return () => {
      engine.destroy();
      setEngine(null);
    };
  }, [engine]);

  // ---------- starting ----------

  const latest = useRef<readonly QueueCue[]>(queue);
  useEffect(() => {
    latest.current = queue;
  });

  const topUp = async (e: PlayerEngine) => {
    const queued = latest.current.map((c) => c.id);
    const next = await fetchSet(set.moment, lang, { ...more.current, exclude: queued });
    more.current = { seed: next.seed, offset: next.offset };
    e.append(next.cues.map((c) => enqueue(c)));
  };

  const onEvent = (e: EngineEvent) => {
    if (e.type === "play") {
      notePlayed(e.cue.id);
      setTurn((n) => n + 1);
    } else if (e.type === "freeze") {
      setTurn((n) => n + 1);
      if (++stops.current === STOPS_FOR_STICKER) reward();
    }
    else say(fmt(p.broken, { title: e.cue.title }));
  };

  const boot = async () => {
    setCreating(true);
    const ios = isIOS();
    setSingle(ios);
    // YouTube replaces the element it gets, so hand it a throwaway child React doesn't track
    const slot = (host: HTMLDivElement | null) => {
      if (!host) return null;
      host.replaceChildren();
      return host.appendChild(document.createElement("div"));
    };
    try {
      let made: PlayerEngine | null = null;
      const e = await PlayerEngine.create(slot(mountA.current)!, ios ? null : slot(mountB.current), {
        single: ios,
        long: activity === "sleep",
        onEvent,
        onNeedMore: () => (made ? topUp(made) : Promise.reject(new Error("not ready"))),
      });
      made = e;
      if (!mounted.current) return e.destroy();
      e.setLimit(settings.get().volume);
      e.setFreezeDance(freezing);
      setEngine(e);
      if (!ios) e.start(set.cues); // iOS only allows sound from a fresh tap on Play
    } catch {
      say(p.blocked);
    } finally {
      setCreating(false);
    }
  };

  const onPlay = () => {
    if (creating) return;
    if (!engine) return void boot();
    if (over) setSpent(0);
    if (snap.status === "idle" || over) engine.start([...queue], over ? Math.max(0, snap.index) : 0);
    else engine.togglePause();
  };

  // The tap on a picture was the wish for music, so go on without another one.
  const first = useRef(true);
  useEffect(() => {
    mounted.current = true;
    if (first.current) {
      first.current = false;
      queueMicrotask(() => void boot());
    }
    return () => {
      mounted.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the set opens
  }, []);

  // ---------- volume, clocks, dark screen ----------

  useEffect(() => engine?.setLimit(s.volume), [engine, s.volume]);
  useEffect(() => engine?.setFreezeDance(freezing), [engine, freezing]);

  const total = activity === "sleep" ? s.sleepMin * 60 : activity === "teeth" ? TEETH_SEC : activity === "tidy" ? s.tidyMin * 60 : 0;
  const left = total ? Math.max(0, total - spent) : null;
  useEffect(() => {
    if (!sounding || !total) return;
    const id = setInterval(() => setSpent((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [sounding, total]);
  useEffect(() => {
    if (!engine || left === null || !sounding) return;
    if (left === 0) {
      engine.finish(activity === "sleep" ? 10_000 : 3000);
      if (activity !== "sleep") reward();
    }
    else if (activity === "sleep") {
      const sink = Math.min(SINK_SEC, total / 2);
      engine.setDim(left < sink ? SINK_TO + (1 - SINK_TO) * (left / sink) : 1);
    }
  }, [engine, left, sounding, total, activity, reward]);
  const setClock = (by: Partial<typeof s>) => {
    settings.set({ ...s, ...by });
    setSpent(0);
  };

  // While somebody falls asleep everything but the video fades away until the next touch.
  const night = activity === "sleep" && (sounding || over);
  useEffect(() => {
    if (!night) return;
    let id: ReturnType<typeof setTimeout>;
    const wake = () => {
      setDark(false);
      clearTimeout(id);
      id = setTimeout(() => setDark(true), DARK_AFTER_MS);
    };
    wake();
    const events = ["pointerdown", "pointermove", "keydown"] as const;
    for (const e of events) window.addEventListener(e, wake);
    return () => {
      clearTimeout(id);
      setDark(false);
      for (const e of events) window.removeEventListener(e, wake);
    };
  }, [night]);
  useEffect(() => {
    const root = document.documentElement.dataset;
    root.dark = String(dark);
    root.locked = String(locked);
    return () => {
      root.dark = root.locked = "false";
    };
  }, [dark, locked]);

  // the first seconds of music show whether the device keeps up with the glass
  useEffect(() => {
    if (!sounding) return;
    let stop = () => {};
    const id = setTimeout(() => (stop = watchSpeed()), 2500); // not while the second player is loading
    return () => {
      clearTimeout(id);
      stop();
    };
  }, [sounding]);

  // ---------- keys ----------

  const keys = useRef<(key: string) => boolean>(() => false);
  useEffect(() => {
    keys.current = (key) => {
      if (locked) return false;
      if (key === " ") onPlay();
      else if (key === "ArrowRight" && started) engine?.skip();
      else if (key === "ArrowLeft" && started) engine?.again();
      else return false;
      return true;
    };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || document.querySelector("dialog[open]") || el.closest("input, textarea, [role=radio], [role=slider]")) return;
      if (e.key === " " && el.closest("button, a")) return; // space presses the focused button
      if (keys.current(e.key)) e.preventDefault();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // ---------- what is on ----------

  // What the live deck holds. Before the first song plays that is the one being loaded; before that, the planned one.
  const liveDeck: DeckId = snap.liveDeck ?? "A";
  const active = snap.deckCue.A >= 0 || snap.deckCue.B >= 0;
  const nowIndex = active ? Math.max(0, snap.deckCue[liveDeck]) : 0;
  const now = queue[nowIndex] as QueueCue | undefined;
  const upcoming = queue.slice(nowIndex + 1, nowIndex + 9) as QueueCue[];
  const heart = !!now && loved.some((c) => c.id === now.id);

  // the parents' area in the page header works on this song
  const nowId = now?.id;
  useEffect(() => {
    if (!engine || !now) return nowStore.set(null);
    nowStore.set({
      cue: now,
      addNext: (cue: Cue) => {
        engine.playNext(enqueue(cue, true));
        say(fmt(p.added, { title: cue.title }));
      },
      ban: () => {
        ban(now);
        engine.skip();
        for (const c of engine.snapshot.queue.filter((c) => c.id === now.id)) engine.remove(c.uid);
      },
    });
    return () => nowStore.set(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- follows the song, not every tick
  }, [engine, nowId]);

  const needsTap = snap.status === "blocked" || (!!engine && snap.status === "idle");

  return (
    <div className="player" data-index={snap.index} data-status={snap.status} data-activity={activity} data-corner={open}>
      <div className="player-top">
        <LiquidButton className="player-home" aria-label={p.home} disabled={locked} onClick={onHome}>
          <Icon name="house" />
          <span>{p.home}</span>
        </LiquidButton>
        <p className="player-moment">
          <Art name={moment.art} />
          {dict.moments[moment.key]}
        </p>
        <Lock dict={dict} locked={locked} onChange={setLocked} />
      </div>

      {/* 200 x 200 px is the smallest player YouTube allows, and nothing may cover it. */}
      <div className="tiles">
        <div className="tile" data-deck="A" data-live={liveDeck === "A"}>
          <Icon name="music-notes" className="tile-icon" />
          <div ref={mountA} className="absolute inset-0" />
        </div>
        {!single && (
          <div className="tile" data-deck="B" data-live={liveDeck === "B"}>
            <div ref={mountB} className="absolute inset-0" />
          </div>
        )}
      </div>

      <Stage
        dict={dict}
        moment={moment}
        status={snap.status}
        turn={turn}
        left={left}
        total={total}
        locked={locked}
        settings={s}
        onClock={setClock}
        freezing={freezing}
        onFreezing={setFreezing}
        onPotty={won ? null : reward}
      />

      <div className="now">
        {over && total > 0 ? (
          <h1 className="display">{dict.done[activity as keyof typeof dict.done] ?? dict.done.other}</h1>
        ) : (
          now && (
            <>
              {now.place && <p className="now-place">{fmt(p.place, { n: now.place })}</p>}
              <h1 data-now className="display" data-long={now.title.length > 22}>
                {now.title}
              </h1>
              <p className="now-artist">
                <span>{now.artist}</span>
                {!!now.views && <span className="now-views">{fmtViews(lang, now.views)}</span>}
              </p>
              <Progress engine={engine} label={p.position} />
            </>
          )
        )}
        {won && <NewSticker dict={dict} art={won} />}
        <p role="status" className="now-note">
          {needsTap ? p.needsTap : message}
        </p>
        {over && activity !== "sleep" && (
          <div className="after">
            {after(set.moment).map((m) => (
              <MomentTile key={m} dict={dict} moment={momentOf(m)} onPlay={onMoment} />
            ))}
          </div>
        )}
      </div>

      <section className="queue" aria-label={p.upNext} inert={locked}>
        <header>
          {toys ? (
            <LiquidTabs flat className="corner-tabs" label={dict.corner.label} options={CORNERS.map(([value, art]) => ({ value, art, label: dict.corner[value] }))} value={open} onChange={corner.set} />
          ) : (
            <h2>{p.upNext}</h2>
          )}
          <LiquidButton round look="flat" aria-label={dict.search.title} aria-haspopup="dialog" onClick={() => setSearching(true)}>
            <Icon name="magnifying-glass" />
          </LiquidButton>
        </header>
        {open === "band" && <Band dict={dict} />}
        {/* it stays, or the picture would be gone after a look at the songs */}
        {toys && (
          <div hidden={open !== "draw"}>
            <Drawing dict={dict} />
          </div>
        )}
        <ul className="rows upnext" hidden={open !== "songs"}>
          {upcoming.map((c) => (
            <li key={c.uid}>
              <button type="button" className="row" aria-label={fmt(dict.search.play, { title: c.title })} disabled={!started} onClick={() => engine?.jumpTo(c.uid)}>
                {c.place && <span className="row-place">{c.place}</span>}
                <Art name={artOf(c)} className="row-art" lazy />
                <span className="row-text">
                  <b>{c.title}</b>
                  <span>{c.artist}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <div className="dock">
        <LiquidButton round className="dock-heart" aria-label={p.heart} aria-pressed={heart} disabled={locked || !now} onClick={() => now && toggleHeart(now)}>
          <Icon name={heart ? "heart" : "heart-straight"} />
        </LiquidButton>
        <LiquidButton round aria-label={p.again} disabled={locked || !started || over} onClick={() => engine?.again()}>
          <Icon name="arrow-counter-clockwise" />
        </LiquidButton>
        <LiquidButton
          look="tint"
          round
          className="dock-play"
          aria-label={busy ? p.loading : sounding ? p.pause : p.play}
          disabled={locked || busy}
          data-busy={busy}
          data-pulse={needsTap}
          onClick={onPlay}
        >
          <Icon name={sounding ? "pause" : "play"} />
        </LiquidButton>
        <LiquidButton round aria-label={p.skip} disabled={locked || !started || over} onClick={() => engine?.skip()}>
          <Icon name="skip-forward" />
        </LiquidButton>
      </div>

      {searching && (
        <SearchSheet
          dict={dict}
          beside
          onClose={() => setSearching(false)}
          onPick={(cue) => {
            setSearching(false);
            engine?.playNext(enqueue(cue, true));
            say(fmt(p.added, { title: cue.title }));
          }}
        />
      )}
    </div>
  );
}
