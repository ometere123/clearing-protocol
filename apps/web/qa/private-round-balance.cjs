// The no-wallet demo must not publish the balance a party declares. Two rounds run that differ only in those balances. Every request
// body and every transaction, with what the ledger recorded, is searched for the numbers and for simple values made from them, and the
// plain numbers and calls in the two rounds must be the same.
const { createHash } = require("node:crypto"); const { rpc, Address, Contract, TransactionBuilder, Account, scValToNative } = require("@stellar/stellar-sdk"); const { chromium, BASE, say, check, LONG, title, press, settledOrError } = require("./private-round-lib.cjs");
const RUNS = [[987_654n, 876_543n, 765_432n], [54_321n, 65_432n, 76_543n]]; const MINT = 1_000_000n; const UNIT = 10_000_000n; const TOKEN = require("../features/private-round/deployment.json").testToken;
const be = (n, size) => { const b = Buffer.alloc(size); for (let i = size - 1, x = n; i >= 0; i--, x >>= 8n) b[i] = Number(x & 255n); return b; };
/** The number as text, and as big- or little-endian bytes, both as whole tokens and in the token's smallest unit. */
const forms = (n) => [n, n * UNIT].flatMap((x) => { const wide = be(x, x < 1n << 32n ? 4 : 8); return [Buffer.from(String(x)), wide, Buffer.from(wide).reverse()]; });
/** Also what someone could derive from it: what is spendable above each reserve, a rounded value, and an unsalted hash. */
const derived = (n, reserve) => [...new Set([n, n - reserve, n - (n % 1000n)])].flatMap(forms).concat([n, n * UNIT].flatMap((x) => [String(x), be(x, 8), be(x, 16), be(x, 32)]).map((x) => createHash("sha256").update(x).digest()));
const holds = (blob, n) => forms(n).some((f) => blob.includes(f));
const RESERVE = 5_000n;
/** The text of a request body plus every base64 value in it, decoded. Simulations carry their numbers only as base64. */
const decode = (body) => Buffer.concat([Buffer.from(body), ...(body.match(/[A-Za-z0-9+/]{16,}={0,2}/g) ?? []).map((x) => Buffer.from(x, "base64"))]);
const plain = (v) => typeof v === "bigint" || typeof v === "number" ? [String(v)] : v instanceof Uint8Array ? [`bytes(${v.length})`] : Array.isArray(v) ? v.flatMap(plain) : v && typeof v === "object" ? Object.values(v).flatMap(plain) : [];
async function round(browser, declared, tag) {
  const page = await (await browser.newContext()).newPage(); const bodies = []; page.on("request", (r) => { if (r.postData()) bodies.push(r.postData()); });
  await page.goto(`${BASE}/private`); await press(page, "Start a test round"); await settledOrError(page, title(page, "Enter the debts")); await press(page, "Enter the debts"); await settledOrError(page, title(page, "Accept the debts"));
  await press(page, "Accept all 3"); await settledOrError(page, title(page, "Set limits")); const fields = page.getByLabel("Balance you declare"); const keep = page.getByLabel("Keep at least");
  for (let i = 0; i < 3; i++) { await fields.nth(i).fill(String(declared[i])); await keep.nth(i).fill(String(RESERVE)); }
  await press(page, "Set limits"); await settledOrError(page, title(page, "Make the proof")); await press(page, "Make the proof"); await settledOrError(page, title(page, "Approve the settlement"));
  for (const p of ["Alpha", "Bravo", "Charlie"]) { await press(page, `Approve as ${p}`); await settledOrError(page, page.locator(".pr-list li", { hasText: new RegExp(`^${p}`) }).getByText("Approved").waitFor(LONG)); }
  for (const [name, id] of [["Change a payment", "payment"], ["Use a bad proof", "proof"], ["Leave out a signature", "signature"]]) { await press(page, `Try ${name}`); await settledOrError(page, page.locator(`[data-attack=${id}]`).waitFor(LONG)); }
  await press(page, "Settle on Testnet"); await settledOrError(page, title(page, "Settled")); const link = await page.getByRole("link", { name: "See the transaction" }).getAttribute("href", LONG); say(`${tag}: SETTLED ${link}`);
  await press(page, "Try Settle it again"); await settledOrError(page, page.locator("[data-attack=replay]").waitFor(LONG));

  const server = new rpc.Server("https://soroban-testnet.stellar.org"); const net = "Test SDF Network ; September 2015";
  const sent = bodies.filter((b) => b.includes('"sendTransaction"')).map((b) => JSON.parse(b).params.transaction); check(sent.length >= 15, `${tag}: the page sent ${sent.length} transactions and all of them are searched`);
  const recorded = await Promise.all(sent.map(async (t) => { const id = Buffer.from(TransactionBuilder.fromXDR(t, net).hash()).toString("hex"); let r = await server._getTransaction(id); for (let i = 0; i < 30 && r.status === "NOT_FOUND"; i++) { await page.waitForTimeout(1000); r = await server._getTransaction(id); } if (r.status !== "SUCCESS") throw new Error(`a transaction was ${r.status}`);
    return Buffer.concat([t, r.envelopeXdr, r.resultMetaXdr, r.resultXdr, ...(r.diagnosticEventsXdr ?? []), ...(r.events?.contractEventsXdr ?? []).flat(), ...(r.events?.transactionEventsXdr ?? [])].map((x) => Buffer.from(x, "base64"))); }));
  const blobs = [...recorded, ...bodies.map(decode)];
  for (const [i, n] of declared.entries()) { const all = derived(n, RESERVE); check(!blobs.some((b) => all.some((f) => b.includes(f))), `${tag}: party ${"ABC"[i]}'s declared balance, or a simple value made from it, is in no request, transaction, result or event`); }
  check(recorded.filter((b) => holds(b, MINT)).length >= 3 && bodies.some((b) => !b.includes(String(MINT * UNIT)) && holds(decode(b), MINT)), `${tag}: the search works: it finds the fixed mint in the ledger and inside encoded requests`);
  const parties = await page.evaluate(() => JSON.parse(localStorage.getItem(`clearing.private-round.${localStorage.getItem("clearing.private-round.last")}`)).remaining.parties);
  const held = await Promise.all(parties.map(async (p) => { const sim = await server.simulateTransaction(new TransactionBuilder(new Account("GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF", "0"), { fee: "100", networkPassphrase: net }).addOperation(new Contract(TOKEN).call("balance", Address.fromString(p).toScVal())).setTimeout(30).build()); return scValToNative(sim.result.retval); }));
  check(held.map((h) => (h - MINT * UNIT) / UNIT).join() === "-20,10,10", `${tag}: each party holds the fixed amount plus or minus the public payments`);
  // The expiry ledger is the only plain number that may differ: it follows the clock.
  const calls = sent.map((t) => { const c = TransactionBuilder.fromXDR(t, net).operations[0].func.invokeContract; const name = c.functionName.toString(); return `${name}(${c.args.map(scValToNative).flatMap(plain).map((x) => (/^\d{7}$/.test(x) && x !== String(MINT) ? "ledger" : x)).join()})`; }).sort();
  return calls;
}
(async () => {
  const browser = await chromium.launch(); const [one, two] = await Promise.all(RUNS.map((r, i) => round(browser, r, `round ${i + 1}`))); await browser.close();
  check(one.length >= 15 && JSON.stringify(one) === JSON.stringify(two), "rounds that differ only in the declared balances make the same calls with the same plain numbers"); say("PASS");
})().catch((e) => { console.error(e.message ?? JSON.stringify(e)); process.exit(1); });
