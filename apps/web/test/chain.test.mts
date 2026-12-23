import assert from "node:assert/strict";
import test from "node:test";
import { Account, Keypair, Networks, Operation, TransactionBuilder } from "@stellar/stellar-sdk";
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
  const own = new Error("Account not found"); await assert.rejects(whileBusy(async () => { throw own; }, [1]), (x) => x === own);
});
test("reads wait for a busy server; sending a transaction is never repeated by this rule", async () => {
  const tx = new TransactionBuilder(new Account(Keypair.random().publicKey(), "0"), { fee: "100", networkPassphrase: Networks.TESTNET }).addOperation(Operation.bumpSequence({ bumpTo: "1" })).setTimeout(30).build();
  const chain = new Chain(); const calls: Record<string, number> = {}; const real = globalThis.fetch;
  globalThis.fetch = (async (_: unknown, init: RequestInit) => { const { method, id } = JSON.parse(String(init.body)); calls[method] = (calls[method] ?? 0) + 1;
    return new Response(JSON.stringify(method === "getTransaction" && calls[method]! > 1 ? { jsonrpc: "2.0", id, result: { status: "NOT_FOUND", latestLedger: 7 } } : { jsonrpc: "2.0", id, error: busy() }), { headers: { "content-type": "application/json" } }); }) as typeof fetch;
  try { assert.equal((await chain.server.getTransaction("ab".repeat(32))).status, "NOT_FOUND"); assert.equal(calls.getTransaction, 2); await assert.rejects(chain.send(tx)); assert.equal(calls.sendTransaction, 1); } finally { globalThis.fetch = real; }
});
