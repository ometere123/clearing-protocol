"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { EXPLORER, Outcome, short } from "./Outcome.tsx";
import { isSettledRecord } from "./lib/round.ts";
import { recorded } from "./lib/recorded.ts";
import { shownDebt, statementPath } from "./lib/statement.ts";
import "./private-round.css";

/** A settled round shown from a file, for when Testnet cannot run a new one. It has no keys, signs nothing and sends nothing. */
export function RecordedRound() {
  const { view, own, totals, transaction, recordedAt } = recorded; const [same, setSame] = useState<boolean | null>(null);
  useEffect(() => setSame(isSettledRecord(view, own)), [view, own]);
  return (
    <div className="wrap pr">
      <header className="stack">
        <span className="row"><span className="eyebrow">Private round · Stellar Testnet</span><span className="chip warn">Recorded</span></span>
        <h1 className="h2">A private round that already settled</h1>
        <p className="lede">This is a recording, not a live round. It settled on Stellar Testnet on {new Date(recordedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}, at ledger {view.settlement!.ledger.toLocaleString("en-US")}. Nothing here signs or sends.</p>
      </header>
      <section className="card pr-step" aria-labelledby="pr-title">
        <h2 className="h3" id="pr-title">Settled</h2>
        <p>The proof was checked and the payments moved in one transaction. <a href={`${EXPLORER}/tx/${transaction}`} target="_blank" rel="noreferrer">See the transaction</a></p>
        <Outcome v={view} own={own} totals={totals} publicNote="Copied from the chain when the round settled." knownNote="Seen from the coordinator's side. The example amounts are public. They were hidden from the chain. Only the coordinator and the parties could read them." />
        <p role="status" data-same={same ?? undefined}>{same === null ? "Checking the amounts…" : same ? "Checked in your browser: the open amounts match the commitments in this recording. Compare the commitments with the transaction to check the recording itself." : "The amounts do not match the commitments. Do not trust this recording."}</p>
        <div className="row"><Link className="btn btn-primary" href="/private">Run a live round</Link><a className="btn" href={statementPath(shownDebt(view, own[0]!))}>Show one debt to an auditor</a><span className="label">Round <code>{short(view.roundId)}</code></span></div>
      </section>
    </div>
  );
}
