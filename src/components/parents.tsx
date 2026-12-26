"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import type { Dict } from "@/i18n";
import { fmt } from "@/i18n/format";
import { change, FADES, never, settings, unban } from "@/lib/local";
import { fmtTime, type Lang } from "@/lib/moments";
import { nowStore, type NowPlaying } from "@/lib/now-store";
import { isIOS } from "@/lib/player-engine";
import type { Cue } from "@/lib/set-builder";
import { Choices } from "./choices";
import { Gate } from "./gate";
import { LiquidButton } from "./glass/liquid-button";
import { LiquidSlider } from "./glass/liquid-slider";
import { LiquidTabs } from "./glass/liquid-tabs";
import { LiquidToggle } from "./glass/liquid-toggle";
import { Sheet } from "./glass/sheet";
import { Icon } from "./icon";

const MIN_VOLUME = 20;

/** The video ID in any common form of YouTube link. */
export function youTubeId(text: string) {
  return text.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:\S*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})(?![\w-])/)?.[1] ?? null;
}

function AddLink({ dict, onAdd }: { dict: Dict; onAdd: (cue: Cue) => void }) {
  const t = dict.parents;
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const add = async () => {
    const id = youTubeId(text);
    const r = id && (await fetch(`/api/video?id=${id}`).catch(() => null));
    if (!r || !r.ok) return setNote(t.linkBad);
    const { song } = (await r.json()) as { song: Cue };
    onAdd(song);
    setText("");
    setNote(fmt(dict.player.added, { title: song.title }));
  };
  return (
    <form
      className="mt-3"
      onSubmit={(e) => {
        e.preventDefault();
        void add();
      }}
    >
      <div className="flex gap-2">
        <input type="url" inputMode="url" autoComplete="off" aria-label={t.link} placeholder={t.link} className="field" value={text} onChange={(e) => setText(e.target.value)} />
        <LiquidButton look="flat" round type="submit" aria-label={t.linkAdd}>
          <Icon name="plus" />
        </LiquidButton>
      </div>
      <p role="status" className="mt-2 text-mute">
        {note || t.linkHint}
      </p>
    </form>
  );
}

/** For a song that still begins with a logo or somebody talking. */
function StartHere({ dict, now }: { dict: Dict; now: NowPlaying }) {
  const t = dict.parents;
  const [note, setNote] = useState("");
  return (
    <>
      <div className="mt-3 flex flex-wrap gap-2">
        <LiquidButton look="flat" onClick={() => setNote(fmt(t.startSet, { at: fmtTime(now.startHere()) }))}>
          {t.startHere}
        </LiquidButton>
        {note && (
          <LiquidButton
            look="flat"
            onClick={() => {
              now.startFirst();
              setNote("");
            }}
          >
            {t.startUndo}
          </LiquidButton>
        )}
      </div>
      <p role="status" className="mt-2 text-mute">
        {note || t.startHint}
      </p>
    </>
  );
}

/** Everything that isn't for children, behind a sum. */
export function Parents({ dict, lang }: { dict: Dict; lang: Lang }) {
  const t = dict.parents;
  const [open, setOpen] = useState<"gate" | "area" | null>(null);
  const s = useSyncExternalStore(settings.subscribe, settings.get, settings.server);
  const banned = useSyncExternalStore(never.subscribe, never.get, never.server);
  const now = useSyncExternalStore(nowStore.subscribe, nowStore.get, nowStore.server);
  const close = () => setOpen(null);
  return (
    <>
      <LiquidButton className="parents-button" aria-label={t.title} aria-haspopup="dialog" onClick={() => setOpen("gate")}>
        <Icon name="users" />
        <span>{t.button}</span>
      </LiquidButton>
      {open === "gate" && <Gate dict={dict} beside={!!now} onClose={close} onPass={() => setOpen("area")} />}
      {open === "area" && (
        <Sheet title={t.title} close={dict.player.close} onClose={close} beside={!!now}>
          {now && (
            <section className="group">
              <h3>{t.now}</h3>
              <div className="flex items-center justify-between gap-3">
                <p className="min-w-0 truncate font-semibold">{now.cue.title}</p>
                <LiquidButton
                  look="flat"
                  onClick={() => {
                    now.ban();
                    close();
                  }}
                >
                  <Icon name="prohibit" />
                  {t.never}
                </LiquidButton>
              </div>
              <StartHere key={now.cue.id} dict={dict} now={now} />
              <AddLink dict={dict} onAdd={now.addNext} />
            </section>
          )}
          <Choices dict={dict} lang={lang} />
          <p className="mt-2 text-mute">{t.next}</p>
          <section className="group">
            <h3>{fmt(t.volume, { n: s.volume })}</h3>
            <LiquidSlider label={t.volumeLabel} value={s.volume} max={100} from={0} to={100} text={(v) => `${Math.max(MIN_VOLUME, Math.round(v))} %`} disabled={isIOS()} onSeek={(v) => change({ volume: Math.max(MIN_VOLUME, Math.min(100, Math.round(v))) })} />
            <p>{isIOS() ? t.volumeIOS : t.volumeHint}</p>
          </section>
          <section className="group">
            <h3>{dict.fade.label}</h3>
            {!isIOS() && (
              <LiquidTabs
                flat
                label={dict.fade.label}
                options={FADES.map((n) => ({ value: String(n), label: n ? fmt(dict.fade.sec, { n }) : dict.fade.off }))}
                value={String(s.fade)}
                onChange={(n) => change({ fade: Number(n) })}
              />
            )}
            <p>{isIOS() ? dict.fade.ios : dict.fade.hint}</p>
          </section>
          <section className="group">
            <label className="flex cursor-pointer items-center justify-between gap-4">
              <b>{t.trim}</b>
              <LiquidToggle label={t.trim} on={s.trim} onChange={(trim) => change({ trim })} />
            </label>
            <p>{t.trimHint}</p>
          </section>
          {banned.length > 0 && (
            <section className="group">
              <h3>{t.banned}</h3>
              <ul className="rows">
                {banned.map((b) => (
                  <li key={b.id}>
                    <span className="row">
                      <span className="row-text">
                        <b>{b.title}</b>
                        <span>{b.artist}</span>
                      </span>
                    </span>
                    <LiquidButton look="flat" onClick={() => unban(b.id)}>
                      {t.unban}
                    </LiquidButton>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="group">
            <h3>{t.tipsTitle}</h3>
            <ul className="tips">
              {t.tips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </section>
          <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            <Link href={`/${lang}/songs`} className="link" onClick={close}>
              {dict.nav.songs}
            </Link>
            <Link href={`/${lang}/datenschutz`} className="link" onClick={close}>
              {dict.footer.privacy}
            </Link>
            <Link href={`/${lang}/impressum`} className="link" onClick={close}>
              {dict.footer.impressum}
            </Link>
          </p>
        </Sheet>
      )}
    </>
  );
}
