let chromium; try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require("@playwright/test")); }
const base = process.env.BASE || "http://localhost:3100";
const widths = [390, 768, 1024, 1440];
const pages = ["/", "/demo", "/lab", "/savings", "/private", "/private/recorded", "/docs/private-rounds", "/proof/latest", "/developers", "/docs", "/app"];
(async () => {
  const b = await chromium.launch();
  const problems = [];
  for (const w of widths) {
    const ctx = await b.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1 });
    for (const path of pages) {
      const p = await ctx.newPage();
      const errs = [];
      p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
      p.on("pageerror", (e) => errs.push("pageerror: " + e.message));
      await p.goto(base + path, { waitUntil: path === "/app" ? "domcontentloaded" : "networkidle" }); if (path === "/app") await p.waitForTimeout(2500);
      if (path === "/") await p.waitForSelector("text=240 owed", { timeout: 15000 }).catch(() => problems.push(`${w} ${path}: the real round is missing`));
      if (path === "/demo") await p.waitForSelector("text=independently verified", { timeout: 15000 }).catch(() => problems.push(`${w} ${path}: verified chip missing`));
      await p.waitForTimeout(400);
      const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (over > 1) problems.push(`${w} ${path}: horizontal overflow ${over}px`);
      const real = errs.filter((e) => !/\/v1\/(config|session)/.test(e) && !/Failed to load resource/.test(e));
      if (real.length) problems.push(`${w} ${path}: console errors ${JSON.stringify(real).slice(0, 300)}`);
      const name = path === "/" ? "home" : path.slice(1).replace(/\//g, "-");
      await p.screenshot({ path: require("path").join(__dirname, `${name}-${w}.png`), fullPage: false });
      await p.close();
    }
    await ctx.close();
  }
  await b.close();
  if (problems.length) { console.error("PROBLEMS:\n" + problems.join("\n")); process.exit(1); }
  console.log("QA OK: no overflow, no console errors, verified chips present");
})().catch((e) => { console.error(e); process.exit(1); });
