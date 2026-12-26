"use client";

import { useState, useSyncExternalStore } from "react";
import type { Dict } from "@/i18n";
import { fmt } from "@/i18n/format";
import type { ArtName } from "@/lib/art";
import { stickers } from "@/lib/local";
import { play } from "@/lib/sounds";
import { STICKERS } from "@/lib/stickers";
import { Art } from "./art";
import { LiquidButton } from "./glass/liquid-button";
import { Sheet } from "./glass/sheet";

const useStickers = () => useSyncExternalStore(stickers.subscribe, stickers.get, stickers.server);

/** The star at the top: how many stickers there are, and the way to the book. */
export function StickerButton({ dict }: { dict: Dict }) {
  const have = useStickers();
  const [open, setOpen] = useState(false);
  return (
    <>
      <LiquidButton className="sticker-button" aria-label={fmt(dict.stickers.open, { n: have.length })} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Art name="star" />
        <span>{have.length}</span>
      </LiquidButton>
      {open && (
        <Sheet title={dict.stickers.title} close={dict.player.close} onClose={() => setOpen(false)}>
          <p className="text-mute">{dict.stickers.how}</p>
          <ul className="stickers">
            {STICKERS.map((s, i) => {
              const n = have.filter((h) => h === s).length;
              return (
                <li key={s} data-have={n > 0}>
                  {n > 0 ? (
                    <button
                      type="button"
                      aria-label={`${dict.stickers.one} ${i + 1}`}
                      onClick={(e) => {
                        play("bell", i);
                        e.currentTarget.animate([{ transform: "none" }, { transform: "scale(1.35) rotate(-10deg)" }, { transform: "none" }], { duration: 420, easing: "ease-out" });
                      }}
                    >
                      <Art name={s} />
                    </button>
                  ) : (
                    <Art name={s} />
                  )}
                  {n > 1 && <b>{n}</b>}
                </li>
              );
            })}
          </ul>
        </Sheet>
      )}
    </>
  );
}

/** A sticker that was just won. */
export function NewSticker({ dict, art }: { dict: Dict; art: ArtName }) {
  return (
    <div className="new-sticker" role="status">
      <Art name={art} />
      <p>{dict.stickers.won}</p>
    </div>
  );
}
