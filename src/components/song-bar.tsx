"use client";

import { useCallback, useState, useSyncExternalStore, type PointerEvent } from "react";
import type { Dict } from "@/i18n";
import type { ArtName } from "@/lib/art";
import { fmt } from "@/i18n/format";
import { change, FADES } from "@/lib/local";
import { fmtTime } from "@/lib/moments";
import { NO_TIME, type PlayerEngine } from "@/lib/player-engine";
import { Art } from "./art";
import { LiquidButton } from "./glass/liquid-button";
import { Icon } from "./icon";

const STEPS: Record<string, number> = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 15, PageDown: -15 };

/**
 * How far the song is, and the way to another place in it: the picture of the song can be pulled along.
 * The only thing on the screen that follows the song from second to second.
 */
export function SongBar({ dict, engine, art, disabled, fade }: { dict: Dict; engine: PlayerEngine | null; art: ArtName; disabled: boolean; /** null: not possible here */ fade: number | null }) {
  const subscribe = useCallback((fn: () => void) => engine?.subscribeTime(fn) ?? (() => {}), [engine]);
  const { position, duration, waiting } = useSyncExternalStore(subscribe, () => engine?.time ?? NO_TIME, () => NO_TIME);
  const [held, setHeld] = useState<number | null>(null); // where a finger holds it, 0 to 1
  const off = disabled || !duration;
  const part = !duration ? 0 : (held ?? Math.min(1, position / duration));
  const at = part * duration;

  const read = (e: PointerEvent<HTMLElement>) => {
    const run = e.currentTarget.querySelector(".seek-run")!.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - run.left) / run.width));
  };
  return (
    <div className="song-bar" data-off={off}>
      <div
        role="slider"
        tabIndex={off ? -1 : 0}
        aria-label={dict.player.position}
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(at)}
        aria-valuetext={fmtTime(at)}
        aria-disabled={off}
        className="seek"
        data-held={held !== null}
        onPointerDown={(e) => {
          if (off || e.button) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          setHeld(read(e));
        }}
        onPointerMove={(e) => held !== null && setHeld(read(e))}
        onPointerUp={(e) => {
          if (held === null) return;
          engine?.seek(read(e) * duration);
          setHeld(null);
        }}
        // the finger wanted to scroll the page
        onPointerCancel={() => setHeld(null)}
        onKeyDown={(e) => {
          const to = e.key === "Home" ? 0 : e.key === "End" ? duration : STEPS[e.key] ? at + STEPS[e.key] : null;
          if (to === null || off) return;
          e.preventDefault();
          engine?.seek(to);
        }}
      >
        <div className="seek-track">
          {/* here the next song comes in */}
          {!!fade && duration > 0 && <em style={{ width: `${Math.min(25, (fade / duration) * 100)}%` }} />}
          <i style={{ transform: `translateX(${(part - 1) * 100}%)` }} />
        </div>
        <div className="seek-run">
          <div style={{ transform: `translateX(${part * 100}%)` }}>
            <span className="seek-thumb" data-wait={waiting && held === null}>
              <Art key={art} name={art} />
            </span>
            {held !== null && <b className="seek-tip">{fmtTime(at)}</b>}
          </div>
        </div>
      </div>
      <div className="seek-times">
        <span aria-hidden="true">{duration ? fmtTime(at) : ""}</span>
        {fade !== null && (
          <LiquidButton
            look="flat"
            className="fade-button"
            disabled={disabled}
            aria-label={`${dict.fade.label}: ${fade ? fmt(dict.fade.sec, { n: fade }) : dict.fade.off}`}
            data-on={fade > 0}
            onClick={() => change({ fade: FADES[(FADES.findIndex((n) => n === fade) + 1) % FADES.length] })}
          >
            <Icon name="intersect" />
            {dict.fade.short}
            <b>{fade ? fmt(dict.fade.sec, { n: fade }) : dict.fade.off}</b>
          </LiquidButton>
        )}
        <span aria-hidden="true">{duration ? fmtTime(duration) : ""}</span>
      </div>
    </div>
  );
}
