// The button on /demo: it settles the 240 example on Stellar Testnet for real, and the result is read back from Stellar, not from the page.
// Also: what the page says when nobody sells Testnet USDC, and when Testnet does not answer. RUNS=5 repeats the real run and prints how long each took.
const { rpc, scValToNative, Address, TransactionBuilder } = require("@stellar/stellar-sdk");
let chromium; try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require("@playwright/test")); }
const BASE = process.env.BASE || "http://localhost:3100"; const OUT = process.env.OUT; const live = require("../../../deployments/testnet-usdc.json"); const NET = "Test SDF Network ; September 2015"; const UNIT = 10_000_000n;
const check = (ok, what) => { if (!ok) throw new Error(`CHECK FAILED: ${what}`); console.log(`ok  ${what}`); };
const button = (p) => p.getByRole("button", { name: "Settle this example on Testnet" }); const card = (p) => p.locator("section[aria-labelledby=settle-example]");
const finished = (p) => p.locator("a[href='/proof/latest']", { hasText: "See a finished settlement" });

async function real(browser, n) {
  const page = await (await browser.newContext({ viewport: { width: n % 2 ? 390 : 1280, height: 844 } })).newPage(); const api = [], errors = []; page.on("request", (r) => { if (/\/v1\//.test(r.url()) && r.method() !== "GET") api.push(r.url()); }); page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${BASE}/demo`); const t0 = Date.now(); await button(page).click(); check(await page.getByRole("button", { name: "Settling on Testnet…" }).isDisabled(), "a second click cannot start a second run");
  await card(page).getByText("Buy Testnet USDC with test XLM now").waitFor({ timeout: 60_000 }); if (OUT) await page.screenshot({ path: `${OUT}/settle-example-${n}-busy.png` });
  await Promise.race([card(page).getByText("Settled on Stellar Testnet.").waitFor({ timeout: 260_000 }), finished(page).waitFor({ timeout: 260_000 })]); const seconds = Math.round((Date.now() - t0) / 1000); const text = (await card(page).innerText()).replace(/\s+/g, " ");
  if (OUT) await page.screenshot({ path: `${OUT}/settle-example-${n}.png` }); if (!text.includes("Settled on")) { console.log(`run ${n}: DID NOT SETTLE after ${seconds} s: ${text.slice(-160)}`); return false; }
  check(text.includes("240 owed, 210 cleared, 30 still open. Alpha paid Bravo 10 USDC, and Alpha paid Charlie 10 USDC"), "the page shows 240 owed, 210 cleared, 30 open and two payments of 10");
  const hash = (await page.getByRole("link", { name: "See the transaction" }).getAttribute("href")).split("/").pop(); const server = new rpc.Server("https://soroban-testnet.stellar.org"); let r = await server._getTransaction(hash); for (let i = 0; i < 30 && r.status === "NOT_FOUND"; i++) { await page.waitForTimeout(1000); r = await server._getTransaction(hash); } check(r.status === "SUCCESS", "Stellar says that this transaction succeeded");
  const op = TransactionBuilder.fromXDR(r.envelopeXdr, NET).operations[0]; const call = op.func.invokeContract; check(Address.fromScAddress(call.contractAddress).toString() === live.contract_id && call.functionName.toString() === "settle", "it calls settle on the Standard contract that was already deployed");
  const signers = new Set(op.auth.map((a) => Address.fromScAddress(a.credentials.value.address).toString())); check(signers.size === 3, "three companies signed it");
  const events = (await server.getEvents({ startLedger: r.ledger, endLedger: r.ledger + 1, filters: [{ type: "contract", contractIds: [live.contract_id, live.settlement_token_contract] }], limit: 1000 })).events.filter((e) => e.txHash === hash).map((e) => ({ from: String(e.contractId), topics: e.topic.map(scValToNative), data: scValToNative(e.value) }));
  const paid = events.filter((e) => e.from === live.settlement_token_contract && e.topics[0] === "transfer"); check(paid.length === 2 && paid.every((e) => BigInt(e.data.amount ?? e.data) === 10n * UNIT && signers.has(e.topics[1]) && signers.has(e.topics[2])) && new Set(paid.map((e) => e.topics[1])).size === 1, "Circle's Testnet USDC moved twice, 10 each, from one company to the other two");
  check(events.filter((e) => e.topics[0] === "discharged").map((e) => e.data.amount / UNIT).sort().join() === "60,70,80", "the contract cleared 80, 70 and 60");
  check(!api.length && !errors.length, `nothing was sent to Clearing's own API, and the page had no error ${api.concat(errors)}`); check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "no sideways scroll");
  console.log(`run ${n}: SETTLED in ${seconds} s https://stellar.expert/explorer/testnet/tx/${hash}`); await page.context().close(); return true;
}
/** Stellar refuses only the purchase: the page's own transaction is held back here, and its result is told as failed. */
async function noUsdc(browser) {
  const page = await browser.newPage(); let held, sample; await page.route("https://soroban-testnet.stellar.org/**", async (route) => {
    const q = route.request().postDataJSON(); const answer = (result) => route.fulfill({ json: { jsonrpc: "2.0", id: q.id, result } });
    if (q.method === "sendTransaction") { const tx = TransactionBuilder.fromXDR(q.params.transaction, NET); if (tx.operations.some((o) => o.type === "pathPaymentStrictReceive")) { held = Buffer.from(tx.hash()).toString("hex"); return answer({ status: "PENDING", hash: held, latestLedger: 1, latestLedgerCloseTime: "1" }); } }
    if (q.method === "getTransaction" && q.params.hash === held) return answer(sample ? { ...sample, status: "FAILED", txHash: held } : { status: "NOT_FOUND", latestLedger: 99_999_999, latestLedgerCloseTime: "1", oldestLedger: 1, oldestLedgerCloseTime: "1" });
    const r = await route.fetch(); const j = await r.json(); if (q.method === "getTransaction" && j.result?.status === "SUCCESS") sample = j.result; return route.fulfill({ response: r, json: j }); });
  await page.goto(`${BASE}/demo`); await button(page).click(); await card(page).getByText("Nobody sells enough Testnet USDC right now, so nothing was settled.").waitFor({ timeout: 120_000 }); check(held && await finished(page).count() === 1 && await button(page).isEnabled(), "no USDC to buy: one line says so, links to a finished settlement, and the button works again");
  await page.unrouteAll({ behavior: "wait" }); await page.close(); // a reply that is still being read must finish first
}
async function noAnswer(browser) {
  const page = await browser.newPage(); await page.route(/stellar\.org/, (r) => r.abort()); await page.goto(`${BASE}/demo`); await button(page).click();
  await card(page).getByText("Stellar Testnet did not answer in time, so nothing was settled.").waitFor({ timeout: 120_000 }); check(await finished(page).count() === 1, "Testnet down: one line says so and links to a finished settlement"); await page.close();
}
(async () => {
  const browser = await chromium.launch(); const runs = Number(process.env.RUNS || 1); let good = 0;
  await Promise.all([(async () => { for (let n = 1; n <= runs; n++) if (await real(browser, n)) good++; })(), noUsdc(browser), noAnswer(browser)]);
  await browser.close(); check(good === runs, `${good} of ${runs} real runs settled`); console.log("PASS");
})().catch((e) => { console.error(e.message); process.exit(1); });
