"use client";
import { problemOf, type Problem } from "@/lib/problem";
import Link from "next/link";
import { useEffect, useState } from "react";
import { buildReview } from "@clearing-stellar/soroban";
import { transferPlan } from "@clearing-stellar/schema";
import { api } from "@/lib/api";
import { settledAt, detailPath, mySettlements, pageOf, type Mine } from "@/lib/mine";
import { useSession } from "@/components/Session";
import { DataTable, Empty, Notice, PageHeader, Panel, Stat, useAsset, type Col, type Note } from "@/components/app/ui";
import { EXPLORER, fmtAmount, shortHash } from "@/lib/format";
import { planFromApi } from "@/lib/plan";
import { cell, statement, units, type Settled } from "@/lib/statement";

/** Reconciliation: what was actually settled on-chain. Rows exist only for proposals confirmed against the on-chain receipt. */
export default function Reconciliation() {
  const s = useSession(); const org = s.activeOrg!; const { code } = useAsset(); const me = s.address!;
  const [p, setP] = useState<any[] | null>(null); const [mine, setMine] = useState<Mine[] | null>(null); const [err, setErr] = useState<Problem | null>(null); const [busy, setBusy] = useState(false); const [note, setNote] = useState<Note | null>(null);
  useEffect(() => { api("GET", `/v1/orgs/${org.id}/proposals`).then((r) => setP(r.proposals.filter((x: any) => x.status === "CONFIRMED")), (e) => setErr(problemOf(e)));
    mySettlements().then((r) => setMine(r.settlements.filter((x) => x.status === "CONFIRMED")), (e) => setErr(problemOf(e))); }, [org.id]);
  const download = async () => {
    setBusy(true); setNote(null);
    try {
      const all: Settled[] = [];
      for (const x of mine ?? []) {
        const d = await api("GET", detailPath(x)); if (!d.plan || !d.snapshot || !x.batch_id || !x.tx_hash || !x.evidence_ledger) throw new Error("incomplete");
        const plan = planFromApi(d.plan); const rev = buildReview(d.snapshot, plan);
        all.push({ id: x.id, batch_id: x.batch_id, tx_hash: x.tx_hash, ledger: x.evidence_ledger, settled_at: await settledAt(x.tx_hash), invoices: rev.invoices.map((i) => ({ id: i.id, debtor: i.debtor, creditor: i.creditor, original: BigInt(i.original), discharged: BigInt(i.discharged), residual: BigInt(i.residual) })), transfers: transferPlan(plan.participants.map((q) => q.address), plan.expected_net).map((t) => ({ from: t.from, to: t.to, amount: BigInt(t.amount) })) });
      }
      const r = statement(me, all, { code, contract: s.config?.settlement_token_id ?? "" }); if (!r.rows.length) { setNote({ ok: true, text: "Your address took part in none of these settlements, so there is no statement." }); return; }
      const url = URL.createObjectURL(new Blob([r.csv], { type: "text/csv" })); const a = document.createElement("a"); a.href = url; a.download = `clearing-statement-${code}.csv`; a.click(); URL.revokeObjectURL(url);
      setNote({ ok: true, text: `Your statement covers ${r.total.settlements} settlement(s). Cleared: ${units(r.total.clearedOwedByMe)} that you owed and ${units(r.total.clearedOwedToMe)} that was owed to you. Cash: ${units(r.total.paid)} paid and ${units(r.total.received)} received. Every settlement adds up.${all.some((x) => x.settled_at === null) ? " Some dates are empty, because Stellar's public history no longer has those transactions." : ""}` });
    } catch (e: any) { setNote(problemOf(e)); } finally { setBusy(false); }
  };
  const exportLedger = async () => {
    setBusy(true); setNote(null);
    try {
      const lines: string[] = [["settlement_id", "batch_id", "tx_hash", "confirmed_ledger", "obligation_id", "debtor", "creditor", "asset", "original_outstanding", "discharged", "outstanding_after"].join(",")];
      const cash: string[] = [["settlement_id", "tx_hash", "asset", "from", "to", "cash_amount"].join(",")];
      for (const x of p ?? []) {
        const d = await api("GET", `/v1/orgs/${org.id}/proposals/${x.id}`); if (!d.plan || !d.snapshot) continue;
        const plan = planFromApi(d.plan); const rev = buildReview(d.snapshot, plan);
        for (const i of rev.invoices) lines.push([x.id, x.batch_id, x.tx_hash, x.evidence_ledger, i.id, i.debtor, i.creditor, code, fmtAmount(i.original, 7).replace(/,/g, ""), fmtAmount(i.discharged, 7).replace(/,/g, ""), fmtAmount(i.residual, 7).replace(/,/g, "")].map(cell).join(","));
        for (const t of transferPlan(plan.participants.map((q) => q.address), plan.expected_net)) cash.push([x.id, x.tx_hash, code, t.from, t.to, fmtAmount(t.amount, 7).replace(/,/g, "")].map(cell).join(","));
      }
      for (const [name, rows] of [[`clearing-settled-invoices-${code}.csv`, lines], [`clearing-cash-movements-${code}.csv`, cash]] as const) { const url = URL.createObjectURL(new Blob([rows.join("\n") + "\n"], { type: "text/csv" })); const a = document.createElement("a"); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url); }
      setNote({ ok: true, text: `Exported ${lines.length - 1} settled invoice line(s) and ${cash.length - 1} cash movement(s) from ${p?.length ?? 0} confirmed settlement(s).` });
    } catch (e: any) { setNote(problemOf(e)); } finally { setBusy(false); }
  };
  const theirs: Col<Mine>[] = [
    { key: "id", label: "Settlement", render: (x) => <Link className="mono" href={pageOf(x)}>{shortHash(x.id)}</Link>, text: (x) => x.id }, { key: "o", label: "Made by", render: (x) => x.org_name, text: (x) => x.org_name },
    { key: "tx", label: "Transaction", render: (x) => <a className="mono" href={`${EXPLORER}/tx/${x.tx_hash}`} target="_blank" rel="noreferrer">{shortHash(x.tx_hash ?? "")}</a>, text: (x) => x.tx_hash ?? "" }, { key: "l", label: "Ledger", num: true, render: (x) => x.evidence_ledger },
  ]; const shared = (mine ?? []).filter((x) => x.org_id !== org.id);
  const cols: Col<any>[] = [
    { key: "id", label: "Settlement", render: (x) => <Link className="mono" href={`/app/settlements/${x.id}`}>{shortHash(x.id)}</Link>, text: (x) => x.id },
    { key: "b", label: "Batch", render: (x) => <span className="mono">{shortHash(x.batch_id ?? "")}</span>, text: (x) => x.batch_id ?? "" },
    { key: "tx", label: "Transaction", render: (x) => <a className="mono" href={`${EXPLORER}/tx/${x.tx_hash}`} target="_blank" rel="noreferrer">{shortHash(x.tx_hash)}</a>, text: (x) => x.tx_hash ?? "" },
    { key: "l", label: "Ledger", num: true, sort: (a, b) => a.evidence_ledger - b.evidence_ledger, render: (x) => x.evidence_ledger },
    { key: "pf", label: "Proof", render: (x) => <Link className="btn sm" href={`/proof/${x.batch_id}`}>Proof page</Link> },
  ];
  return (<>
    <PageHeader title="Reconciliation" sub={<>Settlements confirmed against the on-chain receipt. Exports list, per invoice, what was discharged, what stays outstanding and which cash actually moved.</>} actions={<><button className="btn" disabled={busy || !p?.length} onClick={() => void exportLedger()}>{busy ? "Preparing…" : "Export accounting CSV"}</button><button className="btn btn-primary" disabled={busy || !mine?.length} onClick={() => void download()}>{busy ? "Preparing…" : "Download my statement"}</button></>} />
    <Notice n={err} /><Notice n={note} />
    <div className="ws-stats"><Stat k="Confirmed settlements" v={p ? String(p.length) : "…"} n="Verified against Soroban receipts" /><Stat k="Asset" v={code} n="All amounts in 7-decimal base units, displayed as decimals" /><Stat k="Source of truth" v={<span style={{ fontSize: 15 }}>Soroban</span>} n="The database never declares a settlement confirmed" /><Stat k="Verification" v={<span style={{ fontSize: 15 }}>Independent</span>} n="Open a proof page to re-check in your browser" /></div>
    <Panel title="Confirmed settlements"><DataTable caption="Confirmed settlements" rows={p} cols={cols} rowKey={(x) => x.id} searchLabel="Search by id or hash" empty={<Empty title="No confirmed settlements yet" body="Settled batches appear here once the chain receipt is verified." />} /></Panel>
    {shared.length > 0 && <Panel title="Settlements made by other organisations" sub="They name your address, so they are in your statement too."><DataTable caption="Settlements made by other organisations" rows={shared} cols={theirs} rowKey={(x) => x.id} empty={null} /></Panel>}
  </>);
}
