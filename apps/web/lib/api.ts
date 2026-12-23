"use client";
export class ApiFailure extends Error { constructor(readonly status: number, readonly code: string, message: string, readonly details?: unknown, readonly method?: string, readonly path?: string) { super(message); } }
// A browser can block storage. Then the token lives only in this tab's memory, and a reload fetches a new one.
export const storedCsrf = () => { try { return sessionStorage.getItem("clearing_csrf") ?? ""; } catch { return ""; } };
let csrf = typeof window !== "undefined" ? storedCsrf() : "";
export const setCsrf = (t: string) => { csrf = t; try { if (t) sessionStorage.setItem("clearing_csrf", t); else sessionStorage.removeItem("clearing_csrf"); } catch { /* kept in memory */ } };

async function refreshCsrf(): Promise<boolean> {
  try { const r = await fetch("/v1/session/csrf", { method: "POST", credentials: "same-origin" }); if (!r.ok) return false; setCsrf((await r.json()).csrf_token); return true; } catch { return false; }
}
export async function api<T = any>(method: "GET" | "POST" | "DELETE", path: string, body?: unknown, opts: { idempotencyKey?: string; _retried?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (method !== "GET") { headers["x-csrf-token"] = csrf; headers["idempotency-key"] = opts.idempotencyKey ?? `web-${crypto.randomUUID()}`; }
  let r: Response;
  try { r = await fetch(path, { method, headers, credentials: "same-origin", body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(60_000) }); }
  catch (e) { throw new ApiFailure(0, "NETWORK", (e as Error)?.name === "TimeoutError" ? "The Clearing API did not answer in time." : "The Clearing API could not be reached.", undefined, method, path); }
  const j: any = await r.json().catch(() => null);
  // A tab that kept the session cookie but lost its CSRF token recovers once, keeping the same idempotency key.
  if (r.status === 403 && method !== "GET" && !opts._retried && /CSRF/.test(j?.error?.message ?? "") && (await refreshCsrf())) return api<T>(method, path, body, { idempotencyKey: headers["idempotency-key"], _retried: true });
  if (!r.ok) throw new ApiFailure(r.status, j?.error?.code ?? "UNKNOWN", j?.error?.message ?? `The Clearing API answered with an error (${r.status}).`, j?.error?.details, method, path);
  if (j === null) throw new ApiFailure(r.status, "UNKNOWN", "The Clearing API gave an answer this page cannot read.", undefined, method, path);
  return j as T;
}
