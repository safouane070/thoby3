// POST /api/mollie-webhook (id=tr_…): Mollie meldt alleen dát er iets veranderde. We halen de betaling zelf op
// (de inhoud van de melding vertrouwen we niet) en sturen bij "betaald" de ordermail naar de winkel en de klant.
import { translatorFor } from "../../lib/dicts";
import { isLang } from "../../lib/translate";
import { eur, orderMail, send, shopEmail, signShip } from "../_mail";
import { mollie, type Ctx, type Payment } from "../_mollie";
import { count } from "../_stats";

const NOTE = "Vragen? Antwoord op deze mail. Vóór 17:00 besteld (ma–za), dezelfde dag verzonden. Een andere maat ruil je gratis binnen 14 dagen.";

export async function onRequestPost({ request, env }: Ctx) {
  const id = String((await request.formData().catch(() => null))?.get("id") ?? "");
  if (!/^tr_\w+$/.test(id)) return new Response("unknown id", { status: 400 });
  const p = await mollie<Payment>(env, `payments/${id}`);
  // Mollie kan een melding vaker sturen: een bestelling krijgt maar één keer mail.
  if (p.status !== "paid" || p.metadata?.mailed === true || !p.shippingAddress) return new Response("ok");

  const shop = shopEmail(env);
  const customer = p.shippingAddress;
  const lang = isLang(p.metadata?.lang) ? p.metadata.lang : "nl";
  const mark = (mailed: boolean | "shop") => mollie(env, `payments/${id}`, "PATCH", { metadata: { ...p.metadata, mailed } });
  try {
    // De winkelmail meteen afvinken: mislukt de klantmail, dan herhaalt Mollie de melding (tot 10×) alleen voor de klant.
    if (p.metadata?.mailed !== "shop") {
      await send(env, shop, `Nieuwe bestelling ${p.metadata?.order} · ${eur(p.amount.value)}`,
        orderMail(p, {
          intro: `Nieuwe bestelling van ${customer.givenName} ${customer.familyName}${lang === "nl" ? "" : ` (taal: ${lang})`}. Betaald en klaar om te versturen.`,
          button: { text: "Verzonden? Stuur de track & trace", href: `${new URL(request.url).origin}/api/ship?id=${id}&sig=${await signShip(env, id)}` },
          note: "Met de knop hierboven plak je de volglink van de vervoerder. De klant krijgt dan meteen het verzendbericht in zijn eigen taal.",
        }), customer.email);
      await mark("shop");
      await count(env, "paid");
    }
    await send(env, customer.email, translatorFor(lang)(`Je bestelling ${p.metadata?.order} bij THOBY3`),
      orderMail(p, { lang, note: NOTE, intro: `Assalamu'alaikum ${customer.givenName}, dank je voor je bestelling. Je betaling is binnen en we pakken alles voor je in. Zodra je pakket onderweg is, krijg je de track & trace.` }), shop);
  } catch (e) {
    console.error(e);
    // 500: Mollie probeert het later opnieuw.
    return new Response("mail failed", { status: 500 });
  }
  await mark(true);
  return new Response("ok");
}
