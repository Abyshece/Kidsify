import { notFound } from "next/navigation";
import { KidsApp } from "@/components/app";
import { getDictionary, isLang } from "@/i18n";
import { fmt } from "@/i18n/format";
import { SONGS } from "@/lib/catalog";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const dict = getDictionary(lang);
  const n = (x: number) => x.toLocaleString(lang === "de" ? "de-DE" : "en-GB");
  return <KidsApp dict={dict} lang={lang} about={fmt(dict.home.about, { songs: n(SONGS.length), de: n(SONGS.filter((s) => s.lang === "de").length) })} />;
}
