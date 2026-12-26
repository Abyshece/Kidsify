import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Blank, Legal } from "@/components/legal";
import { WithdrawConsent } from "@/components/withdraw-consent";
import { getDictionary, isLang } from "@/i18n";
import { BRAND } from "@/lib/brand";
import { alternates } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[lang]/datenschutz">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  // TODO: remove "robots" once the blanks are filled in
  return { title: getDictionary(lang).footer.privacy, alternates: alternates(lang, "/datenschutz"), robots: { index: false } };
}

const GOOGLE = "https://policies.google.com/privacy";
const link = "text-ink underline underline-offset-4";

export default async function Privacy({ params }: PageProps<"/[lang]/datenschutz">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const name = BRAND.name;
  if (lang === "de")
    return (
      <Legal
        title="Datenschutz"
        draft="Entwurf: beschreibt, was die Seite heute technisch tut. Die blau markierten Angaben fehlen noch. Vor dem Start rechtlich prüfen lassen."
        sections={[
          ["Kurz gesagt", <p key="0">{name} richtet sich an Kinder und ihre Eltern. Es gibt kein Konto, keine eigene Werbung, keine Statistik und kein Tracking. Was ihr einstellt, bleibt auf eurem Gerät. Die Musik kommt aber von YouTube, und dabei bekommt Google Daten.</p>],
          ["Verantwortlich", <p key="a"><Blank>Name, Anschrift, E-Mail</Blank></p>],
          ["Aufruf der Website", <p key="b">Beim Aufruf verarbeitet der Hosting-Anbieter technisch nötige Daten wie IP-Adresse, Zeitpunkt und aufgerufene Seite, um die Website auszuliefern und abzusichern (Art. 6 Abs. 1 lit. f DSGVO). Anbieter: <Blank>Hosting-Anbieter, Sitz, Speicherdauer, Vertrag zur Auftragsverarbeitung</Blank></p>],
          ["YouTube", <div key="c" className="grid gap-3"><p>Die Musik läuft über den eingebetteten YouTube-Player von Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland, im erweiterten Datenschutzmodus (youtube-nocookie.com). Der Player wird erst geladen, wenn ein Elternteil vor dem ersten Lied zustimmt (Art. 6 Abs. 1 lit. a und Art. 8 DSGVO, § 25 Abs. 1 TDDDG). Dann erhält Google unter anderem eure IP-Adresse und die Information, welche Videos laufen, und kann Daten auf eurem Gerät speichern. Eine Übermittlung in die USA ist möglich. Mehr dazu in der <a className={link} href={GOOGLE}>Datenschutzerklärung von Google</a>.</p><WithdrawConsent label="YouTube-Einwilligung widerrufen" done="Widerrufen. Vor dem nächsten Lied wird wieder gefragt." /></div>],
          ["Speicher in eurem Browser", <p key="d">Auf eurem Gerät (localStorage) liegen eure YouTube-Einwilligung, Sprache, Altersgruppe, Lautstärke und Timer, die Lieblingslieder, die aussortierten Lieder und welche Lieder zuletzt liefen. Ihr könnt das jederzeit über die Browser-Einstellungen löschen.</p>],
          ["Lieder auswählen", <p key="e">Um passende Lieder zu finden, fragt euer Browser unseren Server mit dem gewählten Moment, der Sprache, der Altersgruppe (0–2, 3–5 oder 6–9) und den Liedern, die nicht kommen sollen. Beim Suchen geht der Suchtext an unseren Server. Fügt ihr einen YouTube-Link ein, fragt unser Server den Titel bei YouTube ab; eure IP-Adresse erhält YouTube dabei nicht. Nichts davon wird gespeichert oder einer Person zugeordnet.</p>],
          ["Eure Rechte", <p key="f">Ihr habt das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit und Widerspruch. Eine Einwilligung könnt ihr jederzeit für die Zukunft widerrufen. Beschweren könnt ihr euch bei einer Datenschutz-Aufsichtsbehörde, zum Beispiel <Blank>zuständige Landesbehörde</Blank></p>],
        ]}
      />
    );
  return (
    <Legal
      title="Privacy"
      draft="Draft: describes what the site technically does today. The details marked in blue are still missing. Have it checked by a lawyer before launch."
      sections={[
        ["In short", <p key="0">{name} is made for children and their parents. There is no account, no advertising of our own, no statistics and no tracking. What you set stays on your device. The music, however, comes from YouTube, and Google receives data for that.</p>],
        ["Controller", <p key="a"><Blank>name, address, email</Blank></p>],
        ["Visiting the site", <p key="b">When you visit, the hosting provider processes technically necessary data such as your IP address, the time and the page requested, to deliver and secure the site (Art. 6(1)(f) GDPR). Provider: <Blank>hosting provider, location, retention period, data processing agreement</Blank></p>],
        ["YouTube", <div key="c" className="grid gap-3"><p>Music plays in the embedded YouTube player from Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Ireland, in privacy-enhanced mode (youtube-nocookie.com). The player only loads once a parent agrees before the first song (Art. 6(1)(a) and Art. 8 GDPR, § 25(1) TDDDG). Google then receives data including your IP address and which videos are playing, and may store data on your device. Data may be transferred to the USA. See <a className={link} href={GOOGLE}>Google&apos;s privacy policy</a>.</p><WithdrawConsent label="Withdraw YouTube consent" done="Withdrawn. You'll be asked again before the next song." /></div>],
        ["Storage in your browser", <p key="d">Your device (localStorage) keeps your YouTube consent, language, age group, volume and timers, the favourite songs, the songs you ruled out and which songs played lately. You can delete this at any time in your browser settings.</p>],
        ["Picking songs", <p key="e">To find suitable songs, your browser asks our server with the chosen moment, the language, the age group (0–2, 3–5 or 6–9) and the songs to leave out. When you search, the search text goes to our server. When you paste a YouTube link, our server asks YouTube for the title; YouTube does not receive your IP address for that. None of this is stored or linked to a person.</p>],
        ["Your rights", <p key="f">You have the right to access, rectification, erasure, restriction, data portability and objection. You can withdraw consent at any time for the future. You can complain to a data protection authority, for example <Blank>responsible authority</Blank></p>],
      ]}
    />
  );
}
