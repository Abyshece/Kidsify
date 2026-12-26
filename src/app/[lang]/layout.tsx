import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LangSwitch } from "@/components/lang-switch";
import { Parents } from "@/components/parents";
import { StickerButton } from "@/components/sticker-book";
import { Wallpaper } from "@/components/wallpaper";
import { getDictionary, isLang } from "@/i18n";
import { BRAND } from "@/lib/brand";
import { rounded } from "@/lib/fonts";
import { LANGS } from "@/lib/moments";
import { alternates } from "@/lib/seo";
import "../globals.css";

export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export const viewport: Viewport = { themeColor: "#8fd0ff", viewportFit: "cover" };

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  const { meta } = getDictionary(lang);
  return {
    // phones offer the site as an app under this name
    applicationName: BRAND.name,
    appleWebApp: { capable: true, title: BRAND.name, statusBarStyle: "default" },
    metadataBase: new URL(BRAND.siteUrl),
    title: { default: meta.title, template: `%s | ${BRAND.name}` },
    description: meta.description,
    alternates: alternates(lang),
    openGraph: { title: meta.title, description: meta.description, locale: lang === "de" ? "de_DE" : "en_GB", type: "website" },
  };
}

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const dict = getDictionary(lang);
  return (
    <html lang={lang} className={rounded.variable}>
      <body className="min-h-dvh">
        <Wallpaper />
        <div className="page mx-auto flex min-h-dvh max-w-[80rem] flex-col px-4 sm:px-6">
          <header className="site-head">
            {/* a full page load on purpose: it always brings you back to a fresh start */}
            <a href={`/${lang}`} className="brand">
              {BRAND.name}
            </a>
            <div className="head-buttons">
              <StickerButton dict={dict} />
              <Parents dict={dict} lang={lang} />
            </div>
          </header>
          <main className="flex-1">{children}</main>
          <footer className="site-foot">
            <p className="max-w-[60ch]">{dict.footer.tagline}</p>
            <p className="flex flex-wrap gap-x-5 gap-y-2">
              <Link href={`/${lang}/songs`}>{dict.nav.songs}</Link>
              <LangSwitch to={dict.nav.otherLang} label={dict.nav.other} />
              <Link href={`/${lang}/impressum`}>{dict.footer.impressum}</Link>
              <Link href={`/${lang}/datenschutz`}>{dict.footer.privacy}</Link>
            </p>
          </footer>
        </div>
      </body>
    </html>
  );
}
