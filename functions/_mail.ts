// De mails van de winkel: één opmaak voor de bestelling en het verzendbericht, verstuurd via Resend.
import { translatorFor } from "../lib/dicts";
import type { Lang } from "../lib/translate";
import type { Env, Payment } from "./_mollie";

export const esc = (s = "") => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const eur = (value: string) => `€${value.replace(".", ",")}`;
export const shopEmail = (env: Env) => env.ORDER_EMAIL || "info@thoby3.com";

type Content = { lang?: Lang; intro: string; button?: { text: string; href: string }; note: string };

/** Bestelling met regels en adres. De winkel krijgt de mail in het Nederlands, de klant in de taal waarin hij bestelde. */
export function orderMail(p: Payment, { lang = "nl", intro, button, note }: Content) {
  const t = translatorFor(lang);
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
${button ? `<p style="margin:0 0 24px"><a href="${esc(button.href)}" style="display:inline-block;background:#151516;color:#f4f1ec;text-decoration:none;font-weight:700;padding:14px 24px;border-radius:999px">${esc(t(button.text))}</a></p>` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${(p.lines ?? []).map((l) => row(`${l.quantity}× ${esc(t(l.description))}`, l.totalAmount.value === "0.00" ? t("gratis") : t(eur(l.totalAmount.value)))).join("")}
<tr><td style="padding:14px 0 0;font-weight:700">${t("Totaal incl. btw")}</td><td style="padding:14px 0 0;text-align:${end};font-weight:700">${t(eur(p.amount.value))}</td></tr>
</table>
${address ? `${label(t("Bezorgadres"))}<p style="margin:0">${address}</p>` : ""}
</td></tr>
<tr><td style="padding:18px 28px;font-size:13px;color:#5a544c">${esc(t(note))}</td></tr>
</table></td></tr></table></body></html>`;
}

export async function send(env: Env, to: string, subject: string, html: string, replyTo: string) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.MAIL_FROM || "THOBY3 <bestellingen@thoby3.com>", to, subject, html, reply_to: replyTo }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
}

const key = (env: Env) => crypto.subtle.importKey("raw", new TextEncoder().encode(env.MOLLIE_API_KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
const shipText = (id: string) => new TextEncoder().encode(`ship:${id}`);

/** Handtekening onder de verzendlink: alleen wie de winkelmail heeft, kan die bestelling op verzonden zetten. */
export async function signShip(env: Env, id: string) {
  const sig = await crypto.subtle.sign("HMAC", await key(env), shipText(id));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export async function checkShip(env: Env, id: string, sig: string) {
  if (!/^[0-9a-f]{64}$/.test(sig)) return false;
  return crypto.subtle.verify("HMAC", await key(env), Uint8Array.from(sig.match(/../g)!, (h) => parseInt(h, 16)), shipText(id));
}
