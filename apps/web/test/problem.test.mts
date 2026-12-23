// Every error has three parts: what happened, whether money moved, and what to do next.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { API_NEXT, MONEY, Trouble, WALLET_NEXT, problemOf } from "../lib/problem.ts";
import { ApiFailure } from "../lib/api.ts";
import { WalletError } from "../lib/wallet.ts";
import { refusal } from "../lib/tx.ts";
import { ChainError } from "../features/private-round/lib/chain.ts";
import { RoundError, explain, type Deployment } from "../features/private-round/lib/round.ts";
import { recorded } from "../features/private-round/lib/recorded.ts";
import { isSettledRecord } from "../features/private-round/lib/round.ts";
import deployment from "../features/private-round/deployment.json" with { type: "json" };

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const complete = (p: { what: string; money: keyof typeof MONEY; next: string }) => { assert.match(p.what, /^[^a-z].*[.!?]$/s, p.what); assert.ok(MONEY[p.money]); assert.match(p.next, /^[A-Z].*\.$/s, p.next); };

test("every API error code has a next step", () => {
  const source = read("../../api/src/errors.ts"); const union = source.slice(source.indexOf("ErrorCode"), source.indexOf(";", source.indexOf("ErrorCode")));
  const codes = [...union.matchAll(/"([A-Z_]+)"/g)].map((m) => m[1]!); assert.ok(codes.length >= 20, `${codes.length} codes`);
  for (const code of codes) { assert.ok(API_NEXT[code], code); complete(problemOf(new ApiFailure(400, code, "it stopped", undefined, "GET", "/v1/x"))); }
});
test("without a clear answer to the settle request, nobody is told that nothing moved", () => {
  const at = (code: string, method: string, path: string) => problemOf(new ApiFailure(0, code, "no answer", undefined, method, path)).money;
  for (const code of ["NETWORK", "UNKNOWN", "INTERNAL", "RPC_UNAVAILABLE", "SUBMISSION_UNKNOWN", "IDEMPOTENCY_IN_FLIGHT"]) { assert.equal(at(code, "POST", "/v1/orgs/o/proposals/p/execute"), "unknown", code); assert.equal(at(code, "GET", "/v1/orgs/o/proposals/p"), "none", code); }
  assert.equal(at("APPROVAL_MISSING", "POST", "/v1/orgs/o/proposals/p/execute"), "none");
});
test("every wallet error code has a next step", () => {
  const codes = [...new Set([...read("../lib/wallet.ts").matchAll(/new WalletError\("([A-Z_]+)"/g)].map((m) => m[1]!))]; assert.ok(codes.length >= 4);
  for (const code of codes) { assert.ok(WALLET_NEXT[code], code); complete(problemOf(new WalletError(code as any, "It stopped."))); }
});
test("contract refusals are explained in words", () => {
  for (const n of [3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 34, 35, 36, 99]) { const p = problemOf(refusal(new Error(`HostError: Error(Contract, #${n})`))); complete(p); assert.equal(p.money, "none"); assert.doesNotMatch(p.what, /HostError/); }
});
test("a transaction that was sent without an answer is never reported as not sent", () => {
  for (const [file, code] of [["../lib/tx.ts", "TX_UNKNOWN"], ["../lib/funding.ts", "TX_UNKNOWN"], ["../features/private-round/lib/chain.ts", "unconfirmed"]] as const) assert.ok(read(file).includes(`"${code}"`), file);
  const e = explain(new ChainError("Stellar has not confirmed transaction abc… yet. It may still go through.", "unconfirmed"), deployment as Deployment); assert.equal(e.code, "UNCONFIRMED"); assert.match(e.next, /Do not repeat/);
  const s = new RoundError("SETTLEMENT_UNCONFIRMED", e.message); assert.equal(s.money, "unknown"); assert.match(s.next, /Do not settle again/);
});
test("every private round error has three parts", () => {
  const source = read("../features/private-round/lib/round.ts"); const table = source.slice(source.indexOf("const ADVICE"), source.indexOf("as const satisfies"));
  const codes = [...table.matchAll(/([A-Z_]+): \["/g)].map((m) => m[1]!); assert.ok(codes.length >= 35, `${codes.length} codes`);
  for (const code of codes) { const e = new RoundError(code as any, "It stopped."); complete({ what: e.message, money: e.money, next: e.next }); }
  for (const contractId of [deployment.gate, deployment.inventory]) for (let n = 1; n < 30; n++) { const e = explain(new ChainError("x", "simulation", n, contractId), deployment as Deployment); complete({ what: e.message.endsWith(".") ? e.message : `${e.message}.`, money: e.money, next: e.next }); assert.doesNotMatch(e.message, /[Nn]othing moved/); }
});
test("errors made for one place keep their own advice", () => { const p = new Trouble("X", "It stopped.", "Go on.", "unknown").problem; assert.deepEqual(problemOf(new Trouble("X", "It stopped.", "Go on.", "unknown")), p); });
test("the recorded round matches the commitments the chain stored", () => {
  assert.ok(isSettledRecord(recorded.view, recorded.own)); assert.deepEqual([recorded.totals.owed, recorded.totals.cleared, recorded.totals.open], [240n, 210n, 30n]);
  const changed = structuredClone(recorded.own); changed[0]!.remaining.amount += 1n; assert.ok(!isSettledRecord(recorded.view, changed));
});
