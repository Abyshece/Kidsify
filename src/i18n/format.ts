/** Fills {placeholders} in a dictionary string. */
export function fmt(s: string, vars: Record<string, string | number>) {
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
}

/** 17732656922 -> "17,7 Mrd. Aufrufe" */
export function fmtViews(lang: "de" | "en", n: number) {
  const short = new Intl.NumberFormat(lang, { notation: "compact", maximumFractionDigits: n >= 1e9 ? 1 : 0 }).format(n);
  return `${short} ${lang === "de" ? "Aufrufe" : "views"}`;
}
