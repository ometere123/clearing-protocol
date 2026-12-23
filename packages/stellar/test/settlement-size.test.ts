import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Keypair, StrKey } from "@stellar/stellar-sdk";
import { MAX_TRANSACTION_BYTES, planToScVal, settlementBytes, type Plan } from "../src/index";

const measured = JSON.parse(readFileSync(new URL("../../../benchmarks/settlement-size.json", import.meta.url), "utf8"));
describe("the size of a settlement is known before anyone signs", () => {
  it("uses the limit that was read from Testnet", () => { expect(measured.testnet_limits.transaction_bytes).toBe(MAX_TRANSACTION_BYTES); });
  it("equals every settlement that was really made, to the byte", () => {
    expect(measured.runs.length).toBeGreaterThanOrEqual(10);
    for (const r of measured.runs) { expect(settlementBytes(r.companies, r.debts, r.payments), `${r.companies} x ${r.debts}`).toBe(r.transaction_bytes); expect(settlementBytes(r.companies, r.debts) <= MAX_TRANSACTION_BYTES).toBe(r.fits_testnet); }
  });
  it("equals the settlements that were made on Testnet, to the byte", () => {
    const onTestnet = JSON.parse(readFileSync(new URL("../../../evidence/testnet/scenarios-merged.json", import.meta.url), "utf8")).scenarios.filter((s: any) => /^R\d\d$/.test(s.id));
    expect(onTestnet.length).toBe(3); for (const s of onTestnet) expect(settlementBytes(s.extra.participants, s.extra.clearings, 1), s.id).toBe(s.resources.envelopeBytes);
  });
  it("31 debts fit with 16 companies and 32 do not", () => { expect(settlementBytes(16, 31)).toBeLessThanOrEqual(MAX_TRANSACTION_BYTES); expect(settlementBytes(16, 32)).toBeGreaterThan(MAX_TRANSACTION_BYTES); expect(settlementBytes(15, 32)).toBeLessThanOrEqual(MAX_TRANSACTION_BYTES); });
  it("counts the plan itself correctly", () => {
    const h = "ab".repeat(32), n = 5, m = 9;
    const plan: Plan = { version: 1, batch_id: h, token: StrKey.encodeContract(Buffer.alloc(32, 7)), expires_ledger: 1, snapshot_hash: h, objective_version: 1, cert_hash: h, clearings: Array.from({ length: m }, () => ({ id: h, expected_version: 1, amount: 1n })), participants: Array.from({ length: n }, () => ({ address: Keypair.random().publicKey(), expected_policy_version: 1 })), expected_net: Array(n).fill(0n), expected_transfers_hash: h };
    expect(planToScVal(plan).toXDR().length).toBe(132 * (n + m) + 508);
  });
});
