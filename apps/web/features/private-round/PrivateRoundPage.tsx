"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MAX_AMOUNT } from "@clearing-stellar/privacy-core/private-round";
import { DEMO } from "./lib/fixture.ts";
import { MONEY } from "@/lib/problem";
import { EXPLORER, Outcome, PARTIES, Payments, debtName, short } from "./Outcome.tsx";
import { DEFAULT_ROUND_LEDGERS, PARTY_NAMES, creditorOf, residualFile, type RoundError } from "./lib/round.ts";
import { shownDebt, statementPath } from "./lib/statement.ts";
import { lastRound, type SavedPolicy } from "./lib/store.ts";
import { STEPS, deployment, useRound, type Attack, type RoundApi } from "./useRound.ts";
import "./private-round.css";

const whole = (s: string) => /^\d{1,7}$/.test(s) && BigInt(s) <= MAX_AMOUNT;
const list = (names: string[]) => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

function Amount({ label, value, onChange, min = 0 }: { label: string; value: string; onChange: (v: string) => void; min?: number }) {
  const bad = value !== "" && (!whole(value) || Number(value) < min);
  return (
    <label className="field">{label}
      <input inputMode="numeric" autoComplete="off" value={value} aria-invalid={bad} onChange={(e) => onChange(e.target.value.trim())} />
      {bad && <span className="pr-bad">Use a whole number from {min} to 1,000,000.</span>}
    </label>
  );
}
function Copy({ text, children }: { text: string; children: string }) {
  const [done, setDone] = useState(false);
  return <button className="btn" onClick={() => void navigator.clipboard.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 2000); })}>{done ? "Copied" : children}</button>;
}

export function PrivateRoundPage() {
  const api = useRound(); const { view, saved, step, error, busy } = api;
  const heading = useRef<HTMLHeadingElement>(null); const previous = useRef(step);
  useEffect(() => { if (previous.current !== step) { previous.current = step; heading.current?.focus(); } }, [step]);
  const Step = [Create, Debts, Accept, Limits, Prove, Approve, Settled][step]!;
  const titles = [view ? "Wait for all three parties" : "Create a round", "Enter the debts", "Accept the debts", "Set limits", "Make the proof", "Approve the settlement", "Settled"];
  return (
    <div className="wrap pr">
      <header className="stack">
        <span className="eyebrow">Private round · Stellar Testnet</span>
        <h1 className="h2">Clear three debts without publishing the amounts</h1>
        <p className="lede">A owes B, B owes C and C owes A. Your browser proves that no plan clears more within the limits each party declared. Stellar checks that proof, and one transaction pays only the difference.</p>
        {!saved && <p>Short of time? <Link href="/private/recorded">See a finished round</Link>. It needs no Testnet and takes a few seconds.</p>}
      </header>
      <PrivacyNote />
      <ol className="pr-steps" aria-label="Progress">{STEPS.map((s, i) => <li key={s} aria-current={i === step ? "step" : undefined} data-done={i < step || undefined}><span aria-hidden="true">{i + 1}</span>{s}</li>)}</ol>
      {saved && !view && !error && <p role="status">Reading the round from Testnet…</p>}
      {api.ready && (!saved || view) && (
        <section className="card pr-step" aria-labelledby="pr-title">
          <h2 className="h3" id="pr-title" ref={heading} tabIndex={-1}>{titles[step]}</h2>
          {api.expired && <div className="pr-note err" role="alert"><b>This round has expired.</b> No money moved, and it can no longer settle. Start a new round.</div>}
          {error && <Trouble error={error} onDismiss={api.dismiss} />}
          {busy && <div className="pr-note" role="status"><i className="pr-spin" aria-hidden="true" /> {busy}…</div>}
          {!api.expired && <Step api={api} />}
        </section>
      )}
      {error && saved && !view && <Trouble error={error} />}
      {saved && <div className="row pr-foot">
        {view && <span className="label">Round <code>{short(view.roundId)}</code> · {view.settlement ? "settled" : `expires in ${Math.max(0, view.expiresLedger - view.ledger).toLocaleString("en")} ledgers`}</span>}
        <button className="link-btn" onClick={api.leave} disabled={Boolean(busy)}>Start another round</button>
        <button className="link-btn" disabled={Boolean(busy)} onClick={() => { if (window.confirm("Delete this browser's keys and private amounts for this round? They cannot be recovered.")) api.forget(); }}>Delete this round's secrets</button>
      </div>}
    </div>
  );
}

