// The Standard calculator, the finished USDC settlement and the savings report, at phone and desktop size. Nothing is stubbed and nothing is signed.
// The README's private judge path is private-round-judge.cjs, which settles a real round and presses every "Try to cheat" button.
//   BASE=https://the-clearing-protocol.vercel.app node apps/web/qa/judge-path.cjs
let chromium; try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require("@playwright/test")); }
const fs = require("node:fs"); const path = require("node:path"); const BASE = process.env.BASE || "http://localhost:3100"; const out = process.env.OUT || path.join(require("node:os").tmpdir(), "judge-path"); fs.mkdirSync(out, { recursive: true });
const check = (ok, what) => { if (!ok) throw new Error(`CHECK FAILED: ${what}`); console.log(`ok  ${what}`); };
(async () => {
  const browser = await chromium.launch();
  await Promise.all([390, 1280].map(async (width) => {
    const page = await (await browser.newContext({ viewport: { width, height: 900 } })).newPage(); page.setDefaultTimeout(30_000); const errors = []; page.on("pageerror", (e) => errors.push(e.message));
    const text = async () => (await page.locator("main").innerText()).replace(/\s+/g, " "); const shot = (n) => page.screenshot({ path: `${out}/judge-${n}-${width}.png`, fullPage: true });
    const shows = async (re, what) => { await page.waitForFunction((src) => new RegExp(src, "i").test(document.querySelector("main").innerText.replace(/\s+/g, " ")), re.source).catch(() => {}); check(re.test(await text()), `${width}px ${what}`); };
    await page.goto(BASE); await page.locator("main").getByRole("link", { name: "Use public amounts." }).first().click(); await page.waitForURL(/\/demo/);
    const cap = page.getByLabel("Spend cap of Alpha"); await cap.waitFor(); check(await cap.inputValue() === "20", `${width}px demo: Alpha may spend only 20`);
    await shows(/\b240\b.*\b210\b/, "demo: 240 owed, 210 cleared"); const first = await text(); check(/\b30\b/.test(first) && /\b20\b/.test(first), `${width}px demo: 20 in cash, 30 open`); await shot("demo-20");
    await cap.fill("10"); await shows(/No plan can satisfy every limit/, "demo: with a cap of 10, no plan can work, and that is proven"); await shows(/verified/, "demo: the proof is checked"); await shot("demo-10");
    await cap.fill("40"); await page.getByText("No plan can satisfy every limit").waitFor({ state: "detached" }); await shows(/240 of 240|100(\.0)?%|\b240\b.*\b240\b/, "demo: with a cap of 40, everything clears"); await shot("demo-40");
    await page.goto(`${BASE}/proof/latest`); await page.getByRole("button", { name: /check|verify/i }).first().click(); await shows(/Success on Stellar, ledger 6261378/, "proof: the finished USDC settlement is checked against Stellar"); await page.waitForTimeout(1500); await shot("proof");
    await page.goto(`${BASE}/savings`); await page.getByRole("button", { name: "Try the sample" }).click(); await shows(/sample data.*Could cancel 249,900\.00/, "savings: the sample gives a result"); await shot("savings");
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px no sideways scroll`); check(!errors.length, `${width}px no page errors ${errors.join(" | ")}`); await page.context().close();
  }));
  await browser.close(); console.log("PASS");
})().catch((e) => { console.error(e.message); process.exit(1); });
