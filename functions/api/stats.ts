// GET /api/stats: waar haken bezoekers af? De browser vraagt om een wachtwoord (STATS_PASSWORD); de gebruikersnaam mag alles zijn.
import { STEPS } from "../../lib/steps";
import type { Ctx } from "../_mollie";
import { day } from "../_stats";

const hash = async (s: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
async function allowed(header: string | null, password: string) {
  let given = "";
  try { given = new TextDecoder().decode(Uint8Array.from(atob(header?.match(/^Basic (.+)$/)?.[1] ?? ""), (c) => c.charCodeAt(0))); } catch {}
  const [a, b] = await Promise.all([hash(given.slice(given.indexOf(":") + 1)), hash(password)]);
  return a.reduce((diff, x, i) => diff | (x ^ b[i]), 0) === 0;
}

export async function onRequestGet({ request, env }: Ctx) {
  const headers = { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" };
  if (!env.DB || !env.STATS_PASSWORD) return new Response("Statistieken staan nog uit: koppel DB en STATS_PASSWORD (zie README).", { status: 503 });
  if (!(await allowed(request.headers.get("Authorization"), env.STATS_PASSWORD))) return new Response("Wachtwoord nodig", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="THOBY3", charset="UTF-8"' } });

  const asked = Number(new URL(request.url).searchParams.get("dagen"));
  const days = [7, 30, 90].includes(asked) ? asked : 30;
  const { results } = await env.DB.prepare("SELECT step, SUM(n) AS n FROM stats WHERE day > ? GROUP BY step").bind(day(Date.now() - days * 864e5)).all<{ step: string; n: number }>()
    .catch((e) => { if (/no such table/i.test(String(e))) return { results: [] }; throw e; });
  const n = Object.fromEntries(results.map((r) => [r.step, r.n]));
  const top = Math.max(1, ...STEPS.map(([id]) => n[id] ?? 0));
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");
  const rows = STEPS.map(([id, label], i) => {
    const v = n[id] ?? 0, before = i ? n[STEPS[i - 1][0]] ?? 0 : 0;
    return `<tr><th scope="row">${label}<i style="width:${(v / top) * 100}%"></i></th><td>${v}</td><td>${i ? pct(v, before) : ""}</td><td>${i ? pct(v, n.visit ?? 0) : ""}</td></tr>`;
  }).join("");
  return new Response(`<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Statistieken | THOBY3</title><style>
body{margin:0;color:#0b0b0b;font:16px/1.5 system-ui,sans-serif}main{max-width:44rem;margin:0 auto;padding:3rem 1.25rem}h1{font-size:2rem;letter-spacing:-.03em;margin:0}nav{display:flex;gap:1rem;margin:1rem 0 2rem}a{color:inherit}a[aria-current]{font-weight:700;text-decoration:none}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{padding:.8rem .5rem .8rem 0;text-align:right;border-bottom:1px solid #e5e5e5;vertical-align:top}th:first-child{text-align:left;width:50%}tbody th{font-weight:500}i{display:block;height:6px;margin-top:6px;border-radius:9px;background:#0b0b0b}thead th{font-size:.8rem;color:#6b6b6b;font-weight:500}p{color:#6b6b6b;font-size:.875rem}</style></head><body><main>
<h1>Waar haken bezoekers af?</h1><nav>${[7, 30, 90].map((d) => `<a href="?dagen=${d}"${d === days ? ' aria-current="page"' : ""}>${d} dagen</a>`).join("")}</nav>
<table><thead><tr><th>Stap</th><th>Aantal</th><th>Van vorige stap</th><th>Van alle bezoeken</th></tr></thead><tbody>${rows}</tbody></table>
<p>Anoniem geteld, zonder cookies. Opnieuw laden telt als nieuw bezoek, dus lees het als verhouding en niet als exacte aantallen. Musk en siwak hebben geen maat: wie alleen die koopt, slaat die stap over.</p></main></body></html>`, { headers });
}
