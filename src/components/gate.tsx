"use client";

import { useState } from "react";
import type { Dict } from "@/i18n";
import { LiquidButton } from "./glass/liquid-button";
import { Sheet } from "./glass/sheet";
import { Icon } from "./icon";

const digit = (from: number, to: number) => from + Math.floor(Math.random() * (to - from + 1));
const task = () => ({ a: digit(3, 9), b: digit(6, 9) });

/** Keeps small children out: a multiplication before the parents' area, the way Apple and Google ask for it in apps for children. */
export function Gate({ dict, beside, onClose, onPass }: { dict: Dict; beside?: boolean; onClose: () => void; onPass: () => void }) {
  const t = dict.gate;
  const [q, setQ] = useState(task);
  const [text, setText] = useState("");
  const [wrong, setWrong] = useState(false);
  const type = (d: string) => {
    const next = (text + d).slice(0, 2);
    setWrong(false);
    if (next.length < String(q.a * q.b).length) return setText(next);
    if (Number(next) === q.a * q.b) return onPass();
    setText("");
    setWrong(true);
    setQ(task());
  };
  return (
    <Sheet title={t.title} close={dict.player.close} onClose={onClose} beside={beside}>
      <div
        className="gate"
        onKeyDown={(e) => {
          if (/^\d$/.test(e.key)) type(e.key);
          else if (e.key === "Backspace") setText(text.slice(0, -1));
        }}
      >
        <p className="text-mute">{t.text}</p>
        <p className="gate-task" data-gate={`${q.a}x${q.b}`}>
          {q.a} × {q.b} = <output aria-label={t.answer}>{text || "?"}</output>
        </p>
        <div className="gate-keys">
          {[..."123456789"].map((d) => (
            <LiquidButton key={d} look="flat" data-start={d === "1" || undefined} onClick={() => type(d)}>
              {d}
            </LiquidButton>
          ))}
          <span />
          <LiquidButton look="flat" onClick={() => type("0")}>
            0
          </LiquidButton>
          <LiquidButton look="flat" aria-label={t.delete} onClick={() => setText(text.slice(0, -1))}>
            <Icon name="backspace" />
          </LiquidButton>
        </div>
        <p role="status" className="mt-3 text-center font-semibold">
          {wrong ? t.wrong : ""}
        </p>
      </div>
    </Sheet>
  );
}
