import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { verifyBundle, verifyBundleOffline, confirmExecutionOnline, validateBundleShape, type ProofBundle } from "../src/bundle";

const flagship = JSON.parse(readFileSync(new URL("./fixtures/bundle-flagship.json", import.meta.url), "utf8")) as ProofBundle;
const clone = () => structuredClone(flagship);
const anchors = (b: ProofBundle) => [{ label: "fixture", contractId: b.contract_id, tokenId: b.token, wasmSha256: b.contract_wasm_sha256! }];
const codeOk = async () => flagship.contract_wasm_sha256!;
const liveFor = (b: ProofBundle, over: Record<string, unknown> = {}) => (async () => ({ json: async () => ({ result: { status: "SUCCESS", ledger: b.tx_evidence!.ledger, envelopeXdr: b.tx_evidence!.envelope_xdr, resultXdr: b.tx_evidence!.result_xdr, events: { contractEventsXdr: [b.tx_evidence!.contract_events_xdr] }, ...over } }) })) as any;

describe("exact and unique invoice coverage", () => {
  it("the genuine fixture passes every coverage check", () => { expect(verifyBundleOffline(flagship).checks.filter((c) => !c.ok)).toEqual([]); });
  it("rejects a duplicated invoice id even when the array length still matches", () => {
    const b = clone(); b.invoice_states![2] = { ...b.invoice_states![0]! };
    const bad = verifyBundleOffline(b).checks.filter((c) => !c.ok).map((c) => c.name);
    expect(bad.some((n) => /duplicate/.test(n))).toBe(true); expect(verifyBundle(b).status).toBe("UNVERIFIED");
  });
  it("rejects a missing and an unexpected invoice id", () => {
    const missing = clone(); missing.invoice_states!.pop(); expect(verifyBundle(missing).status).toBe("UNVERIFIED");
    const unexpected = clone(); unexpected.invoice_states![0] = { ...unexpected.invoice_states![0]!, id: "ff".repeat(32) }; expect(verifyBundle(unexpected).status).toBe("UNVERIFIED");
  });
  it("rejects wrong before, discharged and residual amounts", () => {
    for (const k of ["before_remaining", "discharged", "after_remaining"] as const) {
      const b = clone(); b.invoice_states![0]![k] = String(BigInt(b.invoice_states![0]![k]) + 1n); expect(verifyBundle(b).status, k).toBe("UNVERIFIED");
    }
  });
  it("rejects a duplicated snapshot invoice and a plan clearing that names an unknown or oversized invoice", () => {
    const dup = clone(); (dup.snapshot.edges as any[]).push({ ...dup.snapshot.edges[0] }); expect(verifyBundle(dup).status).toBe("UNVERIFIED");
    const unk = clone(); unk.plan.clearings[0]!.id = "ee".repeat(32); expect(verifyBundle(unk).status).toBe("UNVERIFIED");
    const big = clone(); big.plan.clearings[0]!.amount = String(BigInt(big.snapshot.edges[0].amount) * 2n); expect(verifyBundle(big).status).toBe("UNVERIFIED");
  });
  it("never reaches EXECUTION_VERIFIED without invoice-level states", async () => {
    const b = clone(); delete b.invoice_states; const v = verifyBundle(b);
    expect(v.status).toBe("MATHEMATICALLY_VERIFIED"); expect(v.execution.status).toBe("EVIDENCE_UNAVAILABLE");
    const o = await confirmExecutionOnline(b, v, "http://x", liveFor(b), anchors(b)); expect(o.status).not.toBe("EXECUTION_VERIFIED");
  });
});

describe("authoritative transaction result", () => {
  it("the genuine evidence confirms against a chain that agrees on envelope, result, events and ledger", async () => {
    const v = verifyBundle(flagship); const o = await confirmExecutionOnline(flagship, v, "http://x", liveFor(flagship), anchors(flagship), codeOk);
    expect(o.status).toBe("EXECUTION_VERIFIED"); expect(o.execution.checks.some((c) => /result XDR/.test(c.name) && c.ok)).toBe(true);
  });
  it("a different result XDR on chain is UNVERIFIED", async () => {
    const v = verifyBundle(flagship); const o = await confirmExecutionOnline(flagship, v, "http://x", liveFor(flagship, { resultXdr: "AAAAAAAAAAAAAAAAAAAAAA==" }), anchors(flagship), codeOk);
    expect(o.status).toBe("UNVERIFIED"); expect(o.execution.checks.find((c) => /result XDR/.test(c.name))!.ok).toBe(false);
  });
  it("a missing chain result field never passes", async () => {
    const v = verifyBundle(flagship); const o = await confirmExecutionOnline(flagship, v, "http://x", liveFor(flagship, { resultXdr: undefined }), anchors(flagship), codeOk);
    expect(o.status).toBe("UNVERIFIED");
  });
  it("transaction hash, evidence and receipt ledger must agree", () => {
    const h = clone(); h.tx_hash = "00".repeat(32); expect(verifyBundle(h).status).toBe("UNVERIFIED");
    const l = clone(); l.receipt!.ledger += 1; expect(verifyBundle(l).status).toBe("UNVERIFIED");
  });
});