/** What happened, whether money moved, and what to do next. When Testnet itself is the problem, also a round that needs no Testnet. */
function Trouble({ error, onDismiss }: { error: RoundError; onDismiss?: () => void }) {
  return (
    <div className="pr-note err" role="alert" data-code={error.code}><b>{error.message}</b> {MONEY[error.money]} {error.next}
      {(error.code === "FAUCET" || error.code === "NETWORK") && <> Until then, you can <Link href="/private/recorded">look at a recorded round</Link> that already settled.</>}
      {onDismiss && <> <button className="link-btn" onClick={onDismiss}>Dismiss</button></>}
    </div>
  );
}

function PrivacyNote() {
  return (
    <details className="pr-promise">
      <summary>What stays private, and what does not</summary>
      <ul>
        <li><b>Hidden from the public:</b> each debt, each cleared and remaining amount, every limit, and the totals.</li>
        <li><b>Public:</b> who takes part, who owes whom, and the final payments. The encrypted amounts are on the public ledger too: anyone who later gets a recipient's key can read them.</li>
        <li><b>The payments reveal something:</b> in a circle of three, they show the differences between the cleared amounts.</li>
        <li><b>The coordinator sees everything.</b> The browser that creates the round makes the proof, so it sees every amount.</li>
        <li><b>Limits rely on what each party declares.</b> A reserve is not checked against the live balance. If a payer holds too little, the whole settlement fails and nothing moves.</li>
        <li><b>The mode never changes.</b> Public invoices never become private, and a private round that fails never becomes a public one.</li>
        <li><b>Demo setup.</b> One person made the proving key, so use this only on Testnet. Secrets are kept in this browser's storage.</li>
      </ul>
    </details>
  );
}

type P = { api: RoundApi };
const isBusy = (api: RoundApi) => Boolean(api.busy);

function Create({ api }: P) {
  const [addresses, setAddresses] = useState(["", "", ""]); const [token, setToken] = useState(deployment.testToken); const [last, setLast] = useState<string | null>(null);
  useEffect(() => setLast(lastRound()), []);
  const off = isBusy(api);
  if (api.view) return <Joining api={api} />;
  return (
    <div className="stack">
      {last && <p>You have a round in this browser. <a href={`?round=${last}`}>Continue it</a></p>}
      <div className="stack">
        <h3>Try it now, no wallet needed</h3>
        <p>This page creates three throwaway Testnet accounts and plays all three parties. The example numbers are public. You can change them.</p>
        <button className="btn btn-primary" disabled={off} onClick={() => void api.createJudge(DEFAULT_ROUND_LEDGERS)}>Start with throwaway keys</button>
      </div>
      <details className="pr-more">
        <summary>Use three separate wallets</summary>
        <div className="stack">
          <p>Enter three Testnet addresses. Each party opens the round link, connects its own wallet and signs for itself. Your browser becomes the coordinator and will see every amount.</p>
          {PARTIES.map((i) => <label className="field" key={i}>Party {PARTY_NAMES[i]} address<input value={addresses[i]} spellCheck={false} autoComplete="off" onChange={(e) => setAddresses(addresses.map((a, k) => (k === i ? e.target.value.trim() : a)))} /></label>)}
          <label className="field">Token contract<input value={token} spellCheck={false} autoComplete="off" onChange={(e) => setToken(e.target.value.trim())} /></label>
          <p className="label">The default is {deployment.testTokenSymbol}, a test token with no value.</p>
          <button className="btn" disabled={off || addresses.some((a) => !a)} onClick={() => void api.createWallet(addresses, token, DEFAULT_ROUND_LEDGERS)}>Create the round</button>
        </div>
      </details>
    </div>
  );
}

