// Elke taal heeft eigen adressen: /product/x is Nederlands, /en/product/x Engels. Afrekenen heeft één adres voor alle talen
// (staat niet in Google) en onthoudt de taal van de winkel.
import { isLang, type Lang } from "./translate";

export const langOf = (path: string): Lang | undefined => {
  const first = path.split("/")[1];
  return isLang(first) && first !== "nl" ? first : undefined;
};
/** Het pad zonder taal: /en/product/x wordt /product/x, /en wordt /. */
// Eén schuine streep vooraan: "/en//ander.nl" zou anders naar een andere site sturen.
export const withoutLang = (path: string) => (langOf(path) ? path.slice(3) || "/" : path).replace(/^\/+/, "/");
export const isCheckout = (path: string) => /^\/afrekenen(?=[/?#]|$)/.test(path);
/** Hetzelfde adres in een andere taal. Externe links, afrekenen en adressen die al een taal hebben blijven zoals ze zijn. */
export const localPath = (href: string, lang: Lang) => {
  if (lang === "nl" || !/^\/(?!\/)/.test(href) || isCheckout(href) || langOf(href)) return href;
  return `/${lang}${href.replace(/^\/(?=[#?]|$)/, "")}`;
};
