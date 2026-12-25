// A person who reloads while the demo is still being created must still be able to finish the round.
const { chromium, BASE, say, check, LONG, title, button, press, settledOrError } = require("./private-round-lib.cjs");
(async () => {
  const browser = await chromium.launch(); const page = await (await browser.newContext()).newPage(); await page.goto(`${BASE}/private`); await press(page, "Start a test round");
  await page.waitForURL(/round=/, LONG); await page.reload(); say("reloaded as soon as the round had an address"); await page.getByText(/Alpha/).first().waitFor(LONG); await page.getByRole("heading", { level: 2, name: /^(Wait for all three companies|Enter the debts)$/ }).waitFor(LONG); // the round has been read
  for (const p of ["Alpha", "Bravo", "Charlie"]) { const join = button(page, `Join as ${p}`); await page.waitForTimeout(500); if (await join.count()) await join.click(LONG).catch(() => {}); }
  await settledOrError(page, title(page, "Enter the debts")); await press(page, "Enter the debts"); await settledOrError(page, title(page, "Accept the debts")); await press(page, "Accept all 3"); await settledOrError(page, title(page, "Set limits")); await press(page, "Set limits");
  await settledOrError(page, title(page, "Make the proof")); await press(page, "Make the proof"); await settledOrError(page, title(page, "Approve the settlement"));
  for (const p of ["Alpha", "Bravo", "Charlie"]) { await press(page, `Approve as ${p}`); await settledOrError(page, page.locator(".pr-list li", { hasText: new RegExp(`^${p}`) }).getByText("Approved").waitFor(LONG)); }
  const sent = page.waitForResponse((r) => (r.request().postData() ?? "").includes('"sendTransaction"') && r.ok(), { timeout: 90_000 }); await press(page, "Settle on Testnet");
  const page_hash = () => page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith("clearing.private-round.")).map(([, v]) => (v.match(/"sentHash":"([0-9a-f]{64})"/) ?? [])[1]).find(Boolean)); for (let i = 0; i < 900 && !(await page_hash()); i++) await page.waitForTimeout(100);
  await sent; await page.reload(); say("reloaded just after the settlement was sent"); // the network has it, but the page had no answer yet
  await settledOrError(page, title(page, "Settled")); check(true, "an interrupted demo round still settles"); const link = page.getByRole("link", { name: "See the transaction" }); await link.waitFor(LONG); const hash = (await link.getAttribute("href")).match(/[0-9a-f]{64}$/)[0];
  let tx = {}; for (let i = 0; i < 30 && tx.successful === undefined; i++) { if (i) await page.waitForTimeout(1000); tx = await (await fetch(`https://horizon-testnet.stellar.org/transactions/${hash}`)).json(); } // Horizon can learn of it a moment after the page
  check(tx.successful === true, `the page still links its transaction ${hash}`); await browser.close(); say("PASS");
})().catch((e) => { console.error(e.message); process.exit(1); });
