import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { SAMPLE, money, parseDebts, reportHtml, savings } from "../lib/savings.ts";
import { MAX_COMPANIES, MAX_DEBTS } from "../lib/limits.ts";
import { bundledSolver } from "../../../packages/optimizer/src/node";

const ok = (csv: string) => { const r = parseDebts(csv); assert.deepEqual(r.errors, []); return r.debts; };
const U = 10_000_000n; const bad = (csv: string) => parseDebts(csv).errors.map((e) => `${e.line}: ${e.text}`);

test("a circle: 100, 80 and 60 leave 40 to pay, and pairs alone save nothing", () => {
  const s = savings(ok("debtor,creditor,amount\nA,B,100\nB,C,80\nC,A,60"));
  assert.deepEqual([s.total, s.pairs, s.cash, s.cancelled], [240n * U, 240n * U, 40n * U, 200n * U]);
  assert.deepEqual(s.payments, [{ from: "A", to: "B", amount: 20n * U }, { from: "A", to: "C", amount: 20n * U }]);
});
test("two companies: Clearing and netting pairs give the same", () => { const s = savings(ok("debtor,creditor,amount\nA,B,100\nB,A,70")); assert.equal(s.cash, 30n * U); assert.equal(s.pairs, s.cash); });
test("debts that cannot cancel save nothing", () => { const s = savings(ok("debtor,creditor,amount\nA,B,5\nA,C,5")); assert.equal(s.cancelled, 0n); assert.equal(s.cash, s.total); });

test("the totals agree with the optimizer on random networks", () => {
  let seed = 7; const rnd = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n; }; const solve = bundledSolver();
  for (let k = 0; k < 60; k++) {
    const n = 2 + rnd(9); const rows = Array.from({ length: 1 + rnd(30) }, () => { const a = rnd(n); return { a, b: (a + 1 + rnd(n - 1)) % n, x: BigInt(1 + rnd(1e9)) }; });
    const s = savings(rows.map((r) => ({ debtor: `c${r.a}`, creditor: `c${r.b}`, amount: r.x })));
    const names = [...new Set(rows.flatMap((r) => [`c${r.a}`, `c${r.b}`]))].sort(); const room = "1000000000000000";
    const out = solve({ network: "n", contract_id: "c", token_id: "t", ledger: 1, objective_version: 1, parties: names.map((address) => ({ address, balance: room, reserve: "0", max_debit: room, min_receipt: "0", policy_version: 1 })), edges: rows.map((r, i) => ({ id: i.toString(16).padStart(64, "0"), debtor: `c${r.a}`, creditor: `c${r.b}`, amount: String(r.x), version: 1, weight: 1, partial_allowed: true })) } as any);
    assert.equal(BigInt(out.cash_moved!), s.cash); assert.equal(s.payments.reduce((t, p) => t + p.amount, 0n), s.cash); assert.ok(s.cash <= s.pairs && s.pairs <= s.total);
  }
});
test("the public USDC week gives the numbers in docs/SCALE.md", () => {
  const dir = new URL("../../../benchmarks/usdc-flow/", import.meta.url); const want = JSON.parse(readFileSync(new URL("result.json", dir), "utf8")).everything.whole_period;
  const rows = readFileSync(new URL("payments.csv", dir), "utf8").trim().split("\n").slice(1).map((l) => l.split(",")); const s = savings(rows.map(([, , debtor, creditor, a]) => ({ debtor: debtor!, creditor: creditor!, amount: BigInt(a!) })));
  const plain = (x: string) => BigInt(x.replace(".", "")); assert.deepEqual([s.total, s.pairs, s.cash], [plain(want.paid_separately_usdc), plain(want.netting_pairs_only_usdc), plain(want.clearing_usdc)]);
});
test("with dates, each month is also netted alone, because debts from different months may never have been open together", () => {
  const s = savings(ok("debtor,creditor,amount,date\nA,B,100,2026-01-31\nB,A,100,2026-02-01")); assert.equal(s.cash, 0n); assert.deepEqual(s.byMonth, { months: 2, pairs: 200n * U, cash: 200n * U });
  assert.equal(savings(ok("debtor,creditor,amount,date\nA,B,100,2026-01-31\nB,A,100,")).byMonth, null);
});

