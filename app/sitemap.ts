import type { MetadataRoute } from "next";
import legal from "@/content/legal.json";
import { localPath } from "@/lib/paths";
import { products } from "@/lib/products";
import { SITE_URL, languagesOf } from "@/lib/seo";
import { LANGS } from "@/lib/translate";

export const dynamic = "force-static";

// Elke pagina in elke taal, met verwijzingen naar de andere talen (hreflang).
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = [
    { path: "/", changeFrequency: "weekly" as const, priority: 1 },
    ...products.map((p) => ({ path: `/product/${p.slug}`, changeFrequency: "weekly" as const, priority: p.kind === "thobe" ? 0.9 : 0.6 })),
    ...legal.map((p) => ({ path: `/${p.slug}`, changeFrequency: "yearly" as const, priority: 0.3 })),
  ];
  const abs = (path: string) => SITE_URL + (path === "/" ? "" : path);
  return pages.flatMap(({ path, ...rest }) => LANGS.map(([code]) => ({
    url: abs(localPath(path, code)), ...rest,
    alternates: { languages: Object.fromEntries(Object.entries(languagesOf(path)).map(([l, p]) => [l, abs(p)])) },
  })));
}