/** Wallet path: who is connected here, and the link the other parties need. */
function WalletBar({ api }: P) {
  if (api.saved!.mode !== "wallet") return null;
  const mine = api.view!.parties.findIndex((p) => p.address === api.wallet);
  return (
    <div className="pr-wallet">
      <span>{api.wallet ? <>Connected: <code>{short(api.wallet)}</code> {mine >= 0 ? <b>party {PARTY_NAMES[mine]}</b> : "is not a party in this round"}</> : "No wallet connected"}{api.isCoordinator && " · this browser is the coordinator"}</span>
      <span className="row"><button className="btn" disabled={Boolean(api.busy)} onClick={() => void api.connect()}>{api.wallet ? "Switch account" : "Connect wallet to this round"}</button>
        <Copy text={`${window.location.origin}${window.location.pathname}?round=${api.saved!.roundId}`}>Copy round link</Copy></span>
    </div>
  );
}
function Joining({ api }: P) {
  const v = api.view!; const waiting = PARTIES.filter((i) => !v.parties[i]!.encryptionKey); const mine = api.controls.filter((i) => waiting.includes(i));
  return (
    <div className="stack">
      <WalletBar api={api} />
      <ul className="pr-list">{PARTIES.map((i) => <li key={i}><span>Party {PARTY_NAMES[i]} <code>{short(v.parties[i]!.address)}</code></span><span className={`chip ${waiting.includes(i) ? "warn" : "ok"}`}>{waiting.includes(i) ? "Not joined" : "Joined"}</span></li>)}</ul>
      {mine.map((i) => <button key={i} className="btn btn-primary" disabled={isBusy(api)} onClick={() => void api.join(i)}>Join as party {PARTY_NAMES[i]}</button>)}
      {!mine.length && <p>Waiting for {list(waiting.map((i) => `party ${PARTY_NAMES[i]}`))}. This page updates by itself.</p>}
    </div>
  );
}


const oneName = (slot: number) => `${PARTY_NAMES[slot]} to ${PARTY_NAMES[creditorOf(slot)]}`;
function Debts({ api }: P) {
  const v = api.view!; const open = PARTIES.filter((s) => v.debts[s]!.state === "empty" || v.debts[s]!.state === "rejected"); const mine = open.filter((s) => api.controls.includes(s));
  const judge = api.saved!.mode === "judge"; const left = api.carried;
  // A debt with nothing left is not carried over, so its field stays empty.
  const start = (c: Record<number, string> | null) => PARTIES.map((s) => (c ? (c[s] && c[s] !== "0" ? c[s]! : "") : judge ? String(DEMO.owed[s]) : ""));
  const [amounts, setAmounts] = useState(() => start(left)); const key = JSON.stringify(left); const before = useRef(key);
  useEffect(() => { if (before.current !== key) { before.current = key; setAmounts(start(left)); } }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const rejected = open.filter((s) => v.debts[s]!.state === "rejected"); const gone = mine.filter((s) => left?.[s] === "0"); const kept = mine.filter((s) => left?.[s] && left[s] !== "0");
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); void api.enterDebts(Object.fromEntries(mine.map((s) => [s, BigInt(amounts[s]!)]))); }}>
      <WalletBar api={api} />
      {left ? <p>{kept.length > 0 && <>Filled in from your record of the last round: {list(kept.map((s) => `${debtName(s)} ${left[s]}`))}. Check {kept.length > 1 ? "them" : "it"} before you go on. </>}Both sides must agree again. The chain does not link the two rounds.</p>
        : <p>{judge ? "These example amounts are public. Change them if you like. " : ""}Each amount is encrypted here, in the debtor's browser. The chain stores a commitment and the encrypted copy, never the plain amount.</p>}
      {api.unsure && <div className="pr-note warn" role="status"><b>We could not check how your last round with these parties ended.</b> Nothing is filled in. Load your saved record, or check the amounts yourself.</div>}
      {gone.length > 0 && <div className="pr-note warn" role="status">{list(gone.map(debtName))} nothing after the last round, so there is no full circle. Enter a new debt from {list(gone.map(oneName))} to run this round. If there is none, pay what is left directly.</div>}
      {rejected.length > 0 && <div className="pr-note err" role="status">{list(rejected.map((s) => `${PARTY_NAMES[creditorOf(s)]} rejected the debt “${debtName(s)}”`))}. Enter it again.</div>}
      <div className="grid g3">{mine.map((s) => <Amount key={s} label={debtName(s)} min={1} value={amounts[s]!} onChange={(x) => setAmounts(amounts.map((a, k) => (k === s ? x : a)))} />)}</div>
      {mine.length > 0 ? <button className="btn btn-primary" disabled={isBusy(api) || mine.some((s) => !whole(amounts[s]!) || Number(amounts[s]) < 1)}>{mine.length > 1 ? "Enter the debts" : "Enter the debt"}</button>
        : <p>Waiting for {list(open.map((s) => `party ${PARTY_NAMES[s]}`))} to enter a debt.</p>}
      {!judge && mine.length > 0 && <label className="field">{left ? "Not right? Load your saved record" : "Continuing an earlier round? Load your saved record"}<input type="file" accept="application/json,.json" disabled={isBusy(api)} onChange={(e) => { const f = e.target.files?.[0]; if (f) void api.loadRecord(f); e.target.value = ""; }} /></label>}
    </form>
  );
}

