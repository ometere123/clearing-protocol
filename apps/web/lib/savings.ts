// How much cash would past debts have needed? Pure functions: nothing here reads the network or stores anything.
// Three ways to settle the same debts: pay each one, net each pair of companies, or net everybody together (Clearing).
import { MAX_DEBTS, MAX_COMPANIES } from "./limits";

export interface Debt { debtor: string; creditor: string; amount: bigint; month?: string }
export interface Fault { line: number; text: string }
export interface Payment { from: string; to: string; amount: bigint }
export interface Savings {
  debts: number; companies: number; total: bigint; pairs: bigint; cash: bigint; cancelled: bigint; percent: string; pairsPercent: string; payments: Payment[]; positions: { name: string; owes: bigint; owed: bigint }[];
  /** The same debts, netted month by month and added up. null when the file has no complete dates or covers one month. */
  byMonth: { months: number; pairs: bigint; cash: bigint } | null;
  /** `clear` is true only when the saving is more than small, also compared with netting pairs. */
  verdict: string; clear: boolean; fitsOneSettlement: boolean;
}
const UNIT = 10_000_000n; const MAX_ROWS = 20_000; const MAX_AMOUNT = 10n ** 22n;
export const MAX_FILE_BYTES = 5_000_000;

// Made-up companies and amounts. Not a customer, and not a result.
export const SAMPLE = `reference,debtor,creditor,amount,date
S-01,Harbour Freight,Lindqvist Foods,42000.00,2026-10-05
S-02,Lindqvist Foods,Okafor Packaging,31500.00,2026-10-08
S-03,Okafor Packaging,Harbour Freight,27800.00,2026-10-12
S-04,Lindqvist Foods,Harbour Freight,9400.00,2026-10-15
S-05,Mercado Sur,Okafor Packaging,18250.00,2026-10-19
S-06,Okafor Packaging,Tanaka Tools,12600.00,2026-10-22
S-07,Tanaka Tools,Mercado Sur,15100.00,2026-10-27
S-08,Harbour Freight,Lindqvist Foods,38900.00,2026-11-04
S-09,Lindqvist Foods,Okafor Packaging,22750.00,2026-11-09
S-10,Okafor Packaging,Harbour Freight,30200.00,2026-11-13
S-11,Harbour Freight,Tanaka Tools,8600.00,2026-11-17
S-12,Mercado Sur,Lindqvist Foods,16400.00,2026-11-20
S-13,Tanaka Tools,Mercado Sur,11950.00,2026-11-26
`;

/** Splits CSV text into rows, with quotes, and remembers the line each row starts on. A broken quote would join or drop debts, so it stops the file. */
function split(text: string, comma: string): { rows: { line: number; cells: string[] }[]; fault: Fault | null } {
  const rows: { line: number; cells: string[] }[] = []; let cells: string[] = [], cell = "", quoted = false, closed = false, line = 1, start = 1;
  const endRow = () => { cells.push(cell); if (cells.some((c) => c.trim())) rows.push({ line: start, cells }); cells = []; cell = ""; };
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (c === "\n") line++;
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += c; i++; } else { quoted = false; closed = true; } }
    else if (c === comma) { cells.push(cell); cell = ""; closed = false; }
    else if (c === "\n") { endRow(); start = line; closed = false; }
    else if (closed) { if (c.trim()) return { rows, fault: { line: start, text: "There is text after a closing quote. Check the quotes on this line." } }; }
    else if (c === '"' && !cell.trim()) { quoted = true; cell = ""; }
    else cell += c;
  }
  if (quoted) return { rows, fault: { line: start, text: "A quote is opened but never closed." } };
  endRow(); return { rows, fault: null };
}
/** One space between words, and no characters that nobody can see. */
const tidy = (s: string) => s.normalize("NFC").replace(/\p{Cf}/gu, "").trim().replace(/\s+/g, " ");
/** Other names for the currency column. Read as an unknown column, euros would cancel dollars. */
const CURRENCY = /^(ccy|curr?|currency.*|.* currency|währung|waehrung|devise|moneda|valuta)$/;
/** An amount that shows how the file writes decimals: 12.50, 0.125, 1234.567, 1,234.56 or 1,234,567. */
const SHOWS_DECIMALS = /^(\d+\.(\d{1,2}|\d{4,})|0\.\d+|\d{4,}\.\d+|\d{1,3}(,\d{3})+\.\d+|\d{1,3}(,\d{3}){2,})$/;
/** Digits with an optional decimal point, or commas every three digits. Anything that could mean two numbers is refused: 12.500 is twelve and a half
 *  in one country and twelve thousand five hundred in another. Only another amount in the same file can settle that. */
