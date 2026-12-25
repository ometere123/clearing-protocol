// The two sides of a settled round: what anyone can read, and what the holder of the keys knows.
import type { ReactNode } from "react";
import { COMPANIES } from "./lib/names.ts";
import { creditorOf, type Review, type RoundView } from "./lib/round.ts";

export const PARTIES = [0, 1, 2];
export const EXPLORER = "https://stellar.expert/explorer/testnet";
export const short = (s: string) => `${s.slice(0, 5)}…${s.slice(-4)}`;
export const debtName = (slot: number) => `${COMPANIES[slot]} owes ${COMPANIES[creditorOf(slot)]}`;
export type SettledView = Pick<RoundView, "roundId" | "decimals" | "domain" | "parties" | "debts" | "settlement">;
const nameOf = (v: SettledView, address: string) => { const i = v.parties.findIndex((p) => p.address === address); return i < 0 ? short(address) : COMPANIES[i]!; };
const units = (v: SettledView, amount: bigint) => { const one = 10n ** BigInt(v.decimals); return amount % one === 0n ? String(amount / one) : `${amount / one}.${String(amount % one).padStart(v.decimals, "0").replace(/0+$/, "")}`; };

export function Payments({ v, payments }: { v: SettledView; payments: { from: string; to: string; amount: bigint }[] }) {
  return payments.length ? <ul className="pr-pay">{payments.map((p) => <li key={p.from + p.to}><b>{nameOf(v, p.from)}</b> pays <b>{nameOf(v, p.to)}</b> <span>{units(v, p.amount)}</span></li>)}</ul> : <p><b>No payment is needed.</b> The debts cancel exactly.</p>;
}

export function Outcome({ v, own, totals, publicNote, knownTitle = "What you know", knownNote, coordinator = false }: { v: SettledView; own: Review["own"]; totals?: { owed: bigint; cleared: bigint; open: bigint }; publicNote: ReactNode; knownTitle?: string; knownNote: ReactNode; coordinator?: boolean }) {
  const done = v.settlement!;
  // The public can turn payments into differences between cleared amounts, so say it.
  const net = PARTIES.map((i) => done.payments.reduce((sum, p) => sum + (p.from === v.parties[i]!.address ? p.amount : 0n) - (p.to === v.parties[i]!.address ? p.amount : 0n), 0n));
  const compare = (a: number, b: number, d: bigint) => `${COMPANIES[a]} cleared ${d === 0n ? "the same as" : `${units(v, d < 0n ? -d : d)} ${d > 0n ? "more" : "less"} than`} ${COMPANIES[b]}`;
  return (
    <div className="grid g2">
      <section className="pr-col" aria-labelledby="pr-public"><h3 id="pr-public">What the public sees</h3><p className="label">{publicNote}</p>
        <Payments v={v} payments={done.payments} />
        <ul className="pr-list">{PARTIES.map((i) => <li key={i}><span>{debtName(i)}<small>what is left, as a fingerprint: {String(done.residualCommitments[i]).slice(0, 10)}…</small></span><span className="chip mute">Amount hidden</span></li>)}</ul>
        <p className="label">Accounts: {PARTIES.map((i) => <span key={i} style={{ whiteSpace: "nowrap", display: "inline-block", marginRight: 6 }}>{COMPANIES[i]} <a href={`${EXPLORER}/account/${v.parties[i]!.address}`} target="_blank" rel="noreferrer"><code>{short(v.parties[i]!.address)}</code></a> </span>)}</p>
        <p className="label">The payments also give away differences: {compare(0, 2, net[0]!)}, and {compare(1, 0, net[1]!)}.</p>
      </section>
      <section className="pr-col know" aria-labelledby="pr-known"><h3 id="pr-known">{knownTitle}</h3><p className="label">{knownNote}</p>
        {totals && <dl className="pr-totals"><div><dt>Owed</dt><dd>{String(totals.owed)}</dd></div><div><dt>Cleared</dt><dd>{String(totals.cleared)}</dd></div><div><dt>Still open</dt><dd>{String(totals.open)}</dd></div></dl>}
        {own.length ? <div className="table-wrap" tabIndex={0} role="region" aria-label="Debts in this round"><table><thead><tr><th>Debt</th><th className="num">Owed</th><th className="num">Cleared</th><th className="num">Open</th></tr></thead><tbody>
          {PARTIES.map((slot) => { const o = own.find((x) => x.slot === slot); return o ? <tr key={slot}><td>{COMPANIES[slot]} <span style={{ whiteSpace: "nowrap" }}>→ {COMPANIES[creditorOf(slot)]}</span></td><td className="num">{String(o.owed)}</td><td className="num">{String(o.owed - o.remaining.amount)}</td><td className="num">{String(o.remaining.amount)}</td></tr> : null; })}
        </tbody></table></div> : !coordinator && <p>This browser holds no keys for this round, so it sees only what the public sees.</p>}
        {coordinator && <p><b>You are the coordinator.</b> This browser read every debt and limit to make the proof. It still holds the key that opens them, until you delete this round's secrets below.</p>}
      </section>
    </div>
  );
}