describe("malformed evidence yields structured failures, never exceptions", () => {
  const cases: [string, (b: any) => any][] = [
    ["null", () => null], ["array", () => []], ["string", () => "bundle"], ["number", () => 7], ["empty object", () => ({})],
    ["unsupported format", (b) => ({ ...b, format: "clearing-proof-bundle/9" })],
    ["missing snapshot", (b) => ({ ...b, snapshot: undefined })], ["snapshot edges not an array", (b) => ({ ...b, snapshot: { ...b.snapshot, edges: "x" } })],
    ["non-numeric edge amount", (b) => { const c = structuredClone(b); c.snapshot.edges[0].amount = "1e9"; return c; }],
    ["negative amount", (b) => { const c = structuredClone(b); c.plan.clearings[0].amount = "-5"; return c; }],
    ["leading-zero amount", (b) => { const c = structuredClone(b); c.plan.clearings[0].amount = "0100"; return c; }],
    ["floating point amount", (b) => { const c = structuredClone(b); c.plan.clearings[0].amount = 1.5; return c; }],
    ["plan not an object", (b) => ({ ...b, plan: 3 })], ["clearings not an array", (b) => ({ ...b, plan: { ...b.plan, clearings: {} } })],
    ["bad hash length", (b) => ({ ...b, plan: { ...b.plan, batch_id: "abc" } })],
    ["receipt malformed", (b) => ({ ...b, receipt: { ledger: "x" } })], ["invoice_states malformed", (b) => ({ ...b, invoice_states: [null] })],
    ["tx_evidence malformed", (b) => ({ ...b, tx_evidence: { tx_hash: 1 } })],
    ["invalid envelope XDR", (b) => { const c = structuredClone(b); c.tx_evidence.envelope_xdr = "not-xdr"; return c; }],
    ["invalid result XDR", (b) => { const c = structuredClone(b); c.tx_evidence.result_xdr = "!!"; return c; }],
    ["invalid event XDR", (b) => { const c = structuredClone(b); c.tx_evidence.contract_events_xdr = ["zzzz"]; return c; }],
    ["events not an array", (b) => { const c = structuredClone(b); c.tx_evidence.contract_events_xdr = "x"; return c; }],
    ["wrong network id in contract", (b) => ({ ...b, contract_id: "GABC" })],
    ["result missing", (b) => ({ ...b, result: undefined })],
  ];
  for (const [name, mut] of cases) it(`${name}: structured UNVERIFIED, no throw (offline and online)`, async () => {
    const m = mut(flagship) as any;
    expect(() => validateBundleShape(m)).not.toThrow();
    let v: any; expect(() => { v = verifyBundle(m); }).not.toThrow();
    expect(v.status).toBe("UNVERIFIED"); expect(v.math.checks.concat(v.execution.checks).some((c: any) => !c.ok)).toBe(true);
    const o = await confirmExecutionOnline(m, v, "http://x", (async () => { throw new Error("must not be reached"); }) as any); expect(o.status).not.toBe("EXECUTION_VERIFIED");
  });
});

