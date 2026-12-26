import { NextResponse, type NextRequest } from "next/server";
import { LISTED } from "@/lib/moments";

/** First of the visitor's languages we support; German if none match. */
function pickLang(header: string | null) {
  const wanted = (header ?? "")
    .split(",")
    .map((part) => {
      const [tag, q] = part.trim().split(";q=");
      return { lang: tag.slice(0, 2).toLowerCase(), q: q ? Number(q) : 1 };
    })
    .sort((a, b) => b.q - a.q);
  return wanted.find((w) => w.lang === "de" || w.lang === "en")?.lang ?? "de";
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const list = pathname.match(/^\/(?:de|en)\/songs\/([^/]+)$/)?.[1];
  // the page itself would answer 200 first and find out too late: send unknown lists to the 404 page
  if (list && !(LISTED as string[]).includes(list)) return NextResponse.rewrite(new URL("/404/no/such/list", request.url));
  if (/^\/(de|en)(\/|$)/.test(pathname)) return;
  const url = request.nextUrl.clone();
  url.pathname = `/${pickLang(request.headers.get("accept-language"))}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  // pages only: skip API routes, Next.js internals and anything with a file extension
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
