// Standard mode: everyone sees each creditor's priority, and what a plan leaves out, before agreeing to anything.
// The API and the contract are stand-ins answering in the real formats, so this needs no account and signs nothing.
// Only the current ledger number is read from Testnet.
let chromium; try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require("@playwright/test")); }
const { Keypair, TransactionBuilder, nativeToScVal, scValToNative, xdr, SorobanDataBuilder } = require("@stellar/stellar-sdk"); const path = require("node:path"); const fs = require("node:fs");
const BASE = process.env.BASE || "http://localhost:3100"; const out = process.env.OUT || path.join(require("node:os").tmpdir(), "standard-qa"); fs.mkdirSync(out, { recursive: true });
const axe = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8"); const check = (ok, what) => { if (!ok) throw new Error(`CHECK FAILED: ${what}`); console.log(`ok  ${what}`); };
const [A, B, C] = [0, 1, 2].map(() => Keypair.random().publicKey()); const U = 10_000_000n; const id = (n) => String(n).repeat(64); const day = Math.floor(Date.now() / 86_400_000) * 86_400;
const row = (n, debtor, creditor, amount, priority, due = 0, state = "Accepted") => ({ id: id(n), debtor, creditor, original_amount: String(amount * U), remaining: String(amount * U), state, version: 1, due, priority, partial_allowed: 1, created_ledger: 1, verified_ledger: 2 });
const rows = [row(1, A, B, 100n, 5, day - 86_400), row(2, B, C, 80n, 1), row(3, C, A, 60n, 1), row(4, A, C, 40n, 7), row(5, A, B, 30n, 9, day + 5 * 86_400, "Proposed")];
const plan = { batch_id: "ab".repeat(32), cert_hash: "cd".repeat(32), token: "C".padEnd(56, "A"), expires_ledger: 999, participants: [A, B, C].map((address) => ({ address })), expected_net: [20n, -10n, -10n].map((x) => String(x * U)), clearings: [[1, 80n], [2, 70n], [3, 60n]].map(([n, x]) => ({ id: id(n), amount: String(x * U) })) };
const snapshot = { network: "Test SDF Network ; September 2015", contract_id: "x", token_id: "x", ledger: 1, objective_version: 1, parties: [A, B, C].map((address) => ({ address, balance: "0", reserve: "0", max_debit: "0", min_receipt: "0", policy_version: 1 })), edges: rows.slice(0, 3).map((r) => ({ id: r.id, debtor: r.debtor, creditor: r.creditor, amount: r.remaining, version: 1, weight: r.id === id(1) ? 20 : 1, partial_allowed: true })) };
const org = { id: "org_1", name: "Northwind", kind: "company", role: "owner" };
const api = (u, method) => {
  const p = u.pathname; if (p === "/v1/config") return { network: "testnet", passphrase: snapshot.network, contract_id: "x", settlement_token_id: "x", settlement_asset: { code: "USDC" } };
  if (p === "/v1/session") return { authenticated: true, address: A, orgs: [org] }; if (p === "/v1/obligations") { const who = u.searchParams.get("party"); return { obligations: rows.filter((r) => r.debtor === who || r.creditor === who) }; }
  if (p.endsWith("/snapshots") && method === "POST") return { id: "snap_1", excluded: [{ id: id(4), reason: "a party has no active policy" }] }; if (p.endsWith("/proposals") && method === "POST") return { id: "prop_1" };
  if (p.endsWith("/proposals/prop_1")) return { proposal: { id: "prop_1", status: "COLLECTING_APPROVALS", solve_status: "OPTIMAL", batch_id: plan.batch_id }, plan, snapshot, result: { result: {}, verdict: { verified: true } }, approvals: { required: [A, B, C], have: [] }, attempts: [] };
  return { networks: [], invitations: [], events: [], inbox: [], proposals: [], actions: [], joint_actions: [], members: [] };
};
const sym = (s) => xdr.ScVal.scvSymbol(s); let chainDown = false; let chainPriority = null; let chainPartial = true; let slow = null; let listDown = false; let fullList = false; let sixteen = false;
const crowd = Array.from({ length: 16 }, () => Keypair.random().publicKey()); const many = Array.from({ length: 32 }, (_, i) => ({ ...row(1, crowd[i % 16], crowd[(i + (i < 16 ? 1 : 2)) % 16], 100n, 1), id: (i + 16).toString(16).padStart(64, "0") }));
function chain(body) { // answers get_obligation and get_delegation the way Soroban RPC does
  if (body.method !== "simulateTransaction") return null; const op = TransactionBuilder.fromXDR(body.params.transaction, snapshot.network).operations[0]; const call = op.func.invokeContract; const args = call.args.map(scValToNative); const name = call.functionName.toString();
  let value; if (name === "get_obligation") { const r = rows.find((x) => x.id === Buffer.from(args[0]).toString("hex")); value = xdr.ScVal.scvMap([["creditor", nativeToScVal(r.creditor, { type: "address" })], ["debtor", nativeToScVal(r.debtor, { type: "address" })], ["due", nativeToScVal(BigInt(r.due), { type: "u64" })], ["original_amount", nativeToScVal(BigInt(r.original_amount), { type: "i128" })], ["partial_allowed", nativeToScVal(chainPartial)], ["priority", nativeToScVal(chainPriority ?? r.priority, { type: "u32" })], ["remaining", nativeToScVal(BigInt(r.remaining), { type: "i128" })], ["state", xdr.ScVal.scvVec([sym(r.state)])], ["version", nativeToScVal(1, { type: "u32" })]].map(([k, val]) => new xdr.ScMapEntry({ key: sym(k), val }))); }
  else value = xdr.ScVal.scvMap([["expires_ledger", nativeToScVal(4_000_000_000, { type: "u32" })], ["scope", nativeToScVal(7, { type: "u32" })]].map(([k, val]) => new xdr.ScMapEntry({ key: sym(k), val })));
  return { transactionData: new SorobanDataBuilder().build().toXDR("base64"), minResourceFee: "1", events: [], results: [{ auth: [], xdr: value.toXDR("base64") }], latestLedger: 100 };
}
(async () => {
  const browser = await chromium.launch();
  for (const width of [390, 768, 1280]) {
    chainDown = false; const page = await (await browser.newContext({ viewport: { width, height: 900 } })).newPage(); page.setDefaultTimeout(15_000); const errors = []; page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/v1/**", (r) => listDown && /\/v1\/obligations\?/.test(r.request().url()) ? r.abort() : fullList && /\/v1\/obligations\?/.test(r.request().url()) ? r.fulfill({ json: { obligations: Array.from({ length: 200 }, () => rows[0]) } }) : sixteen && /\/v1\/obligations\?/.test(r.request().url()) ? r.fulfill({ json: { obligations: many } }) : r.fulfill({ json: api(new URL(r.request().url()), r.request().method()) }));
    await page.route("https://soroban-testnet.stellar.org/**", async (r) => { const b = r.request().postDataJSON(); if (chainDown) return r.abort(); if (b.method === "getHealth") return r.continue(); let result; try { result = chain(b); } catch (e) { errors.push(`stand-in chain: ${e.message}`); } if (slow && Buffer.from(b.params?.transaction ?? "", "base64").includes(Buffer.from(slow, "hex"))) await new Promise((f) => setTimeout(f, 1500)); return r.fulfill({ json: result ? { jsonrpc: "2.0", id: b.id, result } : { jsonrpc: "2.0", id: b.id, error: { code: 1, message: `not in this test: ${b.method}` } } }); });
    const tidy = async (where) => { await page.evaluate(axe); const bad = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] })).violations.map((v) => `${v.id}: ${v.nodes[0].target}`)); check(!bad.length, `${width}px ${where}: accessible ${bad.join(" | ")}`);
      check(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${width}px ${where}: no sideways scroll`); await page.screenshot({ path: `${out}/standard-${where.replace(/\W+/g, "-")}-${width}.png`, fullPage: true }); };

    // Debtor: before accepting
    chainDown = true; await page.goto(`${BASE}/app/obligations`); const open = page.getByRole("button", { name: `Open obligation ${"5".repeat(8)}…${"5".repeat(6)}` }); await open.click(); const dialog = page.getByRole("dialog"); const accept = dialog.getByRole("button", { name: "Accept", exact: true });
    await dialog.getByText("could not be read from Stellar").waitFor(); check(await accept.isDisabled(), "without the chain's answer, Accept stays off and the page says why");
    chainDown = false; await dialog.getByRole("button", { name: "Try again" }).click(); await dialog.getByText("Weight today").waitFor(); const text = (await dialog.innerText()).replace(/\s+/g, " ");
    check(/Creditor's priority\s*9 .*three times\. Weight today: 27\./i.test(text) && await accept.isEnabled(), `the debtor sees priority 9 and its weight today before Accept can be pressed (${text.match(/Creditor.s priority.{0,120}/i)?.[0]})`); await tidy("accept");
    await page.keyboard.press("Escape"); chainPriority = 1000; await open.click(); await dialog.getByText("1000", { exact: true }).waitFor(); check(true, "the priority comes from the chain, not from the API"); chainPriority = null; await page.keyboard.press("Escape");
    chainPartial = false; await open.click(); await dialog.getByText("different from the one in this list").waitFor(); check(await accept.isDisabled() && /Not allowed/.test(await dialog.innerText()), "terms that differ from Stellar cannot be accepted, partial discharge included"); chainPartial = true; await page.keyboard.press("Escape");
    slow = id(1); const other = page.getByRole("button", { name: `Open obligation ${"1".repeat(8)}…${"1".repeat(6)}` }); await other.click(); await page.keyboard.press("Escape"); await open.click(); await dialog.getByText("Weight today").waitFor(); await page.waitForTimeout(2500); check(await accept.isEnabled(), "a late answer about another invoice changes nothing"); slow = null; await page.keyboard.press("Escape");

    // Delegate: before accepting for someone else
    await page.getByLabel("Owner address").fill(B); await page.getByRole("button", { name: "Check my delegation" }).click(); await page.getByLabel("Obligation id").fill(id(2)); const forOwner = page.getByRole("button", { name: "Accept for owner" }); check(await forOwner.isDisabled(), "a delegate cannot accept before seeing the obligation");
    await page.getByRole("button", { name: "Show the obligation" }).click(); await page.getByText("(the owner)").waitFor(); check(await forOwner.isEnabled(), "a delegate sees amount, due date and priority first");

    // Plan builder: nothing is dropped silently
    await page.goto(`${BASE}/app/engine?mode=standard`); await page.getByLabel(/Include obligation 1111/).check(); await page.getByLabel(/Include obligation 4444/).check(); check((await page.locator(".ws-foot").last().innerText()).includes("2 selected, 1 left out"), "the builder counts what is left out"); await tidy("builder");
    await page.getByRole("button", { name: /Build plan from/ }).click(); await page.getByText("a party has no active policy").waitFor(); check(page.url().endsWith("/app/engine?mode=standard"), "when an invoice is dropped, the builder stops and says why"); await page.getByRole("button", { name: "Open the plan" }).click(); await page.waitForURL(/settlements\/prop_1/);

    // Plan builder: a selection that cannot fit in one Stellar transaction is announced before the plan is built
    sixteen = true; await page.goto(`${BASE}/app/engine?mode=standard`); await page.getByRole("button", { name: "Select all" }).click(); const warning = page.getByText("32 debts between 16 companies"); await warning.waitFor(); check(/No money has moved.*Select fewer/.test(await warning.innerText()), "16 companies and 32 debts: the builder warns that they will not fit"); await tidy("too big");
    for (let k = 0; k < 4; k++) await page.locator("tbody input[type=checkbox]").nth(k).uncheck(); await page.getByText("28 debts between 16 companies").waitFor(); check(true, "28 debts: still a warning, because the event data would not fit"); await page.locator("tbody input[type=checkbox]").nth(4).uncheck(); await page.getByText("27 selected").waitFor(); check(!(await page.getByText("This may be too big").count()), "27 debts: no warning"); sixteen = false; await page.goto(`${BASE}/app/settlements/prop_1`);

    // Everyone: before approving
    const scope = page.getByRole("region", { name: "Invoices and priorities" }); await scope.getByText("(×4)").waitFor(); const shown = await scope.innerText();
    check((await page.getByRole("group", { name: "Verification status" }).innerText()).includes("Optimal for the selected invoices"), "the result is labelled optimal for the selected invoices");
    check(shown.includes("optimal for the selected invoices below, and only for those"), "the page limits the claim to the selected invoices"); const cells = await scope.getByRole("table").first().locator("tbody tr").first().locator("td").allInnerTexts();
    check(cells[5] === "5" && cells[6].startsWith("20"), "everyone sees the creditor's priority 5 and its weight 20 before approving"); const left = await scope.getByRole("table").nth(1).innerText(); check(left.includes("4444") && !left.includes("5555") && left.includes("7"), "the accepted invoice outside the plan is listed as left out, and the unaccepted one is not");
    await tidy("approve"); fullList = true; await page.reload(); await scope.getByText("this list may be incomplete").waitFor(); check(!/shows no other/.test(await scope.innerText()), "a shortened list never says that nothing is left out"); fullList = false;
    listDown = true; await page.reload(); await scope.getByText("You can approve after it loads").waitFor(); check(true, "without the list, approval waits"); listDown = false; check(!errors.length, `no page errors ${errors.join(" | ")}`);
  }
  await browser.close(); console.log("PASS");
})().catch((e) => { console.error(e.message); process.exit(1); });
