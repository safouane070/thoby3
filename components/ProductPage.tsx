import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ProductDetail } from "@/components/ProductDetail";
import { getProduct, products, type Product } from "@/lib/products";
import { Reviews, TrustScore } from "@/components/Reviews";
import { translatorFor } from "@/lib/dicts";
import { localPath } from "@/lib/paths";
import { SITE_URL, pageMetadata } from "@/lib/seo";
import { average, reviews, reviewsFor } from "@/lib/reviews";
import type { Lang } from "@/lib/translate";
import { JsonLd } from "@/components/JsonLd";
import { COUNTRIES, shippingCents } from "@/lib/order";
import { ProductCard } from "@/components/ProductCard";
import { GiftStrip } from "@/components/GiftStrip";

// Zoektermen waarmee mensen kopen: "thobe" + "heren" + de stof in de titel, de maatkeuze en het cadeau in de beschrijving.
const seoTitle = (p: Product) => (p.kind === "thobe" ? `Thobe ${p.name} voor heren, satijnkatoen` : p.name);
const SIZES_AND_GIFT = "Slank of breed in S t/m XL, even lang. Gratis musk en siwak, gratis maatruil binnen 14 dagen.";

export function productMetadata(slug: string, lang: Lang): Metadata {
  const p = getProduct(slug);
  if (!p) return {};
  const t = translatorFor(lang);
  const title = t(seoTitle(p)); // via de template: "Thobe White Desert voor heren, satijnkatoen | THOBY3"
  const description = p.kind === "thobe" ? `${t(p.tagline)} ${t(SIZES_AND_GIFT)}` : t(p.description[0] ?? p.tagline);
  return { title, ...pageMetadata(`/product/${p.slug}`, lang, `${title} | THOBY3`, description, p.images.primary) };
}

export function ProductPage({ slug, lang }: { slug: string; lang: Lang }) {
  const product = getProduct(slug);
  if (!product) notFound();

  const t = translatorFor(lang);
  const url = SITE_URL + localPath(`/product/${product.slug}`, lang);
  const own = reviewsFor(product.slug);
  // Google wil absolute URL's; sterren alleen op basis van reviews over dít product.
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.kind === "thobe" ? `Thobe ${product.name}` : product.name,
    description: [product.tagline, ...product.description].map(t).join(" "),
    image: product.gallery.map((src) => SITE_URL + src),
    url,
    sku: product.slug,
    brand: { "@type": "Brand", name: "THOBY3" },
    ...(own.length > 0 && {
      aggregateRating: { "@type": "AggregateRating", ratingValue: average(own), reviewCount: own.length, bestRating: 5, worstRating: 1 },
      review: own.map((r) => ({
        "@type": "Review",
        author: { "@type": "Person", name: r.name },
        reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5, worstRating: 1 },
        reviewBody: r.text,
        ...(r.date && { datePublished: r.date }),
      })),
    }),
    offers: {
      "@type": "Offer",
      url,
      price: product.price.toFixed(2),
      priceCurrency: product.currency,
      itemCondition: "https://schema.org/NewCondition",
      availability: product.soldOut ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
      // Verzendkosten per land voor dit ene product, met dezelfde regel als het afrekenen (lib/order.ts).
      shippingDetails: COUNTRIES.map((c) => {
        const [min, max = min] = c.days.match(/\d+/g)!.map(Number);
        return {
          "@type": "OfferShippingDetails",
          shippingRate: { "@type": "MonetaryAmount", value: (shippingCents(c.country, Math.round(product.price * 100))! / 100).toFixed(2), currency: "EUR" },
          shippingDestination: { "@type": "DefinedRegion", addressCountry: c.country },
          // Vóór 17:00 besteld (ma–za) gaat dezelfde dag weg: 0–1 dag verwerking, dan de looptijd uit het CMS.
          deliveryTime: {
            "@type": "ShippingDeliveryTime",
            handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" },
            transitTime: { "@type": "QuantitativeValue", minValue: min, maxValue: max, unitCode: "DAY" },
          },
        };
      }),
      hasMerchantReturnPolicy: {
        "@type": "MerchantReturnPolicy",
        applicableCountry: "NL",
        returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
        merchantReturnDays: 14,
        returnMethod: "https://schema.org/ReturnByMail",
        returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
      },
    },
  };

  // Alleen wat nu leverbaar is: een uitverkochte thobe staat al als kleurstaal bij het product. Op een thobepagina
  // tonen we de andere thobes; musk en siwak staan in hun eigen strook eronder.
  const others = products.filter((p) => p.slug !== product.slug && !p.soldOut && (product.kind !== "thobe" || p.kind === "thobe"));

  return (
    <>
      <JsonLd data={jsonLd} lang={lang} />
      {/* De score gaat over de winkel en komt van Trustpilot: wel tonen, niet in de gegevens voor Google (hierboven). */}
      <ProductDetail key={product.slug} product={product} score={<TrustScore />} />
      {/* Reviews over déze thobe eerst, daarna die over de winkel. Alleen de eigen reviews tellen mee voor Google (hierboven). */}
      {product.kind === "thobe" && <Reviews items={[...own, ...reviews.filter((r) => r.product !== product.slug)]} className="overflow-hidden border-t border-line py-14 lg:py-24" />}
      <section aria-labelledby="meer-title" className="mx-auto max-w-[1440px] border-t border-line px-5 pb-24 pt-16 lg:px-10 lg:pb-28">
        <h2 id="meer-title" className="display text-[clamp(2rem,3.2vw,2.75rem)]">Meer van THOBY3</h2>
        {/* Andere thobes als kaart, musk en siwak in hun eigen strook: geen kleine voorwerpen in grote lege vlakken. */}
        {/* Eén kaart: strook ernaast (zoals op de homepage), anders staat er één kaartje in een leeg vlak. */}
        <div className={`mt-8 grid gap-6 ${others.length === 1 ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:items-start" : ""}`}>
          {others.length > 0 && (
            // Kolommen naar het aantal: nooit een halve rij leeg (2 kaarten = 2 kolommen, 3 = 3, 4+ = 4).
            <div className={`grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-5 lg:gap-x-6 ${["", "lg:grid-cols-1", "", "lg:grid-cols-3"][others.length] ?? "lg:grid-cols-4"}`}>
              {others.map((p) => <ProductCard key={p.slug} product={p} />)}
            </div>
          )}
          {product.kind === "thobe" && <GiftStrip />}
        </div>
      </section>
    </>
  );
}
