// POST /api/event met de naam van een stap: hoogt de teller van vandaag op. Er gaat niets over de bezoeker mee.
// shortcut: geen limiet per bezoeker, dus wie kwaad wil kan tellers ophogen; zet dan een rate-limitregel in Cloudflare.
import type { Ctx } from "../_mollie";
import { count, isStep } from "../_stats";

export async function onRequestPost({ request, env }: Ctx) {
  const step = (await request.text()).slice(0, 20);
  // "paid" telt alleen de webhook, op basis van Mollie zelf.
  if (!isStep(step) || step === "paid" || request.headers.get("Origin") !== new URL(request.url).origin) return new Response(null, { status: 400 });
  await count(env, step);
  return new Response(null, { status: 204 });
}
