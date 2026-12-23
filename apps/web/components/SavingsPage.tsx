"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { MAX_FILE_BYTES, SAMPLE, caveats, money, parseDebts, percentOf, reportHtml, resultOf, savings, type Fault, type Savings } from "@/lib/savings";

const SHOWN = 10; const ROWS = 50;
type State = { is: "empty" } | { is: "reading"; file: string } | { is: "bad"; file: string; faults: Fault[] } | { is: "done"; file: string; s: Savings; notes: string[] };

function download(name: string, type: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type })); const a = document.createElement("a"); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Everything happens in this tab. The page sends no request with the file, and stores nothing. qa/savings.cjs checks both. */
export function SavingsPage() {
  const [state, setState] = useState<State>({ is: "empty" }); const latest = useRef(0); const result = useRef<HTMLDivElement>(null);
  const show = (next: State) => { setState(next); requestAnimationFrame(() => result.current?.focus()); };
  const read = (file: string, text: string) => { const r = parseDebts(text); show(r.errors.length ? { is: "bad", file, faults: r.errors } : { is: "done", file, s: savings(r.debts), notes: r.notes }); };
  const load = async (f: File) => {
    const mine = ++latest.current; setState({ is: "reading", file: f.name });
    if (f.size > MAX_FILE_BYTES) return show({ is: "bad", file: f.name, faults: [{ line: 0, text: `The file is larger than ${MAX_FILE_BYTES / 1_000_000} MB.` }] });
    try { const text = await f.text(); if (mine === latest.current) read(f.name, text); } catch { if (mine === latest.current) show({ is: "bad", file: f.name, faults: [{ line: 0, text: "The browser could not read this file. Choose it again." }] }); }
  };
  return (
    <div className="wrap stack" style={{ paddingTop: 32, paddingBottom: 56, ["--gap" as any]: "24px" }}>
      <header className="stack" style={{ ["--gap" as any]: "12px" }}>
        <h1 className="h2">How much could have cancelled?</h1>
        <p className="lede">Load past debts between companies. See how much could cancel, and how much cash you would still need.</p>
      </header>
      <div className="banner" role="note"><b>Your file stays in this browser.</b> It is not uploaded or saved. Closing the page removes it.</div>
      <section className="card stack" aria-labelledby="sv-file" style={{ ["--gap" as any]: "14px" }}>
        <h2 id="sv-file" className="h3">Your debts</h2>
        <p>A CSV file with the columns <code style={{ whiteSpace: "nowrap" }}>debtor</code>, <code style={{ whiteSpace: "nowrap" }}>creditor</code> and <code style={{ whiteSpace: "nowrap" }}>amount</code>, one debt per line. You can add <code style={{ whiteSpace: "nowrap" }}>date</code>, <code style={{ whiteSpace: "nowrap" }}>reference</code> and <code style={{ whiteSpace: "nowrap" }}>currency</code>. Include debts in both directions, or nothing can cancel.</p>
        <label className="field">CSV file<input type="file" accept=".csv,text/csv,text/plain" onChange={(e) => { const f = e.target.files?.[0]; if (f) void load(f); e.target.value = ""; }} /></label>
        <div className="row"><button className="btn" onClick={() => { latest.current++; read("sample (made-up companies)", SAMPLE); }}>Try the sample</button><button className="btn btn-ghost" onClick={() => download("clearing-savings-sample.csv", "text/csv", SAMPLE)}>Download the sample file</button></div>
      </section>
      <div ref={result} tabIndex={-1} style={{ outline: "none" }} aria-live="polite">
        {state.is === "empty" && <p className="label">No file loaded yet. Your result will appear here.</p>}
        {state.is === "reading" && <p className="label" aria-busy="true">Reading {state.file}…</p>}
        {state.is === "bad" && <div className="banner err" role="alert"><b>{state.file} could not be used.</b> Nothing was calculated and nothing was sent. Correct {state.faults.length === 1 ? "this" : "these"} and load the file again.
          <ul>{state.faults.slice(0, SHOWN).map((f, i) => <li key={i} style={{ overflowWrap: "anywhere" }}>{f.line > 0 && <b>Line {f.line}: </b>}{f.text}</li>)}</ul>{state.faults.length > SHOWN && <p>And {state.faults.length - SHOWN} more.</p>}</div>}
        {state.is === "done" && <Result s={state.s} file={state.file} notes={state.notes} />}
      </div>
    </div>
  );
}

