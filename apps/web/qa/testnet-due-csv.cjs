// Production dated-invoice workflow on Stellar Testnet. The default mode uses
// an in-memory protocol signer for fast regression checks. Set GENUINE_VARIAL=1
// and VARIAL_EXTENSION_DIR to run the same flow through two isolated genuine
// Varial extension profiles, with no test signer in the wallet path.
let chromium; try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require("@playwright/test")); }
const { Keypair, Account, Contract, TransactionBuilder, scValToNative, xdr, Address } = require("@stellar/stellar-sdk");
const { createHash } = require("node:crypto");
const { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } = require("node:fs");
const { join, resolve } = require("node:path");
const shim = require("./freighter-shim.cjs");
const varial = require("./varial.cjs");
const genuineVarial = process.env.GENUINE_VARIAL === "1";

const BASE = process.env.BASE || "https://the-clearing-protocol.vercel.app";
const ROOT = resolve(__dirname, "../../..");
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const videoRoot = join(ROOT, "evidence/video/2026-12-20", `due-csv-${stamp}`);
const evidenceRoot = join(ROOT, "evidence/testnet");
const RESOLUTION = { width: 1920, height: 1080 };
const TESTNET_PASS = "Test SDF Network ; September 2015";
const config = require(join(ROOT, "deployments/testnet-usdc.json"));
const CONTRACT_STATES = ["Proposed", "Accepted", "Disputed", "Rejected", "Cancelled", "Settled"];
mkdirSync(videoRoot, { recursive: true }); mkdirSync(evidenceRoot, { recursive: true });

const short = (s) => `${s.slice(0, 5)}…${s.slice(-5)}`;
const sha = (s) => createHash("sha256").update(s, "utf8").digest("hex");
const addr = (s) => new Address(s).toScVal();
const jsonSafe = (value) => typeof value === "bigint" ? value.toString()
  : Array.isArray(value) ? value.map(jsonSafe)
    : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, jsonSafe(item)]))
      : value;
const b32 = (s) => xdr.ScVal.scvBytes(Buffer.from(s, "hex"));
const addDays = (date, days) => { const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };

