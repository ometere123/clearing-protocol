// Record the public Clearing proof page and its live Testnet re-check.
// Uses only read-only public endpoints; output is engineering evidence.
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { launchBrowser } = require("../../../apps/web/qa/browser.cjs");
const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const base = (process.env.CLEARING_PROOF_URL ?? "https://the-clearing-protocol.vercel.app").replace(/\/$/, "");
const txHash = "4c6113a7c337370a59e0c4fd586cafdaaf9eaca05a857110b16909a49b719abb";
const batch = "82279f8e334e788da8d920d3b738aba4475915898b632fa4020b07295bed5182";
const horizon = await fetch(`https://horizon-testnet.stellar.org/transactions/${txHash}`);
if (!horizon.ok) throw new Error(`Horizon returned HTTP ${horizon.status}`);
const chainRecord = await horizon.json();
if (chainRecord.hash !== txHash || chainRecord.successful !== true || chainRecord.ledger !== 6261378) {
  throw new Error("Public Horizon record does not match the pinned successful flagship transaction");
}

const out = resolve(process.env.OUT_DIR ?? join(root, "evidence/video/2026-12-19"));
mkdirSync(out, { recursive: true });
const name = "flagship-proof-verification";
const tmp = join(out, `.${name}`);
rmSync(tmp, { recursive: true, force: true });
const browser = await launchBrowser(chromium);
const context = await browser.newContext({
  viewport: { width: 1920, height: 1080 },
  recordVideo: { dir: tmp, size: { width: 1920, height: 1080 } },
});
const page = await context.newPage();
const marks = [];
const mark = (label) => marks.push({ label, recorded_at: new Date().toISOString() });
try {
  const response = await page.goto(`${base}/proof/latest`, { waitUntil: "networkidle", timeout: 60000 });
  if (!response?.ok()) throw new Error(`Proof page returned HTTP ${response?.status() ?? "no response"}`);
  await page.getByRole("heading", { name: "A real settlement on Stellar Testnet" }).waitFor();
  const pageText = await page.locator("body").innerText();
  for (const value of [txHash, batch, "Participant approvals", "complete machine-readable proof bundle"]) {
    if (!pageText.includes(value)) throw new Error(`Proof page is missing expected evidence: ${value}`);
  }
  mark("same-batch snapshot, certificate, wallet approvals, receipt and transaction shown");
  await page.waitForTimeout(1800);
  await page.getByRole("button", { name: "Re-check on the public Testnet RPC" }).click();
  await page.getByText(/Horizon \(full history\) says: SUCCESS at ledger 6261378|Public Testnet RPC says: SUCCESS at ledger 6261378/).waitFor({ timeout: 45000 });
  mark("browser re-check confirms transaction success at the pinned Testnet ledger");
  await page.waitForTimeout(3500);
} finally {
  await context.close();
  await browser.close();
}

const webm = readdirSync(tmp).find((file) => file.endsWith(".webm"));
if (!webm) throw new Error("Playwright did not produce a video file");
const mp4 = join(out, `${name}.mp4`);
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", join(tmp, webm), "-r", "30", "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-an", mp4]);
rmSync(tmp, { recursive: true, force: true });
writeFileSync(join(out, `${name}.json`), JSON.stringify({
  source: `${base}/proof/latest`, network: "stellar-testnet", tx_hash: txHash,
  batch_id: batch, successful: chainRecord.successful, ledger: chainRecord.ledger,
  recorded_at: new Date().toISOString(), resolution: "1920x1080",
  horizon: "https://horizon-testnet.stellar.org", marks,
}, null, 2) + "\n");
console.log(`recorded ${mp4}; Horizon confirms ${txHash} at ledger ${chainRecord.ledger}`);
