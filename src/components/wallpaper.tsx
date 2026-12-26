"use client";

import { useEffect, useId, useRef, useSyncExternalStore } from "react";
import { setWallpaper } from "@/lib/glass/lens";
import { lookStore } from "@/lib/look-store";
import { isNight, LOOKS, type Look, type Scene } from "@/lib/looks";

// where things float, in percent of the window; the size is a factor
const SPOTS = [[7, 13, 1], [24, 7, 0.6], [41, 17, 0.8], [63, 6, 0.7], [77, 23, 1], [93, 34, 0.7], [12, 41, 0.7], [30, 33, 1], [55, 38, 0.6], [86, 52, 0.9], [4, 63, 0.8], [47, 56, 0.9], [69, 63, 0.7], [20, 58, 0.55]] as const;
const CONFETTI = ["#ff5a9e", "#ffc23d", "#4aa8ff", "#5cc46a", "#9b7bff"];
const HEART = "M0 6C-9 -1 -7 -9 -2.6 -9 -1 -9 0 -7.6 0 -6.6 0 -7.6 1 -9 2.6 -9 7 -9 9 -1 0 6Z";
const STAR = "M0 -8L2 -2.4 8 -2.2 3.2 1.4 5 7 0 3.6 -5 7 -3.2 1.4 -8 -2.2 -2 -2.4Z";
const BAT = "M0 2C-2 -2 -5 -1 -6 -4 -9 -3 -13 -3 -16 0 -12 0 -11 3 -10 5 -8 3 -5 4 -3 7 -2 5 2 5 3 7 5 4 8 3 10 5 11 3 12 0 16 0 13 -3 9 -3 6 -4 5 -1 2 -2 0 2Z";

/** One thing in the air. The nested <svg> puts it at a percentage without any CSS. */
function Thing({ scene, i, x, y, size, look }: { scene: Scene; i: number; x: number; y: number; size: number; look: Look }) {
  const at = (body: React.ReactNode, scale: number) => (
    <svg x={`${x}%`} y={`${y}%`} overflow="visible">
      <g transform={`scale(${scale * size}) rotate(${(i * 47) % 50 - 25})`}>{body}</g>
    </svg>
  );
  switch (scene) {
    case "clouds":
      return i % 2 ? null : (
        <svg x={`${x}%`} y={`${y}%`} overflow="visible">
          <g transform={`scale(${size * 1.25})`} fill="#ffffff" fillOpacity="0.82">
            <rect x="-62" y="-6" width="124" height="34" rx="17" />
            <circle cx="-22" cy="-8" r="25" />
            <circle cx="16" cy="-15" r="32" />
          </g>
        </svg>
      );
    case "bubbles":
      return at(
        <>
          <circle r="24" fill="#ffffff" fillOpacity="0.36" stroke="#ffffff" strokeWidth="2.5" strokeOpacity="0.9" />
          <path d="M-13 -8A16 16 0 0 1 -3 -16" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
        </>,
        1.2,
      );
    case "confetti":
      return at(i % 3 ? <rect x="-6" y="-11" width="12" height="22" rx="5" fill={CONFETTI[i % 5]} fillOpacity="0.75" /> : <circle r="9" fill={CONFETTI[i % 5]} fillOpacity="0.75" />, 1.3);
    case "hearts":
      return at(<path d={HEART} fill="#ff7f9f" fillOpacity="0.55" />, 3.2);
    case "stars":
      return at(<path d={STAR} fill="#fff3c4" fillOpacity={i % 2 ? 0.9 : 0.55} />, i % 3 ? 0.9 : 1.7);
    case "snow":
      return at(<circle r="8" fill="#ffffff" fillOpacity="0.95" />, 1.1);
    case "bats":
      return i % 2 ? at(<path d={STAR} fill="#ffe2b0" fillOpacity="0.6" />, 0.9) : at(<path d={BAT} fill="#1b0f3d" fillOpacity="0.85" />, 2);
    case "lanterns":
      return i % 2
        ? at(<path d={STAR} fill="#fff3c4" fillOpacity="0.7" />, 0.9)
        : (
          <svg x={`${x}%`} y={`${y}%`} overflow="visible">
            <g transform={`scale(${size * 1.1})`}>
              <circle r="42" fill="#ffb45c" fillOpacity="0.16" />
              <rect x="-15" y="-19" width="30" height="38" rx="13" fill={CONFETTI[i % 3]} fillOpacity="0.9" />
              <rect x="-9" y="-19" width="18" height="38" rx="9" fill={look.orb} fillOpacity="0.55" />
            </g>
          </svg>
        );
  }
}

export function Wallpaper() {
  const name = useSyncExternalStore(lookStore.subscribe, lookStore.get, lookStore.server);
  const uid = useId();
  const ref = useRef<SVGSVGElement>(null);
  const look: Look = LOOKS[name];
  useEffect(() => {
    const paint = () => ref.current && setWallpaper(ref.current);
    paint();
    window.addEventListener("resize", paint);
    return () => window.removeEventListener("resize", paint);
  }, [name]);
  useEffect(() => {
    document.documentElement.dataset.night = String(isNight(name));
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", look.sky[0]);
  }, [name, look]);

  // plain attributes, no CSS: Safari and Firefox get this drawing as a picture, see lens.ts
  const ramp = (id: string, [from, to]: readonly [string, string]) => (
    <linearGradient id={uid + id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={from} />
      <stop offset="1" stopColor={to} />
    </linearGradient>
  );
  return (
    <svg ref={ref} className="wallpaper" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      <defs>
        {ramp("sky", look.sky)}
        {ramp("far", look.hills)}
        {ramp("near", [look.hills[1], look.hills[0]])}
      </defs>
      <rect width="100%" height="100%" fill={`url(#${uid}sky)`} />
      {/* the moon rises low: light text can't be read on top of it */}
      <circle cx={look.night ? "90%" : "87%"} cy={look.night ? "75%" : "12%"} r="120" fill={look.orb} fillOpacity={look.night ? 0.12 : 0.22} />
      <circle cx={look.night ? "90%" : "87%"} cy={look.night ? "75%" : "12%"} r="66" fill={look.orb} />
      {SPOTS.map(([x, y, size], i) => (
        <Thing key={i} scene={look.scene} i={i} x={x} y={y} size={size} look={look} />
      ))}
      <ellipse cx="18%" cy="104%" rx="58%" ry="24%" fill={`url(#${uid}far)`} />
      <ellipse cx="84%" cy="108%" rx="62%" ry="25%" fill={`url(#${uid}near)`} />
    </svg>
  );
}
