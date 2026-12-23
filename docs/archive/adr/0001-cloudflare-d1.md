# ADR 0001 — Cloudflare Workers + D1 instead of Supabase/PostgreSQL

**Status:** accepted (owner directive, 2026-12-13). **Supersedes** the database choice in the planning package.

## Decision
Backend = Cloudflare Workers (Hono) with D1 (SQLite) as the only database. Next.js stays the frontend. Cron Triggers run the Stellar event indexer and reconciler. One Durable Object class (`ProposalCoordinator`) exists solely as a single-flight lock for `execute`. R2 is not used (no private documents are stored). All Supabase/PostgreSQL code, config and dependencies are removed and `scripts/check-no-legacy-db.sh` keeps them out in CI.

## Consequences and how they are handled
- **No SQL money math.** D1/SQLite integers are 64-bit; amounts are i128. Money is canonical decimal TEXT with `CHECK` constraints, parsed to `bigint` in the application. CI forbids SQL `SUM/AVG/CAST` on money.
- **No `SELECT … FOR UPDATE`.** Concurrency uses optimistic version checks inside one `batch()`: a guarded `UPDATE`, then an insert into `write_guard` that violates `NOT NULL` when `changes() != 1`, aborting the whole batch (`guardedBatch`).
- **Soroban is authoritative.** `CONFIRMED` needs a `chain_receipts` row written only by the reconciler, enforced by a CHECK and triggers; handler code has no API to confirm. A wiped D1 loses private workflow data but never changes what happened on chain (wipe-and-rebuild is designed but not yet tested — matrix I51).
- **Atomic multi-statement writes** rely on D1 batch semantics; read-your-writes across separate requests is not assumed.
- **D1 limits** (parameters per statement, row size) mean bulk import must be chunked; this is not implemented beyond CSV validation (I52).