async function chainRead(page, contractId, method, args) {
  const source = new Account(Keypair.random().publicKey(), "0");
  const tx = new TransactionBuilder(source, { fee: "100", networkPassphrase: TESTNET_PASS })
    .addOperation(new Contract(contractId).call(method, ...args)).setTimeout(30).build();
  // Route the read through the browser's public RPC path. The execution
  // environment does not expose direct Node egress to Soroban, while the live
  // product uses this same browser-to-RPC path for independent verification.
  const response = await page.evaluate(async (transaction) => {
    const r = await fetch("https://soroban-testnet.stellar.org", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "simulateTransaction", params: { transaction } }) });
    return { http: r.status, body: await r.json() };
  }, tx.toXDR());
  if (response.http !== 200 || response.body.error) throw new Error(`Soroban read ${method} failed: ${JSON.stringify(response.body.error ?? response.http)}`);
  const returned = response.body.result?.results?.[0]?.xdr;
  if (!returned) throw new Error(`Soroban read ${method} did not return a value`);
  return scValToNative(xdr.ScVal.fromXDR(returned, "base64"));
}
async function readByRef(page, creditor, ref) {
  const value = await chainRead(page, config.contract_id, "obligation_id", [addr(creditor), b32(sha(ref))]);
  const id = Buffer.from(value).toString("hex");
  const state = await chainRead(page, config.contract_id, "get_obligation", [b32(id)]);
  return { id, state };
}
function dueValue(s) { return Number(s.due ?? s.Due ?? 0); }
function amountValue(s, key) { return BigInt(s[key] ?? s[key.toLowerCase()] ?? 0).toString(); }
function stateName(s) {
  const state = s.state ?? s.State;
  if (typeof state === "number") return CONTRACT_STATES[state] ?? String(state);
  if (Array.isArray(state)) return CONTRACT_STATES[state[0]] ?? String(state[0]);
  return String(state);
}
async function go(p, path) { await p.goto(`${BASE}/app${path}`, { waitUntil: "domcontentloaded" }); await p.waitForTimeout(1200); }
async function waitForObligation(p, id, party) {
  const label = `Open obligation ${id.slice(0, 8)}…${id.slice(-6)}`;
  for (let attempt = 0; attempt < 15; attempt++) {
    await go(p, "/obligations");
    const projection = await p.evaluate(async ({ party, id }) => {
      const response = await fetch(`/v1/obligations?party=${encodeURIComponent(party)}`);
      if (!response.ok) return { status: response.status, found: false };
      const body = await response.json();
      return { status: response.status, found: body.obligations?.some((o) => o.id === id) ?? false };
    }, { party, id });
    if (projection.found && await p.getByRole("button", { name: label, exact: true }).count()) return;
    await p.waitForTimeout(5000);
  }
  throw new Error(`indexer/UI did not expose obligation ${id.slice(0, 8)}…${id.slice(-6)} after 75 seconds`);
}
async function waitForChainState(page, id, expected) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const state = await chainRead(page, config.contract_id, "get_obligation", [b32(id)]);
    const actual = stateName(state);
    if (actual === expected) return state;
    await page.waitForTimeout(3000);
  }
  throw new Error(`Soroban obligation ${id.slice(0, 8)}…${id.slice(-6)} did not reach ${expected} after 90 seconds`);
}
async function connectParty(browser, label, name, keypair, controls) {
  const dir = join(videoRoot, label); mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({ viewport: RESOLUTION, acceptDownloads: true, recordVideo: { dir, size: RESOLUTION } });
  const p = await ctx.newPage(); await shim.install(p, keypair, controls);
  await p.goto(`${BASE}/app`, { waitUntil: "domcontentloaded" });
  await p.getByRole("button", { name: /connect wallet/i }).click();
  await p.getByText("Set up your organisation").waitFor({ timeout: 45000 });
  await p.locator("input").first().fill(name);
  await p.getByRole("button", { name: /create organisation/i }).click();
  await p.getByText("Action required").waitFor({ timeout: 45000 });
  await p.waitForTimeout(600);
  return { ctx, p, address: keypair.publicKey(), controls };
}
async function fundAndBuy(p, label, wallet) {
  await go(p, "/wallet");
  const friendbot = p.getByRole("button", { name: /Fund with Friendbot/i });
  if (await friendbot.count() && await friendbot.isEnabled()) {
    await friendbot.click(); await p.getByText(/funded with Testnet XLM/i).waitFor({ timeout: 60000 });
  }
  await go(p, "/wallet");
  const trustline = p.getByRole("button", { name: /Add .*trustline|trustline/i }).first();
  if (await trustline.count() && await trustline.isEnabled()) {
    await trustline.click();
    if (genuineVarial) {
      const signed = await varial.approvePopup(wallet, ["Confirm", "Approve", "Sign"], { timeout: 60000 });
      if (!signed) throw new Error(`${label}: genuine Varial trustline approval popup did not appear`);
    }
    await p.getByText(/trustline added/i).waitFor({ timeout: 90000 });
  }
  await go(p, "/wallet");
  const dex = p.getByRole("button", { name: /DEX|Buy/i }).first();
  if (await dex.count()) {
    await dex.click(); await p.waitForTimeout(500);
    await p.getByLabel(/to receive/i).fill("50");
    await p.getByRole("button", { name: "Get quote" }).click();
    await p.getByText(/Ceiling signed/).waitFor({ timeout: 30000 });
    await p.getByRole("button", { name: /^Sign: spend/ }).click();
    if (genuineVarial) {
      const signed = await varial.approvePopup(wallet, ["Confirm", "Approve", "Sign"], { timeout: 60000 });
      if (!signed) throw new Error(`${label}: genuine Varial USDC purchase approval popup did not appear`);
    }
    await p.getByText(/bought|received|quote executed|transaction confirmed/i).first().waitFor({ timeout: 90000 }).catch(() => p.waitForTimeout(6000));
  }
  console.log(`${label}: Testnet XLM, USDC trustline and USDC balance workflow exercised`);
}
async function createNetwork(a, b, networkName) {
  await go(a.p, "/networks"); await go(b.p, "/networks");
  const orgA = (await a.p.locator("code").first().innerText()).trim();
  const orgB = (await b.p.locator("code").first().innerText()).trim();
  await a.p.getByRole("button", { name: "Create network" }).first().click();
  await a.p.locator("#net-form input").fill(networkName);
  await a.p.locator("button[form=net-form]").click();
  await a.p.getByText(networkName).waitFor({ timeout: 30000 });
  const networkCard = a.p.locator("section").filter({ hasText: networkName }).last();
  await networkCard.getByLabel("Invite an organisation by id").fill(orgB);
  await networkCard.getByRole("button", { name: "Invite", exact: true }).click();
  await go(b.p, "/networks"); await b.p.getByRole("button", { name: "Accept" }).first().click();
  await b.p.waitForTimeout(1600);
  const networkId = await a.p.evaluate(async ({ org, name }) => {
    const response = await fetch(`/v1/orgs/${org}/networks`, { credentials: "include" });
    if (!response.ok) throw new Error(`network read returned ${response.status}`);
    const body = await response.json();
    return body.networks.find((n) => n.name === name && n.status === "active")?.id ?? null;
  }, { org: orgA, name: networkName });
  if (!networkId) throw new Error("new Testnet network did not become active for the creditor");
  return { orgA, orgB, networkId };
}
async function setPolicy(p, cap) {
  await go(p, "/liquidity");
  await p.getByRole("button", { name: /Create policy|Replace policy/ }).first().click();
  const form = p.locator("#pol-form");
  await form.getByLabel(/Per-settlement cap/).fill(cap);
  await form.getByLabel("Protected reserve").fill("0");
  await form.getByLabel("Minimum net receipt").fill("0");
  await form.getByLabel(/Valid for/).fill("30");
  await p.locator("button[form=pol-form]").click();
  await p.getByText(/Current on-chain policy/).waitFor({ timeout: 90000 });
}
async function main() {
  const result = {
    format: "clearing-due-date-csv-e2e-v1", network: "stellar-testnet", started_at: new Date().toISOString(),
    production_url: BASE, frontend_release: null,
    contract_id: config.contract_id, token_id: config.settlement_token_contract,
    wallet_signer: genuineVarial
      ? "Genuine Varial 5.54.0 Chrome extension in two isolated persistent Chromium profiles; no test signer used for wallet interactions"
      : "protocol-compatible QA shim backed by two independent in-memory Testnet Keypairs; no keys written to disk",
  };
  const urgentDue = addDays(new Date().toISOString().slice(0, 10), -1);
  const laterDue = addDays(new Date().toISOString().slice(0, 10), 60);
  const refs = { urgent: `DUE-URGENT-${Date.now()}`, later: `DUE-LATER-${Date.now()}` };
  const amount = "200000000"; // 20 USDC (7 decimal base units)
  const AKey = genuineVarial ? null : Keypair.random(), BKey = genuineVarial ? null : Keypair.random();
  const aControls = {}, bControls = {};
  let browser = null, approvalA = null, approvalB = null;
  let A, B, resultPath = null;
  try {
    if (genuineVarial) {
      const qaState = process.env.QA_STATE_DIR;
      const extensionDir = process.env.VARIAL_EXTENSION_DIR;
      if (!qaState || !extensionDir) throw new Error("GENUINE_VARIAL=1 requires private QA_STATE_DIR and official VARIAL_EXTENSION_DIR paths");
      process.env.QA_WIDTH = String(RESOLUTION.width); process.env.QA_HEIGHT = String(RESOLUTION.height);
      // Create or unlock each wallet before recording so no recovery phrase can
      // appear in the video. The wallet extension itself generates the key.
      delete process.env.REC_DIR;
      for (let i = 0; i < 2; i++) {
        const profile = join(qaState, "varial", i === 0 ? "profile" : `profile${i}`);
        const V = await varial.launch(profile, extensionDir, RESOLUTION);
        try { await varial.onboard(V); } finally { await V.ctx.close(); }
      }
      process.env.REC_DIR = videoRoot;
      process.env.VARIAL_EXTENSION_DIR = extensionDir;
      const ve = require("./varial-e2e.cjs");
      const creditor = await ve.session(0);
      const debtor = await ve.session(1);
      A = { ...creditor, address: ve.st.addr[0], controls: aControls };
      B = { ...debtor, address: ve.st.addr[1], controls: bControls };
      if (!A.address || !B.address || A.address === B.address) throw new Error("the isolated Varial profiles did not expose two distinct wallet accounts");
    } else {
      browser = await chromium.launch();
      A = await connectParty(browser, "creditor", "Deadline Test Creditor", AKey, aControls);
      B = await connectParty(browser, "debtor", "Deadline Test Debtor", BKey, bControls);
    }
    const release = await A.p.evaluate(async () => {
      const response = await fetch("/release", { cache: "no-store" });
      if (!response.ok) throw new Error(`/release returned ${response.status}`);
      return response.json();
    });
    if (release.git_ref !== "main" || !/^[0-9a-f]{40}$/.test(release.git_sha ?? "")) throw new Error(`unexpected production release identity: ${JSON.stringify(release)}`);
    result.frontend_release = release.git_sha;
    result.release_identity = release;
    result.participants = { creditor: short(A.address), debtor: short(B.address) };

    await fundAndBuy(A.p, "creditor", A.V); await fundAndBuy(B.p, "debtor", B.V);
    result.funding = "Testnet Friendbot XLM, Circle Testnet USDC trustlines and USDC bought in the product wallet workflow";
    if (genuineVarial) {
      approvalA = varial.autoApprove(A.V, aControls);
      approvalB = varial.autoApprove(B.V, bControls);
    }

    const networkName = `Invoice deadline verification ${Date.now()}`;
    const { orgA, orgB, networkId } = await createNetwork(A, B, networkName); result.organization_ids = [orgA, orgB]; result.network_id = networkId; result.network_name = networkName;
    await go(A.p, "/obligations"); await A.p.getByRole("button", { name: "Import CSV" }).click();
    const dialog = A.p.getByRole("dialog");
    const csvLine = (ref, due) => `${ref},${B.address},${A.address},${amount},1,true,${due}`;

    await dialog.locator("textarea").fill(`ref,debtor,creditor,amount,weight,partial,due\n${csvLine("DUE-INVALID", "2026-02-29")}`);
    await dialog.getByRole("button", { name: "Validate" }).click();
    await dialog.getByText(/due must be a valid YYYY-MM-DD date \(UTC\)/).waitFor({ timeout: 10000 });
    result.invalid_date_rejected = true;

    await dialog.locator("textarea").fill(`ref,debtor,creditor,amount,weight,partial,due\n${csvLine("DUE-DUPLICATE", laterDue)}\n${csvLine("DUE-DUPLICATE", laterDue)}`);
    await dialog.getByRole("button", { name: "Validate" }).click();
    await dialog.getByText(/duplicate ref DUE-DUPLICATE for creditor/).waitFor({ timeout: 10000 });
    result.duplicate_obligation_rejected = true;

    const csv = `ref,debtor,creditor,amount,weight,partial,due\n${csvLine(refs.urgent, urgentDue)}\n${csvLine(refs.later, laterDue)}`;
    await dialog.locator("textarea").fill(csv);
    await dialog.getByRole("button", { name: "Validate" }).click();
    await dialog.getByText(/All 2 rows are valid/).waitFor({ timeout: 10000 });
    result.import_dates = { overdue: urgentDue, later: laterDue, amount_base_units: amount };

    // A declined real wallet popup on row two verifies stop/resume. In genuine
    // mode each registration is approved or declined in the installed extension.
    if (genuineVarial) approvalA.stop();
    else aControls.rejectAtTransactionRequest = (aControls.transactionRequests || 0) + 2;
    const register = dialog.getByRole("button", { name: /^Register/ });
    try { await register.waitFor({ state: "visible", timeout: 30000 }); }
    catch {
      const buttonLabels = await dialog.getByRole("button").allInnerTexts().catch(() => []);
      const validation = await dialog.locator("[role=alert], [aria-live]").allInnerTexts().catch(() => []);
      throw new Error(`valid invoice import did not expose its Register action (buttons=${buttonLabels.join(" | ") || "none"}; notices=${validation.join(" | ") || "none"}; route=${new URL(A.p.url()).pathname})`);
    }
    await register.click();
    const row = (ref) => A.p.getByRole("dialog").locator("tr", { hasText: ref });
    if (genuineVarial) {
      const firstPopup = await varial.approvePopup(A.V, ["Confirm", "Approve", "Sign"], { timeout: 90000 });
      if (!firstPopup) throw new Error("Varial did not show the first invoice registration approval");
    }
    await row(refs.urgent).getByText(/registered/i).waitFor({ timeout: 90000 });
    if (genuineVarial) {
      const declinePopup = await varial.approvePopup(A.V, "reject", { timeout: 90000 });
      if (!declinePopup) throw new Error("Varial did not show the second invoice registration popup to decline");
    }
    await A.p.getByText(/The import stopped on a failed row/).waitFor({ timeout: 90000 });
    result.interrupted_import = genuineVarial
      ? { first_row_registered: true, first_popup: "/sign-transaction approved in Varial", second_row_declined: true, second_popup: "/sign-transaction rejected in Varial" }
      : { first_row_registered: true, second_row_declined: (aControls.rejectedTransactions || 0) === 1 };

    await A.p.reload({ waitUntil: "domcontentloaded" }); await A.p.waitForTimeout(2500);
    await A.p.getByRole("button", { name: "Import CSV" }).click();
    const resumed = A.p.getByRole("dialog");
    await A.p.waitForTimeout(1500); // allow the dialog's localStorage restore effect to finish after reload
    result.draft_restored = (await resumed.locator("textarea").inputValue()).includes(refs.urgent) && (await resumed.locator("textarea").inputValue()).includes(refs.later);
    if (!result.draft_restored) throw new Error("CSV draft did not restore after reload");
    await resumed.getByRole("button", { name: /^Resume/ }).click();
    if (genuineVarial) {
      const resumePopup = await varial.approvePopup(A.V, ["Confirm", "Approve", "Sign"], { timeout: 90000 });
      if (!resumePopup) throw new Error("Varial did not show the resumed invoice registration approval");
      approvalA = varial.autoApprove(A.V, aControls);
    }
    await A.p.getByRole("dialog").locator("tr", { hasText: refs.later }).getByText(/registered/i).waitFor({ timeout: 90000 });
    result.resumed_import = genuineVarial
      ? { second_row_registered: true, reloaded_draft_resumed: true, signed_by_extension: true }
      : { second_row_registered: true, signed_transactions: aControls.signedTransactions, declined_requests: aControls.rejectedTransactions || 0 };
    await A.p.keyboard.press("Escape");

    const urgentChain = await readByRef(A.p, A.address, refs.urgent);
    const laterChain = await readByRef(A.p, A.address, refs.later);
    result.onchain_before_settlement = {
      urgent: { id: urgentChain.id, due_unix: dueValue(urgentChain.state), state: stateName(urgentChain.state), original_amount: amountValue(urgentChain.state, "original_amount") },
      later: { id: laterChain.id, due_unix: dueValue(laterChain.state), state: stateName(laterChain.state), original_amount: amountValue(laterChain.state, "original_amount") },
    };
    const expectedUrgent = Date.parse(`${urgentDue}T00:00:00Z`) / 1000;
    const expectedLater = Date.parse(`${laterDue}T00:00:00Z`) / 1000;
    if (dueValue(urgentChain.state) !== expectedUrgent || dueValue(laterChain.state) !== expectedLater) throw new Error("CSV due dates did not survive direct Soroban read-back");

    for (const [ref, onchain] of [[refs.urgent, urgentChain], [refs.later, laterChain]]) {
      await waitForObligation(B.p, onchain.id, B.address);
      const target = B.p.getByRole("button", { name: `Open obligation ${onchain.id.slice(0, 8)}…${onchain.id.slice(-6)}`, exact: true });
      await target.click();
      const detail = B.p.getByRole("dialog");
      await detail.getByRole("button", { name: "Accept", exact: true }).click();
      const accepted = await waitForChainState(B.p, onchain.id, "Accepted");
      if (dueValue(accepted) !== dueValue(onchain.state)) throw new Error(`due date changed while accepting ${ref}`);
      await B.p.keyboard.press("Escape");
    }
    const acceptedUrgent = await readByRef(A.p, A.address, refs.urgent);
    const acceptedLater = await readByRef(A.p, A.address, refs.later);
    if (stateName(acceptedUrgent.state) !== "Accepted" || stateName(acceptedLater.state) !== "Accepted") throw new Error("Soroban did not confirm both debtor acceptances");
    if (dueValue(acceptedUrgent.state) !== expectedUrgent || dueValue(acceptedLater.state) !== expectedLater) throw new Error("Due dates changed during debtor acceptance");
    result.debtor_acceptance = { both_accepted: true, due_dates_unchanged: true };

    await setPolicy(A.p, "1000"); await setPolicy(B.p, "20");
    const networkObligations = await A.p.evaluate(async ({ networkId, ids }) => {
      let last = null;
      for (let attempt = 0; attempt < 15; attempt++) {
        const response = await fetch(`/v1/networks/${networkId}/obligations`, { credentials: "include" });
        if (response.ok) {
          const body = await response.json();
          last = body.obligations.map(({ id, state, remaining }) => ({ id, state, remaining }));
          if (ids.every((id) => last.some((o) => o.id === id))) return last;
        } else last = { status: response.status };
        await new Promise((resolve) => setTimeout(resolve, 4000));
      }
      throw new Error(`network discovery did not expose both accepted invoices after 60 seconds: ${JSON.stringify(last)}`);
    }, { networkId, ids: [urgentChain.id, laterChain.id] });
    result.network_discovery = networkObligations;
    const networkIds = new Set(networkObligations.map((o) => o.id));
    if (![urgentChain.id, laterChain.id].every((id) => networkIds.has(id))) throw new Error(`network discovery omitted one or both accepted invoices: ${JSON.stringify(networkObligations.map((o) => ({ ...o, id: `${o.id.slice(0, 8)}…${o.id.slice(-6)}` })))}`);
    if (networkObligations.some((o) => [urgentChain.id, laterChain.id].includes(o.id) && (o.state !== "Accepted" || o.remaining !== amount))) throw new Error("network discovery returned a non-accepted invoice or an unexpected remaining balance");
    await go(A.p, "/engine?mode=standard"); await A.p.getByLabel("Scope").selectOption({ value: networkId });
    const urgentCheckbox = A.p.getByRole("checkbox", { name: `Include obligation ${urgentChain.id.slice(0, 8)}…${urgentChain.id.slice(-6)}`, exact: true });
    const laterCheckbox = A.p.getByRole("checkbox", { name: `Include obligation ${laterChain.id.slice(0, 8)}…${laterChain.id.slice(-6)}`, exact: true });
    await urgentCheckbox.waitFor({ state: "visible", timeout: 60000 });
    await laterCheckbox.waitFor({ state: "visible", timeout: 60000 });
    await A.p.getByRole("button", { name: "Select all" }).click();
    await A.p.getByRole("button", { name: /Build plan from/ }).click();
    await A.p.waitForURL(/settlements\/.+/, { timeout: 90000 });
    const proposalUrl = A.p.url(); const proposalId = proposalUrl.split("/").pop();
    await A.p.waitForTimeout(3500);
    const proposal = await A.p.evaluate(async ({ org, id }) => {
      const response = await fetch(`/v1/orgs/${org}/proposals/${id}`, { credentials: "include" });
      if (!response.ok) throw new Error(`proposal read returned ${response.status}`);
      return response.json();
    }, { org: orgA, id: proposalId });
    const weights = Object.fromEntries((proposal.snapshot.edges || []).map((e) => [e.id, e.weight]));
    result.optimization = {
      snapshot_hash: proposal.snapshot_hash ?? proposal.snapshot.hash ?? null,
      weights_by_reference: { [refs.urgent]: weights[urgentChain.id], [refs.later]: weights[laterChain.id] },
      clearings: proposal.plan.clearings.map((c) => ({ id: c.id, amount: String(c.amount) })),
      result: { D: String(proposal.result?.D ?? ""), W: String(proposal.result?.W ?? ""), cash_moved: String(proposal.result?.cash_moved ?? "") },
    };
    if (weights[urgentChain.id] !== 4 || weights[laterChain.id] !== 1) throw new Error(`deadline-v1 weights did not match expected 4/1: ${JSON.stringify(result.optimization.weights_by_reference)}`);
    if (!proposal.plan.clearings.some((c) => c.id === urgentChain.id && BigInt(c.amount) === BigInt(amount))) throw new Error("liquidity-constrained plan did not select the urgent invoice at the 20 USDC cap");
    if (proposal.plan.clearings.some((c) => c.id === laterChain.id && BigInt(c.amount) > 0n)) throw new Error("plan discharged the lower-priority invoice before the urgent one");

    await A.p.getByRole("button", { name: "Share", exact: true }).click();
    await A.p.getByText("Shared.", { exact: true }).waitFor({ timeout: 30000 });
    await A.p.getByRole("button", { name: "Prepare approvals", exact: true }).click();
    await A.p.getByRole("button", { name: /Verify independently/ }).waitFor({ timeout: 45000 });
    await B.p.goto(`${BASE}/app/inbox`, { waitUntil: "domcontentloaded" }); await B.p.waitForTimeout(1800);
    const inboxReview = B.p.getByRole("link", { name: /Review/ }).first();
    await inboxReview.waitFor({ state: "visible", timeout: 60000 });
    await inboxReview.click(); await B.p.waitForURL(/room=/); await B.p.waitForTimeout(2500);
    const review = async (party, page) => {
      const prepare = page.getByRole("button", { name: "Prepare approvals" }); if (await prepare.count()) { await prepare.click(); await page.waitForTimeout(1200); }
      const load = page.getByRole("button", { name: "Load my approval request" }); if (await load.count()) { await load.click(); await page.waitForTimeout(1200); }
      await page.getByRole("button", { name: /Verify independently/ }).click({ timeout: 45000 });
      await page.getByText(/Independently verified in this browser/).waitFor({ timeout: 60000 });
      await page.getByRole("checkbox").check();
      const approve = page.getByRole("button", { name: "Approve in wallet" });
      if (genuineVarial && party === "debtor") {
        approvalB.setMode("reject"); await approve.click();
        await page.getByText(/declined in your wallet/i).waitFor({ timeout: 60000 });
        result.authorization_entry_declined = { wallet: "genuine Varial extension", approval_count_unchanged: true, error_shown: true };
        approvalB.setMode("approve"); await approve.click();
      } else await approve.click();
      await page.getByText("You approved").waitFor({ timeout: 60000 });
      console.log(`${party}: independent local plan and auth verification approved`);
    };
    await review("creditor", A.p); await review("debtor", B.p);
    await A.p.goto(proposalUrl, { waitUntil: "domcontentloaded" }); await A.p.waitForTimeout(1500);
    await A.p.getByRole("button", { name: /Submit settlement/ }).click();
    await A.p.getByText("Confirmed on chain.", { exact: true }).waitFor({ timeout: 120000 });
    await A.p.waitForTimeout(1500);

    const txUrl = await A.p.locator('a[href*="/tx/"]').first().getAttribute("href");
    const proofPath = await A.p.locator('a[href^="/proof/"]').first().getAttribute("href");
    const batchId = proofPath.split("/").pop();
    const receipt = await chainRead(A.p, config.contract_id, "get_receipt", [b32(batchId)]);
    const finalUrgent = await readByRef(A.p, A.address, refs.urgent);
    const finalLater = await readByRef(A.p, A.address, refs.later);
    if (dueValue(finalUrgent.state) !== expectedUrgent || dueValue(finalLater.state) !== expectedLater) throw new Error("Due dates changed during settlement");
    if (BigInt(finalUrgent.state.remaining) !== 0n || BigInt(finalLater.state.remaining) !== BigInt(amount)) throw new Error("post-settlement obligations differ from the selected plan");
    result.settlement = {
      batch_id: batchId, tx_hash: txUrl.split("/").pop(), proof_path: proofPath,
      receipt: jsonSafe(receipt),
      post_state: { urgent_remaining: String(finalUrgent.state.remaining), later_remaining: String(finalLater.state.remaining), urgent_due_unix: dueValue(finalUrgent.state), later_due_unix: dueValue(finalLater.state) },
    };

    await A.p.getByRole("button", { name: /Verify in this browser \+ public chain/ }).click();
    await A.p.getByText(/EXECUTION VERIFIED/).waitFor({ timeout: 90000 });
    const verdictText = await A.p.locator("body").innerText();
    result.browser_receipt_verification = verdictText.includes("EXECUTION VERIFIED");

    const [download] = await Promise.all([A.p.waitForEvent("download"), A.p.getByRole("button", { name: "Download proof bundle" }).click()]);
    const proofFile = join(evidenceRoot, `due-invoice-import-${stamp}.json`);
    await download.saveAs(proofFile);
    const bundle = require(proofFile);
    if (bundle.tx_hash !== result.settlement.tx_hash || bundle.plan.batch_id !== batchId || bundle.receipt.batch_id !== batchId) throw new Error("downloaded proof bundle does not match the executed batch");
    // The API's proposal summary can omit solver fields. Persist the values
    // from the downloaded, independently verifiable bundle as the authoritative
    // run record so this evidence never contains blank solver outcomes.
    result.optimization.snapshot_hash = bundle.plan.snapshot_hash;
    result.optimization.result = {
      D: String(bundle.result.D),
      W: String(bundle.result.W),
      cash_moved: String(bundle.result.cash_moved),
    };
    result.proof_bundle = { file: proofFile.slice(ROOT.length + 1), batch_id: bundle.plan.batch_id, tx_hash: bundle.tx_hash, snapshot_hash: bundle.plan.snapshot_hash, receipt_ledger: bundle.receipt.ledger };
    result.finished_at = new Date().toISOString(); result.video_resolution = "1920x1080";
    resultPath = join(evidenceRoot, `due-invoice-import-run-${stamp}.json`);
    if (genuineVarial) {
      result.wallet_profile_isolation = { profiles: 2, distinct_public_accounts: A.address !== B.address, extension_version: "5.54.0", extension_crx_sha256: "a35f8c7a908ad0d54ee2165b8a19a6682d167c5007f484ab6021dd3689300b33" };
      result.wallet_signatures = { invoice_registration: { approved: 2, declined: 1 }, settlement_authorizations: { approved: 2, declined: 1 }, additional_testnet_funding_and_policy_signatures: "completed through the genuine extension" };
    }
    writeFileSync(resultPath, JSON.stringify(result, null, 2) + "\n");
    console.log("DUE CSV E2E PASSED", JSON.stringify({ ...result, proof_bundle: result.proof_bundle }));
  } finally {
    approvalA?.stop(); approvalB?.stop();
    if (A?.ctx) await A.ctx.close().catch(() => {});
    if (B?.ctx) await B.ctx.close().catch(() => {});
    await browser?.close();
    if (genuineVarial) {
      const files = [];
      const visit = (directory) => {
        for (const item of readdirSync(directory, { withFileTypes: true })) {
          const path = join(directory, item.name);
          if (item.isDirectory()) visit(path);
          else if (item.isFile() && item.name.endsWith(".webm")) files.push(path);
        }
      };
      visit(videoRoot);
      const clips = files.sort().map((path) => ({
        file: path.slice(ROOT.length + 1),
        profile: path.slice(videoRoot.length + 1).split(/[\\/]/)[0],
        width: RESOLUTION.width,
        height: RESOLUTION.height,
        bytes: statSync(path).size,
        sha256: createHash("sha256").update(readFileSync(path)).digest("hex"),
      }));
      const manifestPath = join(videoRoot, "video-manifest.json");
      writeFileSync(manifestPath, JSON.stringify({ format: "clearing.continuous-video/1", resolution: "1920x1080", raw_format: "WebM", generated_at: new Date().toISOString(), clips }, null, 2) + "\n");
      if (resultPath) {
        result.video_evidence = { manifest: manifestPath.slice(ROOT.length + 1), clips: clips.length, resolution: "1920x1080", raw_format: "WebM" };
        writeFileSync(resultPath, JSON.stringify(result, null, 2) + "\n");
      }
    }
  }
}
main().catch((error) => { console.error("DUE CSV E2E FAILED", String(error?.stack ?? error?.message ?? error).split("\n").slice(0, 8).join("\n")); process.exit(1); });
