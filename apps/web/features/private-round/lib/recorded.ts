// A real settled Testnet round, written by `pnpm round --save-recording`. Its amounts and salts are published on purpose: the numbers are the public example.
import file from "../recorded.json" with { type: "json" };
import type { Review } from "./round.ts";
import type { SettledView } from "../Outcome.tsx";

const s = file.settlement;
const view: SettledView = {
  roundId: file.round_id, decimals: file.decimals, domain: BigInt(file.domain), parties: file.parties.map((address) => ({ address })),
  debts: file.debts.map((d) => ({ state: "accepted" as const, version: d.version, recordId: BigInt(d.record_id), commitment: BigInt(d.commitment) })),
  settlement: { ledger: s.ledger, token: s.token, payments: s.payments.map((p) => ({ ...p, amount: BigInt(p.amount) })), residualCommitments: s.residual_commitments.map(BigInt) },
};
const own: Review["own"] = file.debts.map((d, slot) => ({ slot, role: "debtor" as const, owed: BigInt(d.owed), remaining: { amount: BigInt(d.open), salt: BigInt(d.salt) } }));
const sum = (f: (o: Review["own"][number]) => bigint) => own.reduce((t, o) => t + f(o), 0n);
export const recorded = { view, own, transaction: file.transaction, recordedAt: file.recorded_at, totals: { owed: sum((o) => o.owed), open: sum((o) => o.remaining.amount), cleared: sum((o) => o.owed - o.remaining.amount) } };
