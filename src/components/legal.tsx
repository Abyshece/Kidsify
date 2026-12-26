import { OWNER, OWNER_COMPLETE } from "@/lib/owner";

/** A value the site owner still has to fill in. Loud on purpose. */
export function Blank({ children }: { children: string }) {
  return <mark className="rounded bg-[#0a5bd3] px-1.5 text-white">[{children}]</mark>;
}

/** Name and address, with loud gaps while something is missing. */
export function OwnerAddress({ de }: { de: boolean }) {
  const lines = OWNER.address ?? [];
  return (
    <p>
      {OWNER.name ?? <Blank>{de ? "Vor- und Nachname oder Firma" : "full name or company"}</Blank>}
      {lines.map((line) => (
        <span key={line} className="block">{line}</span>
      ))}
      {!lines.length && <span className="block"><Blank>{de ? "Straße, Hausnummer, PLZ und Ort" : "street, number, postcode and city"}</Blank></span>}
    </p>
  );
}

export function OwnerContact({ de }: { de: boolean }) {
  return (
    <p>
      {de ? "E-Mail: " : "Email: "}
      {OWNER.email ? <a className="link" href={`mailto:${OWNER.email}`}>{OWNER.email}</a> : <Blank>{de ? "E-Mail-Adresse" : "email address"}</Blank>}
      {OWNER.phone && <span className="block">{de ? "Telefon: " : "Phone: "}{OWNER.phone}</span>}
    </p>
  );
}

/** `draft` is only shown while the owner's details are missing. */
export function Legal({ title, draft, sections }: { title: string; draft: string; sections: [string, React.ReactNode][] }) {
  return (
    <article className="card mx-auto my-6 max-w-[74ch] p-6 sm:p-10">
      <h1 className="display text-5xl">{title}</h1>
      {!OWNER_COMPLETE && <p className="mt-5 rounded-2xl bg-raised px-5 py-4">{draft}</p>}
      {sections.map(([heading, body]) => (
        <section key={heading} className="mt-8">
          <h2 className="text-lg font-bold">{heading}</h2>
          <div className="mt-2 grid gap-3 text-mute">{body}</div>
        </section>
      ))}
    </article>
  );
}
