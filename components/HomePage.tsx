import type { Metadata } from "next";
import { Hero } from "@/components/Hero";
import { JsonLd } from "@/components/JsonLd";
import { translatorFor } from "@/lib/dicts";
import { SITE_URL, pageMetadata } from "@/lib/seo";
import type { Lang } from "@/lib/translate";
import site from "@/content/site.json";
import { reviews } from "@/lib/reviews";
import { ProductGrid } from "@/components/ProductGrid";
import { BoxSection } from "@/components/BoxSection";
import { FabricStory } from "@/components/FabricStory";
import { Reviews } from "@/components/Reviews";
import { FitShowcase } from "@/components/FitShowcase";
import { Faq, faqJsonLd } from "@/components/Faq";

export function homeMetadata(lang: Lang): Metadata {
  const t = translatorFor(lang);
  const title = t(site.seo.title);
  return { title: { absolute: title }, ...pageMetadata("/", lang, title, t(site.seo.description)) };
}

const { company, contact } = site;
// Bedrijfsgegevens voor Google (Organization + WebSite); lege CMS-velden laten we weg.
const orgJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "OnlineStore",
      "@id": `${SITE_URL}/#organisatie`,
      name: company.name || "THOBY3",
      url: SITE_URL,
      logo: `${SITE_URL}/icon.svg`,
      email: contact.email,
      telephone: contact.phone.replace(/\s/g, ""),
      sameAs: [contact.instagram],
      ...(company.address && { address: company.address }),
      ...(company.btw && { vatID: company.btw }),
      ...(company.kvk && { identifier: { "@type": "PropertyValue", propertyID: "KvK", value: company.kvk } }),
    },
    { "@type": "WebSite", "@id": `${SITE_URL}/#website`, url: SITE_URL, name: "THOBY3", inLanguage: "nl-NL", publisher: { "@id": `${SITE_URL}/#organisatie` } },
  ],
};

export function HomePage({ lang }: { lang: Lang }) {
  return (
    <>
      <JsonLd data={orgJsonLd} lang={lang} />
      <JsonLd data={faqJsonLd} lang={lang} />
      <Hero />
      <ProductGrid />
      <FabricStory />
      <Reviews items={reviews} className="overflow-hidden py-12 lg:py-32" />
      <BoxSection />
      <FitShowcase />
      <Faq />
    </>
  );
}
