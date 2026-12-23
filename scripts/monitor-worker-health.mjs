#!/usr/bin/env node
// Low-rate read-only production monitor. It samples the public health endpoint
// once per minute by default and writes a secret-free JSONL evidence stream.
import { appendFileSync, mkdirSync } from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const base = process.env.CLEARING_HEALTH_URL ?? "https://the-clearing-protocol.vercel.app/v1/health";
const execFileAsync = promisify(execFile);
const durationMs = Number(process.env.DURATION_MS ?? 24 * 60 * 60 * 1000);
const intervalMs = Number(process.env.INTERVAL_MS ?? 60_000);
const output = resolve(process.env.OUTPUT ?? `${root}/evidence/operations/worker-health-${new Date().toISOString().replace(/[:.]/g, "-")}.jsonl`);
if (!Number.isFinite(durationMs) || durationMs <= 0 || !Number.isFinite(intervalMs) || intervalMs < 10_000) {
  throw new Error("DURATION_MS must be positive and INTERVAL_MS must be at least 10000");
}
mkdirSync(dirname(output), { recursive: true });
const started = Date.now();
let count = 0, failures = 0, stop = false;
const record = (value) => appendFileSync(output, `${JSON.stringify(value)}\n`, { mode: 0o600 });
const summary = (reason) => record({ kind: "monitor_end", ended_at: new Date().toISOString(), reason, samples: count, failed_samples: failures, duration_ms: Date.now() - started });
process.once("SIGINT", () => { stop = true; });
process.once("SIGTERM", () => { stop = true; });
record({ kind: "monitor_start", started_at: new Date(started).toISOString(), base, duration_ms: durationMs, interval_ms: intervalMs });
console.log(`Monitoring ${base} every ${intervalMs}ms for ${durationMs}ms; output ${output}`);
while (!stop && Date.now() - started < durationMs) {
  const sampleStarted = Date.now();
  let row;
  try {
    // curl uses the workspace's configured outbound proxy; built-in Node fetch
    // does not consistently honor proxy environment variables in this runtime.
    const { stdout } = await execFileAsync("curl", ["--silent", "--show-error", "--max-time", "10", "--header", "accept: application/json", "--write-out", "\n__HTTP__%{http_code}", base], { timeout: 12_000, maxBuffer: 128 * 1024 });
    const marker = stdout.lastIndexOf("\n__HTTP__");
    if (marker < 0) throw new Error("missing_http_status");
    const status = Number(stdout.slice(marker + 9).trim());
    const body = JSON.parse(stdout.slice(0, marker));
    row = {
      kind: "sample", sampled_at: new Date().toISOString(), http_status: status,
      latency_ms: Date.now() - sampleStarted, status: body?.status ?? null,
      release: body?.release?.git_sha ?? null, network: body?.network ?? null,
      rpc_ok: body?.rpc?.ok ?? null, latest_ledger: body?.rpc?.latestLedger ?? null,
      indexer: body?.indexer ?? null, pending_projection: body?.pending_projection ?? null,
      recorded_discrepancies: body?.recorded_discrepancies ?? null,
    };
    if (status < 200 || status >= 300 || body?.status !== "ok") failures++;
  } catch (error) {
    failures++;
    row = { kind: "sample", sampled_at: new Date().toISOString(), http_status: null, latency_ms: Date.now() - sampleStarted, error: String(error?.name ?? "fetch_error") };
  }
  count++;
  record(row);
  if (count === 1 || count % 60 === 0) console.log(`${row.sampled_at}: status=${row.status ?? row.error} lag=${row.indexer?.lag_ledgers ?? "n/a"} pending=${row.pending_projection?.count ?? "n/a"} errors=${failures}/${count}`);
  const elapsed = Date.now() - sampleStarted;
  if (!stop && Date.now() - started < durationMs) await new Promise((resolve) => setTimeout(resolve, Math.max(0, intervalMs - elapsed)));
}
summary(stop ? "interrupted" : "duration_elapsed");
console.log(`Monitor ended after ${count} samples (${failures} failed); evidence at ${output}`);
