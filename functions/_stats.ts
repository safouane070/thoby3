// Tellers per dag en per stap in D1. Geen cookies, geen IP-adres, geen bezoeker-ID: alleen "zoveel keer op deze dag".
import { STEPS, type Step } from "../lib/steps";
import type { Env } from "./_mollie";

export const isStep = (v: string): v is Step => STEPS.some(([id]) => id === v);
export const day = (ms = Date.now()) => new Date(ms).toLocaleDateString("sv-SE", { timeZone: "Europe/Amsterdam" });

/** Telt één keer. Een fout in de statistiek mag nooit een bestelling of pagina raken. */
export async function count(env: Env, step: Step) {
  if (!env.DB) return;
  const add = () => env.DB!.prepare("INSERT INTO stats (day, step, n) VALUES (?, ?, 1) ON CONFLICT (day, step) DO UPDATE SET n = n + 1").bind(day(), step).run();
  try {
    await add().catch(async (e) => {
      if (!/no such table/i.test(String(e))) throw e;
      await env.DB!.prepare("CREATE TABLE IF NOT EXISTS stats (day TEXT, step TEXT, n INTEGER, PRIMARY KEY (day, step))").run();
      await add();
    });
  } catch (e) { console.error(e); }
}
