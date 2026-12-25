"use client";
import Link from "next/link";
import { useState } from "react";
import { EXPLORER } from "@/lib/format";
import type { Settled, Stop } from "@/lib/settle-example";

const STEPS = ["Open the test accounts", "Buy Testnet USDC with test XLM", "Register the three debts", "Accept the debts and set the limits", "Find the best plan, sign for all three and settle"];
const WHY: Record<Stop, string> = {
  "no-usdc": "Nobody sells enough Testnet USDC right now, so nothing was settled.", "no-answer": "Stellar Testnet did not answer in time, so nothing was settled.",
  unconfirmed: "Stellar has not confirmed the settlement yet. It may still go through.", failed: "This run stopped, and nothing was settled.",
};

/** One button: it settles the fixed 240 example on Testnet, with no wallet. */
export function SettleExample() {
  const [at, setAt] = useState<number | null>(null); const [done, setDone] = useState<Settled | null>(null); const [stop, setStop] = useState<Stop | null>(null);
  async function go() {
    setAt(0); setDone(null); setStop(null);
    try { const { settleExample } = await import("@/lib/settle-example"); setDone(await settleExample(setAt)); }
    catch (e) { console.warn("settle example:", (e as any)?.cause ?? e); setStop((e as { why?: Stop }).why ?? "no-answer"); } finally { setAt(null); }
  }
  return (
    <section className="card" aria-labelledby="settle-example" style={{ marginTop: 24 }}>
      <h2 id="settle-example" className="h3">Settle the 240 example for real</h2>
      <p style={{ margin: "8px 0 12px" }}>Alpha owes Bravo 100, Bravo owes Charlie 80 and Charlie owes Alpha 60. Alpha may pay at most 20. Bravo and Charlie must each get at least 10. You need no wallet. It takes about a minute.</p>
      <button className="btn btn-primary" disabled={at !== null} onClick={() => void go()}>{at !== null ? "Settling on Testnet…" : "Settle this example on Testnet"}</button>
      <div aria-live="polite">
        {at !== null && <ol style={{ margin: "14px 0 0", paddingLeft: 22, display: "grid", gap: 6 }}>{STEPS.map((s, i) => <li key={s} aria-current={i === at ? "step" : undefined} style={i > at ? { color: "var(--muted)" } : undefined}>{s} {i < at ? <span className="chip ok">done</span> : i === at ? <span className="chip info">now</span> : null}</li>)}</ol>}
        {done && <div className="banner ok" style={{ marginTop: 14 }}><b>Settled on Stellar Testnet.</b> {done.owed} owed, {done.cleared} cleared, {done.open} still open. {done.payments.map((p) => `${p.from} paid ${p.to} ${p.amount} USDC`).join(", and ")}. <a href={`${EXPLORER}/tx/${done.hash}`} target="_blank" rel="noreferrer">See the transaction</a></div>}
        {stop && <div className="banner warn" style={{ marginTop: 14 }}>{WHY[stop]} <Link href="/proof/latest">See a finished settlement</Link></div>}
      </div>
    </section>
  );
}
