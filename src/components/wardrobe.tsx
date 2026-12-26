"use client";

import { useSyncExternalStore } from "react";
import type { Dict } from "@/i18n";
import { cheer } from "@/lib/cheer";
import { FURS, HATS, outfit, SPECS, type Outfit } from "@/lib/local";
import { Art } from "./art";
import { Sheet } from "./glass/sheet";
import { Icon } from "./icon";
import { FUR, Mascot } from "./mascot";

/** Dress the bear: colours, hats and glasses. It looks like this everywhere from then on. */
export function Wardrobe({ dict, onClose }: { dict: Dict; onClose: () => void }) {
  const t = dict.wardrobe;
  const wear = useSyncExternalStore(outfit.subscribe, outfit.get, outfit.server);
  const put = (by: Partial<Outfit>) => {
    outfit.set({ ...wear, ...by });
    cheer("sparkles");
  };
  return (
    <Sheet title={t.title} close={dict.player.close} onClose={onClose}>
      <Mascot className="wardrobe-bear" />
      <div className="swatches" role="group" aria-label={t.fur}>
        {FURS.map((f) => (
          <button key={f} type="button" aria-label={t.furs[f]} aria-pressed={wear.fur === f} style={{ background: `radial-gradient(circle at 35% 28%, ${FUR[f][0]}, ${FUR[f][1]} 55%, ${FUR[f][2]})` }} onClick={() => put({ fur: f })} />
        ))}
      </div>
      <div className="things" role="group" aria-label={t.hats}>
        {HATS.map((h) => (
          <button key={h} type="button" aria-label={t.hat[h]} aria-pressed={wear.hat === h} onClick={() => put({ hat: wear.hat === h ? null : h })}>
            <Art name={h} />
          </button>
        ))}
        {SPECS.map((g) => (
          <button key={g} type="button" aria-label={t.spec[g]} aria-pressed={wear.specs === g} onClick={() => put({ specs: wear.specs === g ? null : g })}>
            <Art name={g} />
          </button>
        ))}
      </div>
    </Sheet>
  );
}

/** The bear on the start screen. A tap opens its wardrobe. */
export function DressableBear({ dict, mood, onOpen }: { dict: Dict; mood: "happy" | "sleep"; onOpen: () => void }) {
  return (
    <button type="button" className="hero-bear bear-tap" aria-label={dict.wardrobe.title} aria-haspopup="dialog" onClick={onOpen}>
      <Mascot mood={mood} />
      <span className="hero-badge">
        <Icon name="t-shirt" />
      </span>
    </button>
  );
}
