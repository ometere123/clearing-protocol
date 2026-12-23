"use client";
import Link from "next/link";
import { MONEY, problemOf, type Problem } from "@/lib/problem";
import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import { parseObligationCsv } from "@clearing-stellar/sdk/src/csv";
import { api } from "@/lib/api";
import { DelegateActions } from "@/components/DelegateActions";
import { forget, mayStillLand, pending } from "@/lib/pending";
import { useSession } from "@/components/Session";
import { Amount, Dialog, DataTable, Empty, Notice, PageHeader, Panel, Pill, Stat, useAsset, type Col, type Note } from "@/components/app/ui";
import { EXPLORER, fmtAmount, shortAddr, shortHash } from "@/lib/format";
import { acceptObligation, cancelObligation, disputeObligation, obligationIdFor, parseUnits, payDirect, payKey, registerObligation, rejectObligation, readObligation, hashFile } from "@/lib/tx";
import { PRIORITY_RULE, priorityToday } from "@/lib/priority";
import { JOINT_LABEL, jointFor, signJoint, startJoint, type JointKind } from "@/lib/joint";

type Row = any;
const TONE: Record<string, "ok" | "warn" | "err" | "info" | ""> = { Proposed: "warn", Accepted: "info", Disputed: "err", Settled: "ok", Cancelled: "", Rejected: "" };
const csvCell = (v: unknown) => { const t = String(v ?? ""); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };

