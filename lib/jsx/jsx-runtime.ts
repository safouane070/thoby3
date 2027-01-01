// Eigen JSX-runtime (tsconfig: jsxImportSource). De pagina's onder /en, /de… staan al vertaald in de HTML
// (scripts/translate-html.mjs), terwijl de componenten Nederlands schrijven. Zonder dit ziet React dat verschil als fout en
// tekent het de hele pagina opnieuw. Met suppressHydrationWarning op elk element met tekst laat React de vertaling staan.
import { Fragment, jsx as reactJsx, jsxs as reactJsxs } from "react/jsx-runtime";

export type { JSX } from "react/jsx-runtime";
export { Fragment };

type Args = Parameters<typeof reactJsx>;
export function allowTranslation(type: Args[0], props: unknown) {
  const p = props as { children?: unknown; suppressHydrationWarning?: boolean };
  const c = p.children;
  if (type !== Fragment && (typeof c === "string" || (Array.isArray(c) && c.some((x) => typeof x === "string")))) p.suppressHydrationWarning = true;
  return props as Args[1];
}
export const jsx = (type: Args[0], props: Args[1], key?: Args[2]) => reactJsx(type, allowTranslation(type, props), key);
export const jsxs = (type: Args[0], props: Args[1], key?: Args[2]) => reactJsxs(type, allowTranslation(type, props), key);
