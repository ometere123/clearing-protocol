// Lost answers. The browser really sends each transaction to Testnet, but this test cuts the reply, reloads the page or blocks its storage.
// The page must never say that no money moved when it may have, and the round must still be able to finish.
const { chromium, BASE, say, check, LONG, title, button, press, settledOrError } = require("./private-round-lib.cjs");
const NONE = /No money moved/; const UNKNOWN = /cannot tell yet if money moved/; const ONCE = /Money moved once/; const N = ["Alpha", "Bravo", "Charlie"];
const alertOf = (page, code) => page.locator(`[role=alert][data-code=${code}]`); const main = async (page) => (await page.locator(".pr").innerText()).replace(/\s+/g, " ");
async function open(browser, name) {
  const page = await (await browser.newContext()).newPage(); const net = { loseSends: 0, reads: "up", cutReadsAfter: null, sends: 0, hold: null }; page.on("pageerror", (e) => { console.error(`${name}: ${e.message}`); process.exit(1); });
  await page.route("https://soroban-testnet.stellar.org/**", async (r) => {
    const { method } = r.request().postDataJSON(); const reply = async () => { const a = await r.fetch(); const body = await a.body(); if (net.cutReadsAfter === method && (method !== "getTransaction" || /"status":"SUCCESS"/.test(body.toString()))) { if (net.hold) await net.hold(); net.reads = "down"; } return r.fulfill({ response: a, body }); };
    if (method === "sendTransaction") { net.sends++; if (net.loseSends > 0) { net.loseSends--; const a = await r.fetch(); await a.body(); if (net.cutReadsAfter === method) net.reads = "down"; return r.abort(); } return reply(); }
    return net.reads === "down" ? r.fulfill({ status: 502, body: "bad gateway" }) : reply();
  });
  await page.goto(`${BASE}/private`); return { page, net };
}
const approveAll = async (page) => { for (const p of N) { await press(page, `Approve as ${p}`); await settledOrError(page, page.locator(".pr-list li", { hasText: new RegExp(`^${p}`) }).getByText("Approved").waitFor(LONG)); } };

/** Every step loses one reply and is followed by a reload. The amounts must survive, or nobody could approve. */
async function lostEverywhere(browser) {
  const { page, net } = await open(browser, "lost everywhere"); await press(page, "Start a test round"); await settledOrError(page, title(page, "Enter the debts"));
  for (const [step, press1, next] of [["Enter the debts", "Enter the debts", "Accept the debts"], ["Accept the debts", "Accept all 3", "Set limits"], ["Set limits", "Set limits", "Make the proof"]]) {
    net.loseSends = 1; await press(page, press1); await Promise.race([alertOf(page, "UNCONFIRMED").waitFor(LONG), title(page, next)]); check(net.loseSends === 0, `${step}: one reply was lost`); await page.reload(); await settledOrError(page, title(page, next)); check(true, `${step}: after a reload the page goes on from what the chain says`);
  }
  await press(page, "Make the proof"); await settledOrError(page, title(page, "Approve the settlement")); await approveAll(page); check(true, "every party can still approve, so no amount or limit was lost");

  net.reads = "down"; await press(page, "Try Change a payment"); await alertOf(page, "NETWORK").waitFor(LONG); check(await page.locator("[data-attack=payment]").count() === 0, "a broken connection is not shown as a refusal by the contract");
  await press(page, "Dismiss"); await alertOf(page, "NETWORK").waitFor(LONG); check(/only tried to read/.test(await main(page)), "a failed read says that it was only a read"); net.reads = "up"; await alertOf(page, "NETWORK").waitFor({ state: "detached", ...LONG }); check(true, "and disappears when Testnet answers again");
  await press(page, "Try Change a payment"); await page.locator("[data-attack=payment]", { hasText: "The proof is not valid" }).waitFor(LONG); check(true, "with a connection, the contract's own refusal is shown");

  net.loseSends = 1; net.cutReadsAfter = "sendTransaction"; await press(page, "Settle on Testnet"); await alertOf(page, "SETTLEMENT_UNCONFIRMED").waitFor(LONG); await page.waitForTimeout(10_000); // the page has tried to read again by now
  let text = await main(page); check(await alertOf(page, "SETTLEMENT_UNCONFIRMED").count() === 1 && UNKNOWN.test(text) && !NONE.test(text.split("Try to cheat")[0]), "a lost settlement: it cannot tell, and a later failed read does not change that"); check(await button(page, "Settle on Testnet").isDisabled(), "and it does not offer to settle again");
  await page.reload(); await page.locator("[role=alert][data-code]").first().waitFor(LONG); text = await main(page); check(UNKNOWN.test(text) && !NONE.test(text), "after a reload without Testnet it still cannot tell");
  net.cutReadsAfter = null; net.reads = "up"; await title(page, "Settled"); await page.locator("[role=alert][data-code]").waitFor({ state: "detached", ...LONG }); check(!UNKNOWN.test(await main(page)), "when Testnet answers, it shows the settlement and takes the message away");
}

