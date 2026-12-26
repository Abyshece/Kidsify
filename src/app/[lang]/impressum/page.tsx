import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Legal, OwnerAddress, OwnerContact } from "@/components/legal";
import { getDictionary, isLang } from "@/i18n";
import { OWNER } from "@/lib/owner";
import { alternates } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[lang]/impressum">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  // Kept out of search engines on purpose: a private address need not be found by searching for a name.
  return { title: getDictionary(lang).footer.impressum, alternates: alternates(lang, "/impressum"), robots: { index: false } };
}

export default async function Impressum({ params }: PageProps<"/[lang]/impressum">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const de = lang === "de";
  const company: [string, React.ReactNode][] = [];
  if (OWNER.represented) company.push([de ? "Vertreten durch" : "Represented by", <p key="r">{OWNER.represented}</p>]);
  if (OWNER.register) company.push([de ? "Registereintrag" : "Register entry", <p key="h">{OWNER.register}</p>]);
  if (OWNER.vat) company.push([de ? "Umsatzsteuer-Identifikationsnummer" : "VAT ID", <p key="u">{OWNER.vat}</p>]);
  return (
    <Legal
      title={de ? "Impressum" : "Legal notice"}
      draft={de ? "Entwurf: Die blau markierten Angaben fehlen noch." : "Draft: the details marked in blue are still missing."}
      sections={[
        [de ? "Angaben gemäß § 5 DDG und § 18 Abs. 1 MStV" : "Information under § 5 DDG and § 18 (1) MStV (Germany)", <OwnerAddress key="a" de={de} />],
        [de ? "Kontakt" : "Contact", <OwnerContact key="b" de={de} />],
        ...company,
        [
          de ? "Lieder und Videos" : "Songs and videos",
          <p key="c">
            {de
              ? "Alle Lieder und Videos laufen über den eingebetteten YouTube-Player und gehören den jeweiligen Rechteinhabern. Auf dieser Website liegen keine Musikdateien. Stimmt mit einem Lied etwas nicht oder passt es nicht für Kinder, schreibt uns bitte, dann prüfen wir es und nehmen es heraus."
              : "All songs and videos play in the embedded YouTube player and belong to their respective owners. No music files are stored on this website. If something is wrong with a song, or if it isn’t suitable for children, please write to us and we will check it and take it out."}
          </p>,
        ],
      ]}
    />
  );
}
