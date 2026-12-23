// Standard mode: what the page says about money when answers get lost, and what it blocks until everything has been shown.
// The API is a stand-in. The plan, the authorization request and the wallet messages are real ones, checked by the page's own code.
// The pinned contract's code and the current ledger are read from Testnet. Nothing is sent to it.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { Address, Keypair, SorobanDataBuilder, TransactionBuilder, buildAuthorizationEntryPreimage, hash, nativeToScVal, scValToNative, xdr } from "@stellar/stellar-sdk";
import { buildPlan, planToScVal } from "@clearing-stellar/soroban";
import { transferPlan, type Snapshot } from "@clearing-stellar/schema";
import { loadSolver } from "../../../packages/optimizer/src/index";
import type { Page } from "@playwright/test";
const need = createRequire(__filename); const { install } = need("./freighter-shim.cjs"); let playwright: typeof import("@playwright/test"); try { playwright = need("playwright"); } catch { playwright = need("@playwright/test"); }
const BASE = process.env.BASE || "http://localhost:3100"; const PASS = "Test SDF Network ; September 2015"; const RPC = "https://soroban-testnet.stellar.org";
const pinned = JSON.parse(readFileSync(`${__dirname}/../../../deployments/testnet-usdc.json`, "utf8")); const contract: string = pinned.contract_id; const token: string = pinned.settlement_token_contract;
const check = (ok: unknown, what: string) => { if (!ok) throw new Error(`CHECK FAILED: ${what}`); console.log(`ok  ${what}`); };
const NONE = /No money moved/; const UNKNOWN = /cannot tell yet if money moved/;