/** The opening reply is lost; later the settlement succeeds but the page cannot read it, and before that the browser refuses to store anything. */
async function settledButUnread(browser) {
  const { page, net } = await open(browser, "settled but unread"); net.loseSends = 1; await press(page, "Start a test round"); await alertOf(page, "UNCONFIRMED").waitFor(LONG); check(/round=[0-9a-f]{64}/.test(page.url()), "a round whose opening was not confirmed keeps its address"); await page.reload();
  for (const p of N) await press(page, `Join as ${p}`); check(true, "and it can go on after a reload");
  await settledOrError(page, title(page, "Enter the debts")); await press(page, "Enter the debts"); await settledOrError(page, title(page, "Accept the debts")); await press(page, "Accept all 3"); await settledOrError(page, title(page, "Set limits")); await press(page, "Set limits"); await settledOrError(page, title(page, "Make the proof")); await press(page, "Make the proof"); await settledOrError(page, title(page, "Approve the settlement")); await approveAll(page);
  const before = net.sends; await page.evaluate(() => { window.__set = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); }; }); await press(page, "Settle on Testnet"); await alertOf(page, "STORAGE").waitFor(LONG); check(net.sends === before && NONE.test(await main(page)), "if the browser cannot store that it settles, it does not send");
  await page.evaluate(() => { Storage.prototype.setItem = window.__set; }); net.cutReadsAfter = "getTransaction";
  // The page also refreshes by itself every 8 s, and may see the settlement first (settledSeenFirst tests that order). A hidden tab does not refresh, so here the action always finds out first.
  const visible = (state) => page.evaluate((v) => Object.defineProperty(document, "visibilityState", { configurable: true, get: () => v }), state);
  await visible("hidden"); await press(page, "Settle on Testnet"); await alertOf(page, "SETTLED_UNREAD").waitFor(LONG); await visible("visible"); await page.waitForTimeout(10_000); // it has refreshed again by now
  const text = (await main(page)).split("Try to cheat")[0]; check(ONCE.test(text) && !NONE.test(text) && !UNKNOWN.test(text), "a settlement that went through is never denied, even when nothing can be read afterwards");
  net.cutReadsAfter = null; net.reads = "up"; await title(page, "Settled"); await page.locator("[role=alert][data-code]").waitFor({ state: "detached", ...LONG }); say(`SETTLED ${await page.getByRole("link", { name: "See the transaction" }).getAttribute("href", LONG)}`);
}
/** The page reads the settled round by itself just before the action finds that it cannot read the result. The late message must not stay. */
async function settledSeenFirst(browser) {
  const { page, net } = await open(browser, "settled, seen first"); await press(page, "Start a test round"); await settledOrError(page, title(page, "Enter the debts")); await press(page, "Enter the debts"); await settledOrError(page, title(page, "Accept the debts")); await press(page, "Accept all 3"); await settledOrError(page, title(page, "Set limits")); await press(page, "Set limits"); await settledOrError(page, title(page, "Make the proof")); await press(page, "Make the proof"); await settledOrError(page, title(page, "Approve the settlement")); await approveAll(page);
  net.hold = () => title(page, "Settled"); net.cutReadsAfter = "getTransaction"; await press(page, "Settle on Testnet"); await page.waitForFunction(() => document.querySelector(".pr h2")?.textContent === "Settled", null, LONG); while (net.reads === "up") await page.waitForTimeout(100); await page.waitForTimeout(3000);
  check(await alertOf(page, "SETTLED_UNREAD").count() === 0 && !NONE.test((await main(page)).split("Try to cheat")[0]), "the settled round is shown, and nothing claims that it could not be read");
}
async function blocked(browser) {
  const context = await browser.newContext(); await context.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException("blocked", "SecurityError"); }; Storage.prototype.getItem = () => { throw new DOMException("blocked", "SecurityError"); }; }); const page = await context.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(e.message));
  for (const path of ["/", "/lab", "/app", "/docs/introduction"]) { await page.goto(`${BASE}${path}`); await page.getByRole("heading").first().waitFor(LONG); check(!errors.length, `a browser that blocks storage can open ${path} ${errors.join()}`); }
  await page.goto(`${BASE}/private?round=${"ab".repeat(32)}`); await alertOf(page, "STORAGE").waitFor(LONG); check(!errors.length, `a round link in a browser that blocks storage explains itself ${errors.join()}`);
}
(async () => { const browser = await chromium.launch(); const only = process.env.ONLY; await Promise.all([lostEverywhere, settledButUnread, settledSeenFirst, blocked].filter((f) => !only || f.name === only).map((f) => f(browser))); await Promise.all(browser.contexts().flatMap((c) => c.pages()).map((p) => p.unrouteAll({ behavior: "wait" }))); // a reply that is still being read must finish first
  await browser.close(); say("PASS"); })().catch((e) => { console.error(e.message); process.exit(1); });
