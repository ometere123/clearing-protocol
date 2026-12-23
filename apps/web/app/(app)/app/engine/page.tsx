"use client";
import { problemOf, type Problem } from "@/lib/problem";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { useSession } from "@/components/Session";
import { ModeChoice } from "@/components/ModeChoice";
import { Amount, DataTable, Empty, Notice, PageHeader, Panel, Stat, type Col } from "@/components/app/ui";
import { shortAddr, shortHash } from "@/lib/format";
import { CONTRACT_LIMITS, debtsThatFit, settlementTooBig } from "@clearing-stellar/soroban";
import { PRIORITY_RULE, priorityToday } from "@/lib/priority";

/** A new settlement starts with the mode, before any amount. Only the address says which mode was chosen, so nothing can switch it silently. */
export default function NewSettlement() { return <Suspense><Choose /></Suspense>; }
function Choose() {
  if (useSearchParams().get("mode") === "standard") return <Engine />;
  return (<>
    <PageHeader title="New settlement" sub="First choose who may see the amounts. Public invoices never become private, and private rounds never become public." />
    <ModeChoice standard={{ href: "/app/engine?mode=standard", label: "Continue with Standard" }} private={{ href: "/private", label: "Open private rounds" }} />
    <p className="label">A private round starts with new debts between three companies. It does not use the invoices registered in this workspace, because their amounts are already public.</p>
  </>);
}

