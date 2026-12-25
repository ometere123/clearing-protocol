// Judge path: throwaway keys, no wallet. W=390 for the phone width. SAME=1 enters different debts that give the same public payments.
const fs = require("node:fs"); const { chromium, BASE, out, say, check, LONG, title, button, press, settledOrError, noSidewaysScroll, axe } = require("./private-round-lib.cjs");
const W = Number(process.env.W || 1280); const SAME = process.env.SAME === "1"; const tag = `judge${SAME ? "-other-debts" : ""}-${W}`;
const owed = SAME ? ["75", "500", "45"] : ["100", "80", "60"]; const names = ["Alpha owes Bravo", "Bravo owes Charlie", "Charlie owes Alpha"];
(async () => {
  const browser = await chromium.launch(); const context = await browser.newContext({ viewport: { width: W, height: 900 }, acceptDownloads: true }); const page = await context.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(e.message)); const sent = []; page.on("request", (r) => sent.push(`${r.url()} ${r.postData() || ""}`));
  const shot = async (n) => { await page.screenshot({ path: `${out}/${tag}-${n}.png`, fullPage: true }); await noSidewaysScroll(page, n); };
  await page.goto(`${BASE}/private`); await title(page, "Create a round"); await shot("1-create"); await axe(page, "create");
  await press(page, "Start a test round"); await settledOrError(page, title(page, "Enter the debts")); say("round open, three accounts joined");
  await page.getByLabel(names[0]).fill("1.5"); check(await button(page, "Enter the debts").isDisabled(), "a fraction is refused before anything is sent"); await shot("2-debts");
  for (let i = 0; i < 3; i++) await page.getByLabel(names[i]).fill(owed[i]);
  await axe(page, "debts"); await press(page, "Enter the debts"); await settledOrError(page, title(page, "Accept the debts")); say("debts entered");
  await page.locator(".pr-list b", { hasText: owed[0] }).first().waitFor(LONG); await shot("3-accept");
  if (!SAME && W > 400) { // a rejected debt goes back to the debtor
    await page.getByRole("button", { name: "Reject Bravo owes Charlie" }).click(LONG); await settledOrError(page, title(page, "Enter the debts")); await page.getByText("Charlie rejected the debt “Bravo owes Charlie”").waitFor(LONG); check(true, "a creditor can reject a debt and the debtor can enter it again"); await shot("3b-rejected");
    await page.getByLabel(names[1]).fill(owed[1]); await press(page, "Enter the debt"); await settledOrError(page, title(page, "Accept the debts")); await page.locator(".pr-list b").nth(1).waitFor(LONG);
  }
  const accept = page.getByRole("button", { name: /^Accept/ }); await accept.click(LONG); await settledOrError(page, title(page, "Set limits")); say("debts accepted"); await shot("4-limits"); await axe(page, "limits");
  await press(page, "Set limits"); await settledOrError(page, title(page, "Make the proof")); say("limits set"); await shot("5-prove");
  await press(page, "Make the proof"); await settledOrError(page, title(page, "Approve the settlement")); say("proof made in the browser");
  check(await button(page, "Settle on Testnet").isDisabled(), "cannot settle before everyone has approved");
  for (const p of ["Alpha", "Bravo", "Charlie"]) { await press(page, `Approve as ${p}`); await settledOrError(page, page.locator(".pr-list li", { hasText: new RegExp(`^${p}`) }).getByText("Approved").waitFor(LONG)); }
  await page.locator(".pr-list small", { hasText: "cleared" }).first().waitFor(LONG); await shot("6-approve"); await axe(page, "approve");
  for (const [name, id, expected] of [["Change a payment", "payment", "The proof is not valid"], ["Use a bad proof", "proof", "The proof is not valid"], ["Leave out a signature", "signature", "signature is missing"]]) { await press(page, `Try ${name}`); await settledOrError(page, page.locator(`[data-attack=${id}]`, { hasText: expected }).waitFor(LONG)); check(true, `the live contract refuses: ${name}`); }
  await press(page, "Settle on Testnet"); await settledOrError(page, title(page, "Settled")); const link = await page.getByRole("link", { name: "See the transaction" }).getAttribute("href", LONG); say(`SETTLED ${link}`);
  await page.locator(".pr-totals").waitFor(LONG); const pub = await page.locator("[aria-labelledby=pr-public]").innerText(); const known = await page.locator("[aria-labelledby=pr-known]").innerText();
  check(/Alpha pays Bravo\s*10/.test(pub) && /Alpha pays Charlie\s*10/.test(pub), "the public column shows Alpha pays Bravo 10 and Charlie 10");
  const totals = SAME ? ["620", "165", "455"] : ["240", "210", "30"]; check(totals.every((t) => known.includes(t)), `the private column shows ${totals.join(", ")}`);
  check(!totals.concat(owed.filter((o) => o.length > 1)).some((t) => new RegExp(`(^|\\s)${t}(\\s|$)`).test(pub)), "the public column shows no debt or total");
  const [file] = await Promise.all([page.waitForEvent("download"), press(page, "Download Alpha's record")]); const record = JSON.parse(fs.readFileSync(await file.path(), "utf8"));
  check(record.remaining.length === 2 && record.remaining[0].amount === (SAME ? "10" : "20") && record.remaining[0].salt.length > 60, "party A can download its remaining amount and salt");
  await press(page, "Try Settle it again"); await settledOrError(page, page.locator("[data-attack=replay]", { hasText: "already settled" }).waitFor(LONG)); check(true, "the live contract refuses a second settlement");
  await shot("7-settled"); await axe(page, "settled");
  // Nothing that opens a commitment may leave the page.
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem(`clearing.private-round.${localStorage.getItem("clearing.private-round.last")}`)));
  const secrets = [record.remaining[0].salt, record.remaining[1].salt, saved.coordinator.secret, ...Object.values(saved.parties).flatMap((p) => [p.encryptionSecret, p.signingSecret])]; check(!sent.some((r) => secrets.some((s) => r.includes(s))), "no key or salt appears in any request");
  // One debt, shown to somebody who has nothing but its link: the contract confirms it and refuses another amount.
  const href = await page.getByRole("link", { name: "Open the link for Alpha owes Bravo" }).getAttribute("href", LONG); const auditor = await (await browser.newContext({ viewport: { width: W, height: 900 } })).newPage(); const asked = []; auditor.on("request", (r) => asked.push(r));
  await auditor.goto(`${BASE}${href}`); await title(auditor, "Confirmed by Stellar"); const told = await auditor.locator("main").innerText(); const left = SAME ? "10" : "20";
  check(new RegExp(`still owed\\s*${left}\\b`, "i").test(told) && !totals.concat(owed).filter((x) => x.length > 2).some((x) => new RegExp(`(^|\\s)${x}(\\s|$)`).test(told)), `an auditor sees that ${left} is still owed, and no other number of the round`);
  await auditor.getByRole("button", { name: "Try a wrong amount" }).click(LONG); await auditor.locator("[data-wrong=false]").waitFor(LONG); check(true, "the live contract refuses another amount");
  const secret = href.split(".").pop(); check(!asked.some((r) => r.url().includes(secret) || (new URL(r.url()).origin === new URL(BASE).origin && (r.postData() || "").includes(secret))), "the website's server never receives the link's secret number");
  await auditor.goto(`${BASE}${href.replace(/.$/, (c) => (c === "0" ? "1" : "0"))}`); await title(auditor, "Not confirmed"); await auditor.goto(`${BASE}/private/check#broken`); await auditor.getByText("This link is not complete").waitFor(LONG); check(!/confirmed by stellar/i.test(await auditor.locator("main").innerText()), "a changed or broken link is never shown as confirmed");
  await auditor.goto(`${BASE}${href}`); await title(auditor, "Confirmed by Stellar");
  await auditor.screenshot({ path: `${out}/${tag}-8-one-debt.png`, fullPage: true }); await noSidewaysScroll(auditor, "one debt"); await axe(auditor, "one debt");
  // A stranger with the link sees only the public side.
  const stranger = await (await browser.newContext()).newPage(); await stranger.goto(page.url()); await title(stranger, "Settled"); const seen = await stranger.locator("[aria-labelledby=pr-known]").innerText(); check(seen.includes("holds no keys") && !totals.some((t) => seen.includes(t)), "someone else with the link sees only the public side");
  check(errors.length === 0, `no page errors ${errors.join(" | ")}`);
  fs.writeFileSync(`${out}/${tag}.json`, JSON.stringify({ ran_at: new Date().toISOString(), path: "judge", width: W, owed, transaction: link, round: new URL(page.url()).searchParams.get("round"), public_column: pub, private_totals: totals }, null, 2)); await browser.close(); say("PASS");
})().catch((e) => { console.error(e.message); process.exit(1); });
