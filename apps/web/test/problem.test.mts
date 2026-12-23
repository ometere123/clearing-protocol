// Every error has three parts: what happened, whether money moved, and what to do next.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { Account, Keypair, Networks, Operation, TransactionBuilder } from "@stellar/stellar-sdk";
import { API_NEXT, MONEY, Trouble, WALLET_NEXT, problemOf } from "../lib/problem.ts";
import { ApiFailure, api } from "../lib/api.ts";
import { WalletError, assertNamesThisSite } from "../lib/wallet.ts";
import { moneyIfUnanswered, obligationIdFor, prepare, readObligation, refusal, sendAndWait } from "../lib/tx.ts";
import { friendbot, loadBalances, quoteDex, submit } from "../lib/funding.ts";
import * as store from "../features/private-round/lib/store.ts";
import { LANDS_WITHIN, assertNoneOpen, forget, mayStillLand, noted, pending, remember } from "../lib/pending.ts";
import { accountOf, server, trustedLatestLedger } from "../lib/trust.ts";
import { ChainError } from "../features/private-round/lib/chain.ts";
import { RoundError, explain, moneyIn, type Deployment } from "../features/private-round/lib/round.ts";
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
test("the wallet is asked to sign in only to the site the person is on", () => {
  const says = (host: string) => `${host} wants you to sign in with your Stellar account:\nG…`; const here = "the-clearing-protocol.vercel.app"; assertNamesThisSite(says(here), here); assertNamesThisSite(says("localhost:3000"), "localhost:3000");
  for (const other of [says("clearing-web.vercel.app"), says(`${here}.evil.example`), says(`evil-${here}`), `${here} wants you to sign in to evil.example`, "", undefined]) assert.throws(() => assertNamesThisSite(other, here), (e: unknown) => { complete(problemOf(e)); return problemOf(e).code === "WRONG_SITE"; });
  for (const path of ["/v1/session/challenge", "/v1/session/verify"]) { const p = problemOf(new ApiFailure(403, "FORBIDDEN", "cross-origin request refused", undefined, "POST", path)); complete(p); assert.match(p.next, /own address/); }
});
test("nobody is told that nothing moved unless the answer to the settle request proves it", () => {
  const at = (code: string, method: string, path: string) => problemOf(new ApiFailure(0, code, "no answer", undefined, method, path)).money;
  const execute = "/v1/orgs/o/proposals/p/execute"; const proved = ["BAD_REQUEST", "UNAUTHENTICATED", "FORBIDDEN", "NOT_FOUND", "RATE_LIMITED", "IDEMPOTENCY_MISMATCH", "INFEASIBLE", "APPROVAL_MISSING", "PLAN_EXPIRED", "RELAYER_BUSY"];
  for (const code of [...Object.keys(API_NEXT), "A_NEW_CODE"]) { assert.equal(at(code, "POST", execute), proved.includes(code) ? "none" : "unknown", code); assert.equal(at(code, "GET", "/v1/orgs/o/proposals/p"), "read", code); assert.equal(at(code, "POST", "/v1/orgs"), "none", code); }
});
test("an ordinary error is not blamed on the wallet, and a lost connection is named", () => {
  const plain = problemOf(new Error("the solver stopped")); assert.doesNotMatch(plain.next, /wallet/i);
  for (const e of [new TypeError("Failed to fetch"), new TypeError("Load failed"), new TypeError("NetworkError when attempting to fetch resource.")]) assert.equal(problemOf(e).code, "NETWORK");
});
test("every wallet error code has a next step", () => {
  const codes = [...new Set([...read("../lib/wallet.ts").matchAll(/new WalletError\("([A-Z_]+)"/g)].map((m) => m[1]!))]; assert.ok(codes.length >= 4);
  for (const code of codes) { assert.ok(WALLET_NEXT[code], code); complete(problemOf(new WalletError(code as any, "It stopped."))); }
});
test("contract refusals are explained in words", () => {
  for (const n of [3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 34, 35, 36, 99]) { const p = problemOf(refusal(new Error(`HostError: Error(Contract, #${n})`))); complete(p); assert.equal(p.money, "none"); assert.doesNotMatch(p.what, /HostError/); }
});
const keys = Keypair.random(); const signed = new TransactionBuilder(new Account(keys.publicKey(), "0"), { fee: "100", networkPassphrase: Networks.TESTNET }).addOperation(Operation.bumpSequence({ bumpTo: "1" })).setTimeout(30).build(); signed.sign(keys);
const failure = (p: Promise<unknown>) => p.then(() => assert.fail("it did not fail"), problemOf);
test("a transaction that was sent without an answer is never reported as not sent", async () => {
  const pending = async () => ({ status: "PENDING" }) as any; const lost = async () => { throw new Error("Failed to fetch"); };
  const unanswered = { "the send had no answer": { sendTransaction: lost, pollTransaction: lost }, "the wait had no answer": { sendTransaction: pending, pollTransaction: lost }, "it was not found in time": { sendTransaction: pending, pollTransaction: async () => ({ status: "NOT_FOUND" }) as any } };
  for (const [name, server] of Object.entries(unanswered)) for (const money of ["unknown", "none"] as const) { const p = await failure(sendAndWait(server, signed, money)); assert.equal(p.code, "TX_UNKNOWN", name); assert.equal(p.money, money, name); assert.match(p.next, /Do not repeat/); }
  const refused = await failure(sendAndWait({ sendTransaction: async () => ({ status: "ERROR" }) as any, pollTransaction: lost }, signed, "unknown")); assert.equal(refused.money, "none"); assert.equal(refused.code, "TX_REFUSED");
  const failed = await failure(sendAndWait({ sendTransaction: pending, pollTransaction: async () => ({ status: "FAILED" }) as any }, signed, "unknown")); assert.equal(failed.money, "none"); assert.equal(failed.code, "TX_FAILED");
  const bought = await failure(submit({ submitTransaction: lost }, signed)); assert.equal(bought.money, "unknown"); assert.match(bought.next, /Do not repeat/);
  const said = await failure(submit({ submitTransaction: async () => { throw Object.assign(new Error("400"), { response: { data: { extras: { result_codes: { transaction: "tx_failed", operations: ["op_under_dest_min"] } } } } }); } }, signed)); assert.equal(said.money, "none"); assert.match(said.what, /op_under_dest_min/);
});
test("only paying an invoice directly leaves open whether money moved", () => { assert.equal(moneyIfUnanswered("pay_direct"), "unknown"); for (const m of ["register", "accept", "reject", "cancel", "dispute", "set_policy_v2", "revoke_policy"]) assert.equal(moneyIfUnanswered(m), "none", m); });
test("when Stellar cannot be reached, no contract, account or path is blamed", async () => {
  const real = globalThis.fetch; const answers: [string, typeof fetch][] = [["offline", async () => { throw new TypeError("Failed to fetch"); }], ["502", async () => new Response("bad gateway", { status: 502 })], ["a web page instead of an answer", async () => new Response("<html></html>", { status: 200 })]];
  for (const [name, answer] of answers) { globalThis.fetch = answer; try {
    const p = [await failure(accountOf(server(), keys.publicKey())), await failure(prepare(server(), signed)), await failure(readObligation("ab".repeat(32))), await failure(obligationIdFor(keys.publicKey(), "x")), await failure(trustedLatestLedger()), await failure(loadBalances(keys.publicKey(), "USDC", keys.publicKey())), await failure(quoteDex("USDC", keys.publicKey(), "1"))];
    p.forEach((x, i) => { assert.equal(x.code, "NETWORK", `${name} ${i}: ${x.what}`); assert.equal(x.money, "none"); complete(x); });
  } finally { globalThis.fetch = real; } }
});
test("an account that does not exist is not a lost connection", async () => { assert.equal(await accountOf({ getLedgerEntries: async () => ({ entries: [], latestLedger: 1 }) }, keys.publicKey()), null); });
test("the API client never treats an unreadable answer as success", async () => {
  const real = globalThis.fetch; globalThis.fetch = async () => new Response("<html></html>", { status: 200 });
  try { const p = await failure(api("GET", "/v1/x")); assert.equal(p.money, "read"); assert.match(p.what, /cannot read/); assert.equal((await failure(api("POST", "/v1/orgs/o/proposals/p/execute", {}))).money, "unknown"); } finally { globalThis.fetch = real; }
});
test("what is known about the settlement comes before what one step knows", () => {
  const e = new RoundError("NETWORK", "Testnet could not be reached."); assert.equal(moneyIn(e, { settled: false, mayHaveSettled: false }), "none");
  assert.equal(moneyIn(e, { settled: false, mayHaveSettled: true }), "unknown"); assert.equal(moneyIn(e, { settled: true, mayHaveSettled: true }), "once");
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

test("what was sent without an answer is remembered, and nothing new starts until it can no longer arrive", async () => {
  const lost = () => new Trouble("TX_UNKNOWN", "No answer.", "Wait.", "unknown");
  await assert.rejects(noted("pay.a", "3", async () => { assert.ok(mayStillLand("pay.a"), "noted before it is sent"); throw lost(); })); assert.equal(pending("pay.a")?.note, "3");
  const stop = await Promise.resolve().then(() => assertNoneOpen("pay.a")).then(() => null, (e) => problemOf(e)); assert.equal(stop?.code, "STILL_OPEN"); assert.equal(stop?.money, "unknown"); complete(stop!);
  assert.doesNotThrow(() => assertNoneOpen("pay.b")); remember("pay.a", "3", Date.now() - LANDS_WITHIN - 1); assert.doesNotThrow(() => assertNoneOpen("pay.a")); assert.ok(LANDS_WITHIN > 120_000);
  assert.equal(await noted("pay.c", undefined, async () => 7), 7); assert.equal(pending("pay.c"), null); await assert.rejects(noted("pay.c", undefined, async () => { throw new Trouble("TX_FAILED", "It failed.", "Reload."); })); assert.equal(pending("pay.c"), null);
});
test("a faucet that does not answer may have funded the account", async () => {
  const real = globalThis.fetch; const said = async (f: typeof fetch) => { globalThis.fetch = f; try { return await friendbot("GA").then(() => null, problemOf); } finally { globalThis.fetch = real; } };
  for (const f of [async () => { throw new TypeError("Failed to fetch"); }, async () => new Response("", { status: 504 })] as (typeof fetch)[]) { const p = (await said(f))!; assert.equal(p.money, "unknown"); complete(p); }
  assert.equal((await said((async () => new Response("", { status: 429 })) as typeof fetch))!.money, "none"); assert.equal(await said((async () => new Response("already funded", { status: 400 })) as typeof fetch), null);
});

/** Two browser tabs share this. */
function withStorage<T>(play: (disk: Map<string, string>) => T): T {
  const disk = new Map<string, string>(); const g = globalThis as any; const before = Object.getOwnPropertyDescriptor(g, "localStorage");
  Object.defineProperty(g, "localStorage", { configurable: true, value: { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, String(v)), removeItem: (k: string) => void disk.delete(k) } });
  try { return play(disk); } finally { if (before) Object.defineProperty(g, "localStorage", before); else delete g.localStorage; }
}
test("a tab never removes the note of a later sending from another tab", () => withStorage((disk) => {
  const first = remember("buy.x", undefined, Date.now() - LANDS_WITHIN - 1); assert.equal(mayStillLand("buy.x"), false);
  const later = Date.now(); disk.set("clearing.sent.buy.x", JSON.stringify({ at: later })); // the other tab bought again
  assert.equal(pending("buy.x")?.at, later); assert.equal(mayStillLand("buy.x"), true); forget("buy.x", first); assert.equal(pending("buy.x")?.at, later); assert.throws(() => assertNoneOpen("buy.x"));
  forget("buy.x", later); assert.equal(pending("buy.x"), null);
}));
test("a private round tab keeps what another tab stored about the settlement and about its amounts", () => withStorage(() => {
  const a = store.newSaved("ab".repeat(32), "wallet"); a.parties[0] = { encryptionSecret: "1", encryptionPublic: "2", debts: { c1: "100" }, limits: {} }; store.save(a); const stale = structuredClone(a);
  const other = store.withOtherTabs(structuredClone(a)); other.sentAt = 50; other.approved = true; other.parties[0]!.debts.c2 = "80"; store.save(other);
  const merged = store.withOtherTabs(structuredClone(stale)); assert.equal(merged.sentAt, 50); assert.equal(merged.approved, true); assert.deepEqual(merged.parties[0]!.debts, { c1: "100", c2: "80" });
  assert.equal(store.withOtherTabs({ ...structuredClone(stale), sentAt: 70 }).sentAt, 70); store.save({ ...other, transaction: "ef", sentAt: undefined }); const done = store.withOtherTabs(structuredClone(stale)); assert.equal(done.transaction, "ef"); assert.equal(done.sentAt, undefined);
}));
