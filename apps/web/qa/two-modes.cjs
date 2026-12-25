// One product: the menu names three pages, the app asks for the mode first, nothing switches it silently, and a failure says what to do next.
// The Clearing API is a stand-in, so this needs no account. Nothing is signed or sent.
let chromium; try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require("@playwright/test")); }
const fs = require("node:fs"); const path = require("node:path"); const { Keypair } = require("@stellar/stellar-sdk"); const { install } = require("./freighter-shim.cjs");
const BASE = process.env.BASE || "http://localhost:3100"; const out = process.env.OUT || path.join(require("node:os").tmpdir(), "two-modes-qa"); fs.mkdirSync(out, { recursive: true });
const axe = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8"); const check = (ok, what) => { if (!ok) throw new Error(`CHECK FAILED: ${what}`); console.log(`ok  ${what}`); };
const STANDARD = "Everyone can check the amounts."; const PRIVATE = "The public never sees the amounts. The coordinator does."; const TESTNET = /stellar\.org/;
const me = Keypair.random().publicKey(); const org = { id: "org_1", name: "Northwind", kind: "company", role: "owner" };
const api = (u) => u.pathname === "/v1/config" ? { network: "testnet", passphrase: "Test SDF Network ; September 2015", contract_id: "x", settlement_token_id: "x", settlement_asset: { code: "USDC" } } : u.pathname === "/v1/session" ? { authenticated: true, address: me, orgs: [org] } : { obligations: [], networks: [], invitations: [], events: [], inbox: [], proposals: [], actions: [], joint_actions: [], members: [], requests: [] };
(async () => {
  const browser = await chromium.launch();
  const open = async (width, { apiDown = false, apiSlow = false, testnet = false } = {}) => {
    const page = await (await browser.newContext({ viewport: { width, height: 900 } })).newPage(); page.setDefaultTimeout(20_000); page.seen = []; page.errors = []; page.on("pageerror", (e) => page.errors.push(e.message)); page.on("request", (r) => page.seen.push(r));
    await page.route("**/v1/**", async (r) => { if (apiDown) return r.abort(); if (apiSlow) await new Promise((f) => setTimeout(f, 4000)); return r.fulfill({ json: api(new URL(r.request().url())) }).catch(() => {}); });
    if (!testnet) await page.route(TESTNET, (r) => r.abort()); return page;
  };
  const tidy = async (page, width, where) => {
    await page.evaluate(axe); const bad = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] })).violations.map((v) => `${v.id}: ${v.nodes[0].target}`)); check(!bad.length, `${width}px ${where}: accessible ${bad.join(" | ")}`);
    check(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${width}px ${where}: no sideways scroll`);
    await page.keyboard.press("Tab"); const ring = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return document.activeElement !== document.body && s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2; }); check(ring, `${width}px ${where}: keyboard focus is visible`);
    await page.screenshot({ path: `${out}/${where.replace(/\W+/g, "-")}-${width}.png`, fullPage: true }); check(!page.errors.length, `${width}px ${where}: no page errors ${page.errors.join(" | ")}`);
  };
  const choice = async (page, where, hrefs) => {
    for (const [mode, says] of [["standard", STANDARD], ["private", PRIVATE]]) { const card = page.locator(`[data-mode=${mode}]`); await card.getByText(says, { exact: true }).waitFor(); check(await card.getByRole("link").getAttribute("href") === hrefs[mode], `${where}: ${mode} leads to ${hrefs[mode]}`); }
  };
  const atWidth = async (width) => {
    // Demo: what a screen reader hears is what the column shows
    { const demo = await open(width); await demo.goto(`${BASE}/demo`); const table = demo.locator("table", { has: demo.getByRole("columnheader", { name: "Spend cap" }) }); await table.waitFor();
      const heads = (await table.locator("thead th").allTextContents()).slice(1); const named = await table.locator("tbody tr").first().locator("input").evaluateAll((all) => all.map((x) => x.getAttribute("aria-label")));
      check(heads.length === 4 && named.every((n, i) => n.startsWith(`${heads[i]} of `)), `${width}px demo: every limit is read out by the name on the page (${named.join(", ")})`); await demo.context().close(); }
    // Site
    let page = await open(width); await page.goto(BASE); check((await page.locator(".hero .lede").innerText()).match(/\./g).length === 1, `${width}px home: one sentence says what it does`);
    const hero = page.locator(".hero"); check(await hero.getByRole("link", { name: "Try it", exact: true }).getAttribute("href") === "/private" && await hero.getByText("The public never sees what they owe.").isVisible() && /coordinator, does/.test(await hero.innerText()), `${width}px home: leads to a private round, and says who sees the amounts`);
    check(await page.locator("main").getByRole("link", { name: "Use public amounts." }).getAttribute("href") === "/demo" && /Take three payment companies: Alpha, Bravo and Charlie\./.test(await page.locator("main").innerText()), `${width}px home: one link for larger groups, and the story names three companies`); if (width < 1200) await page.getByRole("button", { name: "Menu" }).click();
    const nav = page.getByRole("navigation", { name: width < 1200 ? "Mobile" : "Primary" }); const links = (await nav.getByRole("link").allTextContents()).filter((x) => x !== "Home"); check(links.join() === "Try it,Finished round,Docs", `${width}px home: the menu is ${links.join(", ")}`); check(await page.locator(".site-header").getByRole("button", { name: /wallet/i }).count() === 0, `${width}px home: no wallet is asked for`);
    const foot = await page.locator("footer a").evaluateAll((all) => all.map((a) => a.getAttribute("href"))); check(foot.join() === "/private,/private/recorded,/docs,/demo,https://github.com/ometere123/clearing-protocol", `${width}px home: the footer has five links (${foot.join(", ")})`); await tidy(page, width, "home"); await page.context().close();
    page = await open(width); await page.goto(`${BASE}/private`); await page.getByRole("button", { name: "Start a test round" }).waitFor(); await tidy(page, width, "private"); await page.context().close();
    // Docs: three cards lead to every page that the menu and the footer do not name; the reference pages are one closed part
    page = await open(width); await page.goto(`${BASE}/docs`); const main = page.locator("#dx-main"); const cards = await main.locator(":not(details) > .grid a").evaluateAll((all) => all.map((a) => a.getAttribute("href")));
    check(["/private/check", "/app", "/savings", "/lab", "/proof/latest", "/developers"].every((x) => cards.includes(x)), `${width}px docs: the cards lead to every other page`);
    const article = main.locator("details a[href='/docs/glossary']"); check(!(await article.isVisible()), `${width}px docs: the reference is closed`); await main.getByText("Reference", { exact: true }).click(); check(await article.isVisible(), `${width}px docs: the reference opens`);
    if (width < 1024) await page.getByRole("button", { name: "Contents" }).click(); const side = page.locator("#dx-nav"); check((await side.getByRole("button").allTextContents()).map((x) => x.replace(/[+–]$/, "")).join() === "Private rounds,Larger groups, with public amounts,For developers,Reference", `${width}px docs: the side menu has the same four parts`);
    await side.getByRole("button", { name: "Reference" }).click(); await side.getByRole("button", { name: "Help" }).click(); check(await side.getByRole("link", { name: "Glossary" }).isVisible(), `${width}px docs: every article is still in the side menu`); await tidy(page, width, "docs"); await page.context().close();
    // Recorded round, with Testnet blocked
    page = await open(width); await page.goto(`${BASE}/private/recorded`); await page.getByText("Recorded", { exact: true }).waitFor(); await page.locator("[data-same=true]").waitFor();
    check(await page.locator("main button").count() === 0, `${width}px recorded: no button that could sign or send`); check(!page.seen.some((r) => TESTNET.test(new URL(r.url()).host)), `${width}px recorded: asks Testnet nothing`);
    const known = await page.locator("[aria-labelledby=pr-known]").innerText(); check(["240", "210", "30"].every((t) => known.includes(t)), `${width}px recorded: shows 240, 210 and 30`); await tidy(page, width, "recorded"); await page.context().close();
    // App
    page = await open(width); await page.goto(`${BASE}/app/settlements`); await page.getByText("No settlements yet").waitFor(); await tidy(page, width, "app empty"); await page.locator("main, .ws-main").getByRole("link", { name: "New settlement" }).first().click();
    await choice(page, `${width}px new settlement`, { standard: "/app/engine?mode=standard", private: "/private" }); check(await page.locator("input, table").count() === 0 && !page.seen.some((r) => /\/v1\/.*(obligations|snapshots)/.test(r.url())), `${width}px new settlement: no amount or invoice before the choice`); await tidy(page, width, "new settlement");
    await page.getByRole("link", { name: "Continue with Standard" }).click(); await page.getByRole("heading", { name: "New Standard settlement" }).waitFor(); await page.getByText("Nothing to clear yet").waitFor(); await tidy(page, width, "standard empty");
    if (width < 1024) { const m = page.getByRole("button", { name: /navigation|menu/i }).first(); if (await m.isVisible()) await m.click(); } check(await page.locator(".ws-nav a[href='/private']").count() === 1 && await page.locator(".ws-nav a[href='/app/engine']").count() === 1, `${width}px app: both modes are in the sidebar`);
    await page.goto(`${BASE}/app/obligations`); await page.getByRole("button", { name: /Register/ }).first().click(); const form = page.getByRole("dialog"); const before = await form.evaluate((d) => { const note = [...d.querySelectorAll("[role=note]")].find((n) => /will be public/.test(n.textContent)); const input = d.querySelector("input"); return Boolean(note && note.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING); }); check(before, `${width}px register: says the amount will be public before any field`); await tidy(page, width, "register"); await page.context().close();
    // Loading and failure
    page = await open(width, { apiSlow: true }); await page.goto(`${BASE}/app`); await page.getByRole("heading", { name: "Connecting…" }).waitFor(); check(await page.locator("[aria-busy=true]").count() > 0, `${width}px app loading: says it is connecting`); await page.screenshot({ path: `${out}/app-loading-${width}.png` }); await page.context().close();
    page = await open(width, { apiDown: true }); await page.goto(`${BASE}/app`); const down = page.locator("[role=alert]", { hasText: "could not load" }); await down.waitFor(); check(/The page only tried to read, and reading moves no money\./.test(await down.innerText()) && !/No money moved/.test(await down.innerText()) && await down.locator("a[href='/private']").count() === 1, `${width}px app down: says what happened, that it only tried to read, and what still works`); await tidy(page, width, "app down"); await page.context().close();
    // The Testnet faucet refuses
    page = await open(width, { testnet: true }); await page.route(/friendbot/, (r) => r.fulfill({ status: 503, body: "busy" })); await page.goto(`${BASE}/private`); await page.getByRole("button", { name: "Start a test round" }).click();
    const alert = page.locator('[role=alert][data-code="FAUCET"]'); await alert.waitFor({ timeout: 60_000 }); const text = await alert.innerText(); check(/faucet/.test(text) && /No money moved/.test(text) && /try again/.test(text), `${width}px faucet down: ${text.slice(0, 90)}…`);
    check(await alert.locator("a[href='/private/recorded']").count() === 1, `${width}px faucet down: offers a recorded round`); check(!page.url().includes("/demo") && !page.seen.some((r) => /\/v1\//.test(r.url()) && r.method() !== "GET"), `${width}px faucet down: stays private and sends the Clearing API nothing`);
    await page.getByText("What stays private, and what does not").click(); check(await page.getByText("Public invoices never become private").isVisible(), `${width}px private: says the mode never changes`); await tidy(page, width, "faucet down"); await page.context().close();
  };
  // Signing in: the wallet is asked only when the message names the site the person is on. The wallet is a stand-in.
  const signIn = async (names) => {
    const kp = Keypair.random(); const page = await open(1280); await install(page, kp); const asked = []; let signedIn = false; const host = new URL(BASE).host;
    await page.route("**/v1/session**", async (r) => {
      const at = new URL(r.request().url()).pathname; if (at === "/v1/session") return r.fulfill({ json: signedIn ? { authenticated: true, address: kp.publicKey(), orgs: [org] } : { authenticated: false } });
      if (at.endsWith("/challenge")) return r.fulfill({ json: { nonce: "n", message: `${names ?? host} wants you to sign in with your Stellar account:\n${kp.publicKey()}\n`, expires_at: 0 } });
      asked.push(r.request().postDataJSON()); signedIn = true; return r.fulfill({ json: { address: kp.publicKey(), csrf_token: "c", expires_at: 0, orgs: [org] } });
    });
    await page.goto(`${BASE}/app`); await page.getByRole("button", { name: /connect wallet/i }).first().click(); return { page, asked };
  };
  let s = await signIn(); await s.page.getByText("Northwind").first().waitFor({ state: "attached" }); check(s.asked.length === 1 && s.asked[0].signature_b64.length > 80, "sign-in: a message that names this site is signed"); await s.page.context().close();
  for (const other of ["clearing-web.vercel.app", `${new URL(BASE).host}.evil.example`]) { s = await signIn(other); await s.page.getByText(/names another website, so your wallet was not asked/).first().waitFor(); check(s.asked.length === 0, `sign-in: a message that names ${other} is not signed`); await s.page.context().close(); }
  // The header fits on one line at every width where its parts appear. Signing in belongs to the pages for larger groups, so this looks at one of them, with the widest address there can be, signed out, and with sign-in unavailable.
  const wide = `G${"W".repeat(55)}`;
  await Promise.all(["signed in", "signed out", "unavailable"].map(async (state) => {
    const page = await open(1440, { apiDown: state === "unavailable" });
    if (state !== "unavailable") await page.route("**/v1/session", (r) => r.fulfill({ json: state === "signed in" ? { authenticated: true, address: wide, orgs: [org] } : { authenticated: false } }));
    await page.goto(`${BASE}/demo`); await page.locator(".site-header .wallet-slot .btn", { hasText: { "signed in": "WWWWW", "signed out": /connect wallet/i, unavailable: /unavailable/i }[state] }).waitFor();
    for (const width of [1199, 1200, 1280, 1359, 1360, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const wrong = await page.evaluate(() => { const bar = document.querySelector(".site-header .bar"); const parts = [...bar.children].filter((x) => x.getClientRects().length && x.className !== "spacer"); const box = parts.map((x) => x.getBoundingClientRect()); const right = bar.getBoundingClientRect().right;
        return [...parts.filter((x, k) => box[k].height > 50 || box[k].right > right + 0.5 || (k && box[k].left < box[k - 1].right)).map((x) => x.className), ...(document.documentElement.scrollWidth > innerWidth ? ["sideways scroll"] : [])]; });
      check(!wrong.length, `${width}px header, ${state}: on one line, nothing overlaps ${wrong}`);
    }
    await page.setViewportSize({ width: 1200, height: 900 }); await page.screenshot({ path: `${out}/header-1200-${state.replace(" ", "-")}.png`, clip: { x: 0, y: 0, width: 1200, height: 90 } }); await page.context().close();
  }));
  await Promise.all([390, 768, 1280].map(atWidth)); await browser.close(); console.log("PASS");
})().catch((e) => { console.error(e.message); process.exit(1); });
