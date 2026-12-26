"use client";

import { useEffect, useId, useRef, useSyncExternalStore } from "react";
import type { ArtName } from "@/lib/art";
import { onCheer } from "@/lib/cheer";
import { outfit, type Outfit } from "@/lib/local";
import { Art } from "./art";

export type Mood = "happy" | "dance" | "sleep" | "freeze" | "brush";

/** light, middle and dark of the fur, inside of the ears */
export const FUR: Record<Outfit["fur"], [string, string, string, string]> = {
  honey: ["#ffc98d", "#f7a55f", "#df7a3c", "#ffd6bd"],
  choco: ["#c08c69", "#95603f", "#6b3f28", "#e0b397"],
  snow: ["#ffffff", "#e8eef8", "#b4c2da", "#ffd3dc"],
  rose: ["#ffcfe2", "#ff9cc1", "#e2689b", "#ffe6ee"],
  lilac: ["#dccbff", "#b096f7", "#7f5fd0", "#eee4ff"],
  sky: ["#bde5ff", "#7cc3f8", "#4391d8", "#dff2ff"],
  mint: ["#c6f3d6", "#86daa8", "#48a976", "#e2faeb"],
};

const JUMP: Keyframe[] = [{ transform: "none" }, { transform: "scale(1.08, 0.88)", offset: 0.2 }, { transform: "translateY(-16%) scale(0.96, 1.06)", offset: 0.55 }, { transform: "none" }];

/** The bear jumps and something flies up beside it. */
function jump(root: HTMLElement, art: ArtName) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  root.querySelector(".bear")!.animate(JUMP, { duration: 420, easing: "ease-out" });
  if (root.querySelectorAll(".mascot-fly").length > 7) return;
  const img = new Image();
  img.src = `/art/${art}.webp`;
  img.alt = "";
  img.className = "mascot-fly";
  img.style.left = `${10 + Math.random() * 60}%`;
  root.append(img);
  const x = (Math.random() - 0.5) * 120;
  img.animate(
    [
      { transform: "translate(0, 0) scale(0.3)", opacity: 0 },
      { transform: `translate(${x * 0.4}%, -60%) scale(1)`, opacity: 1, offset: 0.25 },
      { transform: `translate(${x}%, -210%) scale(0.9) rotate(${x / 3}deg)`, opacity: 0 },
    ],
    { duration: 1100, easing: "ease-out" },
  ).onfinish = () => img.remove();
}

/**
 * The Kidsify bear. It dances when the music plays, stands still when it stops and sleeps at night.
 * Everything that moves is a picture of its own: the graphics chip only shifts them, nothing is drawn again.
 */
