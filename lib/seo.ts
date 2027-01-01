import type { Metadata } from "next";
import home from "@/content/home.json";
import { localPath } from "@/lib/paths";
import { getProduct, products } from "@/lib/products";
import { LANGS, type Lang } from "@/lib/translate";

/** Alleen true op de echte site (Cloudflare-variabele SITE_LIVE=true); de pages.dev-preview blijft uit Google. */
export const SITE_LIVE = process.env.SITE_LIVE === "true";
export const SITE_URL = "https://thoby3.com";

// Next vervangt openGraph per pagina in zijn geheel (geen diepe merge): elke pagina spreidt deze basis.
export const baseOpenGraph = {
  type: "website",
  locale: "nl_NL",
  siteName: "THOBY3",
  // Het product zelf, niet de sfeerfoto: dit is wat je ziet bij delen via WhatsApp of Instagram.
  images: [{ url: (getProduct(home.hero.featuredProduct) ?? products[0]).images.primary, alt: `Thobe ${(getProduct(home.hero.featuredProduct) ?? products[0]).name}` }],
} satisfies Metadata["openGraph"];

const OG_LOCALE: Record<Lang, string> = { nl: "nl_NL", en: "en_GB", de: "de_DE", fr: "fr_FR", it: "it_IT", da: "da_DK", es: "es_ES", no: "nb_NO", ar: "ar_AR" };
/** Alle taalversies van een pagina, voor hreflang en de sitemap. x-default: wie geen van deze talen spreekt krijgt Nederlands. */
export const languagesOf = (path: string) => ({ ...Object.fromEntries(LANGS.map(([code]) => [code, localPath(path, code)])), "x-default": path });
/** Adres, taalversies en deelvoorbeeld van één pagina in één taal. Titel en beschrijving komen hier al vertaald binnen. */
export const pageMetadata = (path: string, lang: Lang, title: string, description?: string, image?: string): Metadata => {
  const url = localPath(path, lang);
  return {
    description,
    alternates: { canonical: url, languages: languagesOf(path) },
    openGraph: { ...baseOpenGraph, locale: OG_LOCALE[lang], url, title, description, ...(image && { images: [{ url: image, alt: title }] }) },
  };
};
