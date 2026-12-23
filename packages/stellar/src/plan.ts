// Off-chain mirror of the contract's canonical encodings (contracts/clearing/src/lib.rs).
// Every function here is cross-checked against vectors produced by the contract tests.
import { Address } from "@stellar/stellar-sdk";
import { Writer, fromHex, sha256, toHex } from "@clearing-stellar/schema";

const enc = new TextEncoder();
const addrXdr = (a: string): Uint8Array => new Uint8Array(new Address(a).toScVal().toXDR());

export function i128be(v: bigint): Uint8Array {
  const u = BigInt.asUintN(128, v); const out = new Uint8Array(16);
  for (let i = 15, x = u; i >= 0; i--, x >>= 8n) out[i] = Number(x & 0xffn);
  return out;
}

export interface PlanClearing { id: string; expected_version: number; amount: bigint }
export interface PlanParticipant { address: string; expected_policy_version: number }
export interface Plan {
  version: number; batch_id: string; token: string; expires_ledger: number;
  snapshot_hash: string; objective_version: number; cert_hash: string;
  clearings: PlanClearing[]; participants: PlanParticipant[]; expected_net: bigint[];
  expected_transfers_hash: string;
}

/** Obligation id = sha256(str("CLEARING-OBLIGATION-V1") || contract xdr || creditor xdr || ref_hash). */
export function obligationId(contractId: string, creditor: string, refHash: string): string {
  const w = new Writer().str("CLEARING-OBLIGATION-V1").raw(addrXdr(contractId)).raw(addrXdr(creditor)).raw(fromHex(refHash));
  return toHex(sha256(w.bytes()));
}

/** Deterministic batch id and plan hash (excludes `batch_id`). */
export function planId(contractId: string, p: Plan): string {
  const w = new Writer().str("CLEARING-BATCH-V1").raw(addrXdr(contractId)).u32(p.version).raw(addrXdr(p.token)).u32(p.expires_ledger)
    .raw(fromHex(p.snapshot_hash)).u32(p.objective_version).raw(fromHex(p.cert_hash)).raw(fromHex(p.expected_transfers_hash)).u32(p.clearings.length);
  for (const c of p.clearings) w.raw(fromHex(c.id)).u32(c.expected_version).raw(i128be(c.amount));
  w.u32(p.participants.length);
  for (const x of p.participants) w.raw(addrXdr(x.address)).u32(x.expected_policy_version);
  for (const n of p.expected_net) w.raw(i128be(n));
  return toHex(sha256(w.bytes()));
}

/** Compare as the contract does (Soroban Address ordering == (type, 32-byte payload)). */
export { partyCmp } from "@clearing-stellar/schema";
export const _enc = enc;

/** The largest transaction Testnet accepts, in bytes (`tx_max_size_bytes`, read on 23 December 2026). */
export const MAX_TRANSACTION_BYTES = 132_096;
/** The most event data one Testnet transaction may produce, in bytes (`tx_max_contract_events_size_bytes`, read on 23 December 2026). */
export const MAX_EVENT_BYTES = 16_384;
/** What the deployed contract was set up to accept in one settlement. */
export const CONTRACT_LIMITS = { companies: 16, debts: 32 } as const;
/** The size in bytes of the finished settle transaction when every company signs with an ordinary account. Every signature carries the whole plan, so the
 *  size grows with companies times debts. `payments` defaults to the most there can be. `budgets` is how many of the companies that pay have set a spending
 *  budget (`set_policy_v2`): the contract writes down what each of them spent. It defaults to all of them. Equal to the byte to the settlements measured in
 *  `benchmarks/settlement-size.json`. A token code of up to four letters, such as USDC, takes 8 bytes less per company, so for USDC this is a little too
 *  careful: 128 bytes at 16 companies. A smart account's own signature can add to it. */
export function settlementBytes(companies: number, debts: number, payments = companies - 1, budgets = Math.min(payments, companies - 1)): number {
  const plan = 132 * (companies + debts) + 508;
  return (companies + 1) * plan + 116 * debts + 600 * companies + 168 * payments + 116 * budgets + 504;
}
/** The event data a settlement produces, in bytes: one event for every debt, two for every payment, and one for the receipt. Equal to the byte to the
 *  same measurements. Stellar checks this only when the transaction runs, after everyone has signed, so it must be checked before. */
export function settlementEventBytes(debts: number, payments: number): number {
  return 292 * debts + 536 * payments + 356;
}
/** Why a settlement cannot fit one Testnet transaction, or null when it can. `payments` and `budgets` default to the most there can be. */
export function settlementTooBig(companies: number, debts: number, payments = companies - 1, budgets?: number): "companies" | "debts" | "transaction" | "events" | null {
  if (companies > CONTRACT_LIMITS.companies) return "companies";
  if (debts > CONTRACT_LIMITS.debts) return "debts";
  if (settlementEventBytes(debts, payments) > MAX_EVENT_BYTES) return "events";
  return settlementBytes(companies, debts, payments, budgets) > MAX_TRANSACTION_BYTES ? "transaction" : null;
}
/** How many debts always fit with this many companies, however many of them have to pay or have a spending budget. */
export function debtsThatFit(companies: number): number {
  let debts = 0; while (settlementTooBig(companies, debts + 1) === null) debts++;
  return debts;
}
