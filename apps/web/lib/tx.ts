"use client";
// Browser-built, wallet-signed contract calls. The transaction is assembled HERE against the PINNED deployment (never from API
// output), simulated on a public Soroban RPC, shown to the wallet, signed by the user and submitted straight to the RPC. The user's
// own account is the transaction source and fee payer, and the contract's `require_auth` binds every call to that same wallet.
import { Account, type FeeBumpTransaction, Keypair, Contract, type Transaction, TransactionBuilder, rpc, scValToNative, xdr, nativeToScVal, Address } from "@stellar/stellar-sdk";
import { signTransaction } from "@stellar/varial-sdk";
import { sha256Hex } from "@clearing-stellar/schema";
import { PINNED, accountOf, ask, server, stellarTime } from "./trust";
import { assertNoneOpen, noted } from "./pending";
import { Trouble, type Money } from "./problem";
import { WalletError, walletPassphrase, assertActiveAccount } from "./wallet";

const reader = () => new Account(Keypair.random().publicKey(), "0");
const addr = (a: string) => new Address(a).toScVal();
const u32 = (n: number) => nativeToScVal(n, { type: "u32" });
const u64 = (n: bigint) => nativeToScVal(n, { type: "u64" });
const i128 = (n: bigint) => nativeToScVal(n, { type: "i128" });
const bytes32 = (hex: string) => xdr.ScVal.scvBytes(Uint8Array.from(hex.match(/../g)!.map((h) => parseInt(h, 16))) as any);
const sha = (s: string) => sha256Hex(new TextEncoder().encode(s));

/** "12.5" -> 125000000n for 7 decimals. Strings only, never floats; rejects anything that is not a plain positive decimal. */
export function parseUnits(text: string, decimals = 7): bigint {
  const m = /^(0|[1-9][0-9]{0,29})(?:\.([0-9]{1,7}))?$/.exec(text.trim());
  if (!m) throw new Trouble("BAD_AMOUNT", "This is not a valid amount.", "Enter a positive amount with at most 7 decimals, for example 125.50.");
  const v = BigInt(m[1]!) * 10n ** BigInt(decimals) + BigInt((m[2] ?? "").padEnd(decimals, "0") || "0");
  if (v <= 0n) throw new Trouble("BAD_AMOUNT", "The amount is zero.", "Enter an amount above zero.");
  return v;
}

export interface TxOutcome { hash: string; ledger: number; returnValue?: unknown }

