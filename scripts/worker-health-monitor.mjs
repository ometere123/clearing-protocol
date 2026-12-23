#!/usr/bin/env node
// Low-rate public production sampler. Records only release health, latency,
// RPC/indexer state, and an error category; never writes headers or credentials.
import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const base = process.env.CLEARING_HEALTH_URL || 'https://the-clearing-protocol.vercel.app/v1/health';
const durationMs = Number(process.env.MONITOR_DURATION_MS || 24 * 60 * 60 * 1000);
const intervalMs = Number(process.env.MONITOR_INTERVAL_MS || 60 * 1000);
const started = Date.now();
const output = resolve(process.env.MONITOR_OUTPUT || `evidence/operations/worker-health-${new Date(started).toISOString().replaceAll(':', '-')}.jsonl`);
mkdirSync(dirname(output), { recursive: true });
const append = (row) => appendFileSync(output, JSON.stringify(row) + '\n', { mode: 0o600 });
const iso = (ms) => new Date(ms).toISOString();
const baseRow = { base, duration_ms: durationMs, interval_ms: intervalMs };
append({ kind: 'monitor_start', started_at: iso(started), ...baseRow });
let count = 0;
let failed = 0;
let interrupted = false;
process.once('SIGINT', () => { interrupted = true; });
process.once('SIGTERM', () => { interrupted = true; });

while (!interrupted && Date.now() - started < durationMs) {
  const sampleStart = Date.now();
  let row;
  try {
    const response = await fetch(base, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(10_000), cache: 'no-store' });
    const latencyMs = Date.now() - sampleStart;
    const body = await response.json().catch(() => null);
    const indexer = body?.indexer && typeof body.indexer === 'object' ? body.indexer : {};
    row = {
      kind: 'sample', sampled_at: iso(sampleStart), http_status: response.status,
      latency_ms: latencyMs, status: body?.status ?? null,
      release: body?.release ?? body?.version ?? null,
      network: body?.network ?? null, rpc_ok: body?.rpc_ok ?? body?.rpc?.ok ?? null,
      latest_ledger: body?.latest_ledger ?? body?.rpc?.latest_ledger ?? null,
      indexer: {
        last_ledger: indexer.last_ledger ?? null,
        lag_ledgers: indexer.lag_ledgers ?? null,
        gap_detected: indexer.gap_detected ?? null,
        updated_at: indexer.updated_at ?? null,
      },
      pending_projection: body?.pending_projection ?? null,
      health_fields: Object.keys(body || {}).sort(),
    };
    if (!response.ok || body?.status && body.status !== 'ok') failed++;
  } catch (error) {
    failed++;
    row = { kind: 'sample', sampled_at: iso(sampleStart), http_status: null, latency_ms: Date.now() - sampleStart, error: error?.name || 'FetchError' };
  }
  append(row);
  count++;
  if (count === 1 || count % 60 === 0 || row.http_status !== 200) {
    process.stdout.write(JSON.stringify({ sampled_at: row.sampled_at, http_status: row.http_status, latency_ms: row.latency_ms, failed, output }) + '\n');
  }
  const nextAt = started + count * intervalMs;
  if (nextAt < started + durationMs && !interrupted) {
    await new Promise((resolveTimer) => setTimeout(resolveTimer, Math.max(0, nextAt - Date.now())));
  }
}
append({ kind: 'monitor_end', ended_at: iso(Date.now()), reason: interrupted ? 'interrupted' : 'duration_elapsed', samples: count, failed_samples: failed, duration_ms: Date.now() - started });
process.stdout.write(JSON.stringify({ kind: 'monitor_end', output, samples: count, failed_samples: failed, reason: interrupted ? 'interrupted' : 'duration_elapsed' }) + '\n');
