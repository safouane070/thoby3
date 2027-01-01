// Vertalen met eigen woordenlijsten (i18n/*.json, sleutel = de Nederlandse tekst). Gedeeld door de site en de ordermail.
// Geen Google Translate zoals bij Koobs: die vervangt tekstknopen, en dan loopt React vast op een oude prijs of knoptekst.
export const LANGS = [
  ["nl", "Nederlands"], ["en", "English"], ["de", "Deutsch"], ["fr", "Français"], ["it", "Italiano"],
  ["da", "Dansk"], ["es", "Español"], ["no", "Norsk"], ["ar", "العربية"],
] as const;
export type Lang = (typeof LANGS)[number][0];
/** De talen met een eigen voorvoegsel in het adres (/en/…); Nederlands staat zonder. */
export const FOREIGN = LANGS.map(([code]) => code).filter((c) => c !== "nl");
export type Dict = Record<string, string>;

/** localStorage-sleutel van de gekozen taal; in sessionStorage de taal van de winkelpagina; ook gelezen door het script in app/layout.tsx. */
export const LANG_KEY = "thoby3.lang";
export const isLang = (v: unknown): v is Lang => LANGS.some(([code]) => code === v);

// Mollie kent geen Arabisch: daar wordt de betaalpagina Engels.
const MOLLIE = { nl: "nl_NL", en: "en_GB", de: "de_DE", fr: "fr_FR", it: "it_IT", da: "da_DK", es: "es_ES", no: "nb_NO", ar: "en_GB" };
export const mollieLocale = (lang: unknown) => MOLLIE[isLang(lang) ? lang : "nl"];

/**
 * Maakt een vertaalfunctie. Een sleutel met {} is een patroon ("Kies maat {}"); {1}, {2}… in de vertaling zijn de
 * gevonden stukken, die zelf ook vertaald worden. Onbekende tekst (net gewijzigd in het CMS) blijft Nederlands.
 */
export function translator(lang: Lang, dict: Dict) {
  const patterns = Object.entries(dict).filter(([k]) => k.includes("{}")).map(([k, to]) => ({
    re: new RegExp(`^${k.split("{}").map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("(.+?)")}$`), to,
  }));
  const lookup = (key: string): string | undefined => {
    if (Object.hasOwn(dict, key)) return dict[key];
    for (const { re, to } of patterns) {
      const m = key.match(re);
      if (m) return to.replace(/\{(\d)\}/g, (_, n) => t(m[Number(n)]));
    }
  };
  const t = (text: string): string => {
    const key = text.replace(/\s+/g, " ").trim();
    // Witruimte aan de randen blijft staan: React zet "Maat " en "M-1" als losse stukjes naast elkaar.
    const hit = key && lookup(key);
    const out = hit ? text.match(/^\s*/)![0] + hit + text.match(/\s*$/)![0] : text;
    if (lang !== "en" && lang !== "ar") return out;
    const point = out.replace(/(\d),(\d{1,2})(?!\d)/g, "$1.$2");
    // Arabisch: zet prijzen, bereiken en +/-getallen tussen onzichtbare isolatietekens, anders draait de zin ze om (195–187).
    return lang === "ar" ? point.replace(/(?<![\u2066A-Z\d])(?:€\s?\d+(?:\.\d+)*|\d+[–-]\d+|[+-]\d[\d ]*)/g, "\u2066$&\u2069") : point;
  };
  return t;
}
