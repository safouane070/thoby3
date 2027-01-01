// Zet na de build de pagina's onder out/en, out/de… om naar hun eigen taal, zodat Google en bezoekers zonder JavaScript de
// vertaling in de HTML vinden. lib/language.ts houdt daarna in de browser nieuwe tekst bij.
// Draait met --experimental-strip-types: oudere Node 22-versies (zoals bij Cloudflare) lezen TypeScript niet vanzelf.
import fs from "node:fs";
import path from "node:path";
import { translateHtml } from "../lib/translate-html.mjs";
import { FOREIGN, translator } from "../lib/translate.ts";

const root = path.resolve(import.meta.dirname, "..");
let made = 0;
for (const lang of FOREIGN) {
  const t = translator(lang, JSON.parse(fs.readFileSync(path.join(root, `i18n/${lang}.json`), "utf8")));
  const dir = path.join(root, "out", lang);
  const files = [`${dir}.html`, ...fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith(".html")).map((f) => path.join(dir, f))];
  for (const f of files) { fs.writeFileSync(f, translateHtml(fs.readFileSync(f, "utf8"), lang, t)); made++; }
}
console.log(`talen: ${made} pagina's vertaald in out/`);
