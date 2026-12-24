// Shows one remaining debt of a settled round to somebody else, and nothing about the rest of the round.
import { nativeToScVal } from "@stellar/stellar-sdk";
import { fieldToBytes, fromHex, toHex } from "@clearing-stellar/privacy-core/private-round";
import { type Chain, ChainError } from "./chain.ts";
import type { Review, RoundView } from "./round.ts";

/** The amount and its salt. Whoever holds both can read this one debt. */
export interface Shown { roundId: string; slot: number; amount: number; salt: string }
/** The contract's answer. The addresses come from the chain, not from the link. */
export interface Statement { debtor: string; creditor: string; amount: number; token: string; ledger: number }

export const shownDebt = (v: Pick<RoundView, "roundId">, o: Review["own"][number]): Shown => ({ roundId: v.roundId, slot: o.slot, amount: Number(o.remaining.amount), salt: toHex(fieldToBytes(o.remaining.salt)) });
/** After the #, so that a browser never sends it to the website. */
export const statementPath = (s: Shown) => `/private/check#${s.roundId}.${s.slot}.${s.amount}.${s.salt}`;
export function readStatementLink(text: string): Shown | null {
  const m = text.trim().match(/(?:^|#)([0-9a-f]{64})\.([0-2])\.(0|[1-9]\d{0,6})\.([0-9a-f]{64})$/);
  return m && Number(m[3]) <= 1_000_000 ? { roundId: m[1]!, slot: Number(m[2]), amount: Number(m[3]), salt: m[4]! } : null;
}

const REFUSALS: Record<number, string> = {
  1: "The settlement contract gave no answer for this round.", 2: "This round has not settled on Testnet.", 3: "The link does not name one of the three debts.", 4: "The amount is too large for a private round.",
  5: "The link's secret number is not valid.", 6: "This is not the amount that the round left open.",
};
/** Asks the contract on Stellar. It is a question, not a transaction, so nothing is written to the ledger. */
export async function askStellar(chain: Chain, contract: string, s: Shown): Promise<{ ok: true; statement: Statement } | { ok: false; why: string }> {
  try {
    const r = await chain.read(contract, "check_remaining", [nativeToScVal(fromHex(s.roundId), { type: "bytes" }), nativeToScVal(s.slot, { type: "u32" }), nativeToScVal(s.amount, { type: "u32" }), nativeToScVal(fromHex(s.salt), { type: "bytes" })]);
    return { ok: true, statement: { debtor: r.debtor, creditor: r.creditor, amount: Number(r.amount), token: r.token, ledger: r.settled_ledger } };
  } catch (e) {
    const why = e instanceof ChainError && e.kind === "simulation" && e.contractCode !== undefined && REFUSALS[e.contractCode]; if (!why) throw e;
    return { ok: false, why };
  }
}
