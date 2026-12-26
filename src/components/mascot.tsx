import type { ArtName } from "@/lib/art";
import { Art } from "./art";

export type Mood = "happy" | "dance" | "sleep" | "freeze" | "brush";

/** The Kidsify bear. It dances when the music plays, stands still when it stops and sleeps at night. */
export function Mascot({ mood = "happy", holds, className = "" }: { mood?: Mood; holds?: ArtName; className?: string }) {
  const asleep = mood === "sleep";
  const stiff = mood === "freeze";
  return (
    <div className={`mascot ${className}`} data-mood={mood} aria-hidden="true">
      <svg viewBox="0 0 240 262">
        <defs>
          <radialGradient id="bear-fur" cx="0.38" cy="0.26" r="0.85">
            <stop offset="0" stopColor="#ffc98d" />
            <stop offset="0.55" stopColor="#f7a55f" />
            <stop offset="1" stopColor="#df7a3c" />
          </radialGradient>
          <radialGradient id="bear-cream" cx="0.45" cy="0.3" r="0.8">
            <stop offset="0" stopColor="#fffaf0" />
            <stop offset="1" stopColor="#ffe0b8" />
          </radialGradient>
          <linearGradient id="bear-red" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ff8a7c" />
            <stop offset="1" stopColor="#ee4338" />
          </linearGradient>
          <linearGradient id="bear-cap" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8f9bff" />
            <stop offset="1" stopColor="#5661d8" />
          </linearGradient>
        </defs>
        <g className="bear-all">
          <ellipse cx="86" cy="243" rx="27" ry="16" fill="url(#bear-fur)" />
          <ellipse cx="154" cy="243" rx="27" ry="16" fill="url(#bear-fur)" />
          <g className="bear-arm-l">
            <rect x="51" y="163" width="34" height="78" rx="17" fill="url(#bear-fur)" transform="rotate(30 68 180)" />
          </g>
          <g className="bear-arm-r">
            <rect x="155" y="163" width="34" height="78" rx="17" fill="url(#bear-fur)" transform="rotate(-30 172 180)" />
          </g>
          <ellipse cx="120" cy="198" rx="67" ry="54" fill="url(#bear-fur)" />
          <ellipse cx="120" cy="207" rx="42" ry="37" fill="url(#bear-cream)" />
          <g className="bear-head">
            <circle cx="55" cy="50" r="27" fill="url(#bear-fur)" />
            <circle cx="185" cy="50" r="27" fill="url(#bear-fur)" />
            <circle cx="55" cy="51" r="14" fill="#ffd6bd" />
            <circle cx="185" cy="51" r="14" fill="#ffd6bd" />
            <ellipse cx="120" cy="101" rx="87" ry="76" fill="url(#bear-fur)" />
            <ellipse cx="60" cy="121" rx="15" ry="10" fill="#ff7f6e" fillOpacity="0.5" />
            <ellipse cx="180" cy="121" rx="15" ry="10" fill="#ff7f6e" fillOpacity="0.5" />
            <ellipse cx="120" cy="126" rx="36" ry="28" fill="url(#bear-cream)" />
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
              <g fill="none" stroke="#4a2a1c" strokeWidth="5.5" strokeLinecap="round">
                <path d="M72 96Q84 107 96 96" />
                <path d="M144 96Q156 107 168 96" />
              </g>
            ) : (
              <g className="bear-eyes">
                <ellipse cx="84" cy="93" rx={stiff ? 13 : 10.5} ry={stiff ? 14 : 12.5} fill="#3a2016" />
                <ellipse cx="156" cy="93" rx={stiff ? 13 : 10.5} ry={stiff ? 14 : 12.5} fill="#3a2016" />
                <circle cx="88" cy="88" r="4" fill="#fff" />
                <circle cx="160" cy="88" r="4" fill="#fff" />
              </g>
            )}
            {asleep ? (
              <g>
                <path d="M48 58C70 6 142 2 186 34C214 54 220 92 212 120C204 92 192 72 176 62C140 46 84 44 48 58Z" fill="url(#bear-cap)" />
                <rect x="38" y="42" width="156" height="23" rx="11.5" fill="#fff" transform="rotate(3 116 54)" />
                <circle cx="212" cy="124" r="13" fill="#fff" />
              </g>
            ) : (
              <g>
                <path d="M33 104C30 34 74 13 120 13S210 34 207 104" fill="none" stroke="url(#bear-red)" strokeWidth="13" strokeLinecap="round" />
                <rect x="15" y="82" width="32" height="54" rx="16" fill="url(#bear-red)" />
                <rect x="193" y="82" width="32" height="54" rx="16" fill="url(#bear-red)" />
                <rect x="21" y="90" width="8" height="26" rx="4" fill="#fff" fillOpacity="0.45" />
                <rect x="199" y="90" width="8" height="26" rx="4" fill="#fff" fillOpacity="0.45" />
              </g>
            )}
          </g>
        </g>
      </svg>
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
