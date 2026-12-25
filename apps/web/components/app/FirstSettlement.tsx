"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { openPlan, pageOf, type Mine } from "@/lib/mine";
import { Amount, Panel, Pill } from "@/components/app/ui";

interface Row { state: string; creditor: string; debtor: string; remaining: string; original_amount: string }

/** The whole job in six steps, each ticked from what is really there. When a round has settled, it says what is left for the next one. */
export function FirstSettlement({ me, obligations, mine, failed, retry, toApprove }: { failed: boolean; retry: () => void; me: string; obligations: Row[] | null; mine: { settlements: Mine[]; ledger: number | null } | null; toApprove: number }) {
  const [policy, setPolicy] = useState<{ enabled: boolean; until: number } | null | undefined>(undefined); // null: none on Stellar; undefined: not known
  useEffect(() => { let live = true; api("GET", `/v1/policies/${me}`).then((r) => live && setPolicy({ enabled: Boolean(r.policy?.enabled), until: Number(r.policy?.valid_until_ledger) }), (e) => live && setPolicy(e?.code === "NOT_FOUND" ? null : undefined)); return () => { live = false; }; }, [me]);
  if (failed) return <Panel title="Your settlement, step by step" sub="Your plans could not be loaded, so the next step is not known." actions={<button className="btn sm" onClick={retry}>Try again</button>}>{null}</Panel>;
  if (!obligations || !mine) return null;
  const open = openPlan(mine.settlements, mine.ledger); const signing = open ? ["VERIFIED", "COLLECTING_APPROVALS"].includes(open.status) : false; const settled = mine.settlements.some((p) => p.status === "CONFIRMED");
  const accepted = obligations.filter((o) => o.state === "Accepted"); const left = accepted.reduce((sum, o) => sum + BigInt(o.remaining), 0n); const again = settled && !open && left > 0n;
  const waiting = obligations.filter((o) => o.state === "Proposed" && o.debtor === me).length; const page = open ? pageOf(open) : "/app/engine?mode=standard";
  const old = Boolean(policy?.enabled && mine.ledger !== null && policy.until <= mine.ledger); const limits = policy === undefined || (policy?.enabled && mine.ledger === null) ? null : Boolean(policy?.enabled && !old);
  const steps: [boolean, string, string, string, string][] = [
    [accepted.length > 0 || settled, "Add debts", waiting ? `${waiting} waiting for you: a debt counts only after the company that owes it accepts it.` : "Type them in or import a CSV file. A debt counts only after the company that owes it accepts it.", "/app/obligations", "Open debts"],
    [limits === true, "Set your limits", limits === null ? "Your limits could not be checked just now." : old ? "Your limits have run out. Set them again, because a plan needs limits that are still valid." : "The most you may pay, and the cash you want to keep. No plan can go past them.", "/app/liquidity", "Set limits"],
    [Boolean(open) || settled, "Review the plan", "Choose the debts. The page shows what is cleared, what you pay and what stays open.", page, open ? "Open the plan" : "Make a plan"],
    [open ? !signing : settled, "Approve", open?.status === "VERIFIED" ? (open.own ? "Open the plan and ask each company to sign it." : `${open.org_name} still has to ask for signatures.`) : open?.approved ? "You have signed. The other companies still have to." : toApprove ? "A plan is waiting for your signature." : "Every company signs the same plan in its own wallet. If one does not sign, nothing moves.", toApprove ? "/app/inbox" : page, toApprove ? "Approve" : "Open the plan"],
    [settled && !open, "Settle", open && !open.own ? `${open.org_name} made this plan and sends it. One Stellar transaction: all of it happens, or none of it.` : "One Stellar transaction: all of it happens, or none of it.", page, "Open the plan"],
    [settled && !open, "Download your statement", "What was cleared, what you paid or received, and what is still open.", "/app/reconciliation", "Open statements"],
  ];
  const next = steps.findIndex(([done]) => !done); const all = next === -1;
  return (
    <Panel title={all ? "Your settlement is complete" : "Your settlement, step by step"} sub={all ? "Download your statement for your books." : `Step ${next + 1} of ${steps.length}: ${steps[next]![1]}`} actions={all ? <Link className="btn btn-primary sm" href="/app/reconciliation">Open statements</Link> : undefined}>
      <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>{steps.map(([done, name, text, href, label], i) => (
        <li key={name} aria-current={i === next ? "step" : undefined} style={{ padding: "12px 16px", borderBottom: "1px solid var(--ws-line)", display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
          <span style={{ flex: "1 1 240px" }}><b>{i + 1}. {name}</b><br /><span className="label">{text}</span></span>
          {done ? <Pill tone="ok">Done</Pill> : i === next ? <Link className="btn btn-primary sm" href={href}>{label}</Link> : <Pill>To do</Pill>}
        </li>))}</ol>
      {again && <p className="body" role="note"><b><Amount v={left} /> is still owed</b> in debts that involve you. It stays recorded on Stellar, so you can put it in the next settlement. <Link href="/app/engine?mode=standard">Plan the next settlement</Link></p>}
    </Panel>);
}
