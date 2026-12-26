import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Art } from "@/components/art";
import { Icon } from "@/components/icon";
import { getDictionary, isLang } from "@/i18n";
import { fmt, fmtViews } from "@/i18n/format";
import { songsFor } from "@/lib/catalog";
import { artOf, LANGS, LISTED, momentOf, type Lang, type ListKey } from "@/lib/moments";
import { alternates } from "@/lib/seo";

export function generateStaticParams() {
  return LISTED.map((moment) => ({ moment }));
}

const isListed = (x: string): x is ListKey => (LISTED as string[]).includes(x);
/** The language of the page first. */
const lists = (lang: Lang, moment: ListKey) => [lang, ...LANGS.filter((l) => l !== lang)].map((l) => ({ lang: l, songs: songsFor(l, moment) }));
const total = (x: ReturnType<typeof lists>) => x.reduce((n, l) => n + l.songs.length, 0);

export async function generateMetadata({ params }: PageProps<"/[lang]/songs/[moment]">): Promise<Metadata> {
  const { lang, moment } = await params;
  if (!isLang(lang) || !isListed(moment)) return {};
  const t = getDictionary(lang).songsPage;
  const all = lists(lang, moment);
  const best = all[0].songs.slice(0, 4).map((s) => s.title).join(", ");
  return { title: t.momentTitles[moment], description: `${best} … ${fmt(t.momentIntro, { n: total(all) })}`, alternates: alternates(lang, `/songs/${moment}`) };
}

export default async function MomentSongs({ params }: PageProps<"/[lang]/songs/[moment]">) {
  const { lang, moment } = await params;
  if (!isLang(lang) || !isListed(moment)) notFound();
  const dict = getDictionary(lang);
  const t = dict.songsPage;
  const all = lists(lang, moment);
  return (
    <div className="mx-auto max-w-5xl py-8">
      <Link href={`/${lang}/songs`} className="link inline-block py-2">
        {t.all}
      </Link>
      <div className="mt-3 flex items-center gap-4">
        <Art name={momentOf(moment).art} className="size-20 sm:size-28" />
        <h1 className="display min-w-0 text-3xl sm:text-6xl">{t.momentTitles[moment]}</h1>
      </div>
      <p className="mt-4 max-w-[60ch] text-lg text-mute">{fmt(t.momentIntro, { n: total(all) })}</p>
      <Link href={`/${lang}?m=${moment}`} className="liquid mt-5" data-look="flat-tint">
        <Icon name="play" />
        {t.cta}
      </Link>
      {all.map((l) => (
        <section key={l.lang} className="card mt-8 p-3">
          <h2 className="px-3 pt-2 text-xl font-extrabold">{dict.langs[l.lang]}</h2>
          <ul className="rows song-list">
            {l.songs.map((s, i) => (
              <li key={s.id} lang={s.lang}>
                {/* hundreds of links on one page: don't fetch them all in advance */}
                <Link href={`/${lang}?m=${moment}&song=${s.id}`} prefetch={false} rel="nofollow" className="row hover:bg-raised">
                  <span className="row-place">{i + 1}</span>
                  <Art name={artOf({ art: s.art, moment: s.moments[0] })} className="row-art" lazy />
                  <span className="row-text">
                    <b>{s.title}</b>
                    <span>
                      {s.views && `${fmtViews(lang, s.views)} · `}
                      {s.artist}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="mt-4 text-mute">
        {t.viewsFrom}{" "}
        <a className="link" href="https://returnyoutubedislike.com" rel="noopener">
          Return YouTube Dislike
        </a>
        {", "}
        <a className="link" href="https://vidiq.com/youtube-stats/" rel="noopener">
          vidIQ
        </a>
        {", "}
        <a className="link" href="https://kworb.net/youtube/" rel="noopener">
          kworb.net
        </a>
        . {t.startsFrom}{" "}
        <a className="link" href="https://sponsor.ajay.app" rel="noopener">
          SponsorBlock
        </a>{" "}
        (
        <a className="link" href="https://creativecommons.org/licenses/by-nc-sa/4.0/" rel="license noopener">
          CC BY-NC-SA 4.0
        </a>
        ).
      </p>
    </div>
  );
}