export default function Obligations() {
  const s = useSession(); const me = s.address!; const { code } = useAsset();
  const [rows, setRows] = useState<Row[] | null>(null); const [err, setErr] = useState<Problem | null>(null);
  const [live, setLive] = useState<Record<string, any>>({}); const [note, setNote] = useState<Note | null>(null);
  const [dlg, setDlg] = useState<null | "register" | "csv">(null); const [detail, setDetail] = useState<Row | null>(null);
  const load = useCallback(() => { api("GET", `/v1/obligations?party=${me}`).then((r) => { setRows(r.obligations); setErr(null); }, (e) => setErr(problemOf(e))); }, [me]);
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, [load]);

  const view = useCallback((o: Row) => { const l = live[o.id]; const st = l ? (Array.isArray(l.state) ? l.state[0] : String(l.state)) : o.state; return { state: st as string, version: l ? Number(l.version) : Number(o.version), remaining: l ? String(l.remaining) : String(o.remaining) }; }, [live]);
  const refreshOne = (id: string) => readObligation(id).then((o) => setLive((l) => ({ ...l, [id]: o })), () => {});
  const f = useMemo(() => {
    if (!rows) return null; let rec = 0n, pay = 0n, mine = 0, disputed = 0, proposed = 0;
    for (const o of rows) { const v = view(o); if (v.state === "Accepted") { if (o.creditor === me) rec += BigInt(v.remaining); if (o.debtor === me) pay += BigInt(v.remaining); }
      if (v.state === "Proposed" && o.debtor === me) mine++; if (v.state === "Disputed") disputed++; if (v.state === "Proposed" && o.creditor === me) proposed++; }
    return { rec, pay, mine, disputed, proposed };
  }, [rows, view, me]);

  const exportCsv = () => {
    const head = ["obligation_id", "direction", "counterparty", "asset", "original_amount", "discharged_amount", "outstanding_amount", "state", "version", "due_unix", "created_ledger", "verified_ledger"];
    const body = (rows ?? []).map((o) => { const v = view(o); return [o.id, o.creditor === me ? "receivable" : "payable", o.creditor === me ? o.debtor : o.creditor, code, fmtAmount(o.original_amount, 7).replace(/,/g, ""), fmtAmount(BigInt(o.original_amount) - BigInt(v.remaining), 7).replace(/,/g, ""), fmtAmount(v.remaining, 7).replace(/,/g, ""), v.state, v.version, o.due, o.created_ledger ?? "", o.verified_ledger].map(csvCell).join(","); });
    const url = URL.createObjectURL(new Blob([head.join(",") + "\n" + body.join("\n") + "\n"], { type: "text/csv" }));
    const a = document.createElement("a"); a.href = url; a.download = `clearing-obligations-${code}.csv`; a.click(); URL.revokeObjectURL(url);
  };

  const cols: Col<Row>[] = [
    { key: "id", label: "Obligation", sort: (a, b) => a.id.localeCompare(b.id), render: (o) => <button className="link-btn mono" onClick={() => setDetail(o)} aria-label={`Open obligation ${shortHash(o.id)}`}>{shortHash(o.id)}</button>, text: (o) => o.id },
    { key: "dir", label: "Direction", render: (o) => <Pill tone={o.creditor === me ? "ok" : ""}>{o.creditor === me ? "Receivable" : "Payable"}</Pill>, text: (o) => (o.creditor === me ? "receivable" : "payable") },
    { key: "cp", label: "Counterparty", render: (o) => <span className="mono" title={o.creditor === me ? o.debtor : o.creditor}>{shortAddr(o.creditor === me ? o.debtor : o.creditor)}</span>, text: (o) => (o.creditor === me ? o.debtor : o.creditor) },
    { key: "orig", label: "Original", num: true, sort: (a, b) => (BigInt(a.original_amount) < BigInt(b.original_amount) ? -1 : 1), render: (o) => <Amount v={o.original_amount} asset={false} /> },
    { key: "out", label: "Outstanding", num: true, sort: (a, b) => (BigInt(view(a).remaining) < BigInt(view(b).remaining) ? -1 : 1), render: (o) => <b><Amount v={view(o).remaining} asset={false} /></b> },
    { key: "due", label: "Due", sort: (a, b) => a.due - b.due, render: (o) => (o.due ? new Date(o.due * 1000).toISOString().slice(0, 10) : "n/a"), text: (o) => (o.due ? new Date(o.due * 1000).toISOString().slice(0, 10) : "") },
    { key: "state", label: "State", render: (o) => { const v = view(o); const act = (v.state === "Proposed" && o.debtor === me) ? "Needs your acceptance" : null; return <><Pill tone={TONE[v.state] ?? ""}>{v.state}</Pill>{act && <span className="sub" style={{ color: "var(--ws-warn)" }}>{act}</span>}</>; }, text: (o) => view(o).state },
    { key: "open", label: "", render: (o) => <button className="btn sm" onClick={() => setDetail(o)}>Open</button> },
  ];
  const stateFilter = useMemo(() => ({ label: "State", options: ["Proposed", "Accepted", "Disputed", "Settled", "Cancelled", "Rejected"].map((x) => ({ value: x, label: x })), pred: (o: Row, v: string) => view(o).state === v }), [view]);
  const dirFilter = useMemo(() => ({ label: "Direction", options: [{ value: "receivable", label: "Receivable" }, { value: "payable", label: "Payable" }], pred: (o: Row, v: string) => (v === "receivable" ? o.creditor === me : o.debtor === me) }), [me]);

  return (<>
    <PageHeader title="Obligations" sub={<>Invoices you are owed and invoices you owe, in {code}. Every state change is a transaction you sign; the table is indexed from contract events and re-read from Soroban when you open a record.</>}
      actions={<><button className="btn" onClick={exportCsv} disabled={!rows?.length}>Export CSV</button><button className="btn" onClick={() => setDlg("csv")}>Import CSV</button><button className="btn btn-primary" onClick={() => setDlg("register")}>Register obligation</button></>} />
    <Notice n={err} /><Notice n={note} />
    <div className="ws-stats">
      <Stat k="Receivable outstanding" v={f ? <Amount v={f.rec} /> : "…"} n="Accepted invoices owed to you" />
      <Stat k="Payable outstanding" v={f ? <Amount v={f.pay} /> : "…"} n="Accepted invoices you owe" />
      <Stat k="Awaiting your acceptance" v={f ? String(f.mine) : "…"} n={f && f.proposed ? `${f.proposed} of yours awaiting a debtor` : "As debtor"} tone={f?.mine ? "warn" : undefined} />
      <Stat k="Disputed" v={f ? String(f.disputed) : "…"} n="Excluded from clearing until resolved" tone={f?.disputed ? "warn" : undefined} />
    </div>
    <Panel title="Ledger" sub="Outstanding is what can still be cleared. Original never changes.">
      <DataTable caption="Obligations involving your address" rows={rows} cols={cols} rowKey={(o) => o.id} filters={[stateFilter, dirFilter]} searchLabel="Search by id or counterparty" defaultSort={{ key: "id", dir: 1 }}
        empty={<Empty title="No obligations yet" body="Register an invoice you are owed. Your counterparty then accepts it with their own wallet, and it becomes eligible for clearing." action={<button className="btn btn-primary" onClick={() => setDlg("register")}>Register obligation</button>} />} />
    </Panel>
    <DelegateActions />
    <RegisterDialog open={dlg === "register"} onClose={() => setDlg(null)} me={me} onDone={(t, oid) => { setNote({ ok: true, text: t }); if (oid) void refreshOne(oid); setTimeout(load, 6000); }} />
    <CsvDialog open={dlg === "csv"} onClose={() => setDlg(null)} me={me} onDone={() => setTimeout(load, 6000)} />
    <DetailDialog o={detail} me={me} v={detail ? view(detail) : null} code={code} onSeen={(id) => { void refreshOne(id); load(); }} onClose={() => setDetail(null)} onChanged={(id, t) => { setNote({ ok: true, text: t }); void refreshOne(id); [3000, 8000].forEach((ms) => setTimeout(() => void refreshOne(id), ms)); setTimeout(load, 6000); }} />
  </>);
}

