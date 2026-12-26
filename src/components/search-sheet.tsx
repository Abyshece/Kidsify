"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { Dict } from "@/i18n";
import { fmt } from "@/i18n/format";
import { never } from "@/lib/local";
import { momentOf } from "@/lib/moments";
import type { Cue } from "@/lib/set-builder";
import { Art } from "./art";
import { Sheet } from "./glass/sheet";
import { Icon } from "./icon";

/** Looks through our own songs only, so children who can write may use it too. */
export function SearchSheet({ dict, beside, onClose, onPick }: { dict: Dict; beside?: boolean; onClose: () => void; onPick: (cue: Cue) => void }) {
  const t = dict.search;
  const [text, setText] = useState("");
  const [found, setFound] = useState<{ q: string; songs: Cue[] }>({ q: "", songs: [] });
  const banned = useSyncExternalStore(never.subscribe, never.get, never.server);
  const q = text.trim();

  useEffect(() => {
    if (!q) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const r = await fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: stop.signal });
        setFound({ q, songs: r.ok ? (await r.json()).songs : [] });
      } catch {
        if (!stop.signal.aborted) setFound({ q, songs: [] });
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [q]);

  const songs = q ? found.songs.filter((s) => !banned.some((b) => b.id === s.id)) : [];
  return (
    <Sheet title={t.title} close={dict.player.close} onClose={onClose} beside={beside}>
      <input type="search" data-start autoComplete="off" enterKeyHint="search" aria-label={t.label} placeholder={t.label} className="field" value={text} onChange={(e) => setText(e.target.value)} />
      <ul className="rows mt-3">
        {songs.map((s) => (
          <li key={s.id}>
            <button type="button" className="row" aria-label={fmt(t.play, { title: s.title })} onClick={() => onPick(s)}>
              {s.moment && <Art name={momentOf(s.moment).art} className="row-art" />}
              <span className="row-text">
                <b>{s.title}</b>
                <span>{s.artist}</span>
              </span>
              <Icon name="play" className="text-xl text-a-deep" />
            </button>
          </li>
        ))}
      </ul>
      <p role="status" className="mt-3 text-mute">
        {q && found.q === q && !songs.length ? t.none : ""}
      </p>
    </Sheet>
  );
}
