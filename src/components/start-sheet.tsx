"use client";

import Link from "next/link";
import { useState } from "react";
import type { Dict } from "@/i18n";
import { fmt } from "@/i18n/format";
import { change } from "@/lib/local";
import type { Lang } from "@/lib/moments";
import { Choices } from "./choices";
import { Gate } from "./gate";
import { LiquidButton } from "./glass/liquid-button";
import { Sheet } from "./glass/sheet";

/** Browsers inside other apps stop the music as soon as you leave them. */
function hostApp() {
  const ua = navigator.userAgent;
  return [["Instagram", /Instagram/], ["Facebook", /FBAN|FBAV|FB_IAB/], ["Snapchat", /Snapchat/], ["TikTok", /musical_ly|BytedanceWebview|TikTok/]].find(([, re]) => (re as RegExp).test(ua))?.[0] as string | undefined;
}

/** Once, before the first song: a parent picks language and age and agrees to load YouTube. */
export function StartSheet({ dict, lang, onClose, onYes }: { dict: Dict; lang: Lang; onClose: () => void; onYes: () => void }) {
  const t = dict.start;
  const [gate, setGate] = useState(false);
  const app = hostApp();
  if (gate)
    return (
      <Gate
        dict={dict}
        onClose={onClose}
        onPass={() => {
          change({ consent: true });
          onYes();
        }}
      />
    );
  return (
    <Sheet
      title={t.title}
      close={dict.player.close}
      onClose={onClose}
      actions={
        <LiquidButton look="flat-tint" data-start onClick={() => setGate(true)}>
          {t.yes}
        </LiquidButton>
      }
    >
      <Choices dict={dict} lang={lang} />
      <section className="group">
        <h3>{t.youtubeTitle}</h3>
        <p>
          {t.youtube}{" "}
          <Link href={`/${lang}/datenschutz`} className="link" target="_blank">
            {dict.footer.privacy}
          </Link>
          {" · "}
          <a href="https://www.youtube.com/t/terms" className="link" target="_blank" rel="noreferrer">
            {t.youtubeTerms}
          </a>
        </p>
      </section>
      {app && <p className="mt-4 rounded-2xl bg-raised px-4 py-3">{fmt(t.inApp, { app })}</p>}
    </Sheet>
  );
}
