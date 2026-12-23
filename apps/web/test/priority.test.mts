import assert from "node:assert/strict";
import test from "node:test";
import { PRIORITY_RULE, leftOut, priorityToday, type OpenInvoice } from "../lib/priority.ts";

const DAY = 86_400; const today = 20_000 * DAY;
test("the priority shown is the weight the plan uses", () => {
  for (const [due, times] of [[0, 1], [today - DAY, 4], [today + 7 * DAY, 3], [today + 30 * DAY, 2], [today + 31 * DAY, 1]] as const) {
    const p = priorityToday({ priority: 5, due }, today + 3600); assert.equal(p.times, times); assert.equal(p.weight, 5 * times);
  }
  assert.match(priorityToday({ priority: 5, due: today - DAY }, today).why, /Overdue.*four times/);
});
test("left out lists each accepted, unpaid invoice outside the plan once", () => {
  const o = (id: string, x: Partial<OpenInvoice> = {}): OpenInvoice => ({ id, debtor: "A", creditor: "B", remaining: "5", state: "Accepted", priority: 1, due: 0, ...x });
  const lists = [[o("in"), o("out"), o("paid", { remaining: "0" }), o("new", { state: "Proposed" }), o("fight", { state: "Disputed" })], [o("out"), o("another")]];
  assert.deepEqual(leftOut(["in"], lists).map((x) => x.id), ["another", "out"]);
});

test("a capped weight says so, and the rule does not promise an order", () => {
  const now = 1_800_000_000; const p = priorityToday({ priority: 400_000, due: now - 10 * 86_400 }, now); assert.equal(p.weight, 1_000_000); assert.match(p.why, /limit is 1,000,000/);
  assert.doesNotMatch(priorityToday({ priority: 5, due: now - 10 * 86_400 }, now).why, /limit/); assert.match(PRIORITY_RULE, /not always cleared first/); assert.doesNotMatch(PRIORITY_RULE, /go first/);
});
