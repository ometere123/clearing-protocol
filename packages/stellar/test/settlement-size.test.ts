import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Keypair, StrKey } from "@stellar/stellar-sdk";
import { CONTRACT_LIMITS, MAX_EVENT_BYTES, MAX_TRANSACTION_BYTES, debtsThatFit, planToScVal, settlementBytes, settlementEventBytes, settlementTooBig, type Plan } from "../src/index";

const measured = JSON.parse(readFileSync(new URL("../../../benchmarks/settlement-size.json", import.meta.url), "utf8"));
describe("the size of a settlement is known before anyone signs", () => {
  it("uses the limits that were read from Testnet, and those of the deployed contract", () => {
    expect(measured.testnet_limits).toMatchObject({ transaction_bytes: MAX_TRANSACTION_BYTES, event_bytes: MAX_EVENT_BYTES });
    const deployed = JSON.parse(readFileSync(new URL("../../../deployments/testnet-usdc.json", import.meta.url), "utf8")); expect(JSON.stringify(deployed)).toContain(`"max_clearings":${CONTRACT_LIMITS.debts},"max_participants":${CONTRACT_LIMITS.companies}`);
  });
  it("equals every settlement that was really made, to the byte", () => {
    expect(measured.runs.length).toBeGreaterThanOrEqual(10);
    for (const r of [...measured.runs, ...measured.other_runs]) { expect(settlementBytes(r.companies, r.debts, r.payments, r.budgets), `${r.companies} x ${r.debts}, ${r.budgets} budgets`).toBe(r.transaction_bytes); expect(settlementEventBytes(r.debts, r.payments), `events of ${r.companies} x ${r.debts}`).toBe(r.event_bytes); }
  });
  it("equals the settlements that were made on Testnet, to the byte", () => {
    const onTestnet = JSON.parse(readFileSync(new URL("../../../evidence/testnet/scenarios-merged.json", import.meta.url), "utf8")).scenarios.filter((s: any) => /^R\d\d$/.test(s.id));
    expect(onTestnet.length).toBe(3); for (const s of onTestnet) expect(settlementBytes(s.extra.participants, s.extra.clearings, 1, 0), s.id).toBe(s.resources.envelopeBytes);
  });
  it("says that a settlement fits exactly when Stellar settled it under Testnet's limits", () => {
    for (const r of [...measured.runs, ...measured.other_runs]) expect(settlementTooBig(r.companies, r.debts, r.payments, r.budgets) === null, `${r.companies} x ${r.debts}, ${r.budgets} budgets`).toBe(r.fits_testnet);
    expect(measured.runs.filter((r: any) => !r.fits_testnet).length).toBeGreaterThanOrEqual(4);
  });
  it("16 companies always hold 27 debts; one more is measured to fail", () => {
    expect(debtsThatFit(16)).toBe(27); const run = (d: number) => measured.runs.find((r: any) => r.companies === 16 && r.debts === d); expect([run(27).fits_testnet, run(28).fits_testnet]).toEqual([true, false]);
    expect(settlementTooBig(16, 28)).toBe("events"); expect(settlementTooBig(16, 32, 12)).toBe("transaction"); expect(settlementTooBig(16, 32, 11, 0)).toBeNull(); expect(settlementTooBig(16, 32, 11)).toBe("transaction"); expect(settlementTooBig(17, 17)).toBe("companies"); expect(settlementTooBig(6, 40)).toBe("debts"); expect(settlementTooBig(13, 32)).toBeNull();
  });
  it("spending budgets were measured too: they do not lower the 27, but they decide the biggest plans", () => {
    const other = measured.other_runs.map((r: any) => [r.companies, r.debts, r.payments, r.budgets, r.fits_testnet]);
    expect(other).toEqual([[16, 27, 15, 14, true], [16, 32, 11, 0, true], [16, 32, 11, 11, false]]);
  });
  it("counts the plan itself correctly", () => {
    const h = "ab".repeat(32), n = 5, m = 9;
    const plan: Plan = { version: 1, batch_id: h, token: StrKey.encodeContract(Buffer.alloc(32, 7)), expires_ledger: 1, snapshot_hash: h, objective_version: 1, cert_hash: h, clearings: Array.from({ length: m }, () => ({ id: h, expected_version: 1, amount: 1n })), participants: Array.from({ length: n }, () => ({ address: Keypair.random().publicKey(), expected_policy_version: 1 })), expected_net: Array(n).fill(0n), expected_transfers_hash: h };
    expect(planToScVal(plan).toXDR().length).toBe(132 * (n + m) + 508);
  });
});