async function main() {
  const { result } = await (await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getHealth" }) })).json(); const ledger: number = result.latestLedger;
  const U = 10_000_000n; const keys = [0, 1, 2].map(() => Keypair.random()); const [A, B, C] = keys.map((k) => k.publicKey()) as [string, string, string]; const id = (n: number) => String(n).repeat(64);
  const rows = ([[1, A, B, 100n], [2, B, C, 80n], [3, C, A, 60n], [4, A, C, 40n]] as const).map(([n, debtor, creditor, x]) => ({ id: id(n), debtor, creditor, original_amount: String(x * U), remaining: String(x * U), state: "Accepted", version: 1, due: 0, priority: 1, partial_allowed: 1, created_ledger: 1, verified_ledger: 2 }));
  const cap = String(1000n * U);
  const snapshot = { network: PASS, contract_id: contract, token_id: token, ledger, objective_version: 1, parties: [A, B, C].map((address) => ({ address, balance: cap, reserve: "0", max_debit: cap, min_receipt: "0", policy_version: 1 })), edges: rows.slice(0, 3).map((r) => ({ id: r.id, debtor: r.debtor, creditor: r.creditor, amount: r.remaining, version: 1, weight: 1, partial_allowed: true })) } as unknown as Snapshot;
  const solved = loadSolver(new Uint8Array(readFileSync(`${__dirname}/../public/solver/clearing_optimizer.wasm`)))(snapshot);
  const { plan } = buildPlan({ snapshot, result: solved, contractId: contract, token, expiresLedger: ledger + 2000 }); const plain = JSON.parse(JSON.stringify(plan, (_, v) => (typeof v === "bigint" ? String(v) : v)));
  const call = (to: string, functionName: string, args: xdr.ScVal[], subInvocations: xdr.SorobanAuthorizedInvocation[] = []) => new xdr.SorobanAuthorizedInvocation({ function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(new xdr.InvokeContractArgs({ contractAddress: Address.fromString(to).toScAddress(), functionName, args })), subInvocations });
  const request = (who: string) => {
    const pays = transferPlan(plan.participants.map((p) => p.address), plan.expected_net).filter((t) => t.from === who).map((t) => call(token, "transfer", [Address.fromString(t.from).toScVal(), Address.fromString(t.to).toScVal(), nativeToScVal(t.amount, { type: "i128" })]));
    const valid_until = ledger + 700; const entry = new xdr.SorobanAuthorizationEntry({ credentials: xdr.SorobanCredentials.sorobanCredentialsAddress(new xdr.SorobanAddressCredentials({ address: Address.fromString(who).toScAddress(), nonce: 7n as any, signatureExpirationLedger: valid_until, signature: xdr.ScVal.scvVoid() })), rootInvocation: call(contract, "settle", [planToScVal(plan)], pays) });
    const preimage = buildAuthorizationEntryPreimage(entry, valid_until, PASS).toXDR("base64");
    return { address: who, entry_xdr: entry.toXDR("base64"), preimage_xdr: preimage, valid_until, payload_sha256: Buffer.from(hash(Buffer.from(preimage, "base64"))).toString("hex") };
  };
  const org = { id: "org_1", name: "Northwind", kind: "company", role: "owner" };

  // The world the page sees. Each scene changes it.
  type Answer = { status: number; json: unknown } | "lost";
  let status = "READY"; let attempts: { id: string; tx_hash: string; status: string }[] = []; let read: Answer | null = null; let execute: () => Answer = () => ({ status: 202, json: {} }); let list: "up" | "lost" = "up"; let chain: "up" | "lost" = "up"; let policy: Answer = { status: 404, json: { error: { code: "NOT_FOUND", message: "no policy" } } }; const approvals: any[] = [];
  const api = (u: URL, method: string, body: any): Answer => {
    const ok = (json: unknown): Answer => ({ status: 200, json }); const p = u.pathname;
    if (p === "/v1/config") return ok({ network: "testnet", passphrase: PASS, contract_id: contract, settlement_token_id: token, settlement_asset: { code: "USDC" } });
    if (p === "/v1/session") return ok({ authenticated: true, address: A, orgs: [org] });
    if (p === "/v1/obligations") { const who = u.searchParams.get("party"); return list === "lost" ? "lost" : ok({ obligations: rows.filter((r) => r.debtor === who || r.creditor === who) }); }
    if (p.endsWith("/execute")) return execute();
    if (p.endsWith("/prepare-auth")) return ok({ requests: [A, B, C].map(request) });
    if (p.endsWith("/approvals")) { approvals.push(body); return ok({}); }
    if (p.startsWith("/v1/policies/")) return policy;
    if (p.startsWith("/v1/receipts/")) return read ?? { status: 404, json: { error: { code: "NOT_FOUND", message: "no such receipt" } } };
    if (p.endsWith("/proposals/prop_1") && method === "GET") return read ?? ok({ proposal: { id: "prop_1", status, solve_status: "OPTIMAL", batch_id: plan.batch_id, evidence_ledger: 5, tx_hash: "ef".repeat(32) }, plan: plain, snapshot, result: { result: {}, verdict: { verified: true } }, approvals: { required: [A, B, C], have: status === "COLLECTING_APPROVALS" ? [] : [A, B, C] }, attempts });
    return ok({ networks: [], invitations: [], events: [], inbox: [], proposals: [], actions: [], joint_actions: [], members: [] });
  };
  const map = (o: Record<string, xdr.ScVal>) => xdr.ScVal.scvMap(Object.keys(o).sort().map((k) => new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol(k), val: o[k]! }))); const i128 = (v: string | bigint) => nativeToScVal(BigInt(v), { type: "i128" }); const u32 = (n: number) => nativeToScVal(n, { type: "u32" }); const u64 = (n: number) => nativeToScVal(BigInt(n), { type: "u64" }); const addr = (a: string) => nativeToScVal(a, { type: "address" });
  const simulated = (transaction: string) => { // answers like Soroban RPC
    const op = TransactionBuilder.fromXDR(transaction, PASS).operations[0] as any; const c = op.func.invokeContract; const name = c.functionName.toString(); const args = c.args.map(scValToNative); let v: xdr.ScVal;
    if (name === "get_obligation") { const r = rows.find((x) => x.id === Buffer.from(args[0]).toString("hex"))!; v = map({ creditor: addr(r.creditor), debtor: addr(r.debtor), due: u64(0), original_amount: i128(r.original_amount), partial_allowed: nativeToScVal(true), priority: u32(1), remaining: i128(r.remaining), state: xdr.ScVal.scvVec([xdr.ScVal.scvSymbol("Accepted")]), version: u32(1) }); }
    else if (name === "get_policy") v = map({ enabled: nativeToScVal(true), max_debit: i128(cap), min_balance: i128("0"), min_receipt: i128("0"), period_budget: i128("0"), valid_until_ledger: u32(ledger + 90_000), version: u32(1) });
    else if (name === "balance") v = i128(cap); else throw new Error(`not in this test: ${name}`);
    return { transactionData: new SorobanDataBuilder().build().toXDR("base64"), minResourceFee: "1", events: [], results: [{ auth: [], xdr: v.toXDR("base64") }], latestLedger: ledger };
  };
  const browser = await playwright.chromium.launch(); const errors: string[] = [];
  const reset = () => { status = "READY"; attempts = []; read = null; execute = () => ({ status: 202, json: {} }); list = "up"; chain = "up"; policy = { status: 404, json: { error: { code: "NOT_FOUND", message: "no policy" } } }; approvals.length = 0; };
  const scene = async (name: string, path: string, play: (page: Page) => Promise<void>) => {
    reset(); const context = await browser.newContext({ viewport: { width: 1280, height: 900 } }); const page: Page = await context.newPage(); page.setDefaultTimeout(20_000); page.on("pageerror", (e) => errors.push(`${name}: ${e.message}`)); await install(page, keys[0]);
    await page.route("**/v1/**", (r) => { const a = api(new URL(r.request().url()), r.request().method(), r.request().postDataJSON()); return a === "lost" ? r.abort() : r.fulfill(a); });
    await page.route(`${RPC}/**`, (r) => { const b = r.request().postDataJSON(); if (chain === "lost") return r.abort(); if (b.method !== "simulateTransaction") return r.continue(); return r.fulfill({ json: { jsonrpc: "2.0", id: b.id, result: simulated(b.params.transaction) } }); });
    console.log(`-- ${name}`); await page.goto(`${BASE}${path}`); await play(page); await context.close();
  };
  const SETTLEMENT = "/app/settlements/prop_1"; const submit = (p: Page) => p.getByRole("button", { name: "Submit settlement to Stellar Testnet" }); const said = async (p: Page) => (await p.locator("main").first().innerText()).replace(/\s+/g, " "); const confirmed = (p: Page) => p.getByText("Confirmed on chain.").waitFor();
  const refuse = (code: string, s: number, message = "no"): Answer => ({ status: s, json: { error: { code, message } } });

  await scene("submitted, then every read is lost", SETTLEMENT, async (p) => {
    execute = () => { read = "lost"; return { status: 202, json: { status: "SUBMITTING" } }; }; await submit(p).click(); await p.getByText("The latest state could not be read.").waitFor();
    check(UNKNOWN.test(await said(p)) && !NONE.test(await said(p)), "it says that we cannot tell, never that nothing moved"); check(await submit(p).isDisabled(), "it does not offer to submit again");
    status = "CONFIRMED"; read = null; await confirmed(p); check(!UNKNOWN.test(await said(p)) && !NONE.test(await said(p)) && !(await p.getByText("could not be read").count()), "it keeps asking, shows the result and takes the message away");
  });
  await scene("the answer to the submit request is lost", SETTLEMENT, async (p) => {
    await p.clock.install(); execute = () => "lost"; await submit(p).click(); await p.locator("[data-code=NETWORK]").waitFor(); check(UNKNOWN.test(await said(p)) && !NONE.test(await said(p)) && await submit(p).isDisabled(), "it cannot tell, although the plan still reads READY, and does not offer to submit again");
    await p.clock.fastForward(65_000); await p.locator("[data-code=NOT_SUBMITTED]").waitFor(); check(NONE.test(await said(p)) && await submit(p).isEnabled(), "after a minute without a trace it says that nothing was submitted, and only then offers it again");
  });
  await scene("somebody else already settled it", SETTLEMENT, async (p) => { execute = () => { status = "CONFIRMED"; return refuse("CONFLICT", 409); }; await submit(p).click(); await confirmed(p); check(!NONE.test(await said(p)), "a conflict shows the settlement, not “no money moved”"); });
  await scene("a conflict, and the state cannot be read", SETTLEMENT, async (p) => { execute = () => { read = "lost"; return refuse("CONFLICT", 409); }; await submit(p).click(); await p.locator("[data-code=CONFLICT]").waitFor(); check(UNKNOWN.test(await said(p)) && !NONE.test(await said(p)) && await submit(p).isDisabled(), "it cannot tell"); });
  await scene("refused before sending", SETTLEMENT, async (p) => { execute = () => refuse("APPROVAL_MISSING", 412); await submit(p).click(); await p.locator("[data-code=APPROVAL_MISSING]").waitFor(); check(NONE.test(await said(p)) && !UNKNOWN.test(await said(p)) && await submit(p).isEnabled(), "a refusal that proves nothing was sent says so"); });
  await scene("Stellar ran it and it failed", SETTLEMENT, async (p) => { execute = () => { status = "SUBMITTING"; attempts = [{ id: "a", tx_hash: "ef".repeat(32), status: "PENDING" }]; return { status: 202, json: {} }; }; await submit(p).click(); await p.getByText("Submitted, waiting for the chain.").waitFor(); check(UNKNOWN.test(await said(p)) && !NONE.test(await said(p)), "while it waits it does not say that nothing moved"); status = "READY"; attempts = [{ ...attempts[0]!, status: "FAILED" }]; await p.locator("[data-code=SETTLE_FAILED]").waitFor(); check(NONE.test(await said(p)), "a failed transaction is reported as failed, and nothing moved"); });
  await scene("one missed read while the outcome is unknown", SETTLEMENT, async (p) => { status = "UNKNOWN"; await p.reload(); await p.getByText("Outcome not yet known.").waitFor(); read = "lost"; await p.getByText("The latest state could not be read.").waitFor(); check(!NONE.test(await said(p)), "a missed read says nothing about money"); status = "CONFIRMED"; read = null; await confirmed(p); check(true, "and the page keeps asking until it knows"); });

  await scene("approval waits for the list of what is left out", SETTLEMENT, async (p) => {
    status = "COLLECTING_APPROVALS"; list = "lost"; await p.reload(); await p.getByRole("button", { name: "Load my approval request" }).click(); const verify = p.getByRole("button", { name: "Verify independently in this browser" });
    await p.getByText("The list of other invoices could not be loaded.").waitFor(); chain = "lost"; await verify.click(); await p.locator("[data-code=NETWORK]").waitFor(); check(NONE.test(await said(p)) && !(await p.getByText("Signing blocked.").count()), "when Stellar cannot be reached, nobody is accused and nothing moved"); chain = "up";
    await verify.click(); await p.getByText("Independently verified in this browser").waitFor(); const reviewed = p.getByRole("checkbox", { name: /I reviewed the invoices/ }); const approve = p.getByRole("button", { name: "Approve in wallet" });
    check(await reviewed.isDisabled() && await approve.isDisabled(), "without the list, the review box and Approve are both off");
    list = "up"; for (const again of await p.getByRole("region", { name: "Invoices and priorities" }).getByRole("button", { name: "Try again" }).all()) await again.click(); await p.waitForFunction(() => [...document.querySelectorAll<HTMLInputElement>("input[type=checkbox]")].some((x) => !x.disabled)); check(await approve.isDisabled(), "with the list, Approve still waits for the review box");
    await reviewed.check(); check(await approve.isEnabled(), "after the review, Approve is on"); await approve.click(); for (let i = 0; i < 50 && !approvals.length; i++) await p.waitForTimeout(100);
    const mine = request(A); check(approvals.length === 1 && Keypair.fromPublicKey(A).verify(Buffer.from(mine.payload_sha256, "hex"), Buffer.from(approvals[0].signature_b64, "base64")), "the wallet signed exactly the request that this page checked");
  });

  for (const [name, answer, text] of [["missing", null, "Clearing has no settlement with this id."], ["broken", refuse("INTERNAL", 500, "internal error"), "Internal error."], ["unreachable", "lost", "The Clearing API could not be reached."]] as const)
    await scene(`old proof link, ${name}`, `/proof/${"ab".repeat(32)}`, async (p) => { if (answer) { read = answer; await p.reload(); } await p.getByRole("heading", { level: 1 }).waitFor(); await p.getByRole("alert").filter({ hasText: text }).waitFor(); check(!NONE.test(await said(p)), "the page stays up and explains the problem"); });

  await scene("limits cannot be read", "/app/liquidity", async (p) => { await p.getByText("No policy on-chain for your address").waitFor(); check(true, "a company without limits is told so"); policy = "lost"; await p.reload(); await p.getByText("Your policy could not be read from Stellar.").waitFor(); check(!(await p.getByText("No policy").count()) && await p.getByRole("button", { name: /(Create|Replace) policy/ }).isDisabled(), "a failed read is not shown as “no policy”, and nothing can be overwritten"); });
  check(!errors.length, `no page errors ${errors.join(" | ")}`); await browser.close(); console.log("PASS"); process.exit(0);
}
main().catch((e) => { console.error(e.message); process.exit(1); });
