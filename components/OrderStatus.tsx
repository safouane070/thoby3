"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useStore } from "./StoreProvider";

type State = "loading" | "paid" | "pending" | "failed" | "unsure";
/** Alleen bij deze statussen is zeker dat er niet betaald is. */
const FAILED = ["failed", "canceled", "expired"];

// Mollie stuurt de klant hierheen met ?id=tr_…; de status vragen we zelf op, de URL alleen zegt niets.
export function OrderStatus() {
  const { clear } = useStore();
  const [state, setState] = useState<State>("loading");
  const [order, setOrder] = useState("");

  useEffect(() => {
    const id = new URLSearchParams(location.search).get("id");
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // "open" of geen antwoord zegt niets over het geld: de bank kan nog bezig zijn. Elke 2 s opnieuw vragen, en daarna
    // niet beweren dat er niets is afgeschreven, anders betaalt iemand twee keer.
    const check = async (tries: number) => {
      const d: { status?: string; order?: string } = id
        ? await fetch(`/api/payment?id=${encodeURIComponent(id)}`).then((r) => r.json()).catch(() => ({}))
        : {};
      if (!alive) return;
      const paid = d.status === "paid" || d.status === "authorized";
      const pending = d.status === "pending";
      if (paid || pending) clear();
      setOrder(d.order ?? "");
      if (paid || pending) setState(paid ? "paid" : "pending");
      else if (FAILED.includes(d.status ?? "")) setState("failed");
      else if (!id || tries <= 1) setState("unsure");
      else timer = setTimeout(() => check(tries - 1), 2000);
    };
    void check(8);
    return () => { alive = false; clearTimeout(timer); };
  }, [clear]);

  if (state === "loading") return <p className="text-taupe" aria-live="polite">Even je betaling controleren…</p>;
  if (state === "failed") {
    return (
      <>
        <h1 className="display text-4xl md:text-5xl">Betaling<br />niet gelukt</h1>
        <p className="mt-6 max-w-[46ch] text-taupe">Er is niets afgeschreven. Je winkelwagen staat nog klaar, dus je kunt het meteen opnieuw proberen.</p>
        <Link href="/afrekenen" className="press btn-primary tag mt-8 inline-flex min-h-12 items-center px-7">Opnieuw afrekenen</Link>
      </>
    );
  }
  if (state === "unsure") {
    return (
      <>
        <h1 className="display text-4xl md:text-5xl">Betaling<br />nog niet bevestigd</h1>
        <p className="mt-6 max-w-[46ch] text-taupe">Je bank heeft de betaling nog niet bevestigd. Is het bedrag al afgeschreven? Bestel dan niet opnieuw: je krijgt vanzelf een mail. Heb je niet betaald, dan staat je winkelwagen nog klaar.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button type="button" onClick={() => location.reload()} className="press btn-primary tag min-h-12 px-7">Opnieuw controleren</button>
          <Link href="/afrekenen" className="press btn-ghost tag inline-flex min-h-12 items-center px-7">Afrekenen</Link>
        </div>
      </>
    );
  }
  return (
    <>
      <h1 className="display text-4xl md:text-5xl">Dank je wel,<br />{state === "paid" ? "je bestelling is binnen" : "we wachten op je bank"}</h1>
      {order && <p className="caption mt-6 text-taupe-strong">Bestelling <span className="num text-base font-bold text-ink">{order}</span></p>}
      <p className="mt-4 max-w-[46ch] text-taupe">
        {state === "paid"
          ? "Je krijgt zo een bevestiging per mail. Vóór 17:00 besteld (ma–za)? Dan gaat je pakket vandaag nog op weg."
          : "Je betaling wordt nog verwerkt. Zodra die rond is, krijg je een bevestiging per mail."}
      </p>
      <Link href="/" className="press btn-primary tag mt-8 inline-flex min-h-12 items-center px-7">Terug naar de winkel</Link>
    </>
  );
}