function amountOf(raw: string, commasMayGroup: boolean, decimalsKnown: boolean): bigint | string {
  const s = raw.trim(); if (!s) return "The amount is missing.";
  const two = decimalsKnown || (s.includes(",") && !commasMayGroup) ? null : /^([1-9]\d{0,2})[.,](\d{3})$/.exec(s);
  if (two) return `“${s}” could mean ${two[1]}.${two[2]} or ${two[1]}${two[2]}. Write it as ${two[1]}.${two[2]!.slice(0, 2)}${two[2]![2] === "0" ? "" : `${two[2]![2]}0`} or as ${two[1]}${two[2]}.00.`;
  const plain = commasMayGroup && /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s) ? s.replace(/,/g, "") : s; const m = /^(\d+)(?:\.(\d+))?$/.exec(plain);
  if (!m) return `“${s}” is not an amount we can read. Write it like 1234.56, without a currency sign.`;
  const cents = (m[2] ?? "").replace(/0+$/, ""); if (cents.length > 7) return `“${s}” has more than 7 decimals.`;
  const v = BigInt(m[1]!) * UNIT + BigInt(cents.padEnd(7, "0")); return v === 0n ? "The amount must be more than zero." : v > MAX_AMOUNT ? `“${s}” is too large.` : v;
}

