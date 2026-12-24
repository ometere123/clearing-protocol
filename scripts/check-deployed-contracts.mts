// Reads the code hash of every deployed contract from Stellar Testnet and compares it with the records in deployments/.
// scripts/check-contract-hashes.sh shows that this source builds to the same hashes.
import { readFileSync } from "node:fs";
import { Contract, rpc, xdr } from "@stellar/stellar-sdk";
import { whileBusy } from "../apps/web/features/private-round/lib/chain.ts";

const record = (name: string) => JSON.parse(readFileSync(new URL(`../deployments/${name}.json`, import.meta.url), "utf8"));
const usdc = record("testnet-usdc"), clrusd = record("testnet"), priv = record("private-round-testnet");
const contracts: [string, string, string][] = [["clearing (Circle USDC)", usdc.contract_id, usdc.wasm_sha256], ["clearing (CLRUSD)", clrusd.contract_id, clrusd.wasm_sha256],
  ...["verifier", "inventory", "gate", "test_token", "statement"].map((n): [string, string, string] => [n, priv[n].contract_id, priv[n].wasm_sha256])];
const server = new rpc.Server("https://soroban-testnet.stellar.org");
async function onChain(id: string): Promise<string> {
  const { entries } = await whileBusy(() => server.getLedgerEntries(new Contract(id).getFootprint()));
  // The instance entry holds the contract's executable: tag 0 (WASM) followed by the 32-byte code hash.
  const instance = (entries[0]?.val as any)?.contractData?.val?.instance as xdr.ScContractInstance | undefined;
  const hash = (instance?.executable as any)?.wasmHash; if (!hash) throw new Error(`${id} has no code on Testnet`);
  return Buffer.from(hash.value ?? hash).toString("hex");
}
let failed = false;
for (const [i, found] of (await Promise.allSettled(contracts.map(([, id]) => onChain(id)))).entries()) {
  const [name, id, wanted] = contracts[i]!; const ok = found.status === "fulfilled" && /^[0-9a-f]{64}$/.test(wanted) && found.value === wanted;
  console.log(`${ok ? "MATCH" : "DIFFERENT"} ${name} ${id} ${found.status === "fulfilled" ? found.value : found.reason}`); failed ||= !ok;
}
process.exit(failed ? 1 : 0);
