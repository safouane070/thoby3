/** De stappen van bezoek tot betaling, in volgorde. Gedeeld door de site (lib/track.ts) en het overzicht (/api/stats). */
export const STEPS = [
  ["visit", "Site bezocht"], ["product", "Product bekeken"], ["size", "Maat gekozen"], ["cart", "In winkelwagen"],
  ["checkout", "Afrekenen geopend"], ["pay", "Naar de betaling"], ["paid", "Betaald"],
] as const;
export type Step = (typeof STEPS)[number][0];