/** Reads the whole file or nothing: one bad row would make every total wrong. */
export function parseDebts(input: string): { debts: Debt[]; errors: Fault[]; notes: string[] } {
  const stop = (line: number, text: string) => ({ debts: [], errors: [{ line, text }], notes: [] }); let text = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (text.startsWith("PK\u0003\u0004") || text.startsWith("\u00D0\u00CF")) return stop(1, "This is an Excel file. In Excel, choose Save As, then CSV, and load that file.");
  if (text.includes("\u0000") || text.includes("\uFFFD")) return stop(1, "This is not a text file in UTF-8. Save it again as “CSV UTF-8”.");
  const sep = /^sep=([;,\t])(?=\n)/i.exec(text)?.[1]; if (sep) text = text.slice(5); // Excel writes its separator on a first line of its own
  if (!text.trim()) return stop(1, "The file is empty."); const first = text.trimStart().split("\n")[0]!; const comma = sep ?? [";", "\t", ","].find((c) => first.includes(c)) ?? ",";
  const { rows, fault } = split(text, comma); if (fault) return stop(fault.line, fault.text);
  const head = rows[0]!.cells.map((c) => { const n = tidy(c).toLowerCase(); return CURRENCY.test(n) ? "currency" : n; }); const at = (n: string) => head.indexOf(n); const known = ["debtor", "creditor", "amount", "date", "reference", "currency"];
  if (at("debtor") < 0 || at("creditor") < 0 || at("amount") < 0) return stop(rows[0]!.line, "The first line must name the columns debtor, creditor and amount.");
  const twice = known.find((n) => at(n) !== head.lastIndexOf(n)); if (twice) return stop(rows[0]!.line, `The column “${twice}” appears twice.`);
  const body = rows.slice(1); if (!body.length) return stop(rows[0]!.line, "The file has no debts below the column names."); if (body.length > MAX_ROWS) return stop(rows[0]!.line, `The file has ${body.length.toLocaleString("en")} debts. This page reads up to ${MAX_ROWS.toLocaleString("en")}.`);

  const debts: Debt[] = []; const errors: Fault[] = []; const names = new Map<string, string>(); const refs = new Map<string, number>(); let currency: string | null = null;
  const written = body.map((r) => (r.cells[at("amount")] ?? "").trim()); const decimalsKnown = written.some((a) => SHOWS_DECIMALS.test(a)); const noGroups = written.some((a) => /^\d{4,}(\.\d+)?$/.test(a));
  const twins = new Set<string>(); let copies = 0, firstCopy = 0;
  // The same company, however it is typed: "Acme Ltd" and "ACME  ltd", or an accent stored in two ways.
  const company = (raw: string) => { const n = tidy(raw); const k = n.normalize("NFKC").toLowerCase(); if (!names.has(k)) names.set(k, n); return names.get(k)!; };
  for (const { line, cells } of body) {
    const say = (t: string) => errors.push({ line, text: t }); const get = (n: string) => (at(n) < 0 ? "" : tidy(cells[at(n)] ?? ""));
    if (cells.length > head.length) { say(`This line has ${cells.length} fields, but there are ${head.length} columns. Put quotes around a value that contains “${comma === "\t" ? "a tab" : comma}”.`); continue; }
    const broken = ["debtor", "creditor", "amount", "date", "currency"].find((n) => (cells[at(n)] ?? "").trim().includes("\n")); if (broken) { say(`The ${broken} runs over more than one line. Check the quotes.`); continue; }
    const missing = ["debtor", "creditor"].find((n) => !get(n)); if (missing) { say(`The ${missing} is missing.`); continue; }
    const cut = (cells[at("amount") + 1] ?? "").trim(); // 1,500 without quotes is read as 1, and 500 lands in the next column
    if (comma === "," && !noGroups && /^[1-9]\d{0,2}$/.test(get("amount")) && /^\d{3}(\.\d+)?$/.test(cut)) { say(`This could be the amount ${get("amount")},${cut} without quotes. Write it as ${get("amount")}${cut}, or as ${get("amount")}.00 if that is the amount.`); continue; }
    const amount = amountOf(get("amount"), comma !== ";", decimalsKnown); if (typeof amount === "string") { say(amount); continue; }
    const debtor = company(get("debtor")); const creditor = company(get("creditor")); if (debtor === creditor) { say(`${debtor} cannot owe itself.`); continue; }
    const date = get("date"); if (date && !(/^\d{4}-\d{2}-\d{2}$/.test(date) && new Date(`${date}T00:00:00Z`).getTime() > 0 && new Date(`${date}T00:00:00Z`).toISOString().startsWith(date))) { say(`“${date}” is not a date we can read. Write it as YYYY-MM-DD.`); continue; }
    const cur = get("currency").toUpperCase(); if (at("currency") >= 0) { if (!cur) { say("The currency is missing."); continue; } currency ??= cur; if (cur !== currency) { say(`This debt is in ${cur}, but earlier ones are in ${currency}. Debts in different currencies cannot cancel. Load one currency at a time.`); continue; } }
    const ref = get("reference"); if (ref) { const k = `${debtor}\n${creditor}\n${ref.toLowerCase()}`; const seen = refs.get(k); if (seen) { say(`Reference ${ref} between these two companies is already on line ${seen}. Remove one of them.`); continue; } refs.set(k, line); }
    else { const k = `${debtor}\n${creditor}\n${amount}\n${date}`; if (twins.has(k)) { copies++; firstCopy ||= line; } twins.add(k); }
    debts.push({ debtor, creditor, amount, ...(date ? { month: date.slice(0, 7) } : {}) });
  }
  const unused = rows[0]!.cells.map(tidy).filter((n, i) => n && !known.includes(head[i]!)); const notes: string[] = [];
  if (unused.length) notes.push(`${unused.length === 1 ? "One column was" : "These columns were"} not used: ${unused.join(", ")}. If one of them holds a currency, name it “currency”.`);
  if (copies) notes.push(`${copies === 1 ? "One debt has" : `${copies.toLocaleString("en")} debts have`} the same companies, amount and date as an earlier one, ${copies === 1 ? "on" : "first on"} line ${firstCopy}. ${copies === 1 ? "It was" : "They were"} counted. Remove ${copies === 1 ? "it if it is a copy" : "any that are copies"}.`);
  return errors.length ? { debts: [], errors, notes: [] } : { debts, errors, notes };
}