export function Mascot({ mood = "happy", holds, className = "" }: { mood?: Mood; holds?: ArtName; className?: string }) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const wear = useSyncExternalStore(outfit.subscribe, outfit.get, outfit.server);
  const asleep = mood === "sleep";
  const stiff = mood === "freeze";
  useEffect(() => (asleep || stiff ? undefined : onCheer((art) => root.current && jump(root.current, art))), [asleep, stiff]);

  const [light, middle, dark, ear] = FUR[wear.fur] ?? FUR.honey;
  const fill = (name: string) => `url(#${id}${name})`;
  const fur = fill("fur");
  const part = (name: string, body: React.ReactNode) => (
    <svg viewBox="0 0 240 262" className={`bear-part ${name}`}>
      {body}
    </svg>
  );
  return (
    <div ref={root} className={`mascot ${className}`} data-mood={mood} aria-hidden="true">
      <svg className="bear-colours" width="0" height="0">
        <defs>
          <radialGradient id={`${id}fur`} cx="0.38" cy="0.26" r="0.85">
            <stop offset="0" stopColor={light} />
            <stop offset="0.55" stopColor={middle} />
            <stop offset="1" stopColor={dark} />
          </radialGradient>
          <radialGradient id={`${id}cream`} cx="0.45" cy="0.3" r="0.8">
            <stop offset="0" stopColor="#fffaf0" />
            <stop offset="1" stopColor="#ffe0b8" />
          </radialGradient>
          <linearGradient id={`${id}red`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ff8a7c" />
            <stop offset="1" stopColor="#ee4338" />
          </linearGradient>
          <linearGradient id={`${id}cap`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8f9bff" />
            <stop offset="1" stopColor="#5661d8" />
          </linearGradient>
        </defs>
      </svg>
      <div className="bear">
        <div className="bear-all">
          {part("bear-arm-l", <rect x="51" y="163" width="34" height="78" rx="17" fill={fur} transform="rotate(30 68 180)" />)}
          {part("bear-arm-r", <rect x="155" y="163" width="34" height="78" rx="17" fill={fur} transform="rotate(-30 172 180)" />)}
          {part(
            "bear-body",
            <>
              <ellipse cx="86" cy="243" rx="27" ry="16" fill={fur} />
              <ellipse cx="154" cy="243" rx="27" ry="16" fill={fur} />
              <ellipse cx="120" cy="198" rx="67" ry="54" fill={fur} />
              <ellipse cx="120" cy="207" rx="42" ry="37" fill={fill("cream")} />
            </>,
          )}
          <div className="bear-head">
            {part(
              "bear-face",
              <>
                <circle cx="55" cy="50" r="27" fill={fur} />
                <circle cx="185" cy="50" r="27" fill={fur} />
                <circle cx="55" cy="51" r="14" fill={ear} />
                <circle cx="185" cy="51" r="14" fill={ear} />
                <ellipse cx="120" cy="101" rx="87" ry="76" fill={fur} />
                <ellipse cx="60" cy="121" rx="15" ry="10" fill="#ff7f6e" fillOpacity="0.5" />
                <ellipse cx="180" cy="121" rx="15" ry="10" fill="#ff7f6e" fillOpacity="0.5" />
                <ellipse cx="120" cy="126" rx="36" ry="28" fill={fill("cream")} />
                <ellipse cx="120" cy="112" rx="13" ry="9.5" fill="#4a2a1c" />
                <ellipse cx="116" cy="109" rx="4.5" ry="2.6" fill="#fff" fillOpacity="0.55" />
                {stiff ? (
                  <ellipse cx="120" cy="137" rx="8" ry="9" fill="#a3382b" />
                ) : asleep ? (
                  <ellipse cx="120" cy="136" rx="6" ry="5" fill="#a3382b" />
                ) : (
                  <>
                    <path d="M102 128Q120 156 138 128Z" fill="#a3382b" stroke="#4a2a1c" strokeWidth="3.5" strokeLinejoin="round" />
                    <path d="M111 138Q120 148 129 138Q120 132 111 138Z" fill="#ff8a7c" />
                  </>
                )}
                {asleep ? (
                  <>
                    <g fill="none" stroke="#4a2a1c" strokeWidth="5.5" strokeLinecap="round">
                      <path d="M72 96Q84 107 96 96" />
                      <path d="M144 96Q156 107 168 96" />
                    </g>
                    <path d="M48 58C70 6 142 2 186 34C214 54 220 92 212 120C204 92 192 72 176 62C140 46 84 44 48 58Z" fill={fill("cap")} />
                    <rect x="38" y="42" width="156" height="23" rx="11.5" fill="#fff" transform="rotate(3 116 54)" />
                    <circle cx="212" cy="124" r="13" fill="#fff" />
                  </>
                ) : (
                  <>
                    <path d="M33 104C30 34 74 13 120 13S210 34 207 104" fill="none" stroke={fill("red")} strokeWidth="13" strokeLinecap="round" />
                    <rect x="15" y="82" width="32" height="54" rx="16" fill={fill("red")} />
                    <rect x="193" y="82" width="32" height="54" rx="16" fill={fill("red")} />
                    <rect x="21" y="90" width="8" height="26" rx="4" fill="#fff" fillOpacity="0.45" />
                    <rect x="199" y="90" width="8" height="26" rx="4" fill="#fff" fillOpacity="0.45" />
                  </>
                )}
              </>,
            )}
            {!asleep &&
              part(
                "bear-eyes",
                <>
                  <ellipse cx="84" cy="93" rx={stiff ? 13 : 10.5} ry={stiff ? 14 : 12.5} fill="#3a2016" />
                  <ellipse cx="156" cy="93" rx={stiff ? 13 : 10.5} ry={stiff ? 14 : 12.5} fill="#3a2016" />
                  <circle cx="88" cy="88" r="4" fill="#fff" />
                  <circle cx="160" cy="88" r="4" fill="#fff" />
                </>,
              )}
            {!asleep && wear.specs && <Art name={wear.specs} className="bear-specs" />}
            {!asleep && wear.hat && <Art name={wear.hat} className={`bear-hat bear-hat-${wear.hat}`} />}
          </div>
        </div>
      </div>
      {holds && <Art name={holds} className="mascot-prop" />}
      {asleep && (
        <span className="mascot-zzz">
          <i>z</i>
          <i>z</i>
          <i>z</i>
        </span>
      )}
    </div>
  );
}