function RegisterDialog({ open, onClose, me, onDone }: { open: boolean; onClose: () => void; me: string; onDone: (t: string, oid: string | null) => void }) {
  const { code } = useAsset();
  const [f, setF] = useState({ debtor: "", ref: "", amount: "", priority: "1", partial: true, due: "", doc: "" }); const [busy, setBusy] = useState(false); const [err, setErr] = useState<Problem | null>(null);
  const bad = { debtor: f.debtor && !/^G[A-Z2-7]{55}$/.test(f.debtor.trim()) ? "A Stellar address starts with G and has 56 characters." : f.debtor.trim() === me ? "The debtor must be a different address." : "", amount: f.amount && !/^(0|[1-9][0-9]{0,29})(\.[0-9]{1,7})?$/.test(f.amount.trim()) ? "Use a positive amount with at most 7 decimals." : "" };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(null); setBusy(true);
    try {
      const amount = parseUnits(f.amount);
      const r = await registerObligation(me, { debtor: f.debtor.trim(), ref: f.ref.trim(), amount, partial: f.partial, priority: Number(f.priority), dueUnix: f.due ? BigInt(Math.floor(Date.parse(f.due + "T00:00:00Z") / 1000)) : 0n, docCommitment: f.doc || undefined });
      // The invoice is registered. If its id cannot be read now, the list still shows it, so this must not look like a failure.
      const oid = await obligationIdFor(me, f.ref.trim()).catch(() => null);
      onDone(`Registered ${f.ref.trim()} for ${f.amount} ${code}. Transaction ${shortHash(r.hash)}. The debtor can now accept it.`, oid); setF({ debtor: "", ref: "", amount: "", priority: "1", partial: true, due: "", doc: "" }); onClose();
    } catch (x: any) { setErr(problemOf(x)); } finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onClose={onClose} title="Register an obligation you are owed" footer={<><button className="btn" onClick={onClose} type="button">Cancel</button><button className="btn btn-primary" form="reg-form" type="submit" disabled={busy || !f.debtor || !f.ref || !f.amount || !!bad.debtor || !!bad.amount}>{busy ? "Waiting for wallet…" : "Sign & register"}</button></>}>
      <p className="label">You are the creditor and sign this call. The debtor must accept it before it can be cleared. Only a hash of the reference goes on-chain. Your wallet pays the Testnet network fee.</p>
      <div className="banner warn" role="note"><b>This amount will be public.</b> Anyone can read it on Stellar, and it can never become private. To hide amounts, use a <Link href="/private">private round</Link> instead.</div>
      <form id="reg-form" className="ws-form" onSubmit={submit}>
        <label className="field">Debtor address<input value={f.debtor} onChange={(e) => setF({ ...f, debtor: e.target.value })} aria-invalid={!!bad.debtor} placeholder="G…" required />{bad.debtor && <span className="bad">{bad.debtor}</span>}</label>
        <div className="ws-form two">
          <label className="field">Reference<input value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value })} maxLength={200} required /><span className="hint">Invoice number; unique per creditor.</span></label>
          <label className="field">Amount ({code})<input inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} aria-invalid={!!bad.amount} required />{bad.amount ? <span className="bad">{bad.amount}</span> : <span className="hint">Up to 7 decimals.</span>}</label>
          <label className="field">Priority weight<input type="number" min={0} max={1000000} value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })} required /><span className="hint">Higher counts for more when money is short. The debtor sees this before accepting.</span></label>
          <label className="field">Due date (optional)<input type="date" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} /><span className="hint">Overdue invoices are weighted up.</span></label>
        </div>
        <label className="field">Invoice document (optional)<input type="file" onChange={(e) => { const file = e.target.files?.[0]; if (!file) { setF({ ...f, doc: "" }); return; } hashFile(file).then((h) => setF((x) => ({ ...x, doc: h })), () => setF((x) => ({ ...x, doc: "" }))); }} /><span className="hint">{f.doc ? `Hashed in this browser: ${f.doc.slice(0, 16)}… The file never leaves your device.` : "Hashed in this browser; only the SHA-256 goes on-chain."}</span></label>
        <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={f.partial} onChange={(e) => setF({ ...f, partial: e.target.checked })} /> Allow partial discharge</label>
      </form>
      <Notice n={err} />
    </Dialog>);
}