function Accept({ api }: P) {
  const v = api.view!; const waiting = PARTIES.filter((s) => v.debts[s]!.state === "proposed"); const mine = waiting.filter((s) => api.controls.includes(creditorOf(s)));
  const [amounts, setAmounts] = useState<Record<number, string>>({}); const read = api.readAsCreditor; const key = mine.map((s) => `${s}:${v.debts[s]!.commitment}`).join();
  useEffect(() => { let live = true; for (const s of mine) read(s).then((a) => a !== null && live && setAmounts((x) => ({ ...x, [s]: String(a) })), (e: RoundError) => live && setAmounts((x) => ({ ...x, [s]: `${e.message} ${MONEY.none} ${e.next ?? ""}` }))); return () => { live = false; }; }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const left = api.carried;
  return (
    <div className="stack">
      <WalletBar api={api} />
      {api.unsure && <div className="pr-note warn" role="status"><b>We could not check how your last round with these parties ended.</b> Compare each amount with your own record before you accept.</div>}
      <p>Each creditor decrypts the amount and checks it against the chain before accepting.</p>
      <ul className="pr-list">{PARTIES.map((s) => (
        <li key={s}><span>{debtName(s)} {mine.includes(s) && <b>{amounts[s] ?? "…"}</b>}{mine.includes(s) && left?.[s] !== undefined && amounts[s] !== undefined && <small className={left[s] === amounts[s] ? undefined : "pr-bad"}>{left[s] === amounts[s] ? "Same as your record of the last round." : `Your record of the last round says ${left[s]} was left.`}</small>}</span>
          {mine.includes(s) ? <button className="btn" disabled={isBusy(api)} onClick={() => void api.answerDebts([s], false)}>Reject<span className="sr-only"> {debtName(s)}</span></button>
            : <span className={`chip ${v.debts[s]!.state === "accepted" ? "ok" : "warn"}`}>{v.debts[s]!.state === "accepted" ? "Accepted" : `Waiting for ${PARTY_NAMES[creditorOf(s)]}`}</span>}
        </li>))}</ul>
      {mine.length > 0 && <button className="btn btn-primary" disabled={isBusy(api) || mine.some((s) => !whole(amounts[s] ?? ""))} onClick={() => void api.answerDebts(mine, true)}>{mine.length > 1 ? `Accept all ${mine.length}` : "Accept"}</button>}
    </div>
  );
}

const FIELDS: [keyof SavedPolicy, string][] = [["balance", "Balance you declare"], ["reserve", "Keep at least"], ["spendCap", "Pay at most"], ["minReceipt", "Receive at least"]];
function Limits({ api }: P) {
  const v = api.view!; const judge = api.saved!.mode === "judge"; const mine = api.controls; const missing = PARTIES.filter((i) => !v.parties[i]!.policy);
  const [p, setP] = useState<SavedPolicy[]>(() => PARTIES.map((i) => api.saved!.parties[i]?.policy ?? (judge && api.saved!.continues ? { balance: "1000", reserve: "0", spendCap: "1000", minReceipt: "0" } : judge ? Object.fromEntries(Object.entries(DEMO.policies[i]!).map(([k, x]) => [k, String(x)])) as unknown as SavedPolicy : { balance: "", reserve: "0", spendCap: "", minReceipt: "0" })));
  const todo = mine.filter((i) => missing.includes(i));
  const fine = (x: SavedPolicy) => FIELDS.every(([k]) => whole(x[k]));
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); void api.setLimits(Object.fromEntries(todo.map((i) => [i, p[i]!]))); }}>
      <WalletBar api={api} />
      <p>Only the coordinator can read these. Balances are self-declared.{judge && ` In this demo every party gets the same ${MAX_AMOUNT.toLocaleString("en")} test tokens, whatever it declares.`}</p>
      {todo.map((i) => (
        <fieldset key={i} className="pr-party"><legend>Party {PARTY_NAMES[i]}</legend>
          <div className="grid g4">{FIELDS.map(([k, label]) => <Amount key={k} label={label} value={p[i]![k]} onChange={(x) => setP(p.map((q, n) => (n === i ? { ...q, [k]: x } : q)))} />)}</div>
        </fieldset>))}
      {todo.length > 0 ? <button className="btn btn-primary" disabled={isBusy(api) || todo.some((i) => !fine(p[i]!))}>Set limits</button> : <p>Waiting for {list(missing.map((i) => `party ${PARTY_NAMES[i]}`))}.</p>}
      <GetTokens api={api} />
    </form>
  );
}

