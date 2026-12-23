// The largest settlement that always fits, on Stellar Testnet itself: 16 throwaway companies and 27 debts, in Circle's Testnet USDC, through the contract that is already deployed.
// Every debt is registered, accepted, cleared in full, and signed for by its own company. Nothing is deployed.
//   pnpm exec tsx scripts/settle-sixteen.mts [companies] [debts]     writes evidence/testnet/settlement-<companies>x<debts>.json (about 2 minutes)
import { readFileSync, writeFileSync } from "node:fs";
import { Asset, Keypair, Operation } from "@stellar/stellar-sdk";
import { sha256Hex } from "../packages/schema/src/index";
import { Chain, TESTNET, addr, bool, bytes32, i128, obligationId, u32, u64 } from "../packages/stellar/src/index";
import { ROOT, u, type Def, type Deployed } from "./lib/deploy";
import { planFor, settle } from "./lib/scenario";

const [n, m] = [Number(process.argv[2] ?? 16), Number(process.argv[3] ?? 27)]; if (!(n >= 3 && n <= 16 && m >= n && m <= 2 * n)) throw new Error("companies 3 to 16, debts from one to two per company");
const D = JSON.parse(readFileSync(`${ROOT}deployments/testnet-usdc.json`, "utf8")); const chain = new Chain(TESTNET); const usdc = new Asset(D.asset.code, D.asset.issuer); const cid: string = D.contract_id;
const relayer = Keypair.random(), parties = Array.from({ length: n }, () => Keypair.random()); const START = 40; const say = (s: string) => console.log(new Date().toISOString().slice(11, 19), s);
/** The same shape as in benchmarks/settlement-size.json: a circle, then a second one that skips a company. */
const defs: Def[] = Array.from({ length: m }, (_, i) => ({ debtor: i % n, creditor: (i + (i < n ? 1 : 2)) % n, amt: 1 + i, ref: `sixteen-${relayer.publicKey().slice(1, 9)}-${i}` }));
const refs = defs.map((d) => sha256Hex(new TextEncoder().encode(d.ref))); const ids = defs.map((d, i) => obligationId(cid, parties[d.creditor]!.publicKey(), refs[i]!));

const config: any = await chain.read(D.deployer_public_key, cid, "get_config", []); if (config.token !== D.settlement_token_contract || config.max_participants !== 16) throw new Error("this is not the contract in deployments/testnet-usdc.json");
await chain.fund(relayer.publicKey());
// Every company pays for its own transactions, so the companies can work at the same time.
await Promise.all(parties.map(async (k, p) => {
  await chain.fund(k.publicKey()); await chain.classic(k, [Operation.changeTrust({ asset: usdc })]);
  await chain.classic(k, [Operation.pathPaymentStrictReceive({ sendAsset: Asset.native(), sendMax: "400", destination: k.publicKey(), destAsset: usdc, destAmount: String(START) })]);
  for (const [i, d] of defs.entries()) if (d.creditor === p) await chain.invoke(k, cid, "register", [addr(k.publicKey()), addr(parties[d.debtor]!.publicKey()), bytes32(refs[i]!), i128(u(d.amt)), u64(0), bool(true), u32(1), bytes32("00".repeat(32))]);
  await chain.invoke(k, cid, "set_policy", [addr(k.publicKey()), u32(0), i128(u(START)), i128(0n), i128(0n), u32((await chain.latestLedger()) + 50_000)]);
}));
say(`${n} companies hold ${START} Testnet USDC each, have set limits and registered ${m} debts`);
await Promise.all(parties.map(async (k, p) => { for (const [i, d] of defs.entries()) if (d.debtor === p) await chain.invoke(k, cid, "accept", [bytes32(ids[i]!), u32(1)]); })); say("every debt is accepted by the company that owes it");

const d: Deployed = { issuer: relayer, relayer, parties, token: D.settlement_token_contract, contractId: cid, wasmSha256: D.wasm_sha256, deployTx: D.deploy_tx, deployLedger: D.deploy_ledger, ids, assetCode: "USDC" };
const balances = () => Promise.all(parties.map((k) => chain.tokenBalance(d.token, k.publicKey())));
const { built, result } = await planFor(chain, d, ids); const before = await balances();
if (built.plan.participants.length !== n || built.plan.clearings.length !== m) throw new Error(`the plan has ${built.plan.participants.length} companies and ${built.plan.clearings.length} debts`);
const s = await settle(chain, d, built.plan, parties); say(`settled in ledger ${s.ledger}: https://stellar.expert/explorer/testnet/tx/${s.tx.hash}`);

// Read back from the chain: every debt is gone, and every company paid or received exactly its difference.
const after = await balances(); const left = await Promise.all(ids.map(async (id) => String((await chain.read(relayer.publicKey(), cid, "get_obligation", [bytes32(id)]) as any).remaining)));
const owedTo = parties.map((_, p) => defs.reduce((x, e) => x + (e.creditor === p ? u(e.amt) : 0n) - (e.debtor === p ? u(e.amt) : 0n), 0n));
if (left.some((x) => x !== "0")) throw new Error("a debt is still open"); if (after.some((b, p) => b - before[p]! !== owedTo[p])) throw new Error("a balance changed by something else than the difference");
const file = `evidence/testnet/settlement-${n}x${m}.json`; const units = (x: bigint | string) => Number(BigInt(x)) / 1e7;
writeFileSync(ROOT + file, `${JSON.stringify({ what: `One Standard settlement on Stellar Testnet: ${n} throwaway companies, ${m} debts, Circle's Testnet USDC, the contract that was already deployed. Every company signed. Read back after it: every debt is zero, and every balance changed by exactly the difference between what the company was owed and what it owed.`, ran_at: new Date().toISOString(), contract: cid, token: d.token, tx: s.tx.hash, ledger: s.ledger, companies: n, debts: m, signatures: s.resources.authEntries, payments: built.transfers.length, owed_usdc: units(result.D), cash_moved_usdc: units(result.cash_moved), resources: s.resources, participants: parties.map((k, p) => ({ address: k.publicKey(), usdc_before: units(before[p]!), usdc_after: units(after[p]!) })), debts_registered: defs.map((e, i) => ({ id: ids[i], debtor: parties[e.debtor]!.publicKey(), creditor: parties[e.creditor]!.publicKey(), usdc: e.amt, left: left[i] })) }, null, 2)}\n`);
say(`${n} signatures, ${built.transfers.length} payments, ${units(result.D)} USDC owed, ${units(result.cash_moved)} USDC moved, ${s.resources.envelopeBytes} bytes. Written to ${file}`);
