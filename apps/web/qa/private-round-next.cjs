// "Start the next round with what is left". Default: the no-wallet demo. PATH_KIND=wallets: three browsers, where each party's own browser or saved record fills in what is left.
const { Keypair } = require("@stellar/stellar-sdk"); const { install } = require("./freighter-shim.cjs"); const { chromium, BASE, out, say, check, LONG, title, button, press, settledOrError, noSidewaysScroll, axe } = require("./private-round-lib.cjs");
const NAMES = ["Acacia owes Baobab", "Baobab owes Cedar", "Cedar owes Acacia"]; const N = ["Acacia", "Baobab", "Cedar"];
const settled = async (page) => { await settledOrError(page, title(page, "Settled")); say(`SETTLED ${await page.getByRole("link", { name: "See the transaction" }).getAttribute("href", LONG)}`); };
async function finishDemo(page) { // from "Set limits" to "Settled"
  await press(page, "Set limits"); await settledOrError(page, title(page, "Make the proof")); await press(page, "Make the proof"); await settledOrError(page, title(page, "Approve the settlement"));
  for (const p of N) { await press(page, `Approve as ${p}`); await settledOrError(page, page.locator(".pr-list li", { hasText: new RegExp(`^${p}`) }).getByText("Approved").waitFor(LONG)); }
  await press(page, "Settle on Testnet"); await settled(page);
}
async function demo(browser) {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage(); const errors = []; page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${BASE}/private`); await press(page, "Start a test round"); await settledOrError(page, title(page, "Enter the debts")); await press(page, "Enter the debts"); await settledOrError(page, title(page, "Accept the debts"));
  await press(page, "Accept all 3"); await settledOrError(page, title(page, "Set limits")); await finishDemo(page); const first = page.url();
  const next = page.locator("[aria-labelledby=pr-next]"); await next.waitFor(LONG); const text = await next.innerText();
  check(text.includes("Acacia owes Baobab 20 and Baobab owes Cedar 10") && text.includes("Cedar owes Acacia nothing now") && text.includes("not a full circle"), "it lists what is left and explains the missing link");
  check(text.includes("Stellar does not link the rounds"), "it says Stellar does not link the rounds"); await axe(page, "settled"); await noSidewaysScroll(page, "settled"); await page.screenshot({ path: `${out}/next-1-settled.png`, fullPage: true });
  await press(page, "Start the next round"); await settledOrError(page, page.waitForURL((u) => u.href !== first, LONG)); await settledOrError(page, title(page, "Enter the debts"));
  check((await page.getByLabel(NAMES[0]).inputValue()) === "20" && (await page.getByLabel(NAMES[1]).inputValue()) === "10", "the remaining 20 and 10 are filled in");
  check((await page.getByLabel(NAMES[2]).inputValue()) === "" && await button(page, "Enter the debts").isDisabled(), "the zero debt is not carried over, and the round cannot go on without a third debt");
  check((await page.locator(".pr-note.warn").innerText()).includes("no full circle"), "the page explains that there is no full circle"); await axe(page, "next debts"); await noSidewaysScroll(page, "next debts"); await page.screenshot({ path: `${out}/next-2-debts.png`, fullPage: true });
  await page.getByLabel(NAMES[2]).fill("5"); await press(page, "Enter the debts"); await settledOrError(page, title(page, "Accept the debts"));
  await page.locator(".pr-list small", { hasText: "Same as your record" }).first().waitFor(LONG); check(await button(page, "Accept all 3").count() === 1, "every debt must be accepted again"); await press(page, "Accept all 3"); await settledOrError(page, title(page, "Set limits")); await finishDemo(page);
  await page.locator("[aria-labelledby=pr-next]").getByText("Nothing is left").waitFor(LONG); check(true, "the second round clears everything, and the page then offers no further round"); check(errors.length === 0, `no page errors ${errors.join(" | ")}`);
}
async function wallets(browser) {
  const keys = N.map(() => Keypair.random()); const debts = ["30", "20", "10"]; const errors = [];
  const newPage = async (who) => { const p = await (await browser.newContext({ viewport: { width: 1100, height: 900 }, permissions: ["clipboard-read", "clipboard-write"], acceptDownloads: true })).newPage(); p.on("pageerror", (e) => errors.push(`${who}: ${e.message}`)); return p; };
  const boss = await newPage("coordinator"); const P = await Promise.all(keys.map(async (k, i) => { const p = await newPage(N[i]); await install(p, k); return p; }));
  const joinAll = async (url) => { await Promise.all(P.map(async (p, i) => { await p.goto(url); await title(p, "Wait for all three companies"); await press(p, "Connect wallet to this round"); await p.getByText(N[i], { exact: true }).first().waitFor(LONG); await press(p, `Join as ${N[i]}`); })); await Promise.all(P.map((p) => settledOrError(p, title(p, "Enter the debts")))); };
  await boss.goto(`${BASE}/private`); await boss.getByText("Use three separate wallets").click(); for (let i = 0; i < 3; i++) await boss.getByLabel(`${N[i]}'s address`).fill(keys[i].publicKey());
  await press(boss, "Create the round"); await settledOrError(boss, title(boss, "Wait for all three companies")); const first = boss.url(); await joinAll(first);
  await Promise.all(P.map(async (p, i) => { await p.getByLabel(NAMES[i]).fill(debts[i]); await press(p, "Enter the debt"); })); await Promise.all(P.map((p) => settledOrError(p, title(p, "Accept the debts")))); await Promise.all(P.map((p) => press(p, "Accept"))); await Promise.all(P.map((p) => settledOrError(p, title(p, "Set limits"))));
  // Acacia may pay 5 and receives nothing back from C beyond 10, so Acacia owes Baobab 15, Baobab owes Cedar 5 and Cedar owes Acacia 0 at the end.
  const caps = ["5", "0", "0"]; await Promise.all(P.map(async (p, i) => { for (const [l, x] of [["Balance you declare", "1000"], ["Keep at least", "0"], ["Pay at most", caps[i]], ["Receive at least", "0"]]) await p.getByLabel(l).fill(x); await press(p, "Set limits"); }));
  await Promise.all([boss, ...P].map((p) => settledOrError(p, title(p, "Make the proof")))); await press(P[0], "Get 1,000 CLRTEST for Acacia"); await P[0].locator(".pr-note[role=status]").waitFor(LONG); await P[0].locator(".pr-note[role=status]").waitFor({ state: "detached", ...LONG });
  await press(boss, "Make the proof"); await settledOrError(boss, title(boss, "Approve the settlement")); await press(boss, "Copy approval request"); const request = await boss.evaluate(() => navigator.clipboard.readText());
  const approvals = await Promise.all(P.map(async (p, i) => { await p.getByLabel("Approval request").fill(request); await press(p, "Open the request"); await title(p, "Approve the settlement"); await press(p, `Approve as ${N[i]}`); await settledOrError(p, button(p, "Copy approval").waitFor(LONG)); return p.evaluate(() => Object.values(JSON.parse(localStorage.getItem(`clearing.private-round.${localStorage.getItem("clearing.private-round.last")}`)).signed)[0]); }));
  for (const a of approvals) { await boss.getByLabel("Approval from a company").fill(a); await press(boss, "Add approval"); } await press(boss, "Settle on Testnet"); await settled(boss); await Promise.all(P.map((p) => title(p, "Settled")));
  await Promise.all(P.map((p) => p.getByText("This browser will fill in what is left").or(p.getByText("Nothing is left")).first().waitFor(LONG)));
  const left = await Promise.all(P.map((p) => p.evaluate(() => JSON.parse(localStorage.getItem(`clearing.private-round.${localStorage.getItem("clearing.private-round.last")}`)).remaining.amounts))); say(`left: ${JSON.stringify(left)}`);
  check(left.every((l, i) => Object.keys(l).length === 2 && l[i] !== undefined), "each browser records only its own two debts"); const now = [0, 1, 2].map((s) => left[s][s]);
  const download = P[0].waitForEvent("download"); await press(P[0], "Download Acacia's record"); const file = await (await download).path();

  await press(boss, "Start the next round"); await settledOrError(boss, title(boss, "Wait for all three companies")); const second = boss.url(); check(second !== first, "the coordinator opened a new round for the same parties");
  // A loses its browser storage and must use the saved file. B and C keep theirs.
  // C's browser never learned how the last round ended and cannot work it out, but it still has an older record with 77 left. It must not pass the old number off as the latest.
  await P[2].evaluate(() => { const at = "clearing.private-round."; const s = JSON.parse(localStorage.getItem(at + localStorage.getItem(`${at}last`))); const old = { ...s, roundId: "0".repeat(64), remaining: { ...s.remaining, ledger: s.remaining.ledger - 100, amounts: { 1: "77", 2: "77" } } }; localStorage.setItem(at + old.roundId, JSON.stringify(old)); delete s.remaining; s.proposal.sealed.reverse(); localStorage.setItem(at + s.roundId, JSON.stringify(s)); });
  await P[0].evaluate(() => localStorage.clear()); await joinAll(second);
  await P[2].getByText("could not check").first().waitFor(LONG); const seen = { field: await P[2].getByLabel(NAMES[2]).inputValue(), claims: await P[2].getByText("Filled in from your record").count() }; check(seen.field === "" && seen.claims === 0, `${JSON.stringify(seen)} a browser that is not sure about the last round says so and does not fill in an older amount`);
  check((await P[0].getByLabel(NAMES[0]).inputValue()) === "", "without its record, A's browser fills in nothing");
  const record = JSON.parse(require("node:fs").readFileSync(file, "utf8")); const forged = structuredClone(record); forged.remaining[0].amount = String(Number(forged.remaining[0].amount) + 1);
  const picker = P[0].getByLabel("Load your saved record"); await picker.setInputFiles({ name: "forged.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(forged)) }); await P[0].locator('[data-code="BAD_RECORD"]').waitFor(LONG); check(true, "a record with a changed amount is refused");
  await picker.setInputFiles({ name: "record.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(record)) }); await P[0].getByText("Filled in from your record").waitFor(LONG);
  for (let i = 0; i < 3; i++) check((await P[i].getByLabel(NAMES[i]).inputValue()) === (now[i] === "0" ? "" : now[i]), `${N[i]} sees ${now[i] === "0" ? "an empty field, because nothing is left" : `${now[i]} filled in`}`);
  // A enters a different amount than B's record shows, so B is warned.
  await P[0].getByLabel(NAMES[0]).fill(String(Number(now[0]) + 3)); for (const i of [1, 2]) if (now[i] === "0") await P[i].getByLabel(NAMES[i]).fill("4"); await Promise.all(P.map((p) => press(p, "Enter the debt"))); await Promise.all(P.map((p) => settledOrError(p, title(p, "Accept the debts"))));
  await P[1].getByText(`Your record of the last round says ${now[0]} was left.`).waitFor(LONG); check(true, "the creditor is warned when the amount differs from its own record"); await P[1].screenshot({ path: `${out}/next-3-creditor.png`, fullPage: true }); check(errors.length === 0, `no page errors ${errors.join(" | ")}`);
}
(async () => { const browser = await chromium.launch(); await (process.env.PATH_KIND === "wallets" ? wallets : demo)(browser); await browser.close(); say("PASS"); })().catch((e) => { console.error(e.message); process.exit(1); });
