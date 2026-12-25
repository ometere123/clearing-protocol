"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { EXPLORER, Outcome, short } from "./Outcome.tsx";
import { STORY } from "./lib/names.ts";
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
        <h1 className="h2">A finished round</h1>
        <p className="lede">{STORY}</p>
        <p>This round settled on Stellar Testnet on {new Date(recordedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}. This page is a recording of it, so nothing here signs or sends.</p>
      </header>
      <section className="card pr-step" aria-labelledby="pr-title">
        <h2 className="h3" id="pr-title">Settled</h2>
        <p>Stellar checked the proof, and the payments moved in one transaction. <a href={`${EXPLORER}/tx/${transaction}`} target="_blank" rel="noreferrer">See the transaction</a></p>
        <Outcome v={view} own={own} totals={totals} publicNote="Copied from Stellar when the round settled." knownTitle="What the coordinator sees" knownNote="The coordinator is the browser that opened the round. We publish the amounts of this example here. On Stellar they are encrypted: the coordinator can open all of them, and each company only its own debts." />
        <p role="status" data-same={same ?? undefined}>{same === null ? "Checking the amounts…" : same ? "Checked in your browser: the amounts still open match the fingerprints in this recording. To check the recording itself, compare the fingerprints with the transaction." : "The amounts do not match the fingerprints. Do not trust this recording."}</p>
        <div className="row"><Link className="btn btn-primary" href="/private">Try it yourself</Link><a className="btn" href={statementPath(shownDebt(view, own[0]!))}>Show one debt to an auditor</a><span className="label">Round <code>{short(view.roundId)}</code></span></div>
      </section>
    </div>
  );
}
