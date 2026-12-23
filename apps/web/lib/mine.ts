import { api } from "./api.ts";
import { HORIZON } from "./funding.ts";

/** A plan that names the signed-in address, from its own organisation or from one that shared the plan with it. */
export interface Mine { org_id: string; org_name: string; id: string; own: boolean; network_id: string | null; status: string; approved: boolean; batch_id: string | null; expires_ledger: number | null; created_at: number; tx_hash: string | null; evidence_ledger: number | null; verified_at: number | null }

/** Every page, so that an old settlement is never left out without a word. */
export async function mySettlements(): Promise<{ settlements: Mine[]; ledger: number | null }> {
  const all: Mine[] = []; let cursor: string | null = null; let ledger: number | null = null;
  const seen = new Set<string>();
  do { const r: any = await api("GET", `/v1/me/settlements${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`); all.push(...r.settlements); ledger ??= r.ledger; cursor = r.next_cursor; if (cursor && (seen.has(cursor) || seen.size > 200)) throw new Error("The list of settlements did not end. Try again."); if (cursor) seen.add(cursor); } while (cursor);
  return { settlements: all, ledger };
}
export const detailPath = (m: Mine) => m.own ? `/v1/orgs/${m.org_id}/proposals/${m.id}` : `/v1/rooms/${m.network_id}/${m.org_id}/proposals/${m.id}`;
export const pageOf = (m: Mine) => m.own ? `/app/settlements/${m.id}?org=${m.org_id}` : `/app/settlements/${m.id}?room=${m.network_id}&org=${m.org_id}`;

const BUSY = ["SUBMITTING", "UNKNOWN"]; const RANK = ["VERIFIED", "COLLECTING_APPROVALS", "READY", ...BUSY];
/** The plan that is furthest along and not finished, and the newest of those: a new draft must not hide money that may be moving. A plan whose time has run out can no longer settle, unless it was already sent. */
export const openPlan = (all: Mine[], ledger: number | null) => all.filter((m) => BUSY.includes(m.status) || (RANK.includes(m.status) && (ledger === null || m.expires_ledger === null || m.expires_ledger > ledger))).sort((a, b) => (BUSY.includes(b.status) ? 9 : RANK.indexOf(b.status)) - (BUSY.includes(a.status) ? 9 : RANK.indexOf(a.status)) || b.created_at - a.created_at)[0];

/** When Stellar settled this transaction. Our own confirmation can be later, even on another day. Null when Stellar's history no longer has it, for example after a Testnet reset. */
export async function settledAt(tx: string): Promise<number | null> {
  const r = await fetch(`${HORIZON}/transactions/${tx}`, { signal: AbortSignal.timeout(20_000) }).catch(() => null); if (r && (r.status === 404 || r.status === 410)) return null;
  const t = Date.parse((r?.ok ? await r.json().catch(() => null) : null)?.created_at ?? "");
  if (!Number.isFinite(t)) throw new Error("The settlement date could not be read from Stellar just now. Nothing was downloaded. Try again in a minute."); return t / 1000;
}
