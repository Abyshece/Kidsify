import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Legal, OwnerAddress, OwnerContact } from "@/components/legal";
import { WithdrawConsent } from "@/components/withdraw-consent";
import { getDictionary, isLang } from "@/i18n";
import { BRAND } from "@/lib/brand";
import { alternates } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[lang]/datenschutz">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  // Kept out of search engines on purpose, like the Impressum.
  return { title: getDictionary(lang).footer.privacy, alternates: alternates(lang, "/datenschutz"), robots: { index: false } };
}

const GOOGLE = "https://policies.google.com/privacy";
const YOUTUBE_TERMS = "https://www.youtube.com/t/terms";
const VERCEL = "https://vercel.com/legal/privacy-notice";
const AUTHORITIES = "https://www.bfdi.bund.de/DE/Service/Anschriften/Laender/Laender-node.html";
const link = "text-ink underline underline-offset-4";

export default async function Privacy({ params }: PageProps<"/[lang]/datenschutz">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const name = BRAND.name;
  if (lang === "de")
    return (
      <Legal
        title="Datenschutz"
        draft="Entwurf: Die blau markierten Angaben fehlen noch."
        sections={[
          ["Kurz gesagt", <p key="0">{name} richtet sich an Kinder und ihre Eltern. Es gibt kein Konto, keine eigene Werbung, keine Statistik und kein Tracking. Was ihr einstellt, bleibt auf eurem Gerät. Die Musik kommt aber von YouTube, und dabei bekommt Google Daten.</p>],
          ["Verantwortlich", <div key="a" className="grid gap-1"><OwnerAddress de /><OwnerContact de /></div>],
          ["Aufruf der Website", <p key="b">Die Website liegt bei Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723, USA. Beim Aufruf verarbeitet Vercel technisch nötige Daten wie IP-Adresse, Zeitpunkt, aufgerufene Seite und Browser, um die Website auszuliefern und vor Angriffen zu schützen. Das ist unser berechtigtes Interesse (Art. 6 Abs. 1 lit. f DSGVO). Unser Programm läuft in Frankfurt am Main, die Seiten kommen vom nächstgelegenen Standort, und Daten können in die USA gelangen. Vercel ist nach dem EU-US Data Privacy Framework zertifiziert (Art. 45 DSGVO). Wir selbst können die technischen Protokolle höchstens einen Tag lang einsehen. Wie lange Vercel Daten aufbewahrt, steht in der <a className={link} href={VERCEL}>Datenschutzerklärung von Vercel</a>.</p>],
          ["YouTube", <div key="c" className="grid gap-3"><p>Diese Website nutzt YouTube-API-Dienste: Die Musik läuft über den eingebetteten YouTube-Player von Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland, im erweiterten Datenschutzmodus (youtube-nocookie.com). Der Player wird erst geladen, wenn ein Elternteil vor dem ersten Lied zustimmt (Art. 6 Abs. 1 lit. a und Art. 8 DSGVO, § 25 Abs. 1 TDDDG). Dann erhält Google unter anderem eure IP-Adresse und die Information, welche Videos laufen, und kann Daten auf eurem Gerät speichern. Eine Übermittlung in die USA ist möglich; Google ist nach dem EU-US Data Privacy Framework zertifiziert (Art. 45 DSGVO). Mehr dazu in der <a className={link} href={GOOGLE}>Datenschutzerklärung von Google</a>. Wer die Musik nutzt, stimmt auch den <a className={link} href={YOUTUBE_TERMS}>Nutzungsbedingungen von YouTube</a> zu. Ohne Zustimmung bleibt die Musik aus, ansehen könnt ihr die Website trotzdem.</p><WithdrawConsent label="YouTube-Einwilligung widerrufen" done="Widerrufen. Vor dem nächsten Lied wird wieder gefragt." /></div>],
          ["Speicher in eurem Browser", <p key="d">Auf eurem Gerät (localStorage) liegen eure YouTube-Einwilligung, Sprache, Altersgruppe, Lautstärke, Überblenden und Timer, die Lieblingslieder, die aussortierten Lieder, welche Lieder zuletzt liefen, ab welcher Stelle ein Lied beginnen soll, die gesammelten Sticker und was der Bär anhat. Gemalte Bilder werden nicht gespeichert. Das braucht die Website, um so zu laufen, wie ihr sie einstellt (§ 25 Abs. 2 Nr. 2 TDDDG). Es bleibt dort, bis ihr es über die Browser-Einstellungen löscht.</p>],
          ["Lieder auswählen", <p key="e">Um passende Lieder zu finden, fragt euer Browser unseren Server mit dem gewählten Moment, der Sprache, der Altersgruppe (0–2, 3–5 oder 6–9) und den Liedern, die nicht kommen sollen. Beim Suchen geht der Suchtext an unseren Server. Fügt ihr einen YouTube-Link ein, fragt unser Server den Titel bei YouTube ab; eure IP-Adresse erhält YouTube dabei nicht. Wir speichern davon nichts und ordnen es keiner Person zu. In den technischen Protokollen von Vercel kann der Suchtext kurze Zeit stehen, bitte sucht also nicht nach Namen eurer Kinder. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO.</p>],
          ["Eure Rechte", <p key="f">Ihr habt das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit und Widerspruch. Eine Einwilligung könnt ihr jederzeit für die Zukunft widerrufen. Schreibt uns dafür einfach an die Adresse oben. Beschweren könnt ihr euch bei einer Datenschutz-Aufsichtsbehörde, zum Beispiel dort, wo ihr wohnt (<a className={link} href={AUTHORITIES}>Liste der Behörden</a>). Automatisierte Entscheidungen über euch treffen wir nicht.</p>],
        ]}
      />
    );
  return (
    <Legal
      title="Privacy"
      draft="Draft: the details marked in blue are still missing."
      sections={[
        ["In short", <p key="0">{name} is made for children and their parents. There is no account, no advertising of our own, no statistics and no tracking. What you set stays on your device. The music, however, comes from YouTube, and Google receives data for that.</p>],
        ["Controller", <div key="a" className="grid gap-1"><OwnerAddress de={false} /><OwnerContact de={false} /></div>],
        ["Visiting the site", <p key="b">The website is hosted by Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723, USA. When you visit, Vercel processes technically necessary data such as your IP address, the time, the page requested and your browser, to deliver the site and protect it from attacks. This is our legitimate interest (Art. 6(1)(f) GDPR). Our program runs in Frankfurt, Germany, pages come from the nearest location, and data may reach the USA. Vercel is certified under the EU-US Data Privacy Framework (Art. 45 GDPR). We ourselves can view the technical logs for one day at most. How long Vercel keeps data is explained in <a className={link} href={VERCEL}>Vercel&apos;s privacy notice</a>.</p>],
        ["YouTube", <div key="c" className="grid gap-3"><p>This website uses YouTube API Services: music plays in the embedded YouTube player from Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Ireland, in privacy-enhanced mode (youtube-nocookie.com). The player only loads once a parent agrees before the first song (Art. 6(1)(a) and Art. 8 GDPR, § 25(1) TDDDG). Google then receives data including your IP address and which videos are playing, and may store data on your device. Data may be transferred to the USA; Google is certified under the EU-US Data Privacy Framework (Art. 45 GDPR). See <a className={link} href={GOOGLE}>Google&apos;s privacy policy</a>. By using the music you also agree to <a className={link} href={YOUTUBE_TERMS}>YouTube&apos;s Terms of Service</a>. Without consent there is no music, but you can still look at the website.</p><WithdrawConsent label="Withdraw YouTube consent" done="Withdrawn. You'll be asked again before the next song." /></div>],
        ["Storage in your browser", <p key="d">Your device (localStorage) keeps your YouTube consent, language, age group, volume, blending and timers, the favourite songs, the songs you ruled out, which songs played lately, where you want a song to start, the stickers and what the bear wears. Drawings are not saved. The site needs this to work the way you set it up (§ 25(2) no. 2 TDDDG). It stays there until you delete it in your browser settings.</p>],
        ["Picking songs", <p key="e">To find suitable songs, your browser asks our server with the chosen moment, the language, the age group (0–2, 3–5 or 6–9) and the songs to leave out. When you search, the search text goes to our server. When you paste a YouTube link, our server asks YouTube for the title; YouTube does not receive your IP address for that. We don’t store any of this or link it to a person. The search text may appear in Vercel’s technical logs for a short time, so please don’t search for your children’s names. The legal basis is Art. 6(1)(f) GDPR.</p>],
        ["Your rights", <p key="f">You have the right to access, rectification, erasure, restriction, data portability and objection. You can withdraw consent at any time for the future. Just write to the address above. You can complain to a data protection authority, for example the one where you live (<a className={link} href={AUTHORITIES}>list for Germany</a>). We don’t make automated decisions about you.</p>],
      ]}
    />
  );
}
