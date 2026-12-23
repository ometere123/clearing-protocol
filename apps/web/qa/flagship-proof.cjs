// Downloads the flagship proof bundle through the hosted UI and runs the in-browser + public-chain verification.
let chromium; try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require("@playwright/test")); }
const { Keypair } = require("@stellar/stellar-sdk"); const fs = require("fs"); const shim = require("./freighter-shim.cjs");
const keys = JSON.parse(fs.readFileSync("../../.keys/journey-wallets.json", "utf8")).map((s) => Keypair.fromSecret(s));
const URL_ = "https://the-clearing-protocol.vercel.app/app/settlements/prop_5e576fcc61e6e036e890dc6f";
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true }); const p = await ctx.newPage(); await shim.install(p, keys[0]);
  await p.goto("https://the-clearing-protocol.vercel.app/app", { waitUntil: "domcontentloaded" }); await p.waitForTimeout(2500); await p.getByRole("button", { name: /connect wallet/i }).click(); await p.getByText("Action required").waitFor({ timeout: 30000 });
  await p.goto(URL_, { waitUntil: "domcontentloaded" }); await p.waitForTimeout(4000);
  const [dl] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: "Download proof bundle" }).click()]);
  await dl.saveAs("../../evidence/testnet/hosted-flagship-proof-bundle.json"); console.log("downloaded", dl.suggestedFilename());
  await p.getByRole("button", { name: /Verify in this browser/ }).click(); await p.waitForTimeout(15000);
  const t = await p.locator("body").innerText(); const i = t.indexOf("Proof bundle"); console.log(t.slice(i, i + 900));
  await p.screenshot({ path: "../../docs/screenshots/app/flagship-proof-verified.png", fullPage: true }); await b.close();
})().catch((e) => { console.error("FAIL", e.message.split("\n")[0]); process.exit(1); });
