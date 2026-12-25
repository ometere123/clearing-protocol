"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { fixtureToSnapshot, type FixtureCase } from "@clearing/fixtures/src/core";
import cases from "../../../../../packages/fixtures/data/reference_cases.json";
import type { Snapshot } from "@clearing-stellar/schema";
import { SettleExample } from "@/components/SettleExample";
import { company } from "@/lib/company";
import { SolveView } from "@/components/SolveView";

const CASES = (cases as any).cases as FixtureCase[];
const LABEL: Record<string, string> = {
  cycle_receipt_floors: "Three-party cycle with receipt floors (the landing example)", cycle_infeasible: "Limits that cannot all be met", acyclic_path: "Chain with no cycle",
  fan_in: "Many payers, one receiver", frontier_0: "Spend cap sweep · cap 0", frontier_10: "Spend cap sweep · cap 10", frontier_20: "Spend cap sweep · cap 20", frontier_30: "Spend cap sweep · cap 30", frontier_40: "Spend cap sweep · cap 40",
  priority_choice: "Priorities decide which invoice clears", indivisible_invoice: "An invoice that cannot be part-paid", reserve_restoration: "Protected reserve is restored",
};

/** One name for each limit: the column shows it, and screen readers hear it. */
const LIMITS = [["max_debit", "Spend cap"], ["min_receipt", "Min receipt"], ["balance", "Cash"], ["reserve", "Protected reserve"]] as const;

export default function Demo() {
  const [idx, setIdx] = useState(0);
  const base = useMemo(() => fixtureToSnapshot(CASES[idx]!), [idx]);
  const [snap, setSnap] = useState<Snapshot>(base);
  const pick = (i: number) => { setIdx(i); setSnap(fixtureToSnapshot(CASES[i]!)); };
  const setParty = (a: string, k: "balance" | "reserve" | "max_debit" | "min_receipt", v: string) => setSnap((s) => ({ ...s, parties: s.parties.map((p) => (p.address === a ? { ...p, [k]: clean(v) } : p)) }));
  const setEdge = (id: string, k: "amount" | "weight", v: string) => setSnap((s) => ({ ...s, edges: s.edges.map((e) => (e.id === id ? { ...e, [k]: k === "weight" && /^[0-9]{1,15}$/.test(clean(v)) ? Number(clean(v)) : clean(v) } as typeof e : e)) }));
  const togglePartial = (id: string) => setSnap((s) => ({ ...s, edges: s.edges.map((e) => (e.id === id ? { ...e, partial_allowed: !e.partial_allowed } : e)) }));
  const valid = snap.edges.every((e) => /^[1-9][0-9]{0,15}$/.test(String(e.amount)) && typeof e.weight === "number") && snap.parties.every((p) => ["balance", "reserve", "max_debit", "min_receipt"].every((k) => /^(0|[1-9][0-9]{0,15})$/.test(String((p as any)[k]))));
  return (
    <div className="wrap" style={{ paddingTop: 24 }}>
      <div className="banner" role="note"><b>The calculator sends no transaction.</b> It uses sample data, solved in your browser with the same solver and checker as the real path. Only the button “Settle this example on Testnet” sends transactions. <Link href="/proof/latest">See a real Standard settlement on Testnet</Link>.</div>
      <h1 className="h2" style={{ margin: "24px 0 8px" }}>Standard calculator</h1>
      <p className="lede">Standard is for larger groups, with public amounts: everyone can check them. To hide them from the public, use a <Link href="/private">private round</Link>.</p>
      <p className="lede" style={{ marginTop: 8 }}>Pick a scenario, then change any limit or invoice. The plan, the certificate check and the baseline comparison recompute instantly.</p>
      <SettleExample />
      <div className="grid" style={{ gridTemplateColumns: "minmax(0,1fr)", marginTop: 24 }}>
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))", alignItems: "start" }}>
          <div className="stack" style={{ ["--gap" as any]: "16px" }}>
            <label className="field">Scenario<select value={idx} onChange={(e) => pick(Number(e.target.value))}>{CASES.map((c, i) => <option key={c.name} value={i}>{LABEL[c.name] ?? c.name}</option>)}</select></label>
            <div className="card"><h2 className="h3">Invoices</h2>
              <div tabIndex={0} className="table-wrap" style={{ marginTop: 12 }}><table><thead><tr><th>Debtor → creditor</th><th>Owed</th><th>Priority</th><th>Part-pay</th></tr></thead><tbody>
                {snap.edges.map((e) => <tr key={e.id}><td>{company(e.debtor)} → {company(e.creditor)}</td>
                  <td><input aria-label={`Amount of invoice ${e.id}`} inputMode="numeric" value={String(e.amount)} onChange={(ev) => setEdge(e.id, "amount", ev.target.value)} style={{ minWidth: 80 }} /></td>
                  <td><input aria-label={`Priority of invoice ${e.id}`} inputMode="numeric" value={String(e.weight)} onChange={(ev) => setEdge(e.id, "weight", ev.target.value)} style={{ minWidth: 60 }} /></td>
                  <td><input type="checkbox" aria-label={`Invoice ${e.id} may be part-paid`} checked={e.partial_allowed} onChange={() => togglePartial(e.id)} style={{ minHeight: 24, width: 24 }} /></td></tr>)}
              </tbody></table></div></div>
            <div className="card"><h2 className="h3">Each party's limits</h2>
              <div tabIndex={0} className="table-wrap" style={{ marginTop: 12 }}><table><thead><tr><th>Party</th>{LIMITS.map(([k, name]) => <th key={k}>{name}</th>)}</tr></thead><tbody>
                {snap.parties.map((p) => <tr key={p.address}><td><b>{company(p.address)}</b></td>{LIMITS.map(([k, name]) => <td key={k}><input aria-label={`${name} of ${company(p.address)}`} inputMode="numeric" value={String(p[k])} onChange={(ev) => setParty(p.address, k, ev.target.value)} style={{ minWidth: 76 }} /></td>)}</tr>)}
              </tbody></table></div>
              <p className="label" style={{ marginTop: 8 }}>Cash and limits are sample units. “Spend cap” is the most a party may pay out net; “Min receipt” is the least it must net-receive to take part.</p>
              <button className="btn" style={{ marginTop: 12 }} onClick={() => setSnap(base)}>Reset to scenario</button> <a className="btn btn-primary narrow-only" style={{ marginTop: 12 }} href="#plan">See the result</a></div>
          </div>
          <div id="plan" style={{ scrollMarginTop: 80 }}>{valid ? <SolveView snapshot={snap} /> : <div className="banner warn" role="alert">Use whole numbers only, without a point, a sign or letters. An invoice must be above zero. No plan is shown until every number is right.</div>}</div>
        </div>
      </div>
    </div>
  );
}
/** Keeps what was typed. A wrong number must be refused, never quietly turned into another one. */
const clean = (v: string) => v.trim().replace(/^0+(?=\d+$)/, "");
