// Records the page that shows one remaining debt, from the settled round in the film. Nothing is mocked: the live contract answers.
//   LINK='<site>/private/check#…' OUT_DIR=... node record/one-debt.mjs      writes debt-asking.png and debt-confirmed.png
import { chromium } from "playwright"; import { join, resolve } from "node:path";
const OUT = resolve(process.env.OUT_DIR ?? "public/footage"); const browser = await chromium.launch(); const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })).newPage();
const zoom = () => page.evaluate(() => { document.documentElement.style.zoom = "1.5"; window.scrollTo(0, 65); }); // the same place in both pictures
let go; const held = new Promise((r) => { go = r; }); await page.route("**/soroban-testnet.stellar.org/**", async (r) => { await held; await r.continue(); }); // waits only so that the first picture can be taken
await page.goto(process.env.LINK, { waitUntil: "domcontentloaded" }); await page.getByRole("heading", { name: "Asking Stellar…" }).waitFor(); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(1500); await zoom(); await page.waitForTimeout(300); await page.screenshot({ path: join(OUT, "debt-asking.png") });
go(); await page.getByRole("heading", { name: "Confirmed by Stellar" }).waitFor({ timeout: 60000 }); await zoom(); await page.waitForTimeout(300); await page.screenshot({ path: join(OUT, "debt-confirmed.png") }); console.log((await page.locator("main .card").innerText()).replace(/\s+/g, " ").slice(0, 200)); await browser.close();