function Result({ s, file, notes }: { s: Savings; file: string; notes: string[] }) {
  const ways: [string, bigint, string][] = [["Pay each debt separately", s.total, "0%"], ["Net each pair of companies", s.pairs, s.pairsPercent], ["Clearing: net everybody together", s.cash, s.percent]];
  if (s.byMonth) ways.push([`Net each pair, month by month (${s.byMonth.months} months)`, s.byMonth.pairs, percentOf(s.total - s.byMonth.pairs, s.total)], [`Clearing, month by month (${s.byMonth.months} months)`, s.byMonth.cash, percentOf(s.total - s.byMonth.cash, s.total)]);
  return (
    <section className="stack" aria-labelledby="sv-result" style={{ ["--gap" as any]: "20px" }}>
      <div><h2 id="sv-result" className="h3">Result</h2><p className="label" style={{ marginTop: 6, overflowWrap: "anywhere" }}>{file}: {s.debts} {s.debts === 1 ? "debt" : "debts"} between {s.companies} companies</p></div>
      {notes.length > 0 && <div className="banner warn" data-notes><b>Check the file.</b><ul>{notes.map((x) => <li key={x} style={{ overflowWrap: "anywhere" }}>{x}</li>)}</ul></div>}
      <dl className="grid g3" style={{ margin: 0 }}>{([["Total owed", money(s.total), ""], ["Could cancel", money(s.cancelled), s.percent], ["Cash still needed", money(s.cash), ""]] as const).map(([k, v, more]) => <div key={k} className="card"><dt className="label">{k}</dt><dd className="mono" style={{ margin: "6px 0 0", fontSize: 22, overflowWrap: "anywhere" }}>{v}{more && <span className="label" style={{ display: "block" }}>{more} of the total</span>}</dd></div>)}</dl>
      <div className={s.clear ? "banner ok" : "banner warn"} data-verdict>{s.verdict}</div>
      <div tabIndex={0} className="table-wrap"><table><caption className="sr-only">Three ways to settle the same debts</caption><thead><tr><th scope="col">Way to settle</th><th scope="col" className="num">Cash needed</th><th scope="col" className="num">Less cash moved</th></tr></thead><tbody>{ways.map(([k, v, p]) => <tr key={k}><td>{k}</td><td className="num">{money(v)}</td><td className="num">{p}</td></tr>)}</tbody></table></div>
      <div><h3 className="h3">What to know</h3><ul style={{ marginTop: 10 }}>{caveats(s).map((x) => <li key={x}>{x}</li>)}</ul></div>
      <div className="row"><button className="btn btn-primary" onClick={() => download("clearing-savings-report.html", "text/html", reportHtml(s, file, notes))}>Download the report</button><Link className="btn btn-ghost" href="/demo">See how a settlement works</Link></div>
      <details><summary>Payments that would remain ({s.payments.length})</summary><div tabIndex={0} className="table-wrap" style={{ marginTop: 12 }}><table><thead><tr><th scope="col">From</th><th scope="col">To</th><th scope="col" className="num">Amount</th></tr></thead><tbody>{s.payments.slice(0, ROWS).map((p, i) => <tr key={i}><td>{p.from}</td><td>{p.to}</td><td className="num">{money(p.amount)}</td></tr>)}</tbody></table></div>{s.payments.length > ROWS && <p className="label">The first {ROWS} are shown. The report has all of them.</p>}</details>
      <details><summary>Each company ({s.companies})</summary><div tabIndex={0} className="table-wrap" style={{ marginTop: 12 }}><table><thead><tr><th scope="col">Company</th><th scope="col" className="num">Owes</th><th scope="col" className="num">Is owed</th><th scope="col" className="num">Result</th></tr></thead><tbody>{s.positions.slice(0, ROWS).map((p) => <tr key={p.name}><td>{p.name}</td><td className="num">{money(p.owes)}</td><td className="num">{money(p.owed)}</td><td className="num">{resultOf(p)}</td></tr>)}</tbody></table></div>{s.companies > ROWS && <p className="label">The first {ROWS} are shown. The report has all of them.</p>}</details>
    </section>
  );
}
