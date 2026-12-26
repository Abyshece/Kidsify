"use client";

import { useEffect, useRef, useState } from "react";
import type { Dict } from "@/i18n";
import { hearts, never, recent, settings } from "@/lib/local";
import { lookStore } from "@/lib/look-store";
import { isMoment, momentOf, type Lang, type MomentKey } from "@/lib/moments";
import { enqueue, loadYouTubeApi, type QueueCue } from "@/lib/player-engine";
import type { SetResult } from "@/lib/set-builder";
import type { Hit } from "./hit-strip";
import { Home } from "./home";
import { Player } from "./player";
import { StartSheet } from "./start-sheet";

export type SongSet = { id: number; moment: MomentKey; cues: QueueCue[]; seed?: number; offset: number };

const EARLY_MS = 5000;

const shuffle = <T,>(list: T[]) => list.map((x) => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

/** Songs for a moment. The hearts of this device never leave it. */
export async function fetchSet(moment: MomentKey, page: Lang, more: { first?: string; exclude?: string[]; seed?: number; offset?: number } = {}): Promise<Pick<SetResult, "cues" | "offset"> & { seed?: number }> {
  if (moment === "fav") return { cues: shuffle(hearts.get()), offset: 0 };
  const { langs, age } = settings.get();
  const r = await fetch("/api/set", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...more, wish: { moment, langs: langs ?? [page], age }, never: never.get().map((b) => b.id), exclude: more.exclude ?? recent.get() }),
  });
  if (!r.ok) throw new Error(`set_failed_${r.status}`);
  return r.json();
}

export function KidsApp({ dict, lang, hits, about }: { dict: Dict; lang: Lang; hits: Record<Lang, Hit[]>; about: string }) {
  const [set, setSet] = useState<SongSet | null>(null);
  const [busy, setBusy] = useState<MomentKey | null>(null);
  const [error, setError] = useState(false);
  /** what to play once a parent has said yes to YouTube */
  const [asking, setAsking] = useState<{ moment: MomentKey; first?: string } | null>(null);
  const ids = useRef(0);

  useEffect(() => {
    lookStore.set(set ? momentOf(set.moment).look : "day");
    document.documentElement.dataset.playing = String(!!set);
    return () => {
      lookStore.set("day");
      document.documentElement.dataset.playing = "false";
    };
  }, [set]);

  // A finger that touches a picture is about to tap it: ask for the songs already, that saves a moment.
  const early = useRef<{ moment: MomentKey; at: number; set: ReturnType<typeof fetchSet> } | null>(null);
  const prepare = (moment: MomentKey) => {
    if (!settings.get().consent || moment === "fav") return;
    const set = fetchSet(moment, lang);
    set.catch(() => {}); // the tap asks again and shows the error
    early.current = { moment, at: Date.now(), set };
  };

  const play = async (moment: MomentKey, first?: string) => {
    if (!settings.get().consent) return setAsking({ moment, first });
    setBusy(moment);
    setError(false);
    loadYouTubeApi().catch(() => {}); // at the same time as the songs; the player says what is wrong
    const ready = early.current;
    early.current = null;
    try {
      const next = await (ready && !first && ready.moment === moment && Date.now() - ready.at < EARLY_MS ? ready.set : fetchSet(moment, lang, { first }));
      setSet({ id: ++ids.current, moment, cues: next.cues.map((c) => enqueue(c)), seed: next.seed, offset: next.offset });
      window.scrollTo({ top: 0 });
    } catch {
      setError(true);
    } finally {
      setBusy(null);
    }
  };

  // The song lists link here: /de?m=sleep plays songs for falling asleep, &song=… starts with that one.
  const handled = useRef("");
  useEffect(() => {
    const query = window.location.search;
    const params = new URLSearchParams(query);
    const m = params.get("m");
    if (!isMoment(m) || handled.current === query) return;
    const id = requestAnimationFrame(() => {
      handled.current = query;
      void play(m, params.get("song") ?? undefined);
    });
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the page is opened
  }, []);

  return (
    <>
      {set ? (
        <Player
          key={set.id}
          dict={dict}
          lang={lang}
          set={set}
          onMoment={(m) => void play(m)}
          onHome={() => {
            setSet(null);
            window.scrollTo({ top: 0 });
          }}
        />
      ) : (
        <Home dict={dict} lang={lang} hits={hits} about={about} busy={busy} error={error} onTouch={prepare} onPlay={(m, song) => void play(m, song)} />
      )}
      {asking && (
        <StartSheet
          dict={dict}
          lang={lang}
          onClose={() => setAsking(null)}
          onYes={() => {
            setAsking(null);
            void play(asking.moment, asking.first);
          }}
        />
      )}
    </>
  );
}
