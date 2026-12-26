"use client";

import { useState, useSyncExternalStore } from "react";
import type { Dict } from "@/i18n";
import { hearts } from "@/lib/local";
import { inSeason, momentAt, momentOf, MOMENTS, SECTIONS, type Lang, type Moment, type MomentKey } from "@/lib/moments";
import { Art } from "./art";
import { LiquidButton } from "./glass/liquid-button";
import { HitStrip, type Hit } from "./hit-strip";
import { Icon } from "./icon";
import { SearchSheet } from "./search-sheet";
import { DressableBear, Wardrobe } from "./wardrobe";

/** The time in steps of five minutes; null while the page comes from the server. */
const STEP = 5 * 60_000;
const clock = {
  subscribe(fn: () => void) {
    const id = setInterval(fn, 30_000);
    return () => clearInterval(id);
  },
  get: () => Math.floor(Date.now() / STEP) * STEP,
};
export function useNow() {
  const t = useSyncExternalStore(clock.subscribe, clock.get, () => 0);
  return t ? new Date(t) : null;
}

/** One moment, as a big picture. Children who can't read find it by shape and place. */
export function MomentTile({ dict, moment, busy, onTouch, onPlay }: { dict: Dict; moment: Moment; busy?: boolean; onTouch?: (m: MomentKey) => void; onPlay: (m: MomentKey) => void }) {
  return (
    <button type="button" className="moment" data-moment={moment.key} data-busy={busy} style={{ "--c": moment.color } as React.CSSProperties} onPointerDown={(e) => !e.button && onTouch?.(moment.key)} onClick={() => onPlay(moment.key)}>
      <span>
        <Art name={moment.art} />
      </span>
      {dict.moments[moment.key]}
    </button>
  );
}

export function Home({ dict, lang, hits, about, busy, error, onTouch, onPlay }: {
  dict: Dict;
  lang: Lang;
  hits: Record<Lang, Hit[]>;
  about: string;
  busy: MomentKey | null;
  error: boolean;
  /** a finger has landed on a picture */
  onTouch: (m: MomentKey) => void;
  onPlay: (m: MomentKey, song?: string) => void;
}) {
  const t = dict.home;
  const now = useNow();
  const loved = useSyncExternalStore(hearts.subscribe, hearts.get, hearts.server);
  const [sheet, setSheet] = useState<"search" | "noHearts" | "wardrobe" | null>(null);

  const hour = now?.getHours() ?? 12;
  const suggested = now ? momentAt(now) : "classics";
  const season = now ? MOMENTS.find((m) => inSeason(m, now)) : undefined;
  const hello = !now ? t.hello : hour >= 5 && hour < 11 ? t.morning : hour >= 18 || hour < 5 ? t.evening : t.hello;

  const pick = (m: MomentKey) => {
    if (m === "fav" && !loved.length) return setSheet("noHearts");
    setSheet(null);
    onPlay(m);
  };

  return (
    <div className="home">
      <div className="hero">
        <DressableBear dict={dict} mood={suggested === "sleep" ? "sleep" : "happy"} onOpen={() => setSheet("wardrobe")} />
        <div className="hero-talk">
          <p className="hero-hello">{hello}</p>
          <h1 className="display">{t.question}</h1>
        </div>
        <div className="hero-buttons">
          <LiquidButton look="tint" className="hero-go" onPointerDown={() => onTouch(suggested)} onClick={() => pick(suggested)}>
            <Art name={momentOf(suggested).art} />
            {dict.moments[suggested]}
          </LiquidButton>
          {season && (
            <LiquidButton onClick={() => pick(season.key)}>
              <Art name={season.art} />
              {dict.moments[season.key]}
            </LiquidButton>
          )}
        </div>
      </div>
      <p role="status" className="home-note" data-on={error || sheet === "noHearts"}>
        {error ? t.error : sheet === "noHearts" ? t.noHearts : ""}
      </p>

      {SECTIONS.map((s) => s.key === "top" ? (
        <HitStrip key={s.key} dict={dict} lang={lang} hits={hits} busy={busy === "hits"} onPlay={(song) => onPlay("hits", song)} />
      ) : (
        <section key={s.key} className="moments">
          <header>
            <h2>{t.sections[s.key]}</h2>
            {s.key === "day" && (
              <LiquidButton aria-haspopup="dialog" onClick={() => setSheet("search")}>
                <Icon name="magnifying-glass" />
                {dict.search.short}
              </LiquidButton>
            )}
          </header>
          <div className="moments-grid">
            {(now && s.key === "feast" ? [...s.moments].sort((a, b) => Number(inSeason(b, now)) - Number(inSeason(a, now))) : s.moments).map((m) => (
              <MomentTile key={m.key} dict={dict} moment={m} busy={busy === m.key} onTouch={onTouch} onPlay={pick} />
            ))}
          </div>
        </section>
      ))}
      <p className="home-about">{about}</p>

      {sheet === "wardrobe" && <Wardrobe dict={dict} onClose={() => setSheet(null)} />}
      {sheet === "search" && (
        <SearchSheet
          dict={dict}
          onClose={() => setSheet(null)}
          onPick={(c) => {
            setSheet(null);
            onPlay(c.moment ?? "surprise", c.id);
          }}
        />
      )}
    </div>
  );
}
