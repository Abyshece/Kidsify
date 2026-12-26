"use client";

import type { Dict } from "@/i18n";
import { fmt } from "@/i18n/format";
import type { ArtName } from "@/lib/art";
import { cheer } from "@/lib/cheer";
import type { Settings } from "@/lib/local";
import { fmtTime, SLEEP_MINUTES, TEETH_STEPS, TIDY_MINUTES, type Moment, type MomentKey } from "@/lib/moments";
import type { EngineStatus } from "@/lib/player-engine";
import { Art } from "./art";
import { LiquidButton } from "./glass/liquid-button";
import { LiquidTabs } from "./glass/liquid-tabs";
import { LiquidToggle } from "./glass/liquid-toggle";
import { Icon } from "./icon";
import { Mascot, type Mood } from "./mascot";

const DANCES = ["frog", "elephant", "robot", "penguin", "snail", "rabbit", "monkey", "snake", "unicorn", "crab", "butterfly", "dino", "duck", "bear"] as const satisfies ArtName[];

/** What flies up when somebody tickles the bear. */
const TICKLES: ArtName[] = ["heart", "note", "sparkles", "star"];

/** What the bear has in its paw. */
const HOLDS: Partial<Record<MomentKey, ArtName>> = {
  wake: "sun", teeth: "toothbrush", eat: "spaghetti", potty: "toilet", tidy: "broom", car: "car", bath: "duck", fav: "heart",
  animals: "lion", wheels: "fire-engine", learn: "abacus", silly: "zany", classics: "carousel", feel: "teddy", out: "rainbow", movie: "popcorn", surprise: "gift",
  birthday: "cake", easter: "chick", halloween: "pumpkin", lantern: "lantern", xmas: "tree",
};

/** A clock that empties like a pie, so children see how long it takes without reading numbers. */
function Clock({ part, children }: { part: number; children: React.ReactNode }) {
  return (
    <div className="clock" style={{ "--part": part } as React.CSSProperties}>
      <div>{children}</div>
    </div>
  );
}

export function Stage({ dict, moment, status, turn, left, total, locked, settings, onClock, freezing, onFreezing, onPotty }: {
  dict: Dict;
  moment: Moment;
  status: EngineStatus;
  turn: number;
  left: number | null;
  total: number;
  locked: boolean;
  settings: Settings;
  onClock: (by: Partial<Settings>) => void;
  freezing: boolean;
  onFreezing: (on: boolean) => void;
  /** null: it was pressed already */
  onPotty: (() => void) | null;
}) {
  const t = dict.stage;
  const { activity } = moment;
  const frozen = status === "frozen";
  const over = status === "ended";
  const playing = status === "playing";
  const dance = DANCES[turn % DANCES.length];
  const mood: Mood = activity === "sleep" ? "sleep" : frozen ? "freeze" : playing ? (activity === "teeth" ? "brush" : "dance") : "happy";

  // which of the three steps of brushing it is
  const spent = total - (left ?? total);
  let step = 0;
  for (let end = TEETH_STEPS[0]; step < TEETH_STEPS.length - 1 && spent >= end; step++) end += TEETH_STEPS[step + 1];

  return (
    <div className="stage" data-frozen={frozen} data-side={!!activity && !(over && activity !== "dance")}>
      <button type="button" className="bear-tap" aria-label={t.bear} disabled={locked} onClick={() => cheer(TICKLES[Math.floor(Math.random() * TICKLES.length)])}>
        <Mascot mood={mood} holds={over && activity ? "trophy" : activity === "dance" ? undefined : HOLDS[moment.key]} />
      </button>
      <div className="stage-side" inert={locked}>
        {activity === "dance" &&
          (frozen ? (
            <p className="stop" role="alert">
              {t.stop}
            </p>
          ) : (
            <>
              <div className="dance" key={turn}>
                <Art name={dance} />
                <p>{t.dances[dance]}</p>
              </div>
              <label className="freeze">
                <span>{t.freeze}</span>
                <LiquidToggle label={t.freeze} on={freezing} onChange={onFreezing} />
              </label>
            </>
          ))}
        {activity === "potty" && !over && (
          <LiquidButton look={onPotty ? "tint" : "surface"} className="potty" disabled={!onPotty} onClick={() => onPotty?.()}>
            {onPotty && <Icon name="check-fat" />}
            {onPotty ? t.potty : t.pottyDone}
          </LiquidButton>
        )}
        {activity === "teeth" && left !== null && !over && (
          <>
            <Clock part={left / total}>
              <Art name="tooth" />
              <b>{fmtTime(left)}</b>
            </Clock>
            <p className="step">{t.teeth[step]}</p>
          </>
        )}
        {activity === "tidy" && left !== null && !over && (
          <>
            <Clock part={left / total}>
              <b>{fmtTime(left)}</b>
              <span>{t.minutes}</span>
            </Clock>
            <p className="step">{t.tidy}</p>
            <LiquidTabs
              className="stage-tabs"
              label={t.minutes}
              options={TIDY_MINUTES.map((m) => ({ value: String(m), label: String(m) }))}
              value={String(settings.tidyMin)}
              onChange={(m) => onClock({ tidyMin: Number(m) })}
            />
          </>
        )}
        {activity === "sleep" && !over && (
          <>
            <p className="sleep-left">{left === null ? t.sleepOpen : fmt(t.sleepLeft, { n: Math.max(1, Math.ceil(left / 60)) })}</p>
            <LiquidTabs
              className="stage-tabs"
              label={t.sleepTimer}
              options={SLEEP_MINUTES.map((m) => ({ value: String(m), label: m ? String(m) : "∞" }))}
              value={String(settings.sleepMin)}
              onChange={(m) => onClock({ sleepMin: Number(m) })}
            />
            <p className="stage-unit">{t.minutes}</p>
          </>
        )}
      </div>
    </div>
  );
}
