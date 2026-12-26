"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Dict } from "@/i18n";
import type { ArtName } from "@/lib/art";
import { cheer } from "@/lib/cheer";
import { stickers } from "@/lib/local";
import { INSTRUMENTS, play, type Instrument } from "@/lib/sounds";
import { Art } from "./art";
import { LiquidButton } from "./glass/liquid-button";
import { Icon } from "./icon";

/** Eight instruments to play along with. They sound the moment a finger lands, several at once too. */
export function Band({ dict }: { dict: Dict }) {
  const hit = (what: Instrument, el: HTMLElement) => {
    play(what);
    cheer("note");
    el.animate([{ transform: "scale(0.86)" }, { transform: "scale(1.08)", offset: 0.4 }, { transform: "none" }], { duration: 260, easing: "ease-out" });
  };
  return (
    <div className="band" role="group" aria-label={dict.corner.band}>
      {INSTRUMENTS.map((what) => (
        <button
          key={what}
          type="button"
          data-instrument={what}
          aria-label={dict.corner.instruments[what]}
          onPointerDown={(e) => {
            if (e.button) return;
            e.currentTarget.releasePointerCapture?.(e.pointerId);
            hit(what, e.currentTarget);
          }}
          // from the keyboard; a finger has made its sound already
          onClick={(e) => e.detail === 0 && hit(what, e.currentTarget)}
          onContextMenu={(e) => e.preventDefault()}
        >
          <Art name={what} />
        </button>
      ))}
    </div>
  );
}

const INKS = ["#ff4d4d", "#ff9f1c", "#ffd60a", "#34c759", "#2f9bff", "#8b5cf6", "#ff6fb5", "#7a4a2b", "#1d2350"] as const;
const RAINBOW = "rainbow";
const STAMPS: ArtName[] = ["star", "heart", "butterfly", "duck"];
const WIDTH = 960;
const HEIGHT = 640;
const PEN = 22;
const STAMP = 150;

/** A sheet of paper. Stickers that were won can be stamped on it. The picture never leaves this page. */
export function Drawing({ dict }: { dict: Dict }) {
  const t = dict.corner;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [tool, setTool] = useState<string>(RAINBOW);
  const won = useSyncExternalStore(stickers.subscribe, stickers.get, stickers.server);
  const stamps = [...new Set<ArtName>([...won.toReversed(), ...STAMPS])];
  const latest = useRef(tool);
  useEffect(() => {
    latest.current = tool;
  }, [tool]);

  useEffect(() => {
    const el = canvas.current!;
    const g = el.getContext("2d", { desynchronized: true })!;
    g.lineCap = g.lineJoin = "round";
    const lines = new Map<number, [number, number]>(); // every finger draws a line of its own
    let hue = 0;
    const at = (e: PointerEvent): [number, number] => {
      const r = el.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * WIDTH, ((e.clientY - r.top) / r.height) * HEIGHT];
    };
    const line = ([x0, y0]: [number, number], [x, y]: [number, number]) => {
      const ink = latest.current;
      if (ink === RAINBOW) hue += Math.hypot(x - x0, y - y0) / 3;
      g.strokeStyle = ink === RAINBOW ? `hsl(${hue % 360} 92% 58%)` : ink;
      g.lineWidth = PEN;
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x, y);
      g.stroke();
    };
    const down = (e: PointerEvent) => {
      if (e.button) return;
      const p = at(e);
      if (!latest.current.startsWith("#") && latest.current !== RAINBOW) {
        const img = new Image();
        img.onload = () => g.drawImage(img, p[0] - STAMP / 2, p[1] - STAMP / 2, STAMP, STAMP);
        img.src = `/art/${latest.current}.webp`;
        return;
      }
      el.setPointerCapture(e.pointerId);
      lines.set(e.pointerId, p);
      line(p, [p[0] + 0.1, p[1]]); // a tap makes a dot
    };
    const move = (e: PointerEvent) => {
      let from = lines.get(e.pointerId);
      if (!from) return;
      for (const step of e.getCoalescedEvents?.() ?? [e]) {
        const to = at(step);
        line(from, to);
        from = to;
      }
      lines.set(e.pointerId, from);
    };
    const up = (e: PointerEvent) => lines.delete(e.pointerId);
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
  }, []);

  return (
    <div className="drawing">
      <div className="paper">
        <canvas ref={canvas} width={WIDTH} height={HEIGHT} role="img" aria-label={t.paper} />
        <LiquidButton look="flat" round className="paper-clear" aria-label={t.clear} onClick={() => canvas.current!.getContext("2d")!.clearRect(0, 0, WIDTH, HEIGHT)}>
          <Icon name="trash" />
        </LiquidButton>
      </div>
      <div className="inks" role="group" aria-label={t.inks}>
        <button type="button" className="ink-rainbow" aria-label={t.rainbow} aria-pressed={tool === RAINBOW} onClick={() => setTool(RAINBOW)} />
        {INKS.map((c, i) => (
          <button key={c} type="button" aria-label={t.colours[i]} aria-pressed={tool === c} style={{ background: c }} onClick={() => setTool(c)} />
        ))}
        {stamps.map((s) => (
          <button key={s} type="button" className="ink-stamp" aria-label={t.stamp} aria-pressed={tool === s} onClick={() => setTool(s)}>
            <Art name={s} />
          </button>
        ))}
      </div>
    </div>
  );
}
