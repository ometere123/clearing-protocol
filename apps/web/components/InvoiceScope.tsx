"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { fmtAmount, shortAddr, shortHash } from "@/lib/format";
import { PRIORITY_RULE, leftOut, priorityToday, type OpenInvoice, type Priority } from "@/lib/priority";
import { readObligation } from "@/lib/tx";

interface Edge { id: string; debtor: string; creditor: string; amount: string; weight: number }
const LIST_LIMIT = 200; // the API returns at most this many invoices per company

/** What the plan covers and what it does not, shown to everyone before anyone approves. Priorities in the plan are read from Stellar; the list of other invoices comes from our index. `onReady` says when both are on screen. */
export function InvoiceScope({ edges, clearings, done, onReady }: { edges: Edge[]; clearings: { id: string; amount: string }[]; done: boolean; onReady: (ready: boolean) => void }) {
  const [chain, setChain] = useState<Record<string, Priority>>({}); const [chainErr, setChainErr] = useState(false);
  const [out, setOut] = useState<OpenInvoice[] | null>(null); const [partial, setPartial] = useState(false); const [outErr, setOutErr] = useState(false);
  const key = edges.map((e) => e.id).join();
  const load = useCallback(() => {
    let live = true; setChainErr(false); setOutErr(false); const ids = key.split(",");
    void Promise.all(ids.map(async (id) => { const o = await readObligation(id); return [id, { priority: Number(o.priority), due: o.due as bigint }] as const; })).then((r) => live && setChain(Object.fromEntries(r)), () => live && setChainErr(true));
    const companies = [...new Set(edges.flatMap((e) => [e.debtor, e.creditor]))];
    void Promise.all(companies.map((c) => api("GET", `/v1/obligations?party=${c}`).then((r) => r.obligations as OpenInvoice[]))).then((lists) => { if (live) { setOut(leftOut(ids, lists)); setPartial(lists.some((l) => l.length >= LIST_LIMIT)); } }, () => live && setOutErr(true));
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => load(), [load]);
  const ready = edges.every((e) => chain[e.id]) && !chainErr && out !== null && !outErr;
  useEffect(() => onReady(ready), [ready, onReady]);
  const cleared = new Map(clearings.map((c) => [c.id, BigInt(c.amount)])); const f = (v: bigint | string) => fmtAmount(v, 7);
  return (
    <section className="card" aria-labelledby="scope">
      <h2 className="h3" id="scope">Invoices and priorities</h2>
      <p className="label" style={{ margin: "6px 0 12px" }}>The result is optimal for the selected invoices below, and only for those. {PRIORITY_RULE}</p>
      {chainErr && <div className="banner warn" role="alert">The priorities could not be read from Stellar. The page only tried to read, and reading moves no money. You can approve after they load. <button className="link-btn" onClick={() => load()}>Try again</button></div>}
      <div tabIndex={0} className="table-wrap"><table><caption className="sr-only">Selected invoices</caption><thead><tr><th>Invoice</th><th>From → to</th><th className="num">Owed</th><th className="num">Cleared</th><th className="num">Stays open</th><th className="num">Creditor&apos;s priority</th><th className="num">Weight in this plan</th></tr></thead><tbody>
        {edges.map((e) => { const c = cleared.get(e.id) ?? 0n; const p = chain[e.id]; return <tr key={e.id}><td className="mono">{shortHash(e.id)}</td><td className="mono">{shortAddr(e.debtor)} → {shortAddr(e.creditor)}</td><td className="num">{f(e.amount)}</td><td className="num">{c > 0n ? f(c) : "Not cleared"}</td><td className="num">{f(BigInt(e.amount) - c)}</td>
          <td className="num">{p ? String(p.priority) : chainErr ? "Unknown" : "…"}</td><td className="num">{e.weight}{p && p.priority > 0 && e.weight !== p.priority && <span className="label"> (×{Math.round(e.weight / p.priority)})</span>}</td></tr>; })}</tbody></table></div>
      <h3 className="h3" style={{ marginTop: 20 }}>Left out of this plan</h3>
      {outErr ? <div className="banner warn" role="alert">The list of other invoices could not be loaded. The page only tried to read, and reading moves no money. You can approve after it loads. <button className="link-btn" onClick={() => load()}>Try again</button></div>
        : !out ? <p className="label" role="status">Looking for other open invoices of these companies…</p>
        : out.length === 0 ? !partial && <p className="label" style={{ marginTop: 6 }}>{done ? "Our index shows no other accepted, open invoices of these companies now." : "Our index shows no other accepted, open invoices of these companies."}</p>
        : <><p className="label" style={{ margin: "6px 0 12px" }}>{out.length === 1 ? "This accepted, open invoice of the same companies was" : `These ${out.length} accepted, open invoices of the same companies were`} not selected, or a company in it had no active limits. A plan that includes more invoices could be different.</p>
          <div tabIndex={0} className="table-wrap"><table><caption className="sr-only">Invoices left out, from our index</caption><thead><tr><th>Invoice</th><th>From → to</th><th className="num">Still owed</th><th className="num">Creditor&apos;s priority</th></tr></thead><tbody>
            {out.map((o) => <tr key={o.id}><td className="mono">{shortHash(o.id)}</td><td className="mono">{shortAddr(o.debtor)} → {shortAddr(o.creditor)}</td><td className="num">{f(o.remaining)}</td><td className="num" title={priorityToday(o).why}>{o.priority}</td></tr>)}</tbody></table></div></>}
      {partial && <p className="label" style={{ marginTop: 8 }}>One of these companies has more than {LIST_LIMIT} invoices, so this list may be incomplete. There may be other open invoices that are not in the plan.</p>}
    </section>
  );
}