describe("what each status means", () => {
  it("an untrusted-but-consistent bundle is mathematically verified, not execution verified", async () => {
    const v = verifyBundle(flagship); const o = await confirmExecutionOnline(flagship, v, "http://x", liveFor(flagship), []);
    expect(o.status).toBe("MATHEMATICALLY_VERIFIED"); expect(o.execution.status).toBe("UNTRUSTED_CONTRACT");
  });
  it("a deployed code hash different from the trusted anchor is UNVERIFIED", async () => {
    const v = verifyBundle(flagship); const o = await confirmExecutionOnline(flagship, v, "http://x", liveFor(flagship), anchors(flagship), async () => "00".repeat(32));
    expect(o.status).toBe("UNVERIFIED");
  });
  it("a settlement that the RPC has forgotten is checked in Horizon's full history, just as strictly", async () => {
    const RPC = "https://soroban-testnet.stellar.org"; const t = flagship.tx_evidence!; const record = { hash: t.tx_hash, successful: true, ledger: t.ledger, result_xdr: t.result_xdr, envelope_xdr: t.envelope_xdr };
    const horizon = (over: object = {}, status = 200) => (async (url: string) => (url === RPC ? { json: async () => ({ result: { status: "NOT_FOUND" } }) } : url === `https://horizon-testnet.stellar.org/transactions/${t.tx_hash}` ? { ok: status === 200, status, json: async () => ({ ...record, ...over }) } : Promise.reject(new Error(`asked ${url}`)))) as any;
    const ask = (f: any, b = flagship, code = b.contract_wasm_sha256!) => confirmExecutionOnline(b, { ...verifyBundle(b), execution: { ...verifyBundle(b).execution, status: "NOT_CHAIN_CONFIRMED" } }, RPC, f, anchors(b), async () => code);
    const good = await ask(horizon()); expect(good.status).toBe("EXECUTION_VERIFIED"); expect(good.execution.note).toContain("Horizon");
    const other = Buffer.from(t.result_xdr, "base64"); other[30]! ^= 1;
    for (const [what, over] of Object.entries({ "failed transaction": { successful: false }, "another ledger": { ledger: t.ledger + 1 }, "another result": { result_xdr: other.toString("base64") }, "no result": { result_xdr: undefined }, "another envelope": { envelope_xdr: "AAAA" }, "another transaction": { hash: "00".repeat(32) } })) expect((await ask(horizon(over))).status, what).toBe("UNVERIFIED");
    // The result carries Stellar's fingerprint of the events, so a changed, missing, extra or reordered event is found even without the list of events.
    const ev = t.contract_events_xdr; const forged = Buffer.from(ev[0]!, "base64"); forged[forged.length - 1]! ^= 1;
    for (const [what, events] of Object.entries({ changed: [forged.toString("base64"), ...ev.slice(1)], missing: ev.slice(1), none: [], extra: [...ev, ev[0]!], reordered: [ev[1]!, ev[0]!, ...ev.slice(2)] })) {
      const o = await ask(horizon(), { ...flagship, tx_evidence: { ...t, contract_events_xdr: events } }); expect(o.status, what).toBe("UNVERIFIED"); expect(o.execution.checks.find((c) => c.name.includes("fingerprint"))?.ok, what).toBe(false);
    }
    // A bundle and a Horizon answer that agree on a wrong result still fail, because the events do not match that result.
    expect((await ask(horizon({ result_xdr: other.toString("base64") }), { ...flagship, tx_evidence: { ...t, result_xdr: other.toString("base64") } })).status).toBe("UNVERIFIED");
    expect((await ask(horizon(), flagship, "00".repeat(32))).status, "other code").toBe("UNVERIFIED");
    for (const status of [404, 429, 500]) { const o = await ask(horizon({}, status)); expect(o.status, String(status)).toBe("MATHEMATICALLY_VERIFIED"); expect(o.execution.status).toBe("EVIDENCE_UNAVAILABLE"); }
  });
  it("an unreachable chain is EVIDENCE_UNAVAILABLE, never a pass", async () => {
    const v = verifyBundle(flagship); const o = await confirmExecutionOnline(flagship, v, "http://x", (async () => { throw new Error("net"); }) as any, anchors(flagship));
    expect(o.status).toBe("MATHEMATICALLY_VERIFIED"); expect(o.execution.status).toBe("EVIDENCE_UNAVAILABLE");
  });
});

describe("I34: field-by-field corruption of the receipt and the evidence record", () => {
  const strFields = ["batch_id", "snapshot_hash", "cert_hash", "transfers_hash"] as const;
  for (const f of strFields) it(`receipt.${f} altered`, () => { const b = clone(); (b.receipt as any)[f] = "0".repeat(64); expect(verifyBundle(b).status).toBe("UNVERIFIED"); });
  for (const f of ["gross_discharge", "cash_moved"] as const) it(`receipt.${f} altered by one unit`, () => { const b = clone(); b.receipt![f] = String(BigInt(b.receipt![f]) + 1n); expect(verifyBundle(b).status).toBe("UNVERIFIED"); });
  it("receipt.ledger altered", () => { const b = clone(); b.receipt!.ledger += 1; expect(verifyBundle(b).status).toBe("UNVERIFIED"); });
  for (const f of ["tx_hash", "status", "result_xdr", "envelope_xdr"] as const) it(`tx_evidence.${f} altered`, () => { const b = clone(); (b.tx_evidence as any)[f] = f === "status" ? "FAILED" : f === "tx_hash" ? "ab".repeat(32) : "AAAA"; expect(verifyBundle(b).status).toBe("UNVERIFIED"); });
  it("tx_evidence.ledger altered", () => { const b = clone(); b.tx_evidence!.ledger += 1; expect(verifyBundle(b).status).toBe("UNVERIFIED"); });
  it("every plan field is bound: batch id, snapshot hash, certificate hash, transfers hash, expiry, participants, net", () => {
    const mut: ((b: ProofBundle) => void)[] = [(b) => { b.plan.batch_id = "1".repeat(64); }, (b) => { b.plan.snapshot_hash = "1".repeat(64); }, (b) => { b.plan.cert_hash = "1".repeat(64); }, (b) => { b.plan.expected_transfers_hash = "1".repeat(64); },
      (b) => { b.plan.expires_ledger += 1; }, (b) => { b.plan.participants.reverse(); }, (b) => { b.plan.expected_net[0] = String(BigInt(b.plan.expected_net[0]!) + 1n); }];
    for (const m of mut) { const b = clone(); m(b); expect(verifyBundle(b).status).toBe("UNVERIFIED"); }
  });
});
