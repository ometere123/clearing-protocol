// Settles one private round in Circle's Testnet USDC, through the contracts that are already deployed. Nothing is deployed.
//   pnpm exec tsx scripts/private-usdc.mts     needs .keys/journey-wallets.json: three Testnet wallets with a USDC trustline; the first holds 20 USDC or more
import { readFileSync, writeFileSync } from "node:fs";
import { Keypair } from "@stellar/stellar-sdk";
import * as snarkjs from "snarkjs";
import * as core from "@clearing-stellar/privacy-core/private-round";
import { Chain, keypairSigner } from "../apps/web/features/private-round/lib/chain.ts";
import { PrivateRound, creditorOf, tokenBalance, type Deployment } from "../apps/web/features/private-round/lib/round.ts";
import { DEMO } from "../apps/web/features/private-round/lib/fixture.ts";

const root = new URL("..", import.meta.url).pathname; const USDC = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA"; const UNIT = 10_000_000n;
const d: Deployment = JSON.parse(readFileSync(`${root}apps/web/features/private-round/deployment.json`, "utf8")); const chain = new Chain(); const artifact = (n: string) => `${root}circuits/artifacts/${n}`;
const check = (ok: boolean, what: string) => { if (!ok) throw new Error(`CHECK FAILED: ${what}`); }; const started = Date.now(); const say = (m: string) => console.log(`${((Date.now() - started) / 1000).toFixed(1).padStart(6)}s  ${m}`);
const people = (JSON.parse(readFileSync(`${root}.keys/journey-wallets.json`, "utf8")) as string[]).map((s) => Keypair.fromSecret(s)); const names = ["A", "B", "C"];
/** What each company confirms: join, propose one debt, accept one debt and set limits are four transactions of its own; then one approval of the settlement. */
const signer = (i: number) => keypairSigner(people[i]!); const sentBy = async (p: Keypair) => BigInt((await chain.server.getAccount(p.publicKey())).sequenceNumber());
const balances = () => Promise.all(people.map((p) => tokenBalance(chain, USDC, p.publicKey())));

const sequence = await Promise.all(people.map(sentBy)); const relay = Keypair.random(); await chain.fund(relay.publicKey()); const before = await balances(); say(`USDC before: ${before.map((b) => Number(b) / 1e7).join(", ")}`); check(before[0]! >= 20n * UNIT, "A holds 20 USDC");
const round = new PrivateRound(chain, d, PrivateRound.newId()); const coordinator = core.createEncryptionKey(); const keys = people.map(() => core.createEncryptionKey());
await round.open(relay, coordinator.public, USDC, people.map((p) => p.publicKey()), (await chain.ledger()) + 17_280); say(`round ${round.roundId}`);
await Promise.all(people.map((p, i) => round.join(p, signer(i), keys[i]!.public))); let v = await round.read(); check(v.token === USDC && v.decimals === 7, "the round is bound to Circle's USDC");
await Promise.all(people.map((p, i) => round.proposeDebt(p, signer(i), v, i, DEMO.owed[i]!))); v = await round.read();
await Promise.all([0, 1, 2].map((slot) => { const c = creditorOf(slot); return round.acceptDebt(people[c]!, signer(c), slot, v.debts[slot]!.commitment); }));
await Promise.all(people.map((p, i) => round.setPolicy(p, signer(i), v, i, DEMO.policies[i]!))); v = await round.read(); say("debts and limits are set, encrypted");
const vk = JSON.parse(readFileSync(artifact("verification_key.json"), "utf8"));
const made = await round.prove(v, coordinator, async (input: any) => { const r = await snarkjs.groth16.fullProve(input, artifact("private_round.wasm"), artifact("proving_key.zkey")); check(await snarkjs.groth16.verify(vk, r.publicSignals, r.proof), "the proof is right"); return r; });
const proposal = await round.propose(relay, v, made); const signed: Record<string, string> = {};
for (const [i, p] of people.entries()) { await round.review(v, proposal, i, keys[i]!, { [i]: DEMO.owed[i]!, [(i + 2) % 3]: DEMO.owed[(i + 2) % 3]! }, DEMO.policies[i]); signed[p.publicKey()] = await round.approve(proposal, signer(i)); }
const done = await round.settle(relay, proposal, signed); const after = await balances(); const moved = after.map((x, i) => (x - before[i]!) / UNIT); say(`SETTLED https://stellar.expert/explorer/testnet/tx/${done.hash}`);
check(moved.join() === "-20,10,10", `A pays 20, B and C receive 10 each (${moved})`); check(made.statement.plan.totalCleared === 210n, "210 cleared");
let again = ""; try { await round.settle(relay, proposal, signed); } catch (e) { again = (e as Error).message; } check(Boolean(again) && (await balances()).join() === after.join(), "settling again is refused");
const own = (await Promise.all(people.map(sentBy))).map((n, i) => Number(n - sequence[i]!)); const signatures = own.map((n) => n + 1); check(own.every((n) => n === 4), `four transactions each (${own})`);
say(`signatures: ${names.map((n, i) => `${n} ${signatures[i]}`).join(", ")}`);
writeFileSync(`${root}evidence/private-round/usdc.json`, JSON.stringify({ ran_at: new Date().toISOString(), what: "One private round in Circle's Testnet USDC, through the deployed contracts. Test keys, not wallet extensions. The example's amounts are published here on purpose.", token: USDC, contracts: d, round: round.roundId, transaction: done.hash, ledger: done.ledger, owed: 240, cleared: 210, usdc_moved: { A: -20, B: 10, C: 10 }, signatures_per_company: signatures, second_settlement: again }, null, 1) + "\n");
process.exit(0); // the proof library keeps worker threads open