/** Wallet path only: the demo path funds itself. */
function GetTokens({ api }: P) {
  if (api.saved!.mode === "judge" || api.view!.token !== deployment.testToken) return null;
  return <>{api.controls.map((i) => <button key={i} type="button" className="btn" disabled={isBusy(api)} onClick={() => void api.getTokens(i)}>Get 1,000 {deployment.testTokenSymbol} for party {PARTY_NAMES[i]}</button>)}</>;
}
function ChangeLimits({ api }: P) {
  const [open, setOpen] = useState(false); const mine = api.controls.filter((i) => api.limitsNow(i));
  const [p, setP] = useState(() => PARTIES.map((i) => api.limitsNow(i)));
  if (!mine.length) return null;
  if (!open) return <button className="btn" disabled={isBusy(api)} onClick={() => { setP(PARTIES.map((i) => api.limitsNow(i))); setOpen(true); }}>Change limits</button>;
  return <form className="stack" onSubmit={(e) => { e.preventDefault(); setOpen(false); void api.setLimits(Object.fromEntries(mine.filter((i) => JSON.stringify(p[i]) !== JSON.stringify(api.limitsNow(i))).map((i) => [i, p[i]!]))); }}>
    {mine.map((i) => <fieldset key={i} className="pr-party"><legend>Party {PARTY_NAMES[i]}</legend><div className="grid g4">{FIELDS.map(([k, label]) => <Amount key={k} label={label} value={p[i]![k]} onChange={(x) => setP(p.map((q, n) => (n === i ? { ...q!, [k]: x } : q)))} />)}</div></fieldset>)}
    <button className="btn btn-primary" disabled={isBusy(api) || mine.some((i) => FIELDS.some(([k]) => !whole(p[i]![k])))}>Save new limits</button>
  </form>;
}

function Prove({ api }: P) {
  return (
    <div className="stack">
      <WalletBar api={api} />
      {api.isCoordinator ? <>
        <p>This browser decrypts the debts and limits, finds the largest amount that can clear, and proves it is the largest. The amounts do not leave this browser. It downloads about 10 MB of proving files first.</p>
        <button className="btn btn-primary" disabled={isBusy(api)} onClick={() => void api.makeProof()}>Make the proof</button>
      </> : <><p>The coordinator makes the proof and sends you an approval request. Paste it here.</p><Paste label="Approval request" button="Open the request" off={isBusy(api)} onSubmit={(t) => void api.loadProposal(t)} /></>}
      <div className="row"><GetTokens api={api} /><ChangeLimits api={api} /></div>
    </div>
  );
}
function Paste({ label, button, off, onSubmit }: { label: string; button: string; off: boolean; onSubmit: (t: string) => void }) {
  const [text, setText] = useState("");
  return <form className="stack" onSubmit={(e) => { e.preventDefault(); onSubmit(text); setText(""); }}><label className="field">{label}<textarea className="pr-paste" value={text} spellCheck={false} onChange={(e) => setText(e.target.value)} /></label><button className="btn" disabled={off || !text.trim()}>{button}</button></form>;
}

