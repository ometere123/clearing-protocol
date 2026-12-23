import assert from "node:assert/strict";
import test from "node:test";
import { HEAD, cell, statement, units, type Settled } from "../lib/statement.ts";

const U = 10_000_000n; const asset = { code: "USDC", contract: "CTOKEN" };
const inv = (id: string, debtor: string, creditor: string, original: number, discharged: number) => ({ id, debtor, creditor, original: BigInt(original) * U, discharged: BigInt(discharged) * U, residual: BigInt(original - discharged) * U });
/** The published example: 240 owed, 210 cleared, 20 paid, 30 open. */
const example: Settled = { id: "s1", batch_id: "b1", tx_hash: "t1", ledger: 7, verified_at: 1_798_000_000, invoices: [inv("ab", "A", "B", 100, 80), inv("bc", "B", "C", 80, 70), inv("ca", "C", "A", 60, 60)], transfers: [{ from: "A", to: "B", amount: 10n * U }, { from: "A", to: "C", amount: 10n * U }] };
const of = (me: string, s = [example]) => statement(me, s, asset); const col = (row: string[], name: string) => row[HEAD.indexOf(name)];

test("each company's statement shows only its own lines, and they add up", () => {
  const a = of("A"); assert.deepEqual(a.total, { settlements: 1, clearedOwedByMe: 80n * U, clearedOwedToMe: 60n * U, paid: 20n * U, received: 0n }); assert.equal(a.rows.length, 4);
  const b = of("B"); assert.deepEqual(b.total, { settlements: 1, clearedOwedByMe: 70n * U, clearedOwedToMe: 80n * U, paid: 0n, received: 10n * U }); assert.ok(b.rows.every((r) => col(r, "invoice_id") !== "ca"));
  const first = a.rows[0]!; assert.deepEqual(["line", "status", "direction", "counterparty", "owed_before", "cleared", "still_owed", "asset", "asset_contract", "transaction", "ledger"].map((n) => col(first, n)), ["invoice", "confirmed", "I owe", "B", "100.0000000", "80.0000000", "20.0000000", "USDC", "CTOKEN", "t1", "7"]);
  assert.equal(col(first, "confirmed_on_utc"), new Date(1_798_000_000_000).toISOString().replace(".000Z", "Z")); assert.ok(a.rows.every((r) => r.length === HEAD.length));
});
test("a company outside the settlement gets nothing", () => { assert.equal(of("Z").rows.length, 0); });
test("cash or invoices that do not add up are never exported", () => {
  assert.throws(() => of("A", [{ ...example, transfers: example.transfers.slice(1) }]), /does not match/); assert.throws(() => of("B", [{ ...example, transfers: [{ from: "A", to: "B", amount: 11n * U }] }]), /does not match/);
  assert.throws(() => of("A", [{ ...example, invoices: [{ ...example.invoices[0]!, residual: 0n }, ...example.invoices.slice(1)] }]), /does not add up/);
});
test("amounts are exact, and no cell can run as a formula", () => {
  assert.equal(units(1n), "0.0000001"); assert.equal(units(-15_000_000n), "-1.5000000"); assert.equal(units(12_345_678_901_234_567_890n), "1234567890123.4567890");
  assert.equal(cell("=1+1"), "'=1+1"); assert.equal(cell("@x"), "'@x"); assert.equal(cell("-1.5"), "-1.5"); assert.equal(cell('a,"b"'), '"a,""b"""');
});
