// The six-step guide is ticked from real state, and the statement is right. Controlled API: nothing is sent anywhere.
let chromium; try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require("@playwright/test")); }
const { Keypair } = require("@stellar/stellar-sdk"); const fs = require("node:fs"); const path = require("node:path");
const BASE = process.env.BASE || "http://localhost:3100"; const out = process.env.OUT || path.join(require("node:os").tmpdir(), "first-qa"); fs.mkdirSync(out, { recursive: true });
const axe = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8"); const check = (ok, what) => { if (!ok) throw new Error(`CHECK FAILED: ${what}`); console.log(`ok  ${what}`); };
const [A, B, C] = [0, 1, 2].map(() => Keypair.random().publicKey()); const U = 10_000_000n; const id = (n) => String(n).repeat(64); const org = { id: "org_1", name: "Northwind", kind: "company", role: "owner" };
const row = (n, debtor, creditor, amount, left, state) => ({ id: id(n), debtor, creditor, original_amount: String(amount * U), remaining: String(left * U), state, version: 1, due: 0, priority: 1, partial_allowed: 1, created_ledger: 1, verified_ledger: 2 });
const list = (state, left) => [row(1, A, B, 100n, left[0], state), row(3, C, A, 60n, left[1], left[1] ? state : "Settled")];
const net = [20n, -10n, -10n]; const plan = { batch_id: "ab".repeat(32), cert_hash: "cd".repeat(32), token: "C".padEnd(56, "A"), expires_ledger: 999, participants: [A, B, C].map((address) => ({ address })), expected_net: net.map((x) => String(x * U)), clearings: [[1, 80n], [2, 70n], [3, 60n]].map(([n, x]) => ({ id: id(n), amount: String(x * U) })) };
const edges = [[1, A, B, 100n], [2, B, C, 80n], [3, C, A, 60n]].map(([n, debtor, creditor, x]) => ({ id: id(n), debtor, creditor, amount: String(x * U), version: 1, weight: 1, partial_allowed: true }));
const snapshot = { network: "Test SDF Network ; September 2015", contract_id: "x", token_id: "x", ledger: 1, objective_version: 1, parties: [A, B, C].map((address) => ({ address, balance: "0", reserve: "0", max_debit: "0", min_receipt: "0", policy_version: 1 })), edges };
const prop = (status) => ({ id: "prop_1", status, created_at: 1_797_000_000, batch_id: plan.batch_id, tx_hash: "ef".repeat(32), evidence_ledger: 77, verified_at: 1_797_000_600 });
const stages = [
  ["nothing yet", { rows: [], limits: 404, props: [] }, 1, "Add debts"], ["a debt to accept", { rows: list("Proposed", [100n, 60n]), limits: 404, props: [] }, 1, "Add debts"],
  ["accepted", { rows: list("Accepted", [100n, 60n]), limits: 404, props: [] }, 2, "Set your limits"], ["limits unknown", { rows: list("Accepted", [100n, 60n]), limits: 500, props: [] }, 2, "Set your limits"],
  ["limits set", { rows: list("Accepted", [100n, 60n]), limits: 200, props: [] }, 3, "Review the plan"], ["waiting for signatures", { rows: list("Accepted", [100n, 60n]), limits: 200, props: [prop("COLLECTING_APPROVALS")], inbox: [{}] }, 4, "Approve"],
  ["all signed", { rows: list("Accepted", [100n, 60n]), limits: 200, props: [prop("READY")] }, 5, "Settle"], ["outcome unknown", { rows: list("Accepted", [100n, 60n]), limits: 200, props: [prop("UNKNOWN")] }, 5, "Settle"], ["settled", { rows: list("Accepted", [20n, 0n]), limits: 200, props: [prop("CONFIRMED")] }, 0, ""],
];
(async () => {
  const browser = await chromium.launch();
  await Promise.all([390, 1280].map(async (width) => {
    const page = await (await browser.newContext({ viewport: { width, height: 900 }, acceptDownloads: true })).newPage(); page.setDefaultTimeout(15_000); const errors = []; page.on("pageerror", (e) => errors.push(e.message)); let now;
    await page.route("https://soroban-testnet.stellar.org/**", (r) => r.abort());
    await page.route("**/v1/**", (r) => { const p = new URL(r.request().url()).pathname; const ok = (json) => r.fulfill({ json });
      if (p === "/v1/config") return ok({ network: "testnet", passphrase: snapshot.network, contract_id: "x", settlement_token_id: "CTOKEN", settlement_asset: { code: "USDC" } }); if (p === "/v1/session") return ok({ authenticated: true, address: A, orgs: [org] });
      if (p === "/v1/obligations") return ok({ obligations: now.rows }); if (p.startsWith("/v1/policies/")) return now.limits === 200 ? ok({ policy: { enabled: true } }) : r.fulfill({ status: now.limits, json: { error: { code: now.limits === 404 ? "NOT_FOUND" : "INTERNAL", message: "x" } } });
      if (p.endsWith("/proposals/prop_1")) return ok({ proposal: now.props[0], plan, snapshot, result: null, approvals: { required: [], have: [] }, attempts: [] }); if (p.endsWith("/proposals")) return ok({ proposals: now.props }); if (p === "/v1/me/inbox") return ok({ inbox: now.inbox ?? [] });
      return ok({ networks: [], invitations: [], events: [], actions: [], members: [] }); });
    for (const [what, state, step, name] of stages) {
      now = state; await page.goto(`${BASE}/app`); const steps = page.locator("ol > li").filter({ hasText: /^\d\. / }); await steps.first().waitFor(); await page.waitForTimeout(400); check(await steps.count() === 6 && await steps.filter({ hasText: "Done" }).count() === (step ? step - 1 : 6), `${width}px, ${what}: ${step ? step - 1 : 6} of 6 steps are done`);
      if (step) check((await page.locator('li[aria-current="step"]').innerText()).startsWith(`${step}. ${name}`) && await page.locator('li[aria-current="step"] a').count() === 1, `${width}px, ${what}: the next step is "${name}", with one button`);
    }
    check(/20(\.0+)? ?(USDC)? is still owed/.test(await page.getByRole("note").filter({ hasText: "still owed" }).innerText()), `${width}px: after settling, it says that 20 stays open for the next settlement`); await page.screenshot({ path: `${out}/first-settled-${width}.png`, fullPage: true });
    await page.evaluate(axe); const bad = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] })).violations.map((v) => `${v.id}: ${v.nodes[0].target}`)); check(!bad.length && await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width}px: accessible, no sideways scroll ${bad.join(" | ")}`);
    await page.getByRole("link", { name: "Open statements" }).click(); const button = page.getByRole("button", { name: "Download my statement" }); const [file] = await Promise.all([page.waitForEvent("download"), button.click()]); const lines = fs.readFileSync(await file.path(), "utf8").trim().split("\n");
    check(lines.length === 5 && lines.slice(1).every((l) => l.includes("confirmed") && l.includes("ef".repeat(32)) && l.includes("CTOKEN")) && !lines.join().includes(id(2)), `${width}px: the statement has this company's two invoices and two payments, and not the other companies' invoice`);
    const said = await page.getByText("Every settlement adds up").innerText(); check(/80\.0000000 that you owed and 60\.0000000 that was owed to you\. Cash: 20\.0000000 paid and 0\.0000000 received/.test(said), `${width}px: it sums up 80 and 60 cleared, 20 paid`); check(!errors.length, `${width}px: no page errors ${errors}`);
  })); await browser.close(); console.log("PASS");
})().catch((e) => { console.error(e.message); process.exit(1); });
