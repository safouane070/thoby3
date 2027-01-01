import { translatorFor } from "@/lib/dicts";
import type { Lang } from "@/lib/translate";

/** Gegevens voor Google, in de taal van de pagina. Alleen teksten die in de woordenlijst staan veranderen. */
export function JsonLd({ data, lang }: { data: object; lang: Lang }) {
  const t = translatorFor(lang);
  const text = JSON.stringify(data, (_, v) => (typeof v === "string" ? t(v) : v));
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: text.replace(/</g, "\\u003c") }} />;
}
