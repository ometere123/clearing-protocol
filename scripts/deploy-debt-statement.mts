// Deploys the debt statement contract beside the existing private contracts, from a throwaway key that keeps no power over it.
// It changes none of them: the gate is only its constructor argument. Build first: scripts/check-contract-hashes.sh private
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { Address, Keypair } from "@stellar/stellar-sdk";
import { Chain } from "../apps/web/features/private-round/lib/chain.ts";
const root = new URL("..", import.meta.url).pathname; const read = (path: string) => JSON.parse(readFileSync(root + path, "utf8")); const write = (path: string, value: unknown) => writeFileSync(root + path, `${JSON.stringify(value, null, 2)}\n`);
const RECORD = "deployments/private-round-testnet.json", SITE = "apps/web/features/private-round/deployment.json";
const record = read(RECORD); if (record.statement) throw new Error(`already deployed: ${record.statement.contract_id}`);
const code = readFileSync(`${process.env.CARGO_TARGET_DIR ?? `${root}contracts/target`}/wasm32v1-none/release/clearing_debt_statement.wasm`);
const chain = new Chain(); const deployer = Keypair.random(); await chain.fund(deployer.publicKey());
const r = await chain.deploy(deployer, code, [Address.fromString(record.gate.contract_id).toScVal()]);
if (r.wasmHash !== createHash("sha256").update(code).digest("hex")) throw new Error("hash differs");
const [gate, inventory] = await chain.read(r.contractId, "config"); if (gate !== record.gate.contract_id || inventory !== record.inventory.contract_id) throw new Error("it points at other contracts");
write(RECORD, { ...record, statement: { contract_id: r.contractId, wasm_sha256: r.wasmHash, wasm_bytes: code.length, deployed_at: new Date().toISOString(), upload_tx: r.uploadTx, create_tx: r.createTx } });
const { inventory: i, gate: g, verifier: v, ...rest } = read(SITE); write(SITE, { inventory: i, gate: g, verifier: v, statement: r.contractId, ...rest });
console.log("statement", r.contractId);