function net(debts: Debt[]) {
  const pairs = new Map<string, bigint>(); const position = new Map<string, bigint>(); const add = (m: Map<string, bigint>, k: string, v: bigint) => m.set(k, (m.get(k) ?? 0n) + v);
  for (const d of debts) { const low = d.debtor < d.creditor; add(pairs, low ? `${d.debtor}\n${d.creditor}` : `${d.creditor}\n${d.debtor}`, low ? d.amount : -d.amount); add(position, d.debtor, d.amount); add(position, d.creditor, -d.amount); }
  return { pairs: [...pairs.values()].reduce((s, x) => s + (x < 0n ? -x : x), 0n), cash: [...position.values()].reduce((s, x) => s + (x > 0n ? x : 0n), 0n), position };
}
/** One decimal, rounded down, so it never says that everything or nothing cancels when that is not so. */
function percentOf(part: bigint, whole: bigint): string {
  if (part === 0n || whole === 0n) return "0%"; if (part === whole) return "100%"; const t = (part * 1000n) / whole;
  return t === 0n ? "less than 0.1%" : t === 999n ? "more than 99.9%" : `${t / 10n}.${t % 10n}%`;
}

export function savings(debts: Debt[]): Savings {
  const total = debts.reduce((s, d) => s + d.amount, 0n); const all = net(debts); const cancelled = total - all.cash; const names = [...all.position.keys()].sort();
  const pay = names.map((n) => ({ n, v: all.position.get(n)! })).filter((x) => x.v > 0n); const get = names.map((n) => ({ n, v: -all.position.get(n)! })).filter((x) => x.v > 0n); const payments: Payment[] = [];
  for (let i = 0, j = 0; i < pay.length && j < get.length; ) { const p = pay[i]!, r = get[j]!; const m = p.v < r.v ? p.v : r.v; payments.push({ from: p.n, to: r.n, amount: m }); p.v -= m; r.v -= m; if (!p.v) i++; if (!r.v) j++; }
  const owes = new Map<string, bigint>(), owed = new Map<string, bigint>(); for (const d of debts) { owes.set(d.debtor, (owes.get(d.debtor) ?? 0n) + d.amount); owed.set(d.creditor, (owed.get(d.creditor) ?? 0n) + d.amount); }
  const months = new Set(debts.map((d) => d.month)); let byMonth: Savings["byMonth"] = null;
  if (!months.has(undefined) && months.size > 1) { byMonth = { months: months.size, pairs: 0n, cash: 0n }; for (const m of months) { const one = net(debts.filter((d) => d.month === m)); byMonth.pairs += one.pairs; byMonth.cash += one.cash; } }
  const extra = all.pairs - all.cash; const small = cancelled * 20n < total; const slight = extra * 20n < all.pairs;
  const verdict = cancelled === 0n ? "Nothing here cancels. Clearing would not reduce the cash these companies need."
    : `${small ? "The saving is small. " : ""}${extra === 0n ? "Clearing saves no more than netting each pair of companies. It would only do it in one step." : `Clearing needs ${slight ? "only " : ""}${money(extra)} less cash than netting each pair of companies.${slight ? " That is a small difference." : ""}`}`;
  return { debts: debts.length, companies: names.length, total, pairs: all.pairs, cash: all.cash, cancelled, percent: percentOf(cancelled, total), pairsPercent: percentOf(total - all.pairs, total), payments, positions: names.map((name) => ({ name, owes: owes.get(name) ?? 0n, owed: owed.get(name) ?? 0n })), byMonth, verdict, clear: cancelled > 0n && !small && !slight, fitsOneSettlement: names.length <= MAX_COMPANIES && debts.length <= MAX_DEBTS };
}

