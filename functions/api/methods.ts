// GET /api/methods?amount=<centen>&country=NL: de betaalmethodes die Mollie voor dit bedrag en land aanbiedt,
// zodat /afrekenen ze in de eigen stijl kan tonen (en niet Mollie's keuzescherm).
import { mollieLocale } from "../../lib/translate";
import { MANUAL_ONLY, amount, json, mollie, type Ctx } from "../_mollie";

type Method = { id: string; description: string; image: { svg: string } };

export async function onRequestGet({ request, env, waitUntil }: Ctx) {
  const url = new URL(request.url);
  const cents = Number(url.searchParams.get("amount"));
  const country = url.searchParams.get("country") ?? "NL";
  if (!Number.isInteger(cents) || cents < 100 || !/^[A-Z]{2}$/.test(country)) return json({ error: "Ongeldig bedrag of land." }, 400);
  const q = new URLSearchParams({ "amount[value]": amount(cents).value, "amount[currency]": "EUR", locale: mollieLocale(url.searchParams.get("lang")), billingCountry: country, sequenceType: "oneoff" });
  const testmode = env.MOLLIE_API_KEY?.startsWith("test_");

  // Vijf minuten bewaren (Cloudflare-cache en browser): de methodes hangen alleen af van bedrag, land en taal.
  // De sleutel is de vraag aan Mollie zelf, dus losse extra parameters in de URL maken geen nieuwe kopie; test en live
  // staan apart, zodat er na het live zetten geen testantwoord blijft hangen. Op *.pages.dev doet deze cache niets.
  const cache = (caches as unknown as { default: Cache }).default;
  const key = `${url.origin}/api/methods?${q}&testmode=${testmode}`;
  const hit = await cache.match(key).catch(() => undefined);
  if (hit) return hit;

  try {
    // Tegelijk opvragen: zonder MOLLIE_PROFILE_ID kost het profiel van de API-sleutel een tweede call naar Mollie.
    const [res, profileId] = await Promise.all([
      mollie<{ _embedded: { methods: Method[] } }>(env, `methods?${q}`),
      // Nodig voor de kaartvelden (Mollie Components); het profiel-ID is niet geheim.
      env.MOLLIE_PROFILE_ID || mollie<{ id: string }>(env, "profiles/me").then((p) => p.id),
    ]);
    const response = json({
      methods: res._embedded.methods.filter((m) => !MANUAL_ONLY.includes(m.id)).map((m) => ({ id: m.id, description: m.description, image: m.image.svg })),
      profileId,
      testmode,
    });
    response.headers.set("Cache-Control", "public, max-age=300");
    // Mislukt het bewaren, dan heeft de klant daar geen last van.
    waitUntil(cache.put(key, response.clone()).catch((e) => console.error(e)));
    return response;
  } catch (e) {
    console.error(e);
    return json({ error: "Betaalmethodes laden lukt nu even niet. Ververs de pagina of probeer het zo opnieuw." }, 502);
  }
}
