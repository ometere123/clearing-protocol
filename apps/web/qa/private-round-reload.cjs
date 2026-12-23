// A person who reloads while the demo is still being created must still be able to finish the round.
const { chromium, BASE, say, check, LONG, title, button, press, settledOrError } = require("./private-round-lib.cjs");
(async () => {
  const browser = await chromium.launch(); const page = await (await browser.newContext()).newPage(); await page.goto(`${BASE}/private`); await press(page, "Start with throwaway keys");
  await page.waitForURL(/round=/, LONG); await page.reload(); say("reloaded as soon as the round had an address"); await page.getByText(/Party A/).first().waitFor(LONG);
  for (const p of ["A", "B", "C"]) { const join = button(page, `Join as party ${p}`); await page.waitForTimeout(500); if (await join.count()) await join.click(LONG).catch(() => {}); }
  await settledOrError(page, title(page, "Enter the debts")); await press(page, "Enter the debts"); await settledOrError(page, title(page, "Accept the debts")); await press(page, "Accept all 3"); await settledOrError(page, title(page, "Set limits")); await press(page, "Set limits");
  await settledOrError(page, title(page, "Make the proof")); await press(page, "Make the proof"); await settledOrError(page, title(page, "Approve the settlement"));
  for (const p of ["A", "B", "C"]) { await press(page, `Approve as ${p}`); await settledOrError(page, page.locator(".pr-list li", { hasText: `Party ${p}` }).getByText("Approved").waitFor(LONG)); }
  await press(page, "Settle on Testnet"); await settledOrError(page, title(page, "Settled")); check(true, "an interrupted demo round still settles"); await browser.close(); say("PASS");
})().catch((e) => { console.error(e.message); process.exit(1); });
