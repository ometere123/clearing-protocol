/** One company's own statement of confirmed settlements, as rows for a spreadsheet or accounting program. */
export interface Settled {
  id: string; batch_id: string; tx_hash: string; ledger: number; settled_at: number | null;
  invoices: { id: string; debtor: string; creditor: string; original: bigint; discharged: bigint; residual: bigint }[];
  transfers: { from: string; to: string; amount: bigint }[];
}
export const HEAD = ["line", "settled_on_utc", "status", "direction", "counterparty", "invoice_id", "owed_before", "cleared", "still_owed", "cash_paid", "cash_received", "asset", "asset_contract", "settlement_id", "batch_id", "transaction", "ledger"];
/** Whole units with a point and no thousands separator, exact to the last of the asset's 7 decimals. */
export const units = (v: bigint) => `${v < 0n ? "-" : ""}${(v < 0n ? -v : v) / 10_000_000n}.${((v < 0n ? -v : v) % 10_000_000n).toString().padStart(7, "0")}`;
/** A spreadsheet runs a cell that starts with one of these characters as a formula. */
export const cell = (v: unknown) => { const t = String(v ?? ""); const s = /^[=+@\t\r]|^-(?!\d)/.test(t) ? `'${t}` : t; return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

export function statement(me: string, settled: Settled[], asset: { code: string; contract: string }) {
  const rows: string[][] = []; const total = { settlements: 0, clearedOwedByMe: 0n, clearedOwedToMe: 0n, paid: 0n, received: 0n };
  for (const s of settled) {
    const day = s.settled_at === null ? "" : new Date(s.settled_at * 1000).toISOString().replace(".000Z", "Z"); const end = [asset.code, asset.contract, s.id, s.batch_id, s.tx_hash, String(s.ledger)];
    const mine = s.invoices.filter((i) => i.debtor === me || i.creditor === me); const cash = s.transfers.filter((t) => t.from === me || t.to === me); if (!mine.length && !cash.length) continue;
    total.settlements++; let net = 0n;
    for (const i of mine) {
      if (i.original - i.discharged !== i.residual) throw new Error("An invoice in this settlement does not add up.");
      const owe = i.debtor === me; net += owe ? -i.discharged : i.discharged; if (owe) total.clearedOwedByMe += i.discharged; else total.clearedOwedToMe += i.discharged;
      rows.push(["invoice", day, "confirmed", owe ? "I owe" : "owed to me", owe ? i.creditor : i.debtor, i.id, units(i.original), units(i.discharged), units(i.residual), "", "", ...end]);
    }
    for (const t of cash) {
      const out = t.from === me; net -= out ? -t.amount : t.amount; if (out) total.paid += t.amount; else total.received += t.amount;
      rows.push(["cash", day, "confirmed", out ? "paid" : "received", out ? t.to : t.from, "", "", "", "", out ? units(t.amount) : "", out ? "" : units(t.amount), ...end]);
    }
    if (net !== 0n) throw new Error("The cash in this settlement does not match the invoices it cleared.");
  }
  return { rows, total, csv: [HEAD, ...rows].map((r) => r.map(cell).join(",")).join("\n") + "\n" };
}
