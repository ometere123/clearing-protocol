// Every error answers three questions: what happened, whether money moved, and what to do next.
export type Money = "none" | "read" | "unknown" | "once";
export interface Problem { code: string; what: string; money: Money; next: string }
export const MONEY: Record<Money, string> = { none: "No money moved.", read: "The page only tried to read, and reading moves no money.", unknown: "We cannot tell yet if money moved.", once: "Money moved once, in the settlement that already happened. It cannot move again." };

/** An error that already knows its three answers. */
export class Trouble extends Error {
  readonly problem: Problem;
  constructor(code: string, what: string, next: string, money: Money = "none") { super(what); this.problem = { code, what, money, next }; }
}

/** What to do next for every code the API can return (checked against apps/api/src/errors.ts by a test), and for the two this page adds. */
export const API_NEXT: Record<string, string> = {
  BAD_REQUEST: "Check what you entered and try again.", UNAUTHENTICATED: "Sign in again with your wallet.",
  FORBIDDEN: "Ask an owner of your organisation to do this or to change your role.", NOT_FOUND: "Go back to the list and open it again.",
  CONFLICT: "Reload the page to see the latest state, then try again.", STALE_VERSION: "Reload the page to see the latest state, then try again.",
  RATE_LIMITED: "Wait a minute and try again.", IDEMPOTENCY_MISMATCH: "Reload the page and start again.", IDEMPOTENCY_IN_FLIGHT: "Your first request is still running. Wait a few seconds, then reload the page.",
  INFEASIBLE: "Change the selection or a limit, then try again.", CERT_INVALID: "Do not approve this. Build a new plan.", APPROVAL_MISSING: "Ask every company in the plan to approve, then settle.",
  RESERVE_VIOLATION: "Add funds or lower the protected balance, then build a new plan.", PLAN_EXPIRED: "Build a new plan. Old approvals are not used again.",
  TOKEN_UNAVAILABLE: "Wait a few minutes and try again.", RPC_UNAVAILABLE: "Stellar Testnet may be busy. Wait a minute and try again.", ARCHIVED_STATE: "Stellar has archived this record. Restore it before you use it again.",
  NOT_IMPLEMENTED: "Use the button in this app or the SDK for this step.", INTERNAL: "Wait a minute and try again. If it happens again, report it on GitHub.",
  RELAYER_BUSY: "Another settlement is being sent. Wait a minute, then submit this one again.",
  SUBMISSION_UNKNOWN: "Do not settle again yet. Keep this page open, or reload it in three minutes. It shows the result from Stellar.",
  NETWORK: "Check your connection and try again.", UNKNOWN: "Wait a minute and try again.",
};
export const WALLET_NEXT: Record<string, string> = {
  NO_WALLET: "Install Varial (formerly Freighter), or use a demo that needs no wallet.", REFUSED: "Try again when you are ready to approve it in your wallet.",
  WRONG_NETWORK: "Switch your wallet to Stellar Testnet and try again.", ACCOUNT_CHANGED: "Choose the signed-in account in your wallet, or sign out and sign in again.", FAILED: "Open your wallet, check it is unlocked, and try again.",
};
/** Only this request can move money through the API. We say that nothing moved only for the answers that prove it: each is given before anything is sent, or after Stellar refused. */
const settles = (e: { method?: string; path?: string }) => e.method === "POST" && /\/execute$/.test(e.path ?? "");
const NOT_SENT = new Set(["BAD_REQUEST", "UNAUTHENTICATED", "FORBIDDEN", "NOT_FOUND", "RATE_LIMITED", "IDEMPOTENCY_MISMATCH", "INFEASIBLE", "APPROVAL_MISSING", "PLAN_EXPIRED", "RELAYER_BUSY"]);
/** Used where Stellar is asked something and gives no usable answer, before anything was sent. */
export const unreachable = (what = "Stellar Testnet could not be reached.") => new Trouble("NETWORK", what, "Check your connection, wait a minute and try again.");
const sentence = (s: string) => { const t = s.trim() || "Something went wrong"; return `${t[0]!.toUpperCase()}${t.slice(1)}${/[.!?]$/.test(t) ? "" : "."}`; };

export function problemOf(error: unknown): Problem {
  if (error instanceof Trouble) return error.problem;
  const e = (error ?? {}) as { name?: string; code?: unknown; message?: unknown; status?: unknown; method?: string; path?: string };
  const code = typeof e.code === "string" ? e.code : "FAILED"; const said = typeof e.message === "string" ? sentence(e.message) : "Something went wrong in this page.";
  if (typeof e.status === "number") {
    if (settles(e) && !NOT_SENT.has(code)) return { code, what: said, money: "unknown", next: API_NEXT.SUBMISSION_UNKNOWN! };
    if (code === "FORBIDDEN" && /^\/v1\/session\/(challenge|verify)$/.test(e.path ?? "")) return { code, what: "This address is not one of the Clearing sites, so it cannot sign you in.", money: "none", next: "Open Clearing at its own address and sign in there." };
    return { code, what: said, money: e.method === "GET" ? "read" : "none", next: API_NEXT[code] ?? API_NEXT.UNKNOWN! };
  }
  if (typeof e.code === "string" && WALLET_NEXT[code]) return { code, what: said, money: "none", next: WALLET_NEXT[code]! };
  if (error instanceof TypeError && /fetch|network|load failed/i.test(error.message)) return unreachable().problem;
  return { code, what: said, money: "none", next: "Reload the page and try again." };
}
