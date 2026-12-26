"use client";

import { useSyncExternalStore } from "react";
import type { Dict } from "@/i18n";
import { change, settings } from "@/lib/local";
import { AGES, type AgeKey, type Lang } from "@/lib/moments";
import { LiquidTabs } from "./glass/liquid-tabs";

type LangChoice = Lang | "both";

/** Language and age: the two things that decide which songs a child gets. */
export function Choices({ dict, lang }: { dict: Dict; lang: Lang }) {
  const t = dict.parents;
  const s = useSyncExternalStore(settings.subscribe, settings.get, settings.server);
  const langs = s.langs ?? [lang];
  return (
    <>
      <section className="group">
        <h3>{t.language}</h3>
        <LiquidTabs<LangChoice>
          flat
          label={t.language}
          options={[
            { value: "de", label: dict.langs.de },
            { value: "both", label: t.both },
            { value: "en", label: dict.langs.en },
          ]}
          value={langs.length === 2 ? "both" : langs[0]}
          onChange={(c) => change({ langs: c === "both" ? ["de", "en"] : [c] })}
        />
      </section>
      <section className="group">
        <h3>{t.age}</h3>
        <LiquidTabs<AgeKey> flat label={t.age} options={(Object.keys(AGES) as AgeKey[]).map((a) => ({ value: a, label: t.ages[a] }))} value={s.age} onChange={(age) => change({ age })} />
      </section>
    </>
  );
}
