// Small faults a reviewer found on the live site on 23 December 2026, so that they stay fixed.
let chromium; try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require("@playwright/test")); } const base = process.env.BASE || "http://localhost:3100";
const check = (ok, what) => { if (!ok) throw new Error(`CHECK FAILED: ${what}`); console.log(`ok  ${what}`); };
(async () => {
  const browser = await chromium.launch(); const open = async (path, width = 1280) => { const p = await browser.newPage({ viewport: { width, height: 900 } }); await p.goto(base + path); return p; };
  await Promise.all([
    (async () => { const p = await open("/demo"); const cap = p.getByLabel("Spend cap of A"); const refused = p.getByText("Use whole numbers only"); await p.getByText("Positions after settlement").waitFor();
      for (const bad of ["1.5", "-5", "1e3", "abc", "", "99999999999999999"]) { await cap.fill(bad); await refused.waitFor(); check(await cap.inputValue() === bad && !(await p.getByText("Positions after settlement").count()), `demo: a spend cap of "${bad}" is refused, stays as typed and gets no plan`); }
      await cap.fill("020"); await p.getByText("Positions after settlement").waitFor(); check(!(await refused.count()), "demo: a right number gets a plan again");
      const weight = p.getByLabel(/^Priority of invoice/).first(); await weight.fill("2.5"); await refused.waitFor(); check(await weight.inputValue() === "2.5", "demo: a priority of 2.5 is refused"); })(),
    (async () => { const p = await browser.newPage(); await p.route(/stellar\.org|\/v1\//, (r) => r.abort()); await p.goto(base + "/proof/latest"); await p.getByText("Recorded status").waitFor(); check(!/read from the chain/i.test(await p.locator("main").innerText()), "proof: it claims no reading from the chain before it made one");
      await p.getByRole("button", { name: /Re-check/ }).click(); await p.getByText("Could not reach").waitFor(); check(!(await p.getByText("says: SUCCESS").count()), "proof: without Stellar, the check does not pass"); })(),
    (async () => { const p = await open("/", 390); const menu = p.locator(".menu-btn"); await menu.click(); await p.locator("#mnav").waitFor(); await p.keyboard.press("Escape"); check(!(await p.locator("#mnav").count()) && await menu.evaluate((x) => x === document.activeElement), "Escape closes the phone menu and returns to its button"); })(),
    (async () => { const p = await browser.newPage(); const r = await p.goto(base + "/no-such-page"); check(r.status() === 404 && await p.locator("main#main h1").count() === 1, "an unknown page answers 404 and has a main part"); })(),
    (async () => { const p = await open("/lab"); await p.locator("h3").first().waitFor(); const levels = await p.locator("main").locator("h1,h2,h3,h4").evaluateAll((l) => l.map((x) => Number(x.tagName[1]))); check(levels.every((n, i) => !i || n <= levels[i - 1] + 1), `lab: no heading level is skipped (${levels})`); })(),
    (async () => { const titles = []; for (const x of ["/", "/demo", "/lab", "/proof/latest", "/private", "/savings"]) { const p = await open(x); titles.push(await p.title()); await p.close(); } check(new Set(titles).size === titles.length, `every page has its own title: ${titles.join(" | ")}`); })(),
    ...["/", "/private", "/private/recorded", "/private/check", "/demo", "/savings", "/lab", "/proof/latest", "/app"].map(async (x) => { const p = await browser.newPage(); const r = await p.goto(base + x); await p.locator("h1, h2").first().waitFor(); const text = await p.evaluate(() => { const b = document.body.cloneNode(true); b.querySelectorAll("script, style").forEach((e) => e.remove()); return b.textContent; }); // closed parts count too
      check(r.ok() && text.length > 200 && !/\b(later|planned|coming soon)\b/i.test(text), `${x} promises nothing that is not built`); await p.close(); }),
  ]); await browser.close(); console.log("PASS");
})().catch((e) => { console.error(e.message); process.exit(1); });
