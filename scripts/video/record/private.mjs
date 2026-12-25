// Records one private round on the live site, start to finish, in one take: the proof, a changed payment and a missing
// signature refused, the settlement, and its page on Stellar's explorer. Nothing is mocked. Writes OUT_DIR/round.mp4 (30 fps, real time),
// explorer.png, debt-link.txt and round.json (times of each step, the transaction).   OUT_DIR=... node record/private.mjs
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
const SITE = process.env.SITE ?? "https://the-clearing-protocol.vercel.app"; const OUT = resolve(process.env.OUT_DIR ?? "public/footage"); const TMP = join(OUT, ".frames");
rmSync(TMP, { recursive: true, force: true }); mkdirSync(TMP, { recursive: true });
const L = { timeout: 90000 }; const marks = {}; const frames = []; let t0;
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage(); const cdp = await page.context().newCDPSession(page);
cdp.on("Page.screencastFrame", (f) => { const n = String(frames.length).padStart(5, "0"); frames.push((Date.now() - t0) / 1000); writeFileSync(join(TMP, n + ".jpg"), Buffer.from(f.data, "base64")); void cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }); });
const mark = (n) => { marks[n] = Math.round((Date.now() - t0) / 10) / 100; }; const wait = (ms) => page.waitForTimeout(ms);
const h = (n) => page.getByRole("heading", { level: 2, name: n }); const press = (n) => page.getByRole("button", { name: n, exact: true }).click(L);
const top = (loc, off) => loc.evaluate((e, off) => window.scrollBy({ top: e.getBoundingClientRect().top - off, behavior: "smooth" }), off);
// A visible pointer, because a recorded page has none.
const point = async (n) => { const b = page.getByRole("button", { name: n, exact: true }); await b.waitFor(L); const r = await b.boundingBox(); await page.evaluate(([x, y]) => { let c = document.getElementById("rec-pointer"); if (!c) { c = document.createElement("div"); c.id = "rec-pointer"; c.innerHTML = '<svg width="34" height="34" viewBox="0 0 24 24"><path d="M4 2l15 11-7 1-4 7z" fill="#111" stroke="#fff" stroke-width="1.6"/></svg>'; Object.assign(c.style, { position: "fixed", zIndex: 99999, pointerEvents: "none", left: "0", top: "0", transition: "transform .7s cubic-bezier(.2,.8,.2,1)", transform: "translate(1000px,900px)" }); document.documentElement.append(c); c.getBoundingClientRect(); } const z = Number(document.documentElement.style.zoom) || 1; c.style.transform = `translate(${x / z}px,${y / z}px)`; }, [r.x + r.width * 0.6, r.y + r.height * 0.5]); await wait(1000); };
await page.goto(SITE + "/private", { waitUntil: "networkidle" }); await page.evaluate(() => { document.documentElement.style.zoom = "1.5"; });
t0 = Date.now(); await cdp.send("Page.startScreencast", { format: "jpeg", quality: 95, everyNthFrame: 1 });
await press("Start a test round");
for (const [title, button] of [["Enter the debts", "Enter the debts"], ["Accept the debts", "Accept all 3"], ["Set limits", "Set limits"]]) { await h(title).waitFor(L); await top(h(title), 200); await wait(2500); mark(title); await press(button); }
await h("Make the proof").waitFor(L); await top(h("Make the proof"), 200); await wait(2500); await point("Make the proof"); mark("press-proof"); await press("Make the proof");
await h("Approve the settlement").waitFor(L); mark("proved"); await top(h("Approve the settlement"), 170); await wait(4000);
for (const n of ["Alpha", "Bravo", "Charlie"]) { await point(`Approve as ${n}`); mark("approve" + n[0]); await press(`Approve as ${n}`); await page.locator(".pr-list li", { hasText: new RegExp(`^${n}`) }).getByText("Approved").waitFor(L); } mark("approved"); await wait(1200);
await top(page.getByText("Try to cheat").first(), 330); await wait(1500); await point("Try Change a payment"); mark("try"); await press("Try Change a payment"); await page.locator("[data-attack=payment]").waitFor(L); mark("refused"); await wait(3500); await point("Try Leave out a signature"); mark("try2"); await press("Try Leave out a signature"); await page.locator("[data-attack=signature]").waitFor(L); mark("refused2"); await wait(4000);
await top(page.getByRole("button", { name: "Settle on Testnet" }), 480); await wait(1200); await point("Settle on Testnet"); mark("settle"); await press("Settle on Testnet"); await h("Settled").waitFor(L); mark("settled");
await page.evaluate(() => document.getElementById("rec-pointer")?.remove()); await page.getByText("What the public sees").first().waitFor(L); await wait(1500); await top(page.getByText("What the public sees").first(), 120); await wait(1200); mark("views"); await wait(9000); mark("end");
await cdp.send("Page.stopScreencast"); const tx = await page.getByRole("link", { name: "See the transaction" }).getAttribute("href");
const box = await page.evaluate(() => [...document.querySelectorAll("main *")].filter((e) => /^What (the public sees|you know)$/.test(e.textContent.trim())).map((e) => { const r = e.parentElement.getBoundingClientRect(); return { text: e.textContent.trim(), x: r.x, y: r.y, w: r.width, h: r.height }; }));
await page.screenshot({ path: join(OUT, "views.png") });
const ex = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage(); try { await ex.goto(tx, { waitUntil: "domcontentloaded", timeout: 45000 }); await ex.evaluate(() => { document.documentElement.style.zoom = "1.5"; }); await ex.waitForTimeout(6000); await ex.screenshot({ path: join(OUT, "explorer.png") }); } catch (e) { console.log("explorer:", e.message.slice(0, 200)); }
writeFileSync(join(OUT, "debt-link.txt"), new URL(await page.getByRole("link", { name: "Open the link for Alpha owes Bravo" }).getAttribute("href"), SITE).href); // for record/one-debt.mjs; it opens one example amount, so it is not kept in Git
await browser.close();
const list = frames.map((t, i) => `file '${String(i).padStart(5, "0")}.jpg'\nduration ${Math.max(0.001, (frames[i + 1] ?? marks.end) - t).toFixed(4)}`).join("\n"); writeFileSync(join(TMP, "list.txt"), list + `\nfile '${String(frames.length - 1).padStart(5, "0")}.jpg'\n`);
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-i", join(TMP, "list.txt"), "-vf", "fps=30,scale=1920:1080", "-c:v", "libx264", "-crf", "16", "-g", "15", "-pix_fmt", "yuv420p", join(OUT, "round.mp4")]); rmSync(TMP, { recursive: true, force: true });
writeFileSync(join(OUT, "round.json"), JSON.stringify({ site: SITE, recorded_at: new Date().toISOString(), transaction: tx, first_frame: frames[0], marks, box }, null, 2) + "\n"); console.log(JSON.stringify({ tx, first: frames[0], marks, box }));