/** Exact, with at least two decimals. */
export function money(v: bigint): string { const part = String(v % UNIT).padStart(7, "0").replace(/0+$/, "").padEnd(2, "0"); return `${(v / UNIT).toLocaleString("en")}.${part}`; }

export function caveats(s: Savings): string[] {
  return ["This is about past debts. The debts were not cancelled, and nothing was sent anywhere.", "It assumes that every company in the file agrees and can pay its part. Real limits can lower the saving.",
    s.byMonth ? "The main numbers treat all debts as open at the same time. The month-by-month line does not, so it is the safer one." : "It treats all debts as open at the same time. If they were not, the real saving may be lower.",
    s.fitsOneSettlement ? `These debts fit one Standard settlement today (up to ${MAX_COMPANIES} companies and ${MAX_DEBTS} debts).` : `Today one settlement holds up to ${MAX_COMPANIES} companies and ${MAX_DEBTS} debts. This file is larger, so it would need several settlements and may save less than shown.`,
    "Saving means less cash has to move. It is not profit, and fees are not included."];
}

export function reportHtml(s: Savings, file: string, notes: string[] = []): string {
  const e = (x: string) => x.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`).replace(/&#60;/g, "&lt;").replace(/&#62;/g, "&gt;"); const row = (...c: string[]) => `<tr>${c.map((x, i) => `<td${i ? ' class="n"' : ""}>${e(x)}</td>`).join("")}</tr>`;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Savings report</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:820px;margin:32px auto;padding:0 16px;color:#142039}table{border-collapse:collapse;width:100%;margin:12px 0 28px}td,th{border-bottom:1px solid #d9dfe8;padding:8px;text-align:left;overflow-wrap:anywhere}.n{text-align:right;font-variant-numeric:tabular-nums}</style>
<h1>Savings report</h1><p>File: ${e(file)}. ${s.debts} debts between ${s.companies} companies. Made by Clearing in the browser.</p>
<p><b>Total owed ${money(s.total)}. ${money(s.cancelled)} could cancel (${s.percent}). Cash still needed: ${money(s.cash)}.</b></p><p>${e(s.verdict)}</p>
<h2>Three ways to settle</h2><table><tr><th>Way</th><th class="n">Cash needed</th><th class="n">Saved</th></tr>${row("Pay each debt separately", money(s.total), "0%")}${row("Net each pair of companies", money(s.pairs), s.pairsPercent)}${row("Clearing: net everybody together", money(s.cash), s.percent)}${s.byMonth ? row(`Net each pair, month by month (${s.byMonth.months} months)`, money(s.byMonth.pairs), percentOf(s.total - s.byMonth.pairs, s.total)) + row(`Clearing, month by month (${s.byMonth.months} months)`, money(s.byMonth.cash), percentOf(s.total - s.byMonth.cash, s.total)) : ""}</table>
<h2>What to know</h2><ul>${[...notes, ...caveats(s)].map((x) => `<li>${e(x)}</li>`).join("")}</ul>
<h2>Payments that would remain</h2><table><tr><th>From</th><th>To</th><th class="n">Amount</th></tr>${s.payments.map((p) => `<tr><td>${e(p.from)}</td><td>${e(p.to)}</td><td class="n">${money(p.amount)}</td></tr>`).join("") || '<tr><td colspan="3">None</td></tr>'}</table>
<h2>Each company</h2><table><tr><th>Company</th><th class="n">Owes</th><th class="n">Is owed</th><th class="n">Result</th></tr>${s.positions.map((p) => row(p.name, money(p.owes), money(p.owed), resultOf(p))).join("")}</table></html>`;
}
export const resultOf = (p: { owes: bigint; owed: bigint }) => (p.owes === p.owed ? "Nothing to pay" : p.owes > p.owed ? `Pays ${money(p.owes - p.owed)}` : `Receives ${money(p.owed - p.owes)}`);
export { percentOf };
