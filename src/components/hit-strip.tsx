"use client";

import { useSyncExternalStore } from "react";
import type { Dict } from "@/i18n";
import { fmt, fmtViews } from "@/i18n/format";
import type { ArtName } from "@/lib/art";
import { never, settings } from "@/lib/local";
import { artOf, LANGS, momentOf, type Lang, type SongMoment } from "@/lib/moments";
import { Art } from "./art";
import { LiquidButton } from "./glass/liquid-button";
import { Icon } from "./icon";

export type Hit = { id: string; title: string; moment: SongMoment; art?: ArtName; views: number; pop: number };
const SHOWN = 10;

/** The most watched songs, side by side, with their place. */
export function HitStrip({ dict, lang, hits, busy, onPlay }: { dict: Dict; lang: Lang; hits: Record<Lang, Hit[]>; busy: boolean; onPlay: (id?: string) => void }) {
  const t = dict.home;
  const { langs } = useSyncExternalStore(settings.subscribe, settings.get, settings.server);
  const banned = useSyncExternalStore(never.subscribe, never.get, never.server);
  const on = langs ?? [lang];
  // the same order as in hits() in catalog.ts
  const list = LANGS.filter((l) => on.includes(l))
    .flatMap((l) => hits[l])
    .sort((a, b) => b.pop - a.pop || b.views - a.views)
    .slice(0, SHOWN);
  return (
    <section className="moments top" data-busy={busy}>
      <header>
        <div>
          <h2>{t.sections.top}</h2>
          <p>{t.topHint}</p>
        </div>
        <LiquidButton data-moment="hits" aria-label={fmt(dict.search.play, { title: t.sections.top })} onClick={() => onPlay()}>
          <Icon name="play" />
          {t.topAll}
        </LiquidButton>
      </header>
      <ol className="strip">
        {list.map((h, i) =>
          banned.some((b) => b.id === h.id) ? null : (
            <li key={h.id}>
              <button type="button" className="hit" aria-label={fmt(dict.search.play, { title: h.title })} style={{ "--c": momentOf(h.moment).color } as React.CSSProperties} onClick={() => onPlay(h.id)}>
                <b className="hit-place">{i + 1}</b>
                <Art name={artOf(h)} lazy />
                <span className="hit-title">{h.title}</span>
                <span className="hit-views">{fmtViews(lang, h.views)}</span>
              </button>
            </li>
          ),
        )}
      </ol>
    </section>
  );
}