/** Engine: choose scope and obligations → the API builds a snapshot from LIVE chain state, solves it, and the independent checker verifies it. Nothing is signed here. */
function Engine() {
  const s = useSession(); const org = s.activeOrg!; const router = useRouter(); const me = s.address!;
  const [nets, setNets] = useState<any[]>([]); const [scope, setScope] = useState("mine"); const [rows, setRows] = useState<any[] | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set()); const [busy, setBusy] = useState(false); const [err, setErr] = useState<Problem | null>(null); const [excluded, setExcluded] = useState<any[] | null>(null); const [ready, setReady] = useState<string | null>(null);
  useEffect(() => { api("GET", `/v1/orgs/${org.id}/networks`).then((r) => setNets(r.networks.filter((n: any) => n.status === "active")), () => {}); }, [org.id]);
  useEffect(() => {
    setRows(null); setSel(new Set()); setErr(null);
    const p = scope === "mine" ? api("GET", `/v1/obligations?party=${me}`) : api("GET", `/v1/networks/${scope}/obligations`);
    p.then((r) => setRows(r.obligations.filter((o: any) => o.state === "Accepted" && o.remaining !== "0")), (e) => setErr(problemOf(e)));
  }, [scope, me]);
  const toggle = (id: string) => setSel((x) => { const n = new Set(x); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const total = useMemo(() => (rows ?? []).filter((o) => sel.has(o.id)).reduce((a, o) => a + BigInt(o.remaining), 0n), [rows, sel]);
  // Only a warning: companies without active limits are left out when the plan is built, so the plan can be smaller than the selection.
  const companies = useMemo(() => new Set((rows ?? []).filter((o) => sel.has(o.id)).flatMap((o) => [o.debtor, o.creditor])).size, [rows, sel]);
  const tooBig = settlementTooBig(companies, sel.size) !== null;
  async function run() {
    setBusy(true); setErr(null); setExcluded(null); setReady(null);
    try {
      const snap = await api("POST", `/v1/orgs/${org.id}/snapshots`, { obligation_ids: [...sel] });
      if (snap.excluded?.length) setExcluded(snap.excluded);
      const prop = await api("POST", `/v1/orgs/${org.id}/proposals`, { snapshot_id: snap.id });
      // Stop here when an invoice was dropped, so nobody misses it.
      if (snap.excluded?.length) setReady(prop.id); else router.push(`/app/settlements/${prop.id}`);
    } catch (e: any) { setErr(problemOf(e)); if (e.details?.excluded) setExcluded(e.details.excluded); }
    finally { setBusy(false); }
  }
  const cols: Col<any>[] = [
    { key: "sel", label: "", render: (o) => <input type="checkbox" aria-label={`Include obligation ${shortHash(o.id)}`} checked={sel.has(o.id)} onChange={() => toggle(o.id)} /> },
    { key: "id", label: "Obligation", render: (o) => <span className="mono">{shortHash(o.id)}</span>, text: (o) => o.id },
    { key: "d", label: "Debtor", render: (o) => <span className="mono" title={o.debtor}>{shortAddr(o.debtor)}{o.debtor === me ? " (you)" : ""}</span>, text: (o) => o.debtor },
    { key: "c", label: "Creditor", render: (o) => <span className="mono" title={o.creditor}>{shortAddr(o.creditor)}{o.creditor === me ? " (you)" : ""}</span>, text: (o) => o.creditor },
    { key: "r", label: "Outstanding", num: true, sort: (a, b) => (BigInt(a.remaining) < BigInt(b.remaining) ? -1 : 1), render: (o) => <Amount v={o.remaining} asset={false} /> },
    { key: "p", label: "Priority", num: true, sort: (a, b) => a.priority - b.priority, render: (o) => { const t = priorityToday(o); return <span title={t.why}>{o.priority}{t.times > 1 && <span className="sub">×{t.times} now</span>}</span>; } },
  ];
  return (<>
    <PageHeader title="New Standard settlement" sub={<>Everyone can check the amounts. Select accepted obligations to clear. Clearing builds a snapshot from live chain state, solves it exactly, and has an independent checker verify the result. Nothing is signed or sent from here.</>}
      actions={<><select aria-label="Scope" value={scope} onChange={(e) => setScope(e.target.value)} style={{ width: "auto" }}><option value="mine">My obligations</option>{nets.map((n) => <option key={n.id} value={n.id}>Network: {n.name}</option>)}</select></>} />
    <Notice n={err} />
    {excluded && <div className="banner warn"><b>Left out of the snapshot:</b><ul>{excluded.map((x: any) => <li key={x.id}>{shortHash(x.id)}: {x.reason}</li>)}</ul>{ready && <><p>The plan was built without {excluded.length === 1 ? "it" : "them"}, and is optimal only for the invoices that remain.</p><button className="btn btn-primary" onClick={() => router.push(`/app/settlements/${ready}`)}>Open the plan</button></>}</div>}
    <div className="ws-stats">
      <Stat k="Eligible obligations" v={rows ? String(rows.length) : "…"} n={scope === "mine" ? "Accepted, with an outstanding amount" : "Accepted, both parties in the network"} />
      <Stat k="Selected" v={String(sel.size)} n="Included in the next plan" />
      <Stat k="Selected outstanding" v={<Amount v={total} />} n="Gross; the plan discharges what feasibly clears" />
      <Stat k="Next" v={<span style={{ fontSize: 14, fontWeight: 600 }}>Plan → verify → approvals</span>} n="You review exactly what each party authorises" />
    </div>
    <Panel title="Choose obligations" sub={<>The plan covers only what you select. Companies without active limits are left out when it is built. {PRIORITY_RULE}</>} actions={<><button className="btn sm" disabled={!rows?.length} onClick={() => setSel(new Set((rows ?? []).map((o) => o.id)))}>Select all</button><button className="btn sm" disabled={!sel.size} onClick={() => setSel(new Set())}>Clear</button></>}>
      <DataTable caption="Eligible obligations" rows={rows} cols={cols} rowKey={(o) => o.id} searchLabel="Search by id or address" pageSize={50}
        empty={<Empty title="Nothing to clear yet" body={scope === "mine" ? "No accepted obligations with an outstanding amount involve your address. Register obligations and have counterparties accept them." : "No accepted obligations between members of this network."} />} />
      {sel.size > 0 && tooBig && <div className="banner warn" role="status">You selected {sel.size} debts between {companies} companies. Up to {CONTRACT_LIMITS.companies} companies and {debtsThatFit(CONTRACT_LIMITS.companies)} debts always fit one settlement. This may be too big. No money has moved. Select fewer, and settle the rest in a second settlement.</div>}
      <div className="ws-foot"><span>{sel.size ? `${sel.size} selected${rows && rows.length > sel.size ? `, ${rows.length - sel.size} left out` : ""}` : "Select at least one obligation."}</span><button className="btn btn-primary" disabled={!sel.size || busy} onClick={() => void run()}>{busy ? "Solving and verifying…" : `Build plan from ${sel.size} obligation${sel.size === 1 ? "" : "s"}`}</button></div>
    </Panel>
  </>);
}
