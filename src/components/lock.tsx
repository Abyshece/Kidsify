"use client";

import { useEffect, useRef, useState } from "react";
import type { Dict } from "@/i18n";
import { LiquidButton } from "./glass/liquid-button";
import { Icon } from "./icon";

const HOLD_MS = 2000;

/** The child lock: one tap locks all buttons, holding it for two seconds opens them again. */
export function Lock({ dict, locked, onChange }: { dict: Dict; locked: boolean; onChange: (locked: boolean) => void }) {
  const t = dict.lock;
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const justOpened = useRef(false);
  const stop = () => {
    clearTimeout(timer.current);
    setHolding(false);
  };
  const hold = () => {
    if (!locked || holding) return;
    setHolding(true);
    timer.current = setTimeout(() => {
      justOpened.current = true;
      setHolding(false);
      onChange(false);
    }, HOLD_MS);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <LiquidButton
      className="lock"
      data-locked={locked}
      data-holding={holding}
      aria-label={locked ? t.open : t.close}
      onPointerDown={hold}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => (e.key === " " || e.key === "Enter") && !e.repeat && hold()}
      onKeyUp={stop}
      onClick={() => {
        if (justOpened.current) justOpened.current = false; // the end of the long press isn't a new tap
        else if (!locked) onChange(true);
      }}
    >
      <Icon name={locked ? "lock-simple" : "lock-simple-open"} />
      {locked && <span>{t.hold}</span>}
    </LiquidButton>
  );
}