type CsvState = "pending" | "registered" | "skipped" | "failed" | "unconfirmed";
function CsvDialog({ open, onClose, me, onDone }: { open: boolean; onClose: () => void; me: string; onDone: () => void }) {
  const KEY = `clearing.csvdraft.${me}`;
  const [csv, setCsv] = useState(""); const [parsed, setParsed] = useState<ReturnType<typeof parseObligationCsv> | null>(null);
  const [status, setStatus] = useState<Record<string, { s: CsvState; note?: string }>>({}); const [busy, setBusy] = useState(false); const [stop, setStop] = useState<Problem | null>(null);
  useEffect(() => { if (open) try { const d = JSON.parse(localStorage.getItem(KEY) ?? "null"); if (d?.csv) { setCsv(d.csv); setStatus(d.status ?? {}); setParsed(parseObligationCsv(d.csv)); } } catch {} }, [open, KEY]);
  const save = (c: string, st: typeof status) => { try { localStorage.setItem(KEY, JSON.stringify({ csv: c, status: st })); } catch {} };
  const mine = parsed ? parsed.rows.filter((r) => r.creditor === me) : [];
  const remaining = mine.filter((r) => status[r.ref]?.s !== "registered" && status[r.ref]?.s !== "skipped");
  const run = async () => {
    setBusy(true); setStop(null); const st = { ...status }; let why: Problem | null = null;
    const halt = (ref: string, e: unknown) => { why = problemOf(e); st[ref] = { s: why.code === "TX_UNKNOWN" ? "unconfirmed" : "failed", note: why.what }; setStatus({ ...st }); save(csv, st); };
    try {
      for (const r of mine) {
        if (st[r.ref]?.s === "registered" || st[r.ref]?.s === "skipped") continue;
        // Interrupted-import safety: ask the chain whether this reference already exists before signing anything.
        let existing: string | null; try { existing = await obligationIdFor(me, r.ref); } catch (e) { halt(r.ref, e); break; }
        if (existing) { st[r.ref] = { s: "skipped", note: "already on-chain" }; setStatus({ ...st }); save(csv, st); continue; }
        try { await registerObligation(me, { debtor: r.debtor, ref: r.ref, amount: BigInt(r.amount), dueUnix: r.dueUnix ?? 0n, partial: r.partial_allowed, priority: r.weight }); st[r.ref] = { s: "registered" }; }
        catch (e) { halt(r.ref, e); break; }
        setStatus({ ...st }); save(csv, st);
      }
    } finally { setBusy(false); onDone(); }
    setStop(why);
  };
  const counts = { registered: Object.values(status).filter((x) => x.s === "registered").length, skipped: Object.values(status).filter((x) => x.s === "skipped").length };
  const clear = () => { setCsv(""); setParsed(null); setStatus({}); try { localStorage.removeItem(KEY); } catch {} };
  return (
    <Dialog open={open} onClose={onClose} title="Import obligations from CSV" footer={<><button className="btn" onClick={clear} disabled={busy}>Clear draft</button><button className="btn" onClick={onClose}>Close</button></>}>
      <p className="label">Columns: <code>ref,debtor,creditor,amount[,weight,partial,due]</code>. Amounts are positive whole base units. Optional <code>due</code> dates use <code>YYYY-MM-DD</code> (UTC) and are preserved on-chain for deadline-aware settlement. Standard CSV quoting is supported; quote a reference containing commas and double any quote inside it. Rows where you are the creditor are registered with one wallet signature each; others must be registered by their creditor. Your draft and progress are kept in this browser, and before signing each row the chain is checked so a resumed import never registers a reference twice.</p>
      <label className="field">CSV<textarea value={csv} onChange={(e) => { setCsv(e.target.value); setParsed(null); }} spellCheck={false} placeholder={"ref,debtor,creditor,amount\ninv-001,G…,G…,1000000000"} /></label>
      <div className="row"><button className="btn" disabled={!csv.trim() || busy} onClick={() => { setParsed(parseObligationCsv(csv)); save(csv, status); }}>Validate</button>
        {parsed && parsed.errors.length === 0 && mine.length > 0 && <button className="btn btn-primary" disabled={busy || remaining.length === 0} onClick={() => void run()}>{busy ? "Registering…" : counts.registered + counts.skipped > 0 ? `Resume: ${remaining.length} row(s) left` : `Register ${mine.length} row(s) where I am the creditor`}</button>}</div>
      {parsed && (parsed.errors.length === 0 ? <div className="banner ok" role="status">All {parsed.rows.length} rows are valid. {mine.length} are yours to register; {parsed.rows.length - mine.length} belong to other creditors.</div> : <div className="banner err" role="alert"><b>{parsed.errors.length} problem(s):</b><ul>{parsed.errors.map((e, i) => <li key={i}>Line {e.line}: {e.message}</li>)}</ul></div>)}
      {stop && <div className="banner warn" role="alert" data-code={stop.code}><b>The import stopped.</b> {stop.what} {MONEY[stop.money]} The invoices already registered are kept. {stop.code === "TX_UNKNOWN" ? "Wait three minutes, then press Resume. It first asks Stellar whether this row is registered, so no row is registered twice." : `${stop.next} Then press Resume.`}</div>}
      {mine.length > 0 && <div tabIndex={0} className="ws-tablewrap" style={{ border: "1px solid var(--ws-line)", borderRadius: 8 }}><table><thead><tr><th>Reference</th><th className="num">Amount (base units)</th><th>Due (UTC)</th><th>Progress</th></tr></thead><tbody>{mine.map((r) => { const x = status[r.ref]; return <tr key={r.ref}><td>{r.ref}</td><td className="num">{r.amount}</td><td>{r.dueUnix ? new Date(Number(r.dueUnix) * 1000).toISOString().slice(0, 10) : "—"}</td><td>{x ? <Pill tone={x.s === "registered" ? "ok" : x.s === "failed" ? "err" : x.s === "unconfirmed" ? "warn" : "info"}>{x.s}{x.note ? `, ${x.note}` : ""}</Pill> : <Pill>pending</Pill>}</td></tr>; })}</tbody></table></div>}
    </Dialog>);
}