/** What the Clearing contract means by each error number a single call can return (contracts/clearing/src/types.rs). */
const REFUSED: Record<number, [string, string]> = {
  3: ["This invoice does not exist on Stellar.", "Check the id."], 4: ["This company has not set its limits.", "Set limits first."], 6: ["The amount is not allowed.", "Enter an amount above zero that is not more than what is owed."],
  7: ["A company cannot owe itself.", "Enter another company's address."], 8: ["The priority is not allowed.", "Use a whole number from 0 to 1,000,000."], 9: ["You already registered an invoice with this reference.", "Use another reference."],
  10: ["This changed on Stellar since you opened it.", "Reload the page and try again."], 11: ["This is not possible in the invoice's current state.", "Reload the page to see its state."], 12: ["This account is not a party to the invoice.", "Connect the right account."],
  13: ["This invoice must be paid in full.", "Enter the full amount."], 14: ["These limits are not valid.", "Check the numbers and the end date."], 34: ["The owner has not given you this right.", "Ask the owner to grant it."],
  35: ["Your right to act for the owner has expired.", "Ask the owner to grant it again."], 36: ["This grant is not valid.", "Check the address, the rights and the end date."],
};
export function refusal(e: unknown): Error {
  const said = String((e as Error)?.message ?? e); const n = Number(/Error\(Contract, #(\d+)\)/.exec(said)?.[1]);
  if (REFUSED[n]) return new Trouble(`CONTRACT_${n}`, REFUSED[n]![0], REFUSED[n]![1]);
  if (/balance is not sufficient|trustline|not within the allowed range/i.test(said)) return new Trouble("LOW_FUNDS", "The paying account does not hold enough tokens, or one side cannot hold this token.", "Open Wallet & funding, add funds or the trustline, then try again.");
  if (!/Error\(/.test(said)) return new Trouble("NOT_PREPARED", "Stellar Testnet could not prepare this step.", "Reload the page to see the latest state, then try again.");
  return new Trouble("CONTRACT_REFUSED", `The contract refused this step${Number.isNaN(n) ? "" : ` (error ${n})`}.`, "Reload the page to see the latest state, then try again.");
}

/** pay_direct is the only call here that moves tokens. */
export const moneyIfUnanswered = (method: string): Money => (method === "pay_direct" ? "unknown" : "none");
/** A signed transaction can still land for this long, so nobody is told to repeat it sooner. */
export const VALID_SECONDS = 120;
/** A thrown error means no usable answer; what the contract says always comes back as an answer. */
export async function prepare(s: rpc.Server, raw: Transaction) {
  const sim = await ask(s.simulateTransaction(raw)); if (rpc.Api.isSimulationError(sim)) throw refusal(new Error(sim.error));
  return rpc.assembleTransaction(raw, sim).build();
}
/** From here the transaction may land even if we never get an answer, so do not claim otherwise. `unanswered` says what that means for money. */
export async function sendAndWait(s: Pick<rpc.Server, "sendTransaction" | "pollTransaction">, signed: Transaction | FeeBumpTransaction, unanswered: Money): Promise<TxOutcome> {
  const hash = Buffer.from(signed.hash()).toString("hex");
  const unclear = () => new Trouble("TX_UNKNOWN", `Stellar has not confirmed transaction ${hash.slice(0, 10)}… yet. It may still go through.`, "Do not repeat it yet. Wait three minutes, reload this page and look at the latest state.", unanswered);
  const sent = await s.sendTransaction(signed).catch(() => { throw unclear(); });
  if (sent.status === "ERROR" || sent.status === "TRY_AGAIN_LATER") throw new Trouble("TX_REFUSED", "Stellar refused the transaction, so it did not run.", "Wait a minute and try again.");
  const done = await s.pollTransaction(hash, { attempts: 30, sleepStrategy: () => 1000 }).catch(() => { throw unclear(); });
  if (done.status === rpc.Api.GetTransactionStatus.NOT_FOUND) throw unclear();
  if (done.status !== rpc.Api.GetTransactionStatus.SUCCESS) throw new Trouble("TX_FAILED", `Transaction ${hash.slice(0, 10)}… failed, and the contract changed nothing.`, "Reload the page to see the latest state, then try again.");
  return { hash, ledger: done.ledger, returnValue: done.returnValue ? scValToNative(done.returnValue) : undefined };
}

/** Build → simulate → wallet signature → submit → wait for a final status. Throws with the contract's own error when it rejects the call.
 *  `once` names a call that moves money: it is not started again while an earlier one may still go through. */
export async function invokeAs(signer: string, method: string, args: xdr.ScVal[], once?: { key: string; note: string }): Promise<TxOutcome> {
  if (once) assertNoneOpen(once.key);
  const wp = await walletPassphrase();
  if (wp !== PINNED.passphrase) throw new WalletError("WRONG_NETWORK", "Your wallet is not on Stellar Testnet, or its network could not be read.");
  const s = server();
  const account = await accountOf(s, signer); if (!account) throw new Trouble("NO_ACCOUNT", "This account does not exist on Testnet yet.", "Open Wallet & funding, fund it, then try again.");
  const raw = new TransactionBuilder(account, { fee: "1000000", networkPassphrase: PINNED.passphrase }).addOperation(new Contract(PINNED.contractId).call(method, ...args)).setTimebounds(0, (await stellarTime(s)) + VALID_SECONDS).build();
  const prepared = await prepare(s, raw);
  await assertActiveAccount(signer);
  const r = await signTransaction(prepared.toXDR(), { networkPassphrase: PINNED.passphrase, address: signer });
  if (r.error || !r.signedTxXdr) throw new WalletError("REFUSED", "You declined the transaction in your wallet.");
  const send = () => sendAndWait(s, TransactionBuilder.fromXDR(r.signedTxXdr, PINNED.passphrase), moneyIfUnanswered(method));
  return once ? noted(once.key, once.note, send) : send();
}

export const registerObligation = (creditor: string, p: { debtor: string; ref: string; amount: bigint; dueUnix?: bigint; partial: boolean; priority: number; documentText?: string; docCommitment?: string }) =>
  invokeAs(creditor, "register", [addr(creditor), addr(p.debtor), bytes32(sha(p.ref)), i128(p.amount), u64(p.dueUnix ?? 0n), xdr.ScVal.scvBool(p.partial), u32(p.priority), bytes32(p.docCommitment ?? (p.documentText ? sha(p.documentText) : "00".repeat(32)))]);
/** SHA-256 of a file chosen in the browser; the file never leaves the device, only this 32-byte commitment goes on-chain. */
export async function hashFile(file: File): Promise<string> { return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", await file.arrayBuffer()))).map((b) => b.toString(16).padStart(2, "0")).join(""); }
export const acceptObligation = (debtor: string, id: string, version: number) => invokeAs(debtor, "accept", [bytes32(id), u32(version)]);
export const rejectObligation = (debtor: string, id: string, version: number) => invokeAs(debtor, "reject", [bytes32(id), u32(version)]);
export const cancelObligation = (creditor: string, id: string, version: number) => invokeAs(creditor, "cancel", [bytes32(id), u32(version)]);
export const disputeObligation = (party: string, id: string, version: number) => invokeAs(party, "dispute", [bytes32(id), u32(version), addr(party)]);
export const payKey = (id: string) => `pay.${id}`;
export const payDirect = (debtor: string, id: string, version: number, amount: bigint) => invokeAs(debtor, "pay_direct", [bytes32(id), u32(version), i128(amount)], { key: payKey(id), note: String(version) });
export const setPolicyV2 = (owner: string, p: { expectedVersion: number; maxDebit: bigint; minBalance: bigint; minReceipt: bigint; validUntilLedger: number; periodBudget: bigint; periodLedgers: number }) =>
  invokeAs(owner, "set_policy_v2", [addr(owner), u32(p.expectedVersion), i128(p.maxDebit), i128(p.minBalance), i128(p.minReceipt), u32(p.validUntilLedger), i128(p.periodBudget), u32(p.periodLedgers)]);
export const revokePolicy = (owner: string, expectedVersion: number) => invokeAs(owner, "revoke_policy", [addr(owner), u32(expectedVersion)]);

/** Live obligation straight from Soroban (the indexer may lag by up to a minute). */
/** The invoice as the contract stores it. Its own `id` is in bytes: put yours after it when you copy the fields. */
export async function readObligation(id: string) {
  const tx = new TransactionBuilder(reader(), { fee: "100", networkPassphrase: PINNED.passphrase }).addOperation(new Contract(PINNED.contractId).call("get_obligation", bytes32(id))).setTimeout(30).build();
  const r: any = await ask(server().simulateTransaction(tx));
  if (rpc.Api.isSimulationError(r)) throw new Error(r.error);
  return scValToNative(r.result.retval);
}
export const obligationIdFor = async (creditor: string, ref: string): Promise<string | null> => {
  const tx = new TransactionBuilder(reader(), { fee: "100", networkPassphrase: PINNED.passphrase }).addOperation(new Contract(PINNED.contractId).call("obligation_id", addr(creditor), bytes32(sha(ref)))).setTimeout(30).build();
  const r: any = await ask(server().simulateTransaction(tx));
  if (rpc.Api.isSimulationError(r)) return null;
  const v = scValToNative(r.result.retval);
  return v ? Buffer.from(v).toString("hex") : null;
};

// ---- scoped delegation (contract v2). Scopes: register=1, accept=2, dispute=4. A delegate never gains spending authority.
export const SCOPES = { register: 1, accept: 2, dispute: 4 } as const;
export const grantDelegate = (owner: string, delegate: string, scope: number, expiresLedger: number) => invokeAs(owner, "grant_delegate", [addr(owner), addr(delegate), u32(scope), u32(expiresLedger)]);
export const revokeDelegate = (owner: string, delegate: string) => invokeAs(owner, "revoke_delegate", [addr(owner), addr(delegate)]);
export async function readDelegation(owner: string, delegate: string): Promise<{ scope: number; expires_ledger: number; version: number } | null> {
  const tx = new TransactionBuilder(reader(), { fee: "100", networkPassphrase: PINNED.passphrase }).addOperation(new Contract(PINNED.contractId).call("get_delegation", addr(owner), addr(delegate))).setTimeout(30).build();
  const r: any = await ask(server().simulateTransaction(tx));
  if (rpc.Api.isSimulationError(r)) throw new Error(r.error);
  const v: any = r.result?.retval ? scValToNative(r.result.retval) : null;
  return v ? { scope: Number(v.scope), expires_ledger: Number(v.expires_ledger), version: Number(v.version) } : null;
}

// ---- acting as a delegate: the SIGNER is the delegate's wallet, the contract checks the owner's on-chain grant, scope and expiry.
export const registerAs = (actor: string, creditor: string, p: { debtor: string; ref: string; amount: bigint; dueUnix?: bigint; partial: boolean; priority: number; documentText?: string }) =>
  invokeAs(actor, "register_as", [addr(actor), addr(creditor), addr(p.debtor), bytes32(sha(p.ref)), i128(p.amount), u64(p.dueUnix ?? 0n), xdr.ScVal.scvBool(p.partial), u32(p.priority), bytes32(p.documentText ? sha(p.documentText) : "00".repeat(32))]);
export const acceptAs = (actor: string, id: string, version: number) => invokeAs(actor, "accept_as", [addr(actor), bytes32(id), u32(version)]);
export const disputeAs = (actor: string, owner: string, id: string, version: number) => invokeAs(actor, "dispute_as", [addr(actor), bytes32(id), u32(version), addr(owner)]);

/** Live settlement-token balance of an address, read straight from the pinned token contract on a public Soroban RPC (base units). */
export async function readTokenBalance(holder: string): Promise<bigint | null> {
  try {
    const tx = new TransactionBuilder(reader(), { fee: "100", networkPassphrase: PINNED.passphrase }).addOperation(new Contract(PINNED.tokenId).call("balance", addr(holder))).setTimeout(30).build();
    const r: any = await ask(server().simulateTransaction(tx));
    if (rpc.Api.isSimulationError(r)) return null;
    return BigInt(scValToNative(r.result.retval));
  } catch { return null; }
}
