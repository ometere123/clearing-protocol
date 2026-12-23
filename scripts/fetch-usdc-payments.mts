// Collects public Circle USDC payments between known institutions on Stellar Mainnet. Read-only: it only sends GET requests.
//   pnpm exec tsx scripts/fetch-usdc-payments.mts 2026-12-16 7      first UTC day, number of days
// Method, first published by SetOff (docs/mainnet-day.md in SetOff-Org/setoff-engine): take every account that stellar.expert's public
// directory tags as an exchange, anchor, custodian or wallet, group accounts by organisation, and keep successful USDC payments
// between two different organisations. This is a separate implementation that covers several days.
import { mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";

const [first, count] = [process.argv[2] ?? "", Number(process.argv[3] ?? 7)]; if (!/^\d{4}-\d{2}-\d{2}$/.test(first) || !(count >= 1 && count <= 31)) throw new Error("Usage: fetch-usdc-payments.mts <first UTC day> <days>");
const start = Date.parse(`${first}T00:00:00Z`), end = start + count * 86_400_000; if (end > Date.now()) throw new Error("The last day is not over yet.");
const HORIZON = "https://horizon.stellar.org"; const ISSUER = "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN"; const MAX_PAGES = 600; // 120,000 operations per account and slice
let requests = 0;
async function get(url: string): Promise<any> {
  for (let i = 0; ; i++) {
    requests++; const r = await fetch(url, { signal: AbortSignal.timeout(60_000) }).catch(() => null);
    if (r?.ok) return r.json(); if (r?.status === 404) return null; if (i >= 6) throw new Error(`${url}: ${r?.status ?? "no answer"}`);
    await new Promise((f) => setTimeout(f, r?.status === 429 ? Math.min(Number(r.headers.get("retry-after") ?? 30), 120) * 1000 : 1000 * 2 ** i));
  }
}
/** The last ledger that closed before a moment, by bisection. */
async function ledgerBefore(ms: number): Promise<number> {
  let hi = (await get(`${HORIZON}/ledgers?order=desc&limit=1`))._embedded.records[0].sequence as number, lo = hi - Math.ceil((Date.now() - ms) / 4000) - 20_000;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (Date.parse((await get(`${HORIZON}/ledgers/${mid}`)).closed_at) < ms) lo = mid; else hi = mid; }
  return lo;
}
const who = new Map<string, string>(); // account -> organisation. Smart contract addresses (C...) have no payments list, so they are left out
for (const tag of ["exchange", "anchor", "custodian", "wallet"]) for (let cursor = ""; ; ) {
  const page = (await get(`https://api.stellar.expert/explorer/directory?limit=200&tag[]=${tag}${cursor && `&cursor=${cursor}`}`))._embedded.records as any[];
  for (const x of page) if (x.address.startsWith("G") && !x.tags?.some((t: string) => /malicious|unsafe/.test(t))) who.set(x.address, (x.domain || x.name).toLowerCase());
  if (page.length < 200) break; cursor = page.at(-1).paging_token ?? page.at(-1).address;
}
console.error(`${who.size} accounts, ${new Set(who.values()).size} organisations`);
const [from, to] = await Promise.all([ledgerBefore(start), ledgerBefore(end)]); const cursor = ((BigInt(from) + 1n) << 32n) - 1n; const last = (BigInt(to) + 1n) << 32n;
const rows = new Map<string, { id: string; time: string; debtor: string; creditor: string; amount: string }>(); const cut: string[] = [];
const isUsdc = (o: any, p = "") => o[`${p}asset_code`] === "USDC" && o[`${p}asset_issuer`] === ISSUER; const stroops = (s: string) => { const [a, b = ""] = s.split("."); return String(BigInt(a!) * 10_000_000n + BigInt(b.padEnd(7, "0"))); };
/** Reads one account's payments between two cursors. A busy account is split into slices of time that are read side by side. */
async function read(account: string, from: bigint, until: bigint, slice = false): Promise<void> {
  let at = from;
  for (let page = 0; ; page++) {
    if (!slice && page === 40) { const step = (until - at) / 8n + 1n; await Promise.all(Array.from({ length: 8 }, (_, i) => read(account, at + step * BigInt(i), at + step * BigInt(i + 1) < until ? at + step * BigInt(i + 1) : until, true))); return; }
    if (page === MAX_PAGES) { cut.push(account); return; }
    const records = (await get(`${HORIZON}/accounts/${account}/payments?order=asc&limit=200&cursor=${at}`))?._embedded.records as any[] | undefined; if (!records?.length) return;
    for (const o of records) {
      if (BigInt(o.id) >= last || !o.transaction_successful || !o.from || !o.to) continue;
      if (!(o.type === "payment" ? isUsdc(o) : /^path_payment/.test(o.type) && isUsdc(o) && isUsdc(o, "source_"))) continue;
      const a = who.get(o.from), b = who.get(o.to); if (a && b && a !== b) rows.set(o.id, { id: o.id, time: o.created_at, debtor: a, creditor: b, amount: stroops(o.amount) });
    }
    at = BigInt(records.at(-1).paging_token); if (records.length < 200 || at >= until) return;
  }
}
const queue = [...who.keys()]; let done = 0;
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let account = queue.shift(); account; account = queue.shift()) { await read(account, cursor, last); if (++done % 50 === 0) console.error(`${done} accounts read, ${rows.size} payments, ${requests} requests`); }
}));
// A payment is seen from both ends, so it can only be missed when both ends were cut short.
const cutAccounts = [...new Set(cut)], cutOrganisations = [...new Set(cut.map((a) => who.get(a)!))]; if (cutOrganisations.length > 1) throw new Error(`Payments between these may be missing, so the sample is not usable: ${cutOrganisations.join(", ")}. Raise MAX_PAGES.`);
const sorted = [...rows.values()].sort((a, b) => (BigInt(a.id) < BigInt(b.id) ? -1 : 1)); const csv = `id,time,debtor,creditor,amount_stroops\n${sorted.map((r) => `${r.id},${r.time},${r.debtor},${r.creditor},${r.amount}`).join("\n")}\n`;
if (sorted.some((r) => /[,"\n]/.test(r.debtor + r.creditor))) throw new Error("an organisation name does not fit in plain CSV");
const dir = new URL("../benchmarks/usdc-flow/", import.meta.url); mkdirSync(dir, { recursive: true }); writeFileSync(new URL("payments.csv", dir), csv);
writeFileSync(new URL("source.json", dir), `${JSON.stringify({ what: "Public Circle USDC payments between labelled institutions on Stellar Mainnet. These are payments, not confirmed debts.", first_day: first, days: count, fetched_at: new Date().toISOString(), sources: [HORIZON, "https://api.stellar.expert/explorer/directory"], ledgers: [from + 1, to], accounts: who.size, organisations: new Set(who.values()).size, payments: sorted.length, sha256: createHash("sha256").update(csv).digest("hex"), accounts_read_only_in_part: cutAccounts.map((a) => ({ account: a, organisation: who.get(a) })), note: cutAccounts.length ? "Its payments are still complete, because each was also read from the other end." : "Every account was read completely." }, null, 2)}\n`);
console.error(`done: ${sorted.length} payments, ${requests} requests, ${cutAccounts.length} accounts read in part`);
