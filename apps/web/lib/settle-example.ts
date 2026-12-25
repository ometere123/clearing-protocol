"use client";
// The 240 example, settled for real from this tab: three throwaway companies, Circle's Testnet USDC, and the Standard contract that is already deployed.
// The same steps as scripts/settle-sixteen.mts. The keys are made here, hold test money only, and are forgotten with the page.
import { Buffer } from "buffer";
import { Asset, Keypair, Operation, TransactionBuilder } from "@stellar/stellar-sdk";
import { Chain as Contract, addr, bool, buildPlan, bytes32, i128, obligationId, planToScVal, u32, u64 } from "@clearing-stellar/soroban";
import { sha256Hex, type Snapshot } from "@clearing-stellar/schema";
import { Chain, ChainError, TESTNET, keypairSigner, type Prepared } from "@/features/private-round/lib/chain";
import { COMPANIES } from "@/features/private-round/lib/names.ts";
import { solveAndVerify } from "./solver";
import live from "../../../deployments/testnet-usdc.json";

(globalThis as any).Buffer ??= Buffer;
const UNIT = 10_000_000n; const usdc = new Asset(live.asset.code, live.asset.issuer); const cid = live.contract_id;
/** Who owes the next company how much, and what each company allows. The first may pay 20, so it buys exactly 20. */
const OWES = [100n, 80n, 60n], MAY_PAY = [20n, 0n, 0n], MUST_GET = [0n, 10n, 10n];

export type Stop = "no-usdc" | "no-answer" | "unconfirmed" | "failed";
export class Stopped extends Error { constructor(readonly why: Stop, readonly cause?: unknown) { super(why); } }
export interface Settled { hash: string; ledger: number; owed: string; cleared: string; open: string; paid: string; payments: { from: string; to: string; amount: string }[] }

/** onStep hears the number of the step that starts: the names are in components/SettleExample.tsx. */
export async function settleExample(onStep: (n: number) => void, limitMs = 180_000): Promise<Settled> {
  let late = false, timer: ReturnType<typeof setTimeout>; const tooLate = new Promise<never>((_, no) => { timer = setTimeout(() => { late = true; no(new Stopped("no-answer")); }, limitMs); });
  const step = (n: number) => { if (late) throw new Stopped("no-answer"); onStep(n); };
  const chain = new Chain(); const payer = Keypair.random(); // it only pays the fee of the settlement
  try {
    // Nothing can settle before this is over, so it may be given up at any time.
    const ready = await Promise.race([prepare(chain, payer, step), tooLate]);
    const done = await chain.submit(payer, ready.call, ready.signed); const whole = (x: bigint) => String(x / UNIT); const name = (a: string) => COMPANIES[ready.companies.indexOf(a)]!;
    const owed = OWES.reduce((a, b) => a + b) * UNIT;
    return { hash: done.hash, ledger: done.ledger, owed: whole(owed), cleared: whole(ready.built.grossDischarge), open: whole(owed - ready.built.grossDischarge), paid: whole(ready.built.cashMoved), payments: ready.built.transfers.map((t) => ({ from: name(t.from), to: name(t.to), amount: whole(BigInt(t.amount)) })).sort((x, y) => (x.from + x.to < y.from + y.to ? -1 : 1)) };
  } catch (e) {
    if (e instanceof Stopped) throw e; const kind = e instanceof ChainError ? e.kind : null;
    // "unconfirmed" can only be the settlement here: prepare() turns its own into "no-answer".
    throw new Stopped(kind === "unconfirmed" ? "unconfirmed" : kind === "network" || kind === "faucet" ? "no-answer" : "failed", e);
  } finally { clearTimeout(timer!); }
}

