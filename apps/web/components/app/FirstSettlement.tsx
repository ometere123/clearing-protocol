"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Amount, Panel, Pill } from "@/components/app/ui";

interface Row { state: string; creditor: string; debtor: string; remaining: string; original_amount: string }

/** The whole job in six steps, each ticked from what is really there. When a round has settled, it says what is left for the next one. */
export function FirstSettlement({ me, obligations, proposals, toApprove }: { me: string; obligations: Row[] | null; proposals: { id: string; status: string; created_at: number }[] | null; toApprove: number }) {
  const [limits, setLimits] = useState<boolean | null>(null);
  useEffect(() => { let live = true; api("GET", `/v1/policies/${me}`).then((r) => live && setLimits(Boolean(r.policy?.enabled)), (e) => live && setLimits(e?.code === "NOT_FOUND" ? false : null)); return () => { live = false; }; }, [me]);
  if (!obligations || !proposals) return null;
  const open = [...proposals].filter((p) => ["COLLECTING_APPROVALS", "READY", "SUBMITTING", "UNKNOWN"].includes(p.status)).sort((a, b) => b.created_at - a.created_at)[0]; const settled = proposals.some((p) => p.status === "CONFIRMED");
  const accepted = obligations.filter((o) => o.state === "Accepted"); const left = accepted.reduce((sum, o) => sum + BigInt(o.remaining), 0n); const again = settled && !open && left > 0n;
  const waiting = obligations.filter((o) => o.state === "Proposed" && o.debtor === me).length; const page = open ? `/app/settlements/${open.id}` : "/app/engine?mode=standard";
  const steps: [boolean, string, string, string, string][] = [
    [accepted.length > 0 || settled, "Add debts", waiting ? `${waiting} waiting for you: a debt counts only after the company that owes it accepts it.` : "Type them in or import a CSV file. A debt counts only after the company that owes it accepts it.", "/app/obligations", "Open debts"],
    [limits === true, "Set your limits", limits === null ? "Your limits could not be checked just now." : "The most you may pay, and the cash you want to keep. No plan can go past them.", "/app/liquidity", "Set limits"],
    [Boolean(open) || settled, "Review the plan", "Choose the debts. The page shows what is cleared, what you pay and what stays open.", page, open ? "Open the plan" : "Make a plan"],
    [open ? open.status !== "COLLECTING_APPROVALS" : settled, "Approve", toApprove ? "A plan is waiting for your signature." : "Every company signs the same plan in its own wallet. If one does not sign, nothing moves.", toApprove ? "/app/inbox" : page, "Approve"],
    [settled && !open, "Settle", "One Stellar transaction: all of it happens, or none of it.", page, "Open the plan"],
    [settled && !open, "Download your statement", "What was cleared, what you paid or received, and what is still open.", "/app/reconciliation", "Open statements"],
  ];
  const next = steps.findIndex(([done]) => !done); const all = next === -1;
  return (
    <Panel title={all ? "Your settlement is complete" : "Your settlement, step by step"} sub={all ? "Download your statement for your books." : `Step ${next + 1} of ${steps.length}: ${steps[next]![1]}`} actions={all ? <Link className="btn btn-primary sm" href="/app/reconciliation">Open statements</Link> : undefined}>
      <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>{steps.map(([done, name, text, href, label], i) => (
        <li key={name} aria-current={i === next ? "step" : undefined} style={{ padding: "12px 16px", borderBottom: "1px solid var(--ws-line)", display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
          <span style={{ flex: "1 1 240px" }}><b>{i + 1}. {name}</b><br /><span className="label">{text}</span></span>
          {done ? <Pill tone="ok">Done</Pill> : i === next ? <Link className="btn btn-primary sm" href={href}>{label}</Link> : <Pill>Later</Pill>}
        </li>))}</ol>
      {again && <p className="body" role="note"><b><Amount v={left} /> is still owed</b> in debts that involve you. It stays recorded on Stellar, so you can put it in the next settlement. <Link href="/app/engine?mode=standard">Plan the next settlement</Link></p>}
    </Panel>);
}