function DetailDialog({ o, me, v, code, onClose, onChanged, onSeen }: { onSeen: (id: string) => void; o: Row | null; me: string; v: { state: string; version: number; remaining: string } | null; code: string; onClose: () => void; onChanged: (id: string, text: string) => void }) {
  const [hist, setHist] = useState<any[] | null>(null); const [joint, setJoint] = useState<any[] | null>(null); const [busy, setBusy] = useState<string | null>(null); const [err, setErr] = useState<Problem | null>(null); const [pay, setPay] = useState("");
  // The debtor agrees to what the chain says, so that is what this dialog shows.
  const [chain, setChain] = useState<any>(null); const [chainErr, setChainErr] = useState(false);
  const id = o?.id;
  const shown = useRef(id); shown.current = id; // an answer for an invoice that is no longer open is ignored
  // A payment without an answer may still go through. Until the invoice on Stellar changes, or the payment can no longer arrive, do not offer to pay again.
  const [unpaid, setUnpaid] = useState(false); const [paid, setPaid] = useState<string | null>(null);
  const look = useCallback(async () => {
    if (!id) return; const key = payKey(id); const sent = pending(key); setUnpaid(sent !== null); if (!sent) return;
    const late = !mayStillLand(key); const now = await readObligation(id).catch(() => null); if (!now || shown.current !== id) return;
    if (Number(now.version) !== Number(sent.note)) { forget(key, sent.at); setErr(null); setPaid("This invoice changed on Stellar after your payment. Look at what is still owed before you pay again."); }
    else if (late) { forget(key, sent.at); setErr(null); setPaid("The earlier payment did not go through, and it no longer can. No money moved in it."); }
    else return;
    setUnpaid(false); setPay(""); onSeen(id);
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setPaid(null); setUnpaid(false); void look(); const t = setInterval(() => void look(), 5000); return () => clearInterval(t); }, [look]);
  const readChain = useCallback(() => { if (!id) return; setChainErr(false); readObligation(id).then((x) => { if (shown.current === id) setChain({ ...x, id }); }, () => { if (shown.current === id) setChainErr(true); }); }, [id]);
  useEffect(() => { setChain(null); setChainErr(false); readChain(); }, [readChain]);
  const reload = useCallback(() => { if (!id) return; api("GET", `/v1/obligations/${id}/history`).then((r) => setHist(r.events), () => { setHist([]); setErr({ code: "HISTORY", what: "The history of this invoice could not be loaded.", money: "none", next: "Close this and open it again in a minute." }); }); jointFor(id).then(setJoint, () => setJoint([])); }, [id]);
  useEffect(() => { setHist(null); setJoint(null); setErr(null); setPay(""); reload(); }, [id, reload]);
  useEffect(() => { if (!joint?.some((j) => ["COLLECTING", "SUBMITTED"].includes(j.status))) return; const t = setInterval(reload, 6000); return () => clearInterval(t); }, [joint, reload]);
  if (!o || !v) return <Dialog open={false} onClose={onClose} title=""><span /></Dialog>;
  const isD = o.debtor === me, isC = o.creditor === me; const discharged = BigInt(o.original_amount) - BigInt(v.remaining);
  const act = async (key: string, fn: () => Promise<{ hash: string }>, done: string) => { setBusy(key); setErr(null); try { const r = await fn(); onChanged(o.id, `${done} Transaction ${shortHash(r.hash)}.`); reload(); } catch (e: any) { setErr(problemOf(e)); } finally { setBusy(null); void look(); } };
  const startJ = (kind: JointKind) => act("j" + kind, async () => { const a = await startJoint(kind, o.id); if (a.my_request) await signJoint(a, me); return { hash: a.id }; }, `${JOINT_LABEL[kind]} started: your authorisation is signed; the counterparty must now sign theirs.`);
  const open = joint?.find((j) => j.status === "COLLECTING");
  const read = chain?.id === o.id ? chain : null; const today = read ? priorityToday({ priority: Number(read.priority), due: read.due }) : null;
  const differs = read && (String(read.debtor) !== o.debtor || String(read.creditor) !== o.creditor || BigInt(read.original_amount) !== BigInt(o.original_amount) || Number(read.due) !== Number(o.due) || Boolean(read.partial_allowed) !== Boolean(o.partial_allowed));
  return (
    <Dialog open onClose={onClose} title={`Obligation ${shortHash(o.id)}`} footer={<button className="btn" onClick={onClose}>Close</button>}>
      <div className="row"><Pill tone={TONE[v.state] ?? ""}>{v.state}</Pill><Pill tone={isC ? "ok" : ""}>{isC ? "Receivable" : "Payable"}</Pill><span className="muted">version {v.version}</span></div>
      <dl className="kv">
        <dt>Original amount</dt><dd><Amount v={o.original_amount} /></dd><dt>Discharged so far</dt><dd><Amount v={discharged} /></dd><dt>Outstanding</dt><dd><b><Amount v={v.remaining} /></b></dd>
        <dt>Debtor</dt><dd className="mono">{o.debtor}{isD && " (you)"}</dd><dt>Creditor</dt><dd className="mono">{o.creditor}{isC && " (you)"}</dd>
        <dt>Due</dt><dd>{o.due ? new Date(o.due * 1000).toISOString().slice(0, 10) : "No due date"}</dd><dt>Partial discharge</dt><dd>{(read ? read.partial_allowed : o.partial_allowed) ? "Allowed" : "Not allowed (all or nothing)"}</dd>
        <dt>Creditor&apos;s priority</dt><dd>{read && today ? <><b>{String(read.priority)}</b> <span className="label">{today.why}{today.times > 1 ? ` Weight today: ${today.weight}.` : ""}</span></> : chainErr ? "Not available" : "Reading from Stellar…"}</dd>
        <dt>Obligation id</dt><dd className="mono">{o.id}</dd>
      </dl>
      <p className="label">The creditor set the priority when registering this invoice, and it cannot change. {PRIORITY_RULE}</p>
      <Notice n={err} />
      {chainErr && <div className="banner warn" role="alert">This invoice could not be read from Stellar, so you cannot accept it yet. No money moved and nothing was signed. <button className="link-btn" onClick={readChain}>Try again</button></div>}
      {differs && <div className="banner err" role="alert">The invoice on Stellar is different from the one in this list. Do not accept it. No money moved and nothing was signed. Reload the page and check again.</div>}
      {open && <div className="banner warn" role="status"><b>{JOINT_LABEL[open.kind as JointKind]}</b> is waiting for {open.signed.length === 0 ? "both parties" : open.signed.includes(me) ? "your counterparty's signature" : "your signature"}.
        {open.my_request && <div style={{ marginTop: 8 }}><button className="btn btn-primary sm" disabled={!!busy} onClick={() => void act("sign", async () => { const r = await signJoint(open, me); return { hash: r.tx_hash ?? r.id }; }, "Your authorisation was submitted.")}>{busy === "sign" ? "Waiting for wallet…" : "Review & sign"}</button></div>}</div>}
      <div className="row">
        {v.state === "Proposed" && isD && <><button className="btn btn-primary" disabled={!!busy || !read || !!differs} onClick={() => void act("a", () => acceptObligation(me, o.id, Number(read.version)), "Accepted.")}>Accept</button><button className="btn btn-danger" disabled={!!busy} onClick={() => void act("r", () => rejectObligation(me, o.id, v.version), "Rejected.")}>Reject</button></>}
        {v.state === "Proposed" && isC && <button className="btn" disabled={!!busy} onClick={() => void act("c", () => cancelObligation(me, o.id, v.version), "Cancelled.")}>Cancel registration</button>}
        {v.state === "Accepted" && (isD || isC) && <button className="btn" disabled={!!busy} onClick={() => void act("d", () => disputeObligation(me, o.id, v.version), "Disputed; excluded from clearing until both parties resolve it.")}>Dispute</button>}
        {["Accepted", "Disputed"].includes(v.state) && !open && <button className="btn" disabled={!!busy} onClick={() => void startJ("cancel")}>{JOINT_LABEL.cancel}</button>}
        {v.state === "Disputed" && !open && <button className="btn btn-primary" disabled={!!busy} onClick={() => void startJ("resolve_dispute")}>{JOINT_LABEL.resolve_dispute}</button>}
      </div>
      {v.state === "Accepted" && isD && <form className="row" onSubmit={(e) => { e.preventDefault(); void act("p", () => payDirect(me, o.id, v.version, parseUnits(pay)), "Direct payment recorded; the outstanding amount and version were updated on-chain."); }}>
        <label className="field" style={{ minWidth: 200 }}>Pay directly ({code})<input inputMode="decimal" value={pay} onChange={(e) => setPay(e.target.value)} placeholder="Amount ≤ outstanding" /></label><button className="btn" type="submit" disabled={!!busy || !pay || unpaid} style={{ alignSelf: "end" }}>Pay directly</button></form>}
      {unpaid && !err && <div className="banner warn" role="status">A payment for this invoice has no answer yet and may still go through. You cannot pay again until that is clear, at most three minutes after it was sent.</div>}
      {paid && !unpaid && <div className="banner ok" role="status">{paid}</div>}
      {["Accepted", "Disputed"].includes(v.state) && <p className="label">Cancelling an accepted or disputed obligation, and resolving a dispute, need the authorisation of <b>both</b> parties. Each signs in their own wallet; the single transaction is submitted once both have signed.</p>}
      <div><h3 className="h3" style={{ marginBottom: 8 }}>History</h3>
        {!hist ? <div className="ws-skel"><i /><i /></div> : hist.length === 0 ? <p className="label">No indexed events yet.</p> :
          <ol className="ws-timeline">{hist.map((e) => <li key={e.event_id} className="done"><div><b>{String(e.topic).replace(/_/g, " ")}</b> <small>· ledger {e.ledger}</small><br /><a className="mono" href={`${EXPLORER}/tx/${e.tx_hash}`} target="_blank" rel="noreferrer">{shortHash(e.tx_hash)}</a></div></li>)}</ol>}</div>
    </Dialog>);
}
