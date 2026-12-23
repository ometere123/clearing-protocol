// Records the real footage used in the video: the live Clearing site and stellar.expert, at 1920×1080
// (a 1920×1080 viewport with CSS zoom 1.5, i.e. the desktop layout at 1280×720 rendered 1.5× larger). Nothing is mocked: every
// page is the public production site or the public explorer. Output: public/footage/<name>.webm, then
// transcoded to H.264 MP4 next to it, plus <name>.json with the wall-clock time of each marked action.
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = process.env.OUT_DIR ? resolve(process.env.OUT_DIR) : join(dirname(fileURLToPath(import.meta.url)), "..", "public", "footage");
const SITE = process.env.SITE ?? "https://the-clearing-protocol.vercel.app";
const FLAGSHIP_TX = "bab30992ae4af68edec3a3af05cd08f0f5c1b7b843911e365dbd5576259a7ce5";
const FLAGSHIP_BATCH = "aeccd6d99410f1dc9a11168dac45fcf8ad92187b3d8f6cba842e1450e8add033";
const REPLACEMENT_TX = "392654b7b71c83db383811e76f8eddd62747fb73782f87fc1751a959972433ff";
mkdirSync(OUT, { recursive: true });

const ONLY = process.env.ONLY?.split(",");
async function take(name, fn) {
  if (ONLY && !ONLY.includes(name)) return;
  const tmp = join(OUT, `.${name}`); rmSync(tmp, { recursive: true, force: true });
  const browser = await chromium.launch({
    ...(process.env.CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.CHROMIUM_EXECUTABLE_PATH } : {}),
    ...(process.env.CHROMIUM_EXECUTABLE_PATH ? { args: ["--no-sandbox", "--disable-dev-shm-usage"] } : {}),
  });
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, recordVideo: { dir: tmp, size: { width: 1920, height: 1080 } } });
  await ctx.addInitScript((z) => { const set = () => { document.documentElement.style.zoom = z; }; if (document.documentElement) set(); document.addEventListener("DOMContentLoaded", set); }, process.env.ZOOM ?? "1.5");
  const page = await ctx.newPage(); const t0 = Date.now(); const marks = [];
  const mark = (label) => marks.push({ label, t: (Date.now() - t0) / 1000 });
  await fn(page, mark);
  await ctx.close(); await browser.close();
  const webm = readdirSync(tmp).find((f) => f.endsWith(".webm"));
  renameSync(join(tmp, webm), join(OUT, `${name}.webm`)); rmSync(tmp, { recursive: true, force: true });
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", join(OUT, `${name}.webm`), "-r", "30", "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-an", join(OUT, `${name}.mp4`)]);
  rmSync(join(OUT, `${name}.webm`));
  writeFileSync(join(OUT, `${name}.json`), JSON.stringify({ source: page.url(), recorded_at: new Date().toISOString(), marks }, null, 2) + "\n");
  console.log("recorded", name, marks.map((m) => `${m.label}@${m.t.toFixed(1)}`).join(" "));
}
const pause = (p, ms) => p.waitForTimeout(ms);
const typeSlow = async (loc, v) => { await loc.click({ clickCount: 3 }); await loc.pressSequentially(v, { delay: 140 }); await loc.press("Tab"); };

// 1. /demo: change A's spend cap and watch plan and certificate recompute.
await take("demo", async (p, mark) => {
  await p.goto(`${SITE}/demo`, { waitUntil: "networkidle" }); await pause(p, 1200);
  const cap = p.getByLabel("Spend cap of A");
  const results = async () => { await p.evaluate(() => window.scrollTo({ top: 170, behavior: "smooth" })); await pause(p, 900); };
  const limits = async () => { await p.evaluate(() => { const el = document.querySelector('[aria-label="Spend cap of A"]'); el.scrollIntoView({ block: "center", behavior: "smooth" }); }); await pause(p, 1000); };
  await results(); await pause(p, 1800); mark("flagship-start");
  for (const v of ["10", "40", "20"]) {
    await limits(); mark(`limits-${v}`); await typeSlow(cap, v); await pause(p, 900); mark(`typed-${v}`);
    await results(); await pause(p, 2600); mark(`result-${v}`);
  }
});

// 2. /lab: load a certificate, verify it, tamper with it, verify again: rejected.
await take("lab", async (p, mark) => {
  await p.goto(`${SITE}/lab`, { waitUntil: "networkidle" }); await pause(p, 1200);
  await p.getByRole("tab", { name: "Certificate checker" }).click(); await pause(p, 1500); mark("checker");
  await p.getByRole("button", { name: "Load a sample" }).click(); await pause(p, 1200);
  await p.getByRole("button", { name: "Verify certificate" }).click(); await pause(p, 800);
  await p.getByText(/^verified$/i).first().scrollIntoViewIfNeeded().catch(() => {}); await pause(p, 2500); mark("verified");
  await p.getByRole("button", { name: /Tamper/ }).scrollIntoViewIfNeeded(); await pause(p, 800);
  await p.getByRole("button", { name: /Tamper/ }).click(); mark("tamper"); await pause(p, 1200);
  await p.getByRole("button", { name: "Verify certificate" }).click(); await pause(p, 800);
  await p.getByText(/^rejected$/i).first().scrollIntoViewIfNeeded().catch(() => {}); await pause(p, 1500); mark("rejected");
  const fail = p.getByText(/fail/i).first(); if (await fail.count()) { await fail.scrollIntoViewIfNeeded(); await pause(p, 2500); mark("failing-check"); }
});

// 3. /proof/<batch>: the flagship receipt read back from Soroban.
await take("proof", async (p, mark) => {
  await p.goto(`${SITE}/proof/${FLAGSHIP_BATCH}`, { waitUntil: "networkidle" }); await pause(p, 2500); mark("receipt");
  await p.mouse.wheel(0, 260); await pause(p, 3000); mark("hashes");
});

// 4. stellar.expert: the flagship transaction, expanded to show the two 10 USDC transfers.
await take("expert-flagship", async (p, mark) => {
  await p.goto(`https://stellar.expert/explorer/testnet/tx/${FLAGSHIP_TX}`, { waitUntil: "networkidle" }); await pause(p, 3000); mark("summary");
  await p.locator("[class*=double-down], [title*=xpand], [title*=etails]").first().click(); await pause(p, 2000);
  const tr = p.getByText(/transfer\(GBIE/).first(); await tr.scrollIntoViewIfNeeded(); await p.mouse.wheel(0, -120); await pause(p, 3500); mark("transfers");
});

// 5. stellar.expert: the replacement settlement after the PLAN_EXPIRED refusal.
await take("expert-replacement", async (p, mark) => {
  await p.goto(`https://stellar.expert/explorer/testnet/tx/${REPLACEMENT_TX}`, { waitUntil: "networkidle" }); await pause(p, 3500); mark("summary");
});
