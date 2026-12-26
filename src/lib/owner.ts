// Who runs the site, for the Impressum and the privacy page. The details come from environment
// variables (on Vercel: Settings, Environment Variables), so a private address does not end up
// in the public history of this repository. A new value shows after the next deployment.
const read = (value?: string) => value?.trim() || undefined;

export const OWNER = {
  /** first and last name, or the company with its legal form */
  name: read(process.env.LEGAL_NAME),
  /** "Street 1, 12345 City" (with ", Country" where it helps) */
  address: read(process.env.LEGAL_ADDRESS)?.split(/\s*[,\n]\s*/),
  email: read(process.env.LEGAL_EMAIL),
  /** optional, a line is only shown when there is something to say */
  phone: read(process.env.LEGAL_PHONE),
  /** companies only: "Amtsgericht City, HRB 12345", and who represents it */
  register: read(process.env.LEGAL_REGISTER),
  represented: read(process.env.LEGAL_REPRESENTED_BY),
  vat: read(process.env.LEGAL_VAT_ID),
};

/** Everything the law asks for is there. */
export const OWNER_COMPLETE = !!(OWNER.name && OWNER.address && OWNER.email);
