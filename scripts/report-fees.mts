// Reads what private settlements were really charged on Stellar Testnet, and why the first one cost far more.
//   pnpm exec tsx scripts/report-fees.mts [--save]     --save rewrites evidence/private-round/fees.json
import { writeFileSync } from "node:fs";
import { rpc, xdr } from "@stellar/stellar-sdk";

const HASHES = ["fb0e569a2882a9cdc2ea3047a5262e7245aa8ab2a6c7406a764b18892bd6cb3a", ...process.argv.slice(2).filter((a) => /^[0-9a-f]{64}$/.test(a))];
const server = new rpc.Server("https://soroban-testnet.stellar.org");
const find = (o: any, key: string): any => { if (!o || typeof o !== "object" || o instanceof Uint8Array) return undefined; if (key in o) return o[key]; for (const v of Object.values(o)) { const r = find(v, key); if (r !== undefined) return r; } return undefined; };
const xlm = (stroops: unknown) => (Number(stroops) / 1e7).toFixed(7);
const rows = await Promise.all(HASHES.map(async (hash) => {
  const t: any = await (server as any)._getTransaction(hash); if (t.status !== "SUCCESS") throw new Error(`${hash}: ${t.status}`);
  const [env, res, meta] = [xdr.TransactionEnvelope.fromXDR(t.envelopeXdr, "base64"), xdr.TransactionResult.fromXDR(t.resultXdr, "base64"), xdr.TransactionMeta.fromXDR(t.resultMetaXdr, "base64")];
  const charged = BigInt(find(res, "feeCharged")), rent = BigInt(find(meta, "rentFeeCharged"));
  return { hash, ledger: t.ledger, charged_xlm: xlm(charged), storage_rent_xlm: xlm(rent), everything_else_xlm: xlm(charged - rent), instructions: Number(find(env, "instructions")) };
}));
console.table(rows.map(({ hash, ...r }) => ({ tx: hash.slice(0, 8), ...r })));
if (process.argv.includes("--save")) writeFileSync(new URL("../evidence/private-round/fees.json", import.meta.url), JSON.stringify({ source: "getTransaction on https://soroban-testnet.stellar.org", settlements: rows }, null, 2) + "\n");