async function prepare(chain: Chain, payer: Keypair, step: (n: number) => void) {
  const keys = COMPANIES.map(() => Keypair.random()); const companies = keys.map((k) => k.publicKey()); const all = <T,>(f: (k: Keypair, i: number) => Promise<T>) => Promise.all(keys.map(f)); const next = (i: number) => (i + 1) % 3, previous = (i: number) => (i + 2) % 3;
  const call = (k: Keypair, method: string, args: Parameters<Chain["invoke"]>[3]) => chain.invoke(k, cid, method, [...args]);
  try {
    step(0); await Promise.all([...companies, payer.publicKey()].map((a) => chain.fund(a)));
    step(1); await all(async (k, i) => {
      const tx = new TransactionBuilder(await chain.server.getAccount(companies[i]!), { fee: "100000", networkPassphrase: TESTNET.passphrase }).addOperation(Operation.changeTrust({ asset: usdc }));
      if (MAY_PAY[i]) tx.addOperation(Operation.pathPaymentStrictReceive({ sendAsset: Asset.native(), sendMax: "2000", destination: companies[i]!, destAsset: usdc, destAmount: String(MAY_PAY[i]) }));
      const signed = tx.setTimeout(120).build(); signed.sign(k); let hash = "";
      // Opening the line always works for a new account, so a refusal by Stellar means that nobody sells enough USDC.
      try { await chain.send(signed, (h) => { hash = h; }); } catch (e) { if (MAY_PAY[i] && e instanceof ChainError && e.kind === "submission" && (await chain.server.getTransaction(hash)).status === "FAILED") throw new Stopped("no-usdc", e); throw e; }
    });
    const refs = companies.map((a) => sha256Hex(new TextEncoder().encode(`example-${a}`))); const ids = refs.map((ref, i) => obligationId(cid, companies[next(i)]!, ref)); // debt i: company i owes the next one
    step(2); await all((k, i) => { const d = previous(i); return call(k, "register", [addr(companies[i]!), addr(companies[d]!), bytes32(refs[d]!), i128(OWES[d]! * UNIT), u64(0), bool(true), u32(1), bytes32("00".repeat(32))]); });
    step(3); const until = (await chain.ledger()) + 5_000;
    await all(async (k, i) => { await call(k, "accept", [bytes32(ids[i]!), u32(1)]); await call(k, "set_policy", [addr(companies[i]!), u32(0), i128(MAY_PAY[i]! * UNIT), i128(0n), i128(MUST_GET[i]! * UNIT), u32(until)]); });

    step(4); // What the solver gets is read back from Stellar, not copied from this file.
    const [edges, parties, ledger] = await Promise.all([
      Promise.all(ids.map(async (id) => { const o = await chain.read(cid, "get_obligation", [bytes32(id)]); return { id, debtor: o.debtor, creditor: o.creditor, amount: String(o.remaining), version: o.version, weight: o.priority, partial_allowed: o.partial_allowed }; })),
      Promise.all(companies.map(async (address) => { const [p, balance] = await Promise.all([chain.read(cid, "get_policy", [addr(address)]), chain.read(live.settlement_token_contract, "balance", [addr(address)])]); return { address, balance: String(balance), reserve: String(p.min_balance), max_debit: String(p.max_debit), min_receipt: String(p.min_receipt), policy_version: p.version }; })),
      chain.ledger()]);
    const snapshot = { network: TESTNET.passphrase, contract_id: cid, token_id: live.settlement_token_contract, ledger, objective_version: 1, parties, edges } as Snapshot;
    const built = buildPlan({ snapshot, result: (await solveAndVerify(snapshot)).result, contractId: cid, token: live.settlement_token_contract, expiresLedger: ledger + 500 }); // refuses a plan that its own checker does not accept
    const prepared: Prepared = await chain.prepare(payer.publicKey(), cid, "settle", [planToScVal(built.plan)]);
    const signed = await Promise.all(prepared.entries.map((entry) => { const who = Chain.entryAddress(entry); const k = keys.find((x) => x.publicKey() === who); if (!k) throw new Error("an unknown signature is asked for"); Contract.assertEntryMatchesPlan(entry, who!, cid, built.plan); return chain.signEntry(entry, prepared.validUntil, keypairSigner(k)); }));
    if (signed.length !== 3) throw new Error("not every company signed");
    return { companies, built, call: prepared, signed };
  } catch (e) { if (e instanceof ChainError && e.kind === "unconfirmed") throw new Stopped("no-answer", e); throw e; }
}
