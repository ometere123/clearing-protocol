#!/usr/bin/env node
// Conservative public API concurrency probe. It only reads /v1/config, caps
// each phase at 20 requests, and records latency/status without response data.
import { mkdirSync, writeFileSync } from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const execFileAsync = promisify(execFile);
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const base = (process.env.CLEARING_API_URL ?? "https://the-clearing-protocol.vercel.app").replace(/\/$/, "");
const path = "/v1/config", countPerPhase = 20, concurrencies = [1, 5, 10];
const percentile = (sorted, p) => sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)] ?? null;
const time = new Date().toISOString();
const output = resolve(process.env.OUTPUT ?? `${root}/evidence/operations/public-api-load-${time.replace(/[:.]/g, "-")}.json`);
mkdirSync(dirname(output), { recursive: true });
const phases = [];
for (const concurrency of concurrencies) {
  const phaseStart = Date.now(); let next = 0;
  const results = await Promise.all(Array.from({ length: Math.min(concurrency, countPerPhase) }, async () => {
    const rows = [];
    while (next < countPerPhase) {
      const index = next++;
      const started = Date.now();
      try {
        const { stdout } = await execFileAsync("curl", ["--silent", "--show-error", "--max-time", "10", "--header", "accept: application/json", "--write-out", "\n__HTTP__%{http_code}", `${base}${path}`], { timeout: 12_000, maxBuffer: 64 * 1024 });
        const marker = stdout.lastIndexOf("\n__HTTP__");
        const status = marker < 0 ? null : Number(stdout.slice(marker + 9).trim());
        const body = marker < 0 ? null : JSON.parse(stdout.slice(0, marker));
        rows.push({ index, status, latency_ms: Date.now() - started, valid_release: !!body?.release?.git_sha, error: null });
      } catch (error) {
        rows.push({ index, status: null, latency_ms: Date.now() - started, valid_release: false, error: String(error?.name ?? "request_failed") });
      }
    }
    return rows;
  }));
  const samples = results.flat().sort((a, b) => a.index - b.index);
  const latencies = samples.map((x) => x.latency_ms).sort((a, b) => a - b);
  const ok = samples.filter((x) => x.status === 200 && x.valid_release).length;
  const durationMs = Date.now() - phaseStart;
  phases.push({ concurrency, requests: samples.length, successful: ok, errors: samples.length - ok, duration_ms: durationMs,
    throughput_rps: Number((samples.length / (durationMs / 1000)).toFixed(2)), latency_ms: { p50_nearest_rank: percentile(latencies, .5), p95_nearest_rank: percentile(latencies, .95), p99_nearest_rank: percentile(latencies, .99), max: latencies.at(-1) }, samples });
  console.log(`concurrency=${concurrency} successful=${ok}/${samples.length} duration_ms=${durationMs} p95_ms=${percentile(latencies, .95)}`);
  await new Promise((resolve) => setTimeout(resolve, 2000));
}
const report = { format: "clearing-public-api-load-v1", observed_at: time, target: `${base}${path}`, method: "GET", phases, limits: "20 requests per phase; concurrency 1, 5, and 10; config reads only; not a maximum-capacity claim" };
writeFileSync(output, JSON.stringify(report, null, 2) + "\n", { mode: 0o600 });
console.log(`wrote ${output}`);
