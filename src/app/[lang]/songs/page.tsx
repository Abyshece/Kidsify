import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Art } from "@/components/art";
import { getDictionary, isLang } from "@/i18n";
import { fmt } from "@/i18n/format";
import { SONGS, songsFor } from "@/lib/catalog";
import { LISTED, momentOf } from "@/lib/moments";
import { alternates } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[lang]/songs">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const { songsPage } = getDictionary(lang);
  return { title: songsPage.title, description: songsPage.intro, alternates: alternates(lang, "/songs") };
}

export default async function Songs({ params }: PageProps<"/[lang]/songs">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const dict = getDictionary(lang);
  const t = dict.songsPage;
  return (
    <div className="mx-auto max-w-5xl py-8">
      <h1 className="display text-4xl sm:text-6xl">{t.title}</h1>
      <p className="mt-4 max-w-[60ch] text-lg text-mute">{t.intro}</p>
      <ul className="card rows mt-8 p-3">
        {LISTED.map((m) => (
          <li key={m}>
            <Link href={`/${lang}/songs/${m}`} className="row hover:bg-raised">
              <Art name={momentOf(m).art} className="row-art" lazy />
              <span className="row-text">
                <b>{t.momentTitles[m]}</b>
                <span>{songsFor(lang, m).slice(0, 3).map((s) => s.title).join(", ")}</span>
              </span>
              <span className="row-time">{fmt(t.count, { n: m === "hits" ? 200 : SONGS.filter((s) => s.moments.includes(m)).length })}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
