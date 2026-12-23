import { deadlineWeight, referenceDay, urgencyMultiplier } from "@clearing-stellar/schema";

export interface Priority { priority: number; due: number | bigint }
/** What a priority does to the plan today, in words. The API and the signing check use the same rule. */
export function priorityToday(p: Priority, nowUnix = Math.floor(Date.now() / 1000)): { weight: number; times: number; why: string } {
  const day = referenceDay(nowUnix); const times = urgencyMultiplier(p.due, day);
  const why = !Number(p.due) ? "No due date." : times === 4 ? "Overdue, so it counts four times." : times === 3 ? "Due within 7 days, so it counts three times." : times === 2 ? "Due within 30 days, so it counts twice." : "Due in more than 30 days, so it counts once.";
  return { weight: deadlineWeight(p.priority, p.due, day), times, why };
}
export const PRIORITY_RULE = "When there is not enough money to clear everything, invoices with a higher weight go first. The weight is the creditor's priority, times 4 if overdue, 3 if due within 7 days, or 2 if due within 30 days.";

export interface OpenInvoice { id: string; debtor: string; creditor: string; remaining: string; state: string; priority: number; due: number }
/** Accepted, unpaid invoices of the plan's companies that are not in the plan. The result says nothing about these. */
export function leftOut(inPlan: string[], lists: OpenInvoice[][]): OpenInvoice[] {
  const skip = new Set(inPlan); const found = new Map<string, OpenInvoice>();
  for (const o of lists.flat()) if (o.state === "Accepted" && BigInt(o.remaining) > 0n && !skip.has(o.id)) found.set(o.id, o);
  return [...found.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
}
