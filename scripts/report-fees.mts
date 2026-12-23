// Reads what private settlements were really charged on Stellar Testnet, and why the first one cost far more.
//   pnpm exec tsx scripts/report-fees.mts                    reads every settlement in evidence/private-round/fees.json again and fails if a number differs
//   pnpm exec tsx scripts/report-fees.mts --save <hash>...   adds settlements to that file
import { readFileSync, writeFileSync } from "node:fs";
import { rpc, xdr } from "@stellar/stellar-sdk";

const file = new URL("../evidence/private-round/fees.json", import.meta.url); const saved: any[] = JSON.parse(readFileSync(file, "utf8")).settlements;
const HASHES = [...new Set([...saved.map((r) => r.hash as string), ...process.argv.slice(2).filter((a) => /^[0-9a-f]{64}$/.test(a))])];
const server = new rpc.Server("https://soroban-testnet.stellar.org");
const find = (o: any, key: string): any => { if (!o || typeof o !== "object" || o instanceof Uint8Array) return undefined; if (key in o) return o[key]; for (const v of Object.values(o)) { const r = find(v, key); if (r !== undefined) return r; } return undefined; };
const xlm = (stroops: unknown) => (Number(stroops) / 1e7).toFixed(7);
const rows = await Promise.all(HASHES.map(async (hash) => {
  const t: any = await (server as any)._getTransaction(hash); const old = saved.find((r) => r.hash === hash);
  // Stellar RPC keeps transactions for about a week. Horizon keeps them longer, but without the storage rent, so then only the ledger, the total and the instructions are compared.
  if (t.status === "NOT_FOUND" && old) {
    const r = await fetch(`https://horizon-testnet.stellar.org/transactions/${hash}`); if (r.status === 404) return { ...old, check: "no longer on Testnet" };
    if (!r.ok) throw new Error(`${hash}: Horizon answered ${r.status}`);
    const h: any = await r.json(); const same = h.successful && h.ledger === old.ledger && xlm(h.fee_charged) === old.charged_xlm && Number(find(xdr.TransactionEnvelope.fromXDR(h.envelope_xdr, "base64"), "instructions")) === old.instructions;
    return { ...old, check: same ? "same total" : "DIFFERENT" };
  }
  if (t.status !== "SUCCESS") throw new Error(`${hash}: ${t.status}`);
  const [env, res, meta] = [xdr.TransactionEnvelope.fromXDR(t.envelopeXdr, "base64"), xdr.TransactionResult.fromXDR(t.resultXdr, "base64"), xdr.TransactionMeta.fromXDR(t.resultMetaXdr, "base64")];
  const charged = BigInt(find(res, "feeCharged")), rent = BigInt(find(meta, "rentFeeCharged"));
  const row = { hash, ledger: t.ledger, charged_xlm: xlm(charged), storage_rent_xlm: xlm(rent), everything_else_xlm: xlm(charged - rent), instructions: Number(find(env, "instructions")) };
  return { ...row, check: !old ? "new" : JSON.stringify(row) === JSON.stringify(old) ? "same" : "DIFFERENT" };
}));
console.table(rows.map(({ hash, ...r }) => ({ tx: hash.slice(0, 8), ...r })));
if (process.argv.includes("--save")) writeFileSync(file, JSON.stringify({ source: "getTransaction on https://soroban-testnet.stellar.org", settlements: rows.map(({ check, ...r }) => r) }, null, 2) + "\n");
if (rows.some((r) => r.check === "DIFFERENT")) { console.error("FAIL: the chain does not match evidence/private-round/fees.json"); process.exit(1); }
const gone = rows.filter((r) => r.check === "no longer on Testnet").length;
if (gone === rows.length) { console.error("NOTHING CHECKED: Testnet no longer has any of these transactions, so this is not a pass"); process.exit(1); }
console.log(`OK: ${rows.length - gone} of ${rows.length} match the chain${gone ? `; ${gone} no longer on Testnet` : ""}`);
