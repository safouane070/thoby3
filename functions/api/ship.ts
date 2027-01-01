// /api/ship?id=tr_…&sig=…: de knop uit de winkelmail. GET toont een formulier (mailscanners openen links, dus GET verstuurt
// nooit iets), POST stuurt de klant het verzendbericht met de volglink. Een volglink en geen losse code: die werkt bij elke vervoerder.
import { translatorFor } from "../../lib/dicts";
import { isLang } from "../../lib/translate";
import { checkShip, esc, orderMail, send, shopEmail } from "../_mail";
import { mollie, type Ctx, type Payment } from "../_mollie";

const page = (title: string, body: string, status = 200) => new Response(`<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title} | THOBY3</title><style>
body{margin:0;background:#f3f3f1;color:#0b0b0b;font:16px/1.6 system-ui,sans-serif}main{max-width:30rem;margin:0 auto;padding:3rem 1.25rem}h1{font-size:2rem;line-height:1.1;letter-spacing:-.03em;margin:0 0 1rem}
label{display:block;font-weight:500;margin:1.5rem 0 .5rem}input{box-sizing:border-box;width:100%;padding:.9rem;border:1px solid #bbb;border-radius:12px;font:inherit}button{margin-top:1rem;width:100%;padding:1rem;border:0;border-radius:99px;background:#0b0b0b;color:#fff;font:inherit;font-weight:600;cursor:pointer}.err{color:#a3341f}</style></head><body><main><h1>${title}</h1>${body}</main></body></html>`,
  { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });

const form = (p: Payment, error = "") => {
  const a = p.shippingAddress!;
  return page("Pakket verzonden", `<p>Bestelling <strong>${esc(p.metadata?.order)}</strong><br>${esc(`${a.givenName} ${a.familyName}`)}, ${esc(a.city)}</p>
${p.metadata?.shipped ? `<p><strong>Al gemeld op ${esc(p.metadata.shipped)}.</strong> Nog een keer versturen kan, bijvoorbeeld als de link niet klopte.</p>` : ""}
<form method="post"><label for="url">Volglink van de vervoerder</label><input id="url" name="url" type="url" required placeholder="https://" autocomplete="off">
${error ? `<p class="err" role="alert">${error}</p>` : ""}<button>Stuur naar ${esc(a.email)}</button></form>`, error ? 400 : 200);
};

export async function onRequest({ request, env }: Ctx) {
  const q = new URL(request.url).searchParams;
  const id = q.get("id") ?? "";
  if (!/^tr_\w+$/.test(id) || !(await checkShip(env, id, q.get("sig") ?? ""))) return page("Deze link klopt niet", "<p>Open de knop in de mail van de bestelling opnieuw.</p>", 403);
  try {
    const p = await mollie<Payment>(env, `payments/${id}`);
    if (p.status !== "paid" || !p.shippingAddress) return page("Niet betaald", "<p>Deze bestelling is niet (meer) betaald. Verstuur hem niet.</p>", 409);
    if (request.method !== "POST") return form(p);

    const link = String((await request.formData().catch(() => null))?.get("url") ?? "").trim();
    if (!/^https:\/\/[^\s/]+\.[^\s]+$/.test(link) || link.length > 1000) return form(p, "Plak de hele link, beginnend met https://");

    const customer = p.shippingAddress;
    const lang = isLang(p.metadata?.lang) ? p.metadata.lang : "nl";
    await send(env, customer.email, translatorFor(lang)(`Je bestelling ${p.metadata?.order} is onderweg`), orderMail(p, {
      lang,
      intro: `Assalamu'alaikum ${customer.givenName}, je pakket is onderweg. Met de knop hieronder zie je waar het is.`,
      button: { text: "Volg je pakket", href: link },
      note: "Vragen? Antwoord op deze mail. Een andere maat ruil je gratis binnen 14 dagen.",
    }), shopEmail(env));
    const day = new Date().toLocaleDateString("nl-NL", { timeZone: "Europe/Amsterdam" });
    // De mail is al weg: mislukt alleen het afvinken, dan is dat geen fout voor de winkel.
    await mollie(env, `payments/${id}`, "PATCH", { metadata: { ...p.metadata, shipped: day } }).catch((e) => console.error(e));
    return page("Verstuurd", `<p>${esc(customer.givenName)} heeft de volglink gekregen op ${esc(customer.email)}.</p>`);
  } catch (e) {
    console.error(e);
    return page("Dat lukte niet", "<p>Er is niets verstuurd. Probeer het over een paar minuten opnieuw.</p>", 502);
  }
}
