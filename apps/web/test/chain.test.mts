import assert from "node:assert/strict";
import test from "node:test";
import { Account, Keypair, Networks, Operation, TransactionBuilder, nativeToScVal, rpc } from "@stellar/stellar-sdk";
import { Chain, ChainError, whileBusy } from "../features/private-round/lib/chain.ts";
import { explain } from "../features/private-round/lib/round.ts";

// What Testnet really answered during a run from a fresh clone.
const busy = () => ({ code: -32004, message: "preflight queue full; retry later" });

test("a busy server is asked again and its later answer is used", async () => {
  let asked = 0; const answer = await whileBusy(async () => { if (++asked < 3) throw busy(); return "ledger 7"; }, [1, 1, 1]);
  assert.equal(answer, "ledger 7"); assert.equal(asked, 3);
});
test("a server that stays busy ends in one plain sentence, after a limited number of tries", async () => {
  let asked = 0; const e = await whileBusy(async () => { asked++; throw busy(); }, [1, 1]).then(() => null, (x) => x);
  assert.ok(e instanceof ChainError); assert.equal(asked, 3);
  const shown = explain(e); assert.equal(shown.code, "NETWORK"); assert.match(shown.message, /too busy/); assert.equal(shown.money, "none"); assert.match(shown.next, /try again/);
});
test("other answers are not repeated and never shown as [object Object]", async () => {
  let asked = 0; const e = await whileBusy(async () => { asked++; throw { code: -32602, message: "bad request" }; }, [1, 1]).then(() => null, (x) => x);
  assert.equal(asked, 1); assert.match(explain(e).message, /bad request/);
  assert.doesNotMatch(explain({ code: 1 }).message, /object Object/);
  const own = new ChainError("Account G… does not exist on Testnet.", "no-account"); await assert.rejects(whileBusy(async () => { throw own; }, [1]), (x) => x === own);
});
test("reads wait for a busy server; sending a transaction is never repeated by this rule", async () => {
  const tx = new TransactionBuilder(new Account(Keypair.random().publicKey(), "0"), { fee: "100", networkPassphrase: Networks.TESTNET }).addOperation(Operation.bumpSequence({ bumpTo: "1" })).setTimeout(30).build();
  const chain = new Chain(); const calls: Record<string, number> = {}; const real = globalThis.fetch;
  globalThis.fetch = (async (_: unknown, init: RequestInit) => { const { method, id } = JSON.parse(String(init.body)); calls[method] = (calls[method] ?? 0) + 1;
    return new Response(JSON.stringify(method === "getTransaction" && calls[method]! > 1 ? { jsonrpc: "2.0", id, result: { status: "NOT_FOUND", latestLedger: 7 } } : { jsonrpc: "2.0", id, error: busy() }), { headers: { "content-type": "application/json" } }); }) as typeof fetch;
  try { assert.equal((await chain.server.getTransaction("ab".repeat(32))).status, "NOT_FOUND"); assert.equal(calls.getTransaction, 2); await assert.rejects(chain.send(tx)); assert.equal(calls.sendTransaction, 1); } finally { globalThis.fetch = real; }
});
test("an answer from before our own confirmed transaction is not believed; the question is asked again", async () => {
  const p = rpc.Server.prototype as any; const real = { simulateTransaction: p.simulateTransaction, getTransaction: p.getTransaction, sendTransaction: p.sendTransaction }; let asked = 0;
  p.sendTransaction = async () => ({ status: "PENDING", hash: "ab" }); p.getTransaction = async () => ({ status: "SUCCESS", ledger: 100, latestLedger: 100, txHash: "ab" });
  p.simulateTransaction = async () => (++asked === 1 ? { latestLedger: 99, error: "HostError: Error(Contract, #2)", events: [] } : { latestLedger: 100, transactionData: {}, result: { auth: [], retval: nativeToScVal("here") } });
  try {
    const chain = new Chain(); const read = () => chain.read("CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM", "x");
    assert.equal((await read().then(() => null, (e) => e) as ChainError).contractCode, 2); // before any transaction there is nothing to compare with
    asked = 0; await chain.send(aTransaction()); assert.equal(await read(), "here"); assert.equal(asked, 2);
  } finally { Object.assign(p, real); }
});
test("a new account that one server has shown is not denied by a server that is behind", async () => {
  const p = rpc.Server.prototype as any; const real = p.getLedgerEntries; const who = Keypair.random().publicKey(); const answers = [100, 99, 100]; let asked = 0;
  p.getLedgerEntries = async () => { const latestLedger = answers[asked++]!; return { latestLedger, entries: latestLedger < 100 ? [] : [{ val: { value: { seqNum: 5n } } }] }; };
  try { const chain = new Chain(); assert.equal((await chain.account(who))?.sequenceNumber(), "5"); assert.equal((await chain.server.getAccount(who)).sequenceNumber(), "5"); assert.equal(asked, 3); } finally { p.getLedgerEntries = real; }
});
test("a settlement is valid for two minutes by Stellar's clock, whatever this computer's clock says", async () => {
  const p = rpc.Server.prototype as any; const real = { simulateTransaction: p.simulateTransaction, getTransaction: p.getTransaction, getLedgerEntries: p.getLedgerEntries }; const now = Date.now; const seen: number[] = [];
  p.getTransaction = async () => ({ status: "NOT_FOUND", latestLedger: 100, latestLedgerCloseTime: 5000 }); p.getLedgerEntries = async () => ({ latestLedger: 100, entries: [{ val: { value: { seqNum: 5n } } }] });
  p.simulateTransaction = async (tx: any) => { seen.push(Number(tx.timeBounds.maxTime)); return { latestLedger: 100, error: "HostError: Error(Contract, #2)", events: [] }; }; Date.now = () => 9e14;
  try { await assert.rejects(new Chain().submit(Keypair.random(), { contractId: "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM", method: "x", args: [], entries: [], validUntil: 200 }, [])); assert.deepEqual(seen, [5120]); } finally { Date.now = now; Object.assign(p, real); }
});
const offline: [string, typeof fetch][] = [["offline", async () => { throw new TypeError("Failed to fetch"); }], ["502", async () => new Response("bad gateway", { status: 502 })], ["a web page instead of an answer", async () => new Response("<html></html>", { status: 200 })]];
const aTransaction = () => new TransactionBuilder(new Account(Keypair.random().publicKey(), "0"), { fee: "100", networkPassphrase: Networks.TESTNET }).addOperation(Operation.bumpSequence({ bumpTo: "1" })).setTimeout(30).build();
for (const [name, answer] of offline) test(`Testnet ${name}: a question is a network problem, and a sent transaction stays unconfirmed`, async () => {
  const chain = new Chain(); const real = globalThis.fetch; globalThis.fetch = answer; const code = (p: Promise<unknown>) => p.then(() => "no error", (e) => explain(e).code);
  try {
    const who = Keypair.random().publicKey(); assert.equal(await code(chain.ledger()), "NETWORK"); assert.equal(await code(chain.server.getAccount(who)), "NETWORK"); assert.equal(await code(chain.fundIfNew(who)), "NETWORK"); assert.equal(await code(chain.read("CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM", "x")), "NETWORK");
    const sent = await chain.send(aTransaction()).then(() => null, (e) => explain(e)); assert.equal(sent?.code, "UNCONFIRMED"); assert.match(sent!.next, /Do not repeat/);
  } finally { globalThis.fetch = real; }
});