test("files as spreadsheets write them", () => {
  const d = ok('\uFEFFCreditor;Amount;Debtor;Note\r\n"Smith; Sons";1234.5;"The ""Big"" Co"\r\n\r\nsmith; 7 ;x\r\n'.replace("smith; 7 ;x", "x;7;smith"));
  assert.deepEqual(d.map((x) => [x.debtor, x.creditor, x.amount]), [['The "Big" Co', "Smith; Sons", 12_345_000_000n], ["smith", "x", 7n * U]]);
  assert.equal(ok('debtor,creditor,amount\nA,B,"1,234,567.89"')[0]!.amount, 12_345_678_900_000n);
  const s = savings(ok("debtor,creditor,amount\nAcme Ltd,B,5\nB, ACME  ltd ,5")); assert.equal(s.cash, 0n); assert.equal(s.companies, 2);
});
test("every problem names its line and says what to write", () => {
  const H = "debtor,creditor,amount\n";
  assert.match(bad("")[0]!, /empty/); assert.match(bad("PK\u0003\u0004xx")[0]!, /Excel/); assert.match(bad("from,to,sum\nA,B,1")[0]!, /1: .*debtor, creditor and amount/); assert.match(bad("debtor,creditor,amount,amount\nA,B,1,2")[0]!, /twice/); assert.match(bad(H)[0]!, /no debts/);
  for (const [row, says] of [["A,B,0", /more than zero/], ["A,B,-5", /-5/], ["A,B,1e5", /1e5/], ["A,B,€5", /€5/], ["A,B,", /missing/], ['A,B,"1.234,50"', /1\.234,50/], ['A,B,"12,34"', /12,34/], ["A,B,0.00000001", /7 decimals/], ["A,B,9999999999999999", /too large/], ["A,a,5", /itself/], [",B,5", /debtor is missing/], ["A,B,5,6", /4 fields/], ['A,"B,5', /quote/]] as const) { const e = bad(H + row); assert.equal(e.length, 1, row); assert.match(e[0]!, /^2: /); assert.match(e[0]!, says); }
  assert.match(bad('debtor;creditor;amount\nA;B;1,234')[0]!, /1,234/); // one thousand, or one and a bit? Do not guess.
  assert.match(bad("debtor,creditor,amount,currency\nA,B,1,USD\nB,A,1,EUR")[0]!, /3: .*EUR.*USD/); assert.match(bad("debtor,creditor,amount,date\nA,B,1,31/12/2026")[0]!, /YYYY-MM-DD/); assert.match(bad("debtor,creditor,amount,date\nA,B,1,2026-02-30")[0]!, /2026-02-30/);
  assert.match(bad("debtor,creditor,amount,reference\nA,B,1,x7\nA,B,1,x7")[0]!, /3: .*x7.*line 2/); assert.deepEqual(parseDebts(H + "A,B,1\nA,B,x").debts, []);
});
test("a large file is quick, and a too large one is refused", () => {
  const rows = Array.from({ length: 20_000 }, (_, i) => `c${i % 700},c${(i * 7 + 1) % 700 === i % 700 ? 701 : (i * 7 + 1) % 700},${(i % 900) + 1}.25`); const t = Date.now(); savings(ok(`debtor,creditor,amount\n${rows.join("\n")}`)); assert.ok(Date.now() - t < 3000);
  assert.match(bad(`debtor,creditor,amount\n${"A,B,1\n".repeat(20_001)}`)[0]!, /20,000/);
});
test("amounts are shown exactly, and a rounded percentage never turns something into nothing or everything", () => {
  assert.equal(money(12_345_678_900_000n), "1,234,567.89"); assert.equal(money(1n), "0.0000001"); assert.equal(money(5n * U), "5.00");
  const s = savings([{ debtor: "A", creditor: "B", amount: 10n ** 12n }, { debtor: "B", creditor: "A", amount: 1n }]); assert.equal(s.percent, "less than 0.1%"); assert.equal(savings([{ debtor: "A", creditor: "B", amount: 10n ** 12n }, { debtor: "B", creditor: "A", amount: 10n ** 12n - 1n }]).percent, "more than 99.9%");
});
test("the size limit shown is the measured one", () => {
  const runs = JSON.parse(readFileSync(new URL("../../../benchmarks/settlement-size.json", import.meta.url), "utf8")).runs as { companies: number; debts: number; fits_testnet: boolean }[]; const fits = (d: number) => runs.find((r) => r.companies === MAX_COMPANIES && r.debts === d)?.fits_testnet;
  assert.equal(fits(MAX_DEBTS), true); assert.equal(fits(MAX_DEBTS + 1), false);
});
test("the report says small savings plainly, and names cannot inject anything into it", () => {
  const html = (csv: string) => reportHtml(savings(ok(csv)), "my.csv"); assert.match(html("debtor,creditor,amount\nA,B,5"), /Nothing here cancels/); assert.match(html("debtor,creditor,amount\nA,B,100\nB,A,70"), /Clearing saves no more than netting each pair/);
  assert.match(html("debtor,creditor,amount\nA,B,100\nB,C,1\nC,A,1"), /small/); const evil = html('debtor,creditor,amount\n"<img src=x onerror=alert(1)>",B,5'); assert.doesNotMatch(evil, /<img/); assert.match(evil, /&lt;img/); assert.doesNotMatch(evil, /<script|https?:\/\/(?!clearing-web)/);
  assert.match(html(SAMPLE), /made-up|past debts/i); assert.match(html(SAMPLE), /assumes that every company/i);
});
test("one network worked out by hand: every number on the page and in the report", () => {
  // January: A owes B 100, B owes C 80. February: C owes A 60, B owes A 30.
  const s = savings(ok("debtor,creditor,amount,date\nA,B,100,2026-01-05\nB,C,80,2026-01-20\nC,A,60,2026-02-01\nB,A,30,2026-02-28"));
  assert.deepEqual([s.debts, s.companies, s.total, s.pairs, s.cash, s.cancelled], [4, 3, 270n * U, 210n * U, 20n * U, 250n * U]); assert.deepEqual([s.percent, s.pairsPercent], ["92.5%", "22.2%"]);
  assert.deepEqual(s.byMonth, { months: 2, pairs: 270n * U, cash: 190n * U }); assert.equal(s.verdict, "Clearing needs 190.00 less cash than netting each pair of companies.");
  assert.deepEqual(s.positions, [{ name: "A", owes: 100n * U, owed: 90n * U }, { name: "B", owes: 110n * U, owed: 100n * U }, { name: "C", owes: 60n * U, owed: 80n * U }]); assert.deepEqual(s.payments, [{ from: "A", to: "C", amount: 10n * U }, { from: "B", to: "C", amount: 10n * U }]);
  const text = reportHtml(s, "a<b>.csv").replace(/<\/t[dh]>/g, " | ").replace(/<\/(tr|p|h\d|li)>/g, "\n").replace(/<style>.*?<\/style>/s, "").replace(/<[^>]+>/g, ""); const has = (x: string) => assert.ok(text.includes(x), `${x}\n---\n${text}`);
  for (const line of ["File: a&lt;b&gt;.csv. 4 debts between 3 companies.", "Total owed 270.00. 250.00 could cancel (92.5%). Cash still needed: 20.00.", "Pay each debt separately | 270.00 | 0% |", "Net each pair of companies | 210.00 | 22.2% |", "Clearing: net everybody together | 20.00 | 92.5% |", "Net each pair, month by month (2 months) | 270.00 | 0% |", "Clearing, month by month (2 months) | 190.00 | 29.6% |",
    "A | C | 10.00 |", "B | C | 10.00 |", "A | 100.00 | 90.00 | Pays 10.00 |", "B | 110.00 | 100.00 | Pays 10.00 |", "C | 60.00 | 80.00 | Receives 20.00 |"]) has(line);
});
test("a saving is called small below 5%, and debts of one month or without dates get no month line", () => {
  const two = (back: string) => savings(ok(`debtor,creditor,amount\nA,B,100\nB,A,${back}`)); // saves twice what comes back
  assert.doesNotMatch(two("2.7").verdict, /small/); assert.match(two("2.5").verdict, /The saving is small/); assert.equal(two("2.5").byMonth, null);
  assert.equal(savings(ok("debtor,creditor,amount,date\nA,B,100,2026-01-05\nB,A,50,2026-01-31")).byMonth, null); assert.equal(savings(ok("debtor,creditor,amount,date\nA,B,100,2025-03-05\nB,A,50,2026-03-05")).byMonth?.months, 2);
  assert.equal(ok("debtor,creditor,amount\nA,B,1.50000000000")[0]!.amount, 15n * U / 10n);
});
