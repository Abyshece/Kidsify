import { notFound } from "next/navigation";
import { KidsApp } from "@/components/app";
import { getDictionary, isLang } from "@/i18n";
import { fmt } from "@/i18n/format";
import type { Hit } from "@/components/hit-strip";
import { hits, SONGS } from "@/lib/catalog";
import type { Lang } from "@/lib/moments";

const top = (lang: Lang): Hit[] => hits([lang]).slice(0, 10).map(({ id, title, moments, art, views, pop }) => ({ id, title, moment: moments[0], art, views: views!, pop }));

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const dict = getDictionary(lang);
  const n = (x: number) => x.toLocaleString(lang === "de" ? "de-DE" : "en-GB");
  return <KidsApp dict={dict} lang={lang} hits={{ de: top("de"), en: top("en") }} about={fmt(dict.home.about, { songs: n(SONGS.length), de: n(SONGS.filter((s) => s.lang === "de").length) })} />;
}