function Approve({ api }: P) {
  const v = api.view!; const s = api.saved!; const p = s.proposal!; const judge = s.mode === "judge"; const off = isBusy(api);
  const has = (i: number) => Boolean(s.signed[v.parties[i]!.address]); const all = PARTIES.every(has); const review = Object.values(api.known.reviews)[0];
  const late = v.ledger > p.prepared.validUntil;
  return (
    <div className="stack">
      <WalletBar api={api} />
      {api.waiting && !off && !api.error && <div className="pr-note warn" role="status"><b>The settlement was sent, and Stellar has not confirmed it yet.</b> {MONEY.unknown} Keep this page open. It shows the result, or lets you settle again, within a few minutes.</div>}
      {late && !api.waiting && <div className="pr-note err" role="alert"><b>This approval request has expired.</b> No money moved. {api.isCoordinator ? "Make a new one below." : "Ask the coordinator for a new one."}</div>}
      <p>The proof is ready. Each party's browser checks it, then signs this exact settlement. Money moves only with all three signatures.</p>
      {review && <Payments v={v} payments={review.payments} />}
      <ul className="pr-list">{PARTIES.map((i) => { const own = api.known.reviews[i]; return (
        <li key={i}><span>Party {PARTY_NAMES[i]}{own && api.controls.includes(i) && <small>{own.own.map((o) => `${debtName(o.slot)}: ${o.owed - o.remaining.amount} cleared, ${o.remaining.amount} left`).join(" · ")}</small>}</span>
          {has(i) ? <span className="row"><span className="chip ok">Approved</span>{!judge && !api.isCoordinator && <Copy text={s.signed[v.parties[i]!.address]!}>Copy approval</Copy>}</span> : api.controls.includes(i) ? <button className="btn" disabled={off || late} onClick={() => void api.approve(i)}>Approve as {PARTY_NAMES[i]}</button> : <span className="chip warn">Waiting</span>}
        </li>); })}</ul>
      {!judge && api.isCoordinator && !all && <><p>Send the request to each party, then paste each approval you get back.</p><Copy text={btoa(JSON.stringify(p))}>Copy approval request</Copy><Paste label="Approval from a party" button="Add approval" off={off} onSubmit={(t) => void api.addApproval(t)} /></>}
      {!judge && !api.isCoordinator && <p>After approving, copy your approval and send it to the coordinator. It works only for this settlement.</p>}
      {api.isCoordinator && <button className="btn btn-primary" disabled={off || !all || late || api.waiting} onClick={() => void api.settle()}>Settle on Testnet</button>}
      {judge && all && <Attacks api={api} kinds={["payment", "proof", "signature"]} />}
      <div className="row">{api.isCoordinator && <button className="btn" disabled={off} onClick={() => void api.makeProof()}>Make a new proof</button>}<ChangeLimits api={api} /></div>
    </div>
  );
}
const ATTACKS: Record<Attack, string> = { payment: "Change a payment", proof: "Use a bad proof", signature: "Leave out a signature", replay: "Settle it again" };
function Attacks({ api, kinds }: P & { kinds: Attack[] }) {
  return (
    <div className="pr-attacks stack"><h3>Try to cheat</h3><p className="label">Each button asks the live contract to run a wrong settlement and shows its answer. Nothing is sent to the ledger.</p>
      <ul className="pr-list">{kinds.map((k) => <li key={k}><span>{ATTACKS[k]}{api.refusals[k] && <small data-attack={k}>Refused: {api.refusals[k]} This attempt moved no money.</small>}</span><button className="btn" disabled={isBusy(api)} onClick={() => void api.attack(k)}>Try<span className="sr-only"> {ATTACKS[k]}</span></button></li>)}</ul>
    </div>
  );
}
/** For an auditor or a lender. The link opens one remaining debt and nothing else. */
function ShowOneDebt({ api, mine }: P & { mine: number[] }) {
  const own = mine.flatMap((i) => api.known.reviews[i]!.own); const debts = PARTIES.flatMap((slot) => own.find((o) => o.slot === slot) ?? []);
  return (
    <section className="pr-attacks stack" aria-labelledby="pr-show"><h3 id="pr-show">Show one debt to someone else</h3>
      <p>Send an auditor or a lender a private link to one debt. A contract on Stellar confirms the amount. The rest of the round stays hidden. Anyone who has the link can read that amount.</p>
      <ul className="pr-list">{debts.map((o) => { const path = statementPath(shownDebt(api.view!, o)); return <li key={o.slot}><span>{debtName(o.slot)}: {String(o.remaining.amount)} left</span><span className="row"><Copy text={`${location.origin}${path}`}>Copy link</Copy><a className="btn" href={path} target="_blank" rel="noreferrer">Open<span className="sr-only"> the link for {debtName(o.slot)}</span></a></span></li>; })}</ul>
    </section>
  );
}
function Settled({ api }: P) {
  const v = api.view!; const done = v.settlement!; const s = api.saved!; const mine = PARTIES.filter((i) => api.known.reviews[i]);
  const save = (i: number) => { const url = URL.createObjectURL(new Blob([JSON.stringify(residualFile(v, i, api.known.reviews[i]!.own, deployment), null, 2)], { type: "application/json" })); const a = document.createElement("a"); a.href = url; a.download = `clearing-remaining-${PARTY_NAMES[i]}-${v.roundId.slice(0, 8)}.json`; a.click(); URL.revokeObjectURL(url); };
  return (
    <div className="stack">
      <WalletBar api={api} />
      <p>The proof was checked and the payments moved in one transaction, at ledger {done.ledger.toLocaleString("en")}. {s.transaction && <a href={`${EXPLORER}/tx/${s.transaction}`} target="_blank" rel="noreferrer">See the transaction</a>}</p>
      <Outcome v={v} own={mine.flatMap((i) => api.known.reviews[i]!.own)} totals={api.known.totals} coordinator={s.mode === "wallet" && api.isCoordinator} publicNote="Read from the chain just now." knownNote={<>Decrypted in this browser{s.mode === "judge" ? ", which holds all three parties' keys" : ""}.</>} />
      {mine.length > 0 && <div className="pr-note warn stack"><p><b>Keep your private record.</b> It holds what is still owed and the salt that proves it. If you lose it, the private record is gone. The chain cannot restore it.</p>
        <div className="row">{mine.map((i) => <button key={i} className="btn" onClick={() => save(i)}>Download {PARTY_NAMES[i]}'s record</button>)}</div></div>}
      {mine.length > 0 && <ShowOneDebt api={api} mine={mine} />}
      {mine.length > 0 ? s.remaining && <NextRound api={api} left={s.remaining.amounts} /> : api.isCoordinator && <NextRound api={api} />}
      {s.mode === "judge" && s.proposal && <Attacks api={api} kinds={["replay"]} />}
    </div>
  );
}

function NextRound({ api, left }: P & { left?: Record<number, string> }) {
  // A coordinator who is not a party holds no record. Each party's own browser fills in what is left.
  if (!left) return (
    <section className="pr-attacks stack" aria-labelledby="pr-next"><h3 id="pr-next">Start the next round with what is left</h3>
      <p>This opens a new round for the same three parties. Each party's browser fills in what is left from its own record, and both sides accept every debt again. A round needs a debt on all three sides, so a debt that is fully cleared needs a new one in its place.</p>
      <p>The chain does not link the rounds, so it cannot stop someone entering the same debt twice.</p>
      <button className="btn" disabled={isBusy(api)} onClick={() => void api.startNext(DEFAULT_ROUND_LEDGERS)}>Start the next round</button>
    </section>
  );
  const known = PARTIES.filter((i) => left[i] !== undefined); const open = known.filter((i) => left[i] !== "0"); const gone = known.filter((i) => left[i] === "0");
  return (
    <section className="pr-attacks stack" aria-labelledby="pr-next"><h3 id="pr-next">Start the next round with what is left</h3>
      {open.length === 0 ? <p>Nothing is left between {known.length === 3 ? "these parties" : "you and the others"}, so there is nothing to carry over.</p> : <>
        <p>Still owed: {list(open.map((i) => `${debtName(i)} ${left[i]}`))}.</p>
        {gone.length > 0 && <p>{list(gone.map(debtName))} nothing now. A private round needs a debt on all three sides, so what is left is not a full circle. You need a new debt from {list(gone.map(oneName))} to run another round. Without one, pay what is left directly.</p>}
        <p>Both sides accept every debt again. The chain does not link the rounds, so it cannot stop someone entering the same debt twice. Check each amount against your own record.</p>
        {api.isCoordinator ? <button className="btn" disabled={isBusy(api)} onClick={() => void api.startNext(DEFAULT_ROUND_LEDGERS)}>Start the next round</button>
          : <p>Ask the coordinator to open a new round for the same three parties. This browser will fill in what is left.</p>}
      </>}
    </section>
  );
}
