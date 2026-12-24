"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import deployment from "./deployment.json" with { type: "json" };
import { EXPLORER, short } from "./Outcome.tsx";
import { Chain } from "./lib/chain.ts";
import { recorded } from "./lib/recorded.ts";
import { type Shown, askStellar, readStatementLink, shownDebt, statementPath } from "./lib/statement.ts";
import "./private-round.css";

type Answer = Awaited<ReturnType<typeof askStellar>> | { ok: null; why: string };
const EXAMPLE = statementPath(shownDebt(recorded.view, recorded.own[0]!));

/** For an auditor or a lender: the link opens one remaining debt, and a contract on Stellar confirms it. */
export function CheckDebt() {
  const chain = useMemo(() => new Chain(), []);
  const [shown, setShown] = useState<Shown | null>(null); const [text, setText] = useState(""); const [bad, setBad] = useState(false);
  const [answer, setAnswer] = useState<Answer | null>(null); const [wrong, setWrong] = useState<Answer | null>(null); const [busy, setBusy] = useState(false);
  const current = useRef(0); // an answer counts only for the link that is open now
  const close = useCallback((broken: boolean) => { current.current++; setShown(null); setAnswer(null); setWrong(null); setBad(broken); }, []);
  const ask = useCallback(async (s: Shown): Promise<Answer> => { setBusy(true); try { return await askStellar(chain, deployment.statement, s); } catch { return { ok: null, why: "Stellar Testnet did not answer. Wait a minute and try again." }; } finally { setBusy(false); } }, [chain]);
  const open = useCallback(async (s: Shown) => { close(false); const mine = current.current; setShown(s); const found = await ask(s); if (current.current === mine) setAnswer(found); }, [ask, close]);
  useEffect(() => {
    const read = () => { if (location.hash.length < 2) return; const s = readStatementLink(location.hash); if (s) void open(s); else close(true); };
    read(); addEventListener("hashchange", read); return () => removeEventListener("hashchange", read);
  }, [open, close]);
  const other = shown && { ...shown, amount: shown.amount + (shown.amount < 1_000_000 ? 1 : -1) };
  return (
    <div className="wrap pr">
      <header className="stack">
        <span className="eyebrow">Private round · Stellar Testnet</span>
        <h1 className="h2">Check one debt</h1>
        <p className="lede">A company can show you one debt from a private round. Stellar confirms it. Everything else in the round stays hidden.</p>
      </header>
      <section className="card pr-step" aria-labelledby="pr-title" aria-busy={busy}>
        {!shown ? <>
          <h2 className="h3" id="pr-title">Open a private link</h2>
          {bad && <div className="pr-note err" role="alert"><b>This link is not complete.</b> Copy the whole link again, or ask for a new one.</div>}
          <form className="stack" onSubmit={(e) => { e.preventDefault(); const s = readStatementLink(text); if (s) void open(s); else setBad(true); }}>
            <label className="field">Private link<input value={text} spellCheck={false} autoComplete="off" onChange={(e) => setText(e.target.value)} /></label>
            <div className="row"><button className="btn btn-primary" disabled={!text.trim()}>Check it</button><a className="btn" href={EXAMPLE}>Try an example</a></div>
          </form>
        </> : <>
          <h2 className="h3" id="pr-title">{answer?.ok ? "Confirmed by Stellar" : answer?.ok === false ? "Not confirmed" : answer ? "No answer yet" : "Asking Stellar…"}</h2>
          <div role="status" className="stack" data-answer={answer ? String(answer.ok) : undefined}>
            {!answer && <p><span className="pr-spin" aria-hidden="true" /> A contract on Stellar is checking the amount in this link.</p>}
            {answer?.ok && <>
              <dl className="pr-totals"><div><dt>Still owed</dt><dd>{answer.statement.amount.toLocaleString("en-US")}</dd></div></dl>
              <ul className="pr-list">{([["Who owes", answer.statement.debtor], ["Who is owed", answer.statement.creditor]] as const).map(([name, address]) => <li key={name}><span>{name}</span><a href={`${EXPLORER}/account/${address}`} target="_blank" rel="noreferrer"><code>{short(address)}</code></a></li>)}</ul>
              <p>This is what was left when the round settled, at ledger {answer.statement.ledger.toLocaleString("en-US")}. A payment made after that does not show here.</p>
            </>}
            {answer && !answer.ok && <div className="pr-note err"><b>{answer.why}</b>{answer.ok === false && " Do not rely on this link."}</div>}
          </div>
          {answer?.ok && other && <div className="pr-attacks stack"><h3>Try a wrong amount</h3>
            <ul className="pr-list"><li><span>Say that {other.amount.toLocaleString("en-US")} is still owed{wrong && <small data-wrong={String(wrong.ok)}>{wrong.ok === false ? `Refused: ${wrong.why}` : wrong.ok ? "Accepted. Please report this on GitHub." : wrong.why}</small>}</span><button type="button" className="btn" disabled={busy} onClick={async () => { const mine = current.current; const found = await ask(other); if (current.current === mine) setWrong(found); }}>Try<span className="sr-only"> a wrong amount</span></button></li></ul></div>}
          <div className="row">{answer?.ok === null && <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void open(shown)}>Ask again</button>}<button type="button" className="btn" onClick={() => { history.replaceState(null, "", location.pathname); close(false); setText(""); }}>Check another link</button></div>
        </>}
      </section>
      <details className="pr-promise"><summary>How this works, and who can see the amount</summary><ul>
        <li>When a round settles, Stellar keeps a fingerprint of each remaining debt, not the amount.</li>
        <li>The link holds one amount and the secret number behind its fingerprint. <a href={`${EXPLORER}/contract/${deployment.statement}`} target="_blank" rel="noreferrer">A contract</a> makes the fingerprint again, with Stellar's own Poseidon function, and compares the two.</li>
        <li>Anyone who has the link can read this one amount. The Testnet server that answers the question also sees it. Nothing is written to the ledger.</li>
        <li>The link says nothing about the other debts or anyone's limits.</li>
      </ul></details>
      <p className="label"><Link href="/private">Run a private round</Link></p>
    </div>
  );
}
