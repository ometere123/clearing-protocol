// The no-wallet demo must not publish the balance a party declares. Declares three unusual balances, settles, then
// searches every transaction this page sent, and what the ledger recorded for it, for those numbers in any plain form.
const { rpc, Address, Contract, TransactionBuilder, Account, scValToNative } = require("@stellar/stellar-sdk"); const { chromium, BASE, say, check, LONG, title, press, settledOrError } = require("./private-round-lib.cjs");
const declared = [987_654n, 876_543n, 765_432n]; const MINT = 1_000_000n; const UNIT = 10_000_000n; const TOKEN = require("../features/private-round/deployment.json").testToken;
const be = (n, size) => { const b = Buffer.alloc(size); for (let i = size - 1, x = n; i >= 0; i--, x >>= 8n) b[i] = Number(x & 255n); return b; };
/** The number as text, and as big- or little-endian bytes, both as whole tokens and in the token's smallest unit. */
const forms = (n) => [n, n * UNIT].flatMap((x) => { const wide = be(x, x < 1n << 32n ? 4 : 8); return [Buffer.from(String(x)), wide, Buffer.from(wide).reverse()]; });
const holds = (blob, n) => forms(n).some((f) => blob.includes(f));
(async () => {
  const browser = await chromium.launch(); const page = await (await browser.newContext()).newPage(); const bodies = []; page.on("request", (r) => { if (r.postData()) bodies.push(r.postData()); });
  await page.goto(`${BASE}/private`); await press(page, "Start with throwaway keys"); await settledOrError(page, title(page, "Enter the debts")); await press(page, "Enter the debts"); await settledOrError(page, title(page, "Accept the debts"));
  await press(page, "Accept all 3"); await settledOrError(page, title(page, "Set limits")); const fields = page.getByLabel("Balance you declare");
  for (let i = 0; i < 3; i++) await fields.nth(i).fill(String(declared[i]));
  await press(page, "Set limits"); await settledOrError(page, title(page, "Make the proof")); await press(page, "Make the proof"); await settledOrError(page, title(page, "Approve the settlement"));
  for (const p of ["A", "B", "C"]) { await press(page, `Approve as ${p}`); await settledOrError(page, page.locator(".pr-list li", { hasText: `Party ${p}` }).getByText("Approved").waitFor(LONG)); }
  await press(page, "Settle on Testnet"); await settledOrError(page, title(page, "Settled")); const link = await page.getByRole("link", { name: "See the transaction" }).getAttribute("href", LONG); say(`SETTLED ${link}`);

  const server = new rpc.Server("https://soroban-testnet.stellar.org"); const net = "Test SDF Network ; September 2015";
  const sent = bodies.filter((b) => b.includes('"sendTransaction"')).map((b) => JSON.parse(b).params.transaction); check(sent.length >= 15, `the page sent ${sent.length} transactions and all of them are searched`);
  const blobs = await Promise.all(sent.map(async (t) => { const r = await server._getTransaction(Buffer.from(TransactionBuilder.fromXDR(t, net).hash()).toString("hex")); if (r.status !== "SUCCESS") throw new Error(`a transaction was ${r.status}`);
    return Buffer.concat([t, r.envelopeXdr, r.resultMetaXdr, r.resultXdr, ...(r.diagnosticEventsXdr ?? []), ...(r.events?.contractEventsXdr ?? []).flat(), ...(r.events?.transactionEventsXdr ?? [])].map((x) => Buffer.from(x, "base64"))); }));
  for (const [i, n] of declared.entries()) check(!blobs.some((b) => holds(b, n)), `party ${"ABC"[i]}'s declared balance is in no transaction, result or event`);
  check(blobs.filter((b) => holds(b, MINT)).length >= 3, "the search works: it finds the fixed mint of 1,000,000 test tokens for all three parties");
  check(!bodies.some((b) => declared.some((n) => b.includes(String(n)) || b.includes(String(n * UNIT)))), "no request from the page contains a declared balance");
  const parties = await page.evaluate(() => JSON.parse(localStorage.getItem(`clearing.private-round.${localStorage.getItem("clearing.private-round.last")}`)).remaining.parties); await browser.close();
  const held = await Promise.all(parties.map(async (p) => { const sim = await server.simulateTransaction(new TransactionBuilder(new Account("GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF", "0"), { fee: "100", networkPassphrase: net }).addOperation(new Contract(TOKEN).call("balance", Address.fromString(p).toScVal())).setTimeout(30).build()); return scValToNative(sim.result.retval); }));
  check(held.map((h) => (h - MINT * UNIT) / UNIT).join() === "-20,10,10", "each party holds the fixed amount plus or minus the public payments"); say("PASS");
})().catch((e) => { console.error(e.message ?? JSON.stringify(e)); process.exit(1); });
