import assert from "node:assert/strict";
import test from "node:test";
import { settledAt, detailPath, mySettlements, openPlan, pageOf, type Mine } from "../lib/mine.ts";

const plan = (id: string, status: string, created_at: number, expires_ledger = 100, own = true): Mine => ({ org_id: "o1", org_name: "O", id, own, network_id: own ? null : "n1", status, approved: false, batch_id: null, expires_ledger, created_at, tx_hash: null, evidence_ledger: null, verified_at: null });

test("a new plan counts, an expired one does not, and one that was already sent always does", () => {
  assert.equal(openPlan([plan("a", "VERIFIED", 1)], 50)?.id, "a"); assert.equal(openPlan([plan("a", "COLLECTING_APPROVALS", 1), plan("b", "READY", 2)], 50)?.id, "b");
  assert.equal(openPlan([plan("a", "COLLECTING_APPROVALS", 1, 50)], 50), undefined); assert.equal(openPlan([plan("a", "UNKNOWN", 1, 10)], 50)?.id, "a");
  assert.equal(openPlan([plan("a", "CONFIRMED", 1), plan("b", "EXPIRED", 2), plan("c", "SOLVED", 3)], 50), undefined); assert.equal(openPlan([plan("a", "READY", 1, 10)], null)?.id, "a");
});
test("a new draft does not hide a plan that was already sent or signed", () => {
  assert.equal(openPlan([plan("sent", "UNKNOWN", 1), plan("signed", "READY", 2), plan("draft", "VERIFIED", 3)], 50)?.id, "sent"); assert.equal(openPlan([plan("signed", "READY", 1), plan("draft", "VERIFIED", 3)], 50)?.id, "signed");
  assert.equal(pageOf(plan("a", "READY", 1)), "/app/settlements/a?org=o1");
});
test("a plan of another organisation is read through its shared room", () => {
  assert.deepEqual([detailPath(plan("a", "READY", 1)), detailPath(plan("a", "READY", 1, 9, false))], ["/v1/orgs/o1/proposals/a", "/v1/rooms/n1/o1/proposals/a"]); assert.equal(pageOf(plan("a", "READY", 1, 9, false)), "/app/settlements/a?room=n1&org=o1");
});
test("every page is read, and a date that Stellar does not give is never guessed", async () => {
  const real = globalThis.fetch; const asked: string[] = [];
  try {
    globalThis.fetch = (async (u: any) => { asked.push(String(u)); const more = !String(u).includes("cursor"); return Response.json({ ledger: 7, settlements: [plan(more ? "a" : "b", "CONFIRMED", 1)], next_cursor: more ? "1_a" : null }); }) as any;
    assert.deepEqual((await mySettlements()).settlements.map((m) => m.id), ["a", "b"]); assert.equal(asked.length, 2);
    globalThis.fetch = (async () => Response.json({ created_at: "2026-12-15T10:29:03Z" })) as any; assert.equal(await settledAt("t"), Date.UTC(2026, 11, 15, 10, 29, 3) / 1000);
    for (const bad of [async () => new Response("", { status: 503 }), async () => Response.json({}), async () => { throw new Error("offline"); }]) { globalThis.fetch = bad as any; await assert.rejects(settledAt("t"), /could not be read/); }
    for (const status of [404, 410]) { globalThis.fetch = (async () => new Response("", { status })) as any; assert.equal(await settledAt("t"), null); }
    globalThis.fetch = (async () => Response.json({ ledger: 7, settlements: [], next_cursor: "1_a" })) as any; await assert.rejects(mySettlements(), /did not end/);
  } finally { globalThis.fetch = real; }
});
