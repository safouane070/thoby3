// Vertaalt de HTML die Next bij de build schrijft (scripts/translate-html.mjs). Zelfde regels als lib/language.ts in de browser.
// React zet < en > in tekst en attributen altijd om, dus opdelen op tags is hier betrouwbaar.

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', "#x27": "'", "#39": "'", nbsp: "\u00a0" };
const decode = (s) => s.replace(/&(amp|lt|gt|quot|#x27|#39|nbsp);/g, (_, e) => ENTITIES[e]);
const encode = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function translateHtml(html, lang, t) {
  let skip = 0; // diepte binnen een translate="no"
  let words = []; // de vertaalde woorden van een kop die per woord animeert (data-line)
  let word; // het woord dat in het volgende data-word hoort
  return html.replace(/(<(script|style)\b[^>]*>)([\s\S]*?)(<\/\2>)|<!--[\s\S]*?-->|<!doctype[^>]*>|<(\/?)([a-zA-Z][\w-]*)([^>]*)>|[^<]+/gi, (all, raw, _r, _b, _e, close, name, attrs) => {
    if (raw || /^<!/.test(all)) return all;
    if (!name) {
      if (skip) return all;
      if (word !== undefined) { const w = word; word = undefined; return encode(w); }
      return encode(t(decode(all)));
    }
    const tag = name.toLowerCase();
    const leaf = VOID.has(tag) || attrs.endsWith("/");
    if (close) { if (skip) skip--; return all; }
    if (tag === "html") return all.replace(/ lang="[^"]*"/, ` lang="${lang}"`).replace(/ dir="[^"]*"/, ` dir="${lang === "ar" ? "rtl" : "ltr"}"`);
    if (skip || / translate="no"/.test(attrs)) { if (!leaf) skip++; return all; }
    const line = attrs.match(/ data-line="([^"]*)"/);
    if (line) {
      const nl = decode(line[1]), n = nl.split(" ").length, to = t(nl).split(" ");
      words = Array.from({ length: n }, (_, i) => (i < n - 1 ? to[i] ?? "" : to.slice(i).join(" ")));
    }
    if (/ data-word[ ="]|data-word$/.test(attrs) && words.length) word = words.shift();
    return all.replace(/ (aria-label|alt|placeholder|title)="([^"]+)"/g, (_, a, v) => ` ${a}="${encode(t(decode(v)))}"`);
  });
}
