// Something was sent to Stellar and may still go through, although no answer came back. Kept in this browser, so that closing a window or
// reloading the page does not offer to send it again.
import { Trouble } from "./problem.ts";

export interface Pending { at: number; note?: string }
/** A transaction from this app is valid for two minutes, by Stellar's clock and not by this computer's. After three, one that is not there can no longer arrive. */
export const LANDS_WITHIN = 180_000;
const here = new Map<string, Pending>(); // only what the browser refused to store
const name = (key: string) => `clearing.sent.${key}`;
const stored = (key: string): Pending | null => { try { const x = JSON.parse(localStorage.getItem(name(key)) ?? "null"); return typeof x?.at === "number" ? x : null; } catch { return null; } };

/** The newest note, also when another tab wrote it. */
export function pending(key: string): Pending | null { const a = stored(key), b = here.get(key) ?? null; return a && b ? (b.at > a.at ? b : a) : (a ?? b); }
export function remember(key: string, note?: string, at = Date.now()): number { const x: Pending = { at, note }; try { localStorage.setItem(name(key), JSON.stringify(x)); here.delete(key); } catch { here.set(key, x); } return at; }
/** `at` says which sending is answered. A later one, from another tab, stays. */
export function forget(key: string, at: number) { if ((here.get(key)?.at ?? Infinity) <= at) here.delete(key); if ((stored(key)?.at ?? Infinity) <= at) try { localStorage.removeItem(name(key)); } catch { /* it cannot be changed */ } }
export const mayStillLand = (key: string) => { const x = pending(key); return x !== null && Date.now() - x.at < LANDS_WITHIN; };

/** Refuses to begin while an earlier one may still go through. Called before the wallet opens. */
export function assertNoneOpen(key: string) {
  if (mayStillLand(key)) throw new Trouble("STILL_OPEN", "An earlier transaction has not been confirmed yet, and it may still go through. Nothing new was sent.", "Wait three minutes. This page then shows what happened.", "unknown");
}
/** Notes the sending before it happens. The note stays only if nobody can say how it ended. */
export async function noted<T>(key: string, note: string | undefined, send: () => Promise<T>): Promise<T> {
  const at = remember(key, note);
  try { const done = await send(); forget(key, at); return done; }
  catch (e) { if ((e as Trouble)?.problem?.code !== "TX_UNKNOWN") forget(key, at); throw e; }
}
