import type { Metadata } from "next";
import { notFound } from "next/navigation";
import legal from "@/content/legal.json";
import site from "@/content/site.json";
import { translatorFor } from "@/lib/dicts";
import { pageMetadata } from "@/lib/seo";
import type { Lang } from "@/lib/translate";

// Juridische pagina's uit content/legal.json, op dezelfde adressen als op de oude WordPress-site.
const { company } = site;
const find = (slug: string) => legal.find((p) => p.slug === slug);

export function legalMetadata(slug: string, lang: Lang): Metadata {
  const p = find(slug);
  if (!p) return {};
  // Eigen beschrijving per pagina: de eerste alinea uit het CMS, zonder HTML, afgekapt op een woordgrens.
  const t = translatorFor(lang);
  const text = t((p.body.match(/<p>([\s\S]*?)<\/p>/)?.[1] ?? "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim());
  const description = text.length > 155 ? `${text.slice(0, 152).replace(/\s+\S*$/, "")}…` : text || undefined;
  const title = t(p.title);
  return { title, ...pageMetadata(`/${p.slug}`, lang, `${title} | THOBY3`, description) };
}

export function LegalPage({ slug }: { slug: string }) {
  const p = find(slug);
  if (!p) notFound();
  return (
    <article className="mx-auto max-w-3xl px-5 pb-24 pt-40 lg:pb-32">
      <h1 className="display text-4xl md:text-5xl">{p.title}</h1>
      {/* Inhoud uit het CMS; scripts, event-handlers en javascript:-links worden bij de build geweigerd (scripts/check-content.mjs). */}
      <div className="legal mt-12" dangerouslySetInnerHTML={{ __html: p.body }} />
      {/* Wettelijk verplichte identiteit van de verkoper (art. 3:15d BW), altijd gelijk aan de footer (CMS: Bedrijfsgegevens). */}
      {(company.kvk || company.btw || company.address) && (
        <section className="legal">
          <h2>Bedrijfsgegevens</h2>
          <ul>
            <li>{company.name || "THOBY3"}</li>
            {company.address && <li>{company.address}</li>}
            {company.kvk && <li>KvK-nummer: {company.kvk}</li>}
            {company.btw && <li>Btw-id: {company.btw}</li>}
            <li>{site.contact.email} · {site.contact.phone}</li>
          </ul>
        </section>
      )}
    </article>
  );
}
