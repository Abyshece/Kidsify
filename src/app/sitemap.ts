import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/brand";
import { LANGS, LISTED } from "@/lib/moments";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ["", "/songs", ...LISTED.map((m) => `/songs/${m}`)];
  return paths.flatMap((path) =>
    LANGS.map((lang) => ({
      url: `${BRAND.siteUrl}/${lang}${path}`,
      alternates: { languages: Object.fromEntries(LANGS.map((l) => [l, `${BRAND.siteUrl}/${l}${path}`])) },
    })),
  );
}
