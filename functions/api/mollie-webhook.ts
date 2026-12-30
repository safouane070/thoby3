// POST /api/mollie-webhook (id=tr_…): Mollie meldt alleen dát er iets veranderde. We halen de betaling zelf op
// (de inhoud van de melding vertrouwen we niet) en sturen bij "betaald" de ordermail naar de winkel en de klant.
import ar from "../../i18n/ar.json";
import da from "../../i18n/da.json";
import de from "../../i18n/de.json";
import en from "../../i18n/en.json";
import es from "../../i18n/es.json";
import fr from "../../i18n/fr.json";
import it from "../../i18n/it.json";
import no from "../../i18n/no.json";
import { isLang, translator, type Lang } from "../../lib/translate";
import { mollie, type Ctx, type Env, type Payment } from "../_mollie";

const DICTS: Record<Lang, Record<string, string>> = { nl: {}, en, de, fr, it, da, es, no, ar };

const esc = (s = "") => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const eur = (value: string) => `€${value.replace(".", ",")}`;

/** De winkel krijgt de mail in het Nederlands, de klant in de taal waarin hij bestelde. */
function orderMail(p: Payment, intro: string, lang: Lang = "nl") {
  const t = translator(lang, DICTS[lang]);
  const [dir, end] = lang === "ar" ? ["rtl", "left"] : ["ltr", "right"];
  const a = p.shippingAddress;
  const row = (l: string, r: string) => `<tr><td style="padding:10px 0;border-bottom:1px solid #dcd5cb">${l}</td><td style="padding:10px 0 10px 16px;border-bottom:1px solid #dcd5cb;text-align:${end};white-space:nowrap">${r}</td></tr>`;
  const label = (s: string) => `<p style="margin:24px 0 4px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#5a544c">${s}</p>`;
  const address = a ? [`${a.givenName} ${a.familyName}`, a.streetAndNumber, `${a.postalCode} ${a.city}`, a.country, a.email, p.metadata?.phone].filter(Boolean).map((x) => esc(x)).join("<br>") : "";
  return `<!doctype html><html lang="${lang}" dir="${dir}"><body style="margin:0;background:#e8e2da;color:#151516;font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e8e2da"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="background:#151516;color:#f4f1ec;padding:22px 28px;border-bottom:1px solid #d2b15c;font-weight:800;letter-spacing:.2em;font-size:18px">THOBY3</td></tr>
<tr><td style="background:#f4f1ec;padding:28px">
${label(esc(t(`Bestelling ${p.metadata?.order}`)))}
<p style="margin:0 0 20px">${esc(t(intro))}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${(p.lines ?? []).map((l) => row(`${l.quantity}× ${esc(t(l.description))}`, l.totalAmount.value === "0.00" ? t("gratis") : t(eur(l.totalAmount.value)))).join("")}
<tr><td style="padding:14px 0 0;font-weight:700">${t("Totaal incl. btw")}</td><td style="padding:14px 0 0;text-align:${end};font-weight:700">${t(eur(p.amount.value))}</td></tr>
</table>
${address ? `${label(t("Bezorgadres"))}<p style="margin:0">${address}</p>` : ""}
</td></tr>
<tr><td style="padding:18px 28px;font-size:13px;color:#5a544c">${t("Vragen? Antwoord op deze mail. Vóór 17:00 besteld (ma–za), dezelfde dag verzonden. Een andere maat ruil je gratis binnen 14 dagen.")}</td></tr>
</table></td></tr></table></body></html>`;
}

async function send(env: Env, to: string, subject: string, html: string, replyTo: string) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.MAIL_FROM || "THOBY3 <bestellingen@thoby3.com>", to, subject, html, reply_to: replyTo }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
}

export async function onRequestPost({ request, env }: Ctx) {
  const id = String((await request.formData().catch(() => null))?.get("id") ?? "");
  if (!/^tr_\w+$/.test(id)) return new Response("unknown id", { status: 400 });
  const p = await mollie<Payment>(env, `payments/${id}`);
  // Mollie kan een melding vaker sturen: een bestelling krijgt maar één keer mail.
  if (p.status !== "paid" || p.metadata?.mailed === true || !p.shippingAddress) return new Response("ok");

  const shop = env.ORDER_EMAIL || "info@thoby3.com";
  const customer = p.shippingAddress;
  const lang = isLang(p.metadata?.lang) ? p.metadata.lang : "nl";
  const mark = (mailed: boolean | "shop") => mollie(env, `payments/${id}`, "PATCH", { metadata: { ...p.metadata, mailed } });
  try {
    // De winkelmail meteen afvinken: mislukt de klantmail, dan herhaalt Mollie de melding (tot 10×) alleen voor de klant.
    if (p.metadata?.mailed !== "shop") {
      await send(env, shop, `Nieuwe bestelling ${p.metadata?.order} · ${eur(p.amount.value)}`,
        orderMail(p, `Nieuwe bestelling van ${customer.givenName} ${customer.familyName}${lang === "nl" ? "" : ` (taal: ${lang})`}. Betaald en klaar om te versturen.`), customer.email);
      await mark("shop");
    }
    await send(env, customer.email, translator(lang, DICTS[lang])(`Je bestelling ${p.metadata?.order} bij THOBY3`),
      orderMail(p, `Assalamu'alaikum ${customer.givenName}, dank je voor je bestelling. Je betaling is binnen en we pakken alles voor je in. Zodra je pakket onderweg is, krijg je de track & trace.`, lang), shop);
  } catch (e) {
    console.error(e);
    // 500: Mollie probeert het later opnieuw.
    return new Response("mail failed", { status: 500 });
  }
  await mark(true);
  return new Response("ok");
}
