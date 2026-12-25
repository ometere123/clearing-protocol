// Draws the picture that chat apps and social sites show for a link: node scripts/share-picture.mjs
import { createRequire } from "node:module"; import { readFileSync, statSync } from "node:fs"; import { fileURLToPath } from "node:url";
const web = fileURLToPath(new URL("../apps/web/", import.meta.url)); const need = createRequire(web);
let chromium; try { ({ chromium } = need("playwright")); } catch { ({ chromium } = need("@playwright/test")); }
const font = (f) => `url(data:font/woff2;base64,${readFileSync(`${web}node_modules/geist/dist/fonts/${f}`).toString("base64")})`;
const hidden = (a, b) => `<li>${a} owes ${b}<i>Amount hidden</i></li>`; const paid = (a, b) => `<p><b>${a}</b> pays <b>${b}</b><strong>10</strong></p>`;
const html = `<style>
@font-face { font-family: G; src: ${font("geist-sans/Geist-Variable.woff2")}; font-weight: 100 900 } @font-face { font-family: M; src: ${font("geist-mono/GeistMono-Variable.woff2")}; font-weight: 100 900 }
* { box-sizing: border-box; margin: 0 } body { width: 1200px; height: 630px; background: #1b2a57; color: #fff; font-family: G; display: grid; grid-template-columns: 1fr 470px; gap: 44px; padding: 60px; align-items: center }
.brand { display: flex; gap: 14px; align-items: center; font-size: 36px; font-weight: 650; letter-spacing: -.03em } h1 { font-size: 62px; line-height: 1.06; letter-spacing: -.035em; font-weight: 650; margin: 40px 0 26px }
h1 span { background: linear-gradient(transparent 66%, #b88a50 66% 92%, transparent 92%) } .says { font-size: 28px; line-height: 1.35; color: #d5dcf0 } .note { font: 500 20px M; color: #b9c4e4; margin-top: 34px }
.card { background: #fff; color: #142039; border-radius: 22px; padding: 30px; box-shadow: 8px 8px 0 #b88a50 } h2 { font-size: 28px; letter-spacing: -.02em; margin-bottom: 18px } p b { font-weight: 650 }
.card p { background: #f7f5f0; border-radius: 10px; padding: 13px 18px; font-size: 25px; margin-bottom: 10px } .card strong { float: right } ul { list-style: none; padding: 0; margin-top: 16px } li { font-size: 23px; padding: 13px 0; border-top: 1.5px solid #d9dfe8; display: flex; justify-content: space-between; align-items: center } li:first-child { border: 0 }
li i { font: 500 17px M; color: #536176; background: #f7f5f0; border: 1.5px solid #d9dfe8; border-radius: 8px; padding: 5px 10px }</style>
<div><div class="brand"><svg width="50" height="50" viewBox="0 0 32 32" fill="none"><rect width="32" height="32" rx="9" fill="#283c78"/><path d="M22.2 10.6A8.6 8.6 0 1 0 24.6 16" stroke="#f7f5f0" stroke-width="2.6" stroke-linecap="round"/><circle cx="23.9" cy="12.6" r="2.7" fill="#b88a50"/></svg>Clearing</div>
<h1>Settle debts in a circle <span>without publishing</span> the amounts</h1><div class="says">Stellar verifies it was the best possible deal.</div><div class="note">Stellar Testnet · made-up companies</div></div>
<div class="card"><h2>What the public sees</h2>${paid("Alpha", "Bravo")}${paid("Alpha", "Charlie")}<ul>${hidden("Alpha", "Bravo")}${hidden("Bravo", "Charlie")}${hidden("Charlie", "Alpha")}</ul></div>`;
const browser = await chromium.launch(); const page = await browser.newPage({ viewport: { width: 1200, height: 630 } }); await page.setContent(html); await page.evaluate(() => document.fonts.ready);
const path = `${web}app/opengraph-image.png`; await page.screenshot({ path }); await browser.close(); console.log(path, `${Math.round(statSync(path).size / 1000)} KB`);
