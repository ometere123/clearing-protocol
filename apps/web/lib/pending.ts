// Something was sent to Stellar and may still go through, although no answer came back. Kept in this browser, so that closing a window or
// reloading the page does not offer to send it again.
import { Trouble } from "./problem.ts";

export interface Pending { at: number; note?: string }
/** A transaction from this app is valid for two minutes. After three, one that is not there can no longer arrive. */
export const LANDS_WITHIN = 180_000;
const here = new Map<string, Pending>(); // also works when the browser blocks storage
const name = (key: string) => `clearing.sent.${key}`;

export function pending(key: string): Pending | null {
  const inTab = here.get(key); if (inTab) return inTab;
  try { const x = JSON.parse(localStorage.getItem(name(key)) ?? "null"); return typeof x?.at === "number" ? x : null; } catch { return null; }
}
export function remember(key: string, note?: string, at = Date.now()) { const x: Pending = { at, note }; here.set(key, x); try { localStorage.setItem(name(key), JSON.stringify(x)); } catch { /* kept in this tab */ } }
export function forget(key: string) { here.delete(key); try { localStorage.removeItem(name(key)); } catch { /* it was only in this tab */ } }
export const mayStillLand = (key: string) => { const x = pending(key); return x !== null && Date.now() - x.at < LANDS_WITHIN; };

/** Refuses to begin while an earlier one may still go through. Called before the wallet opens. */
export function assertNoneOpen(key: string) {
  if (mayStillLand(key)) throw new Trouble("STILL_OPEN", "An earlier transaction has not been confirmed yet, and it may still go through. Nothing new was sent.", "Wait three minutes. This page then shows what happened.", "unknown");
}
/** Notes the sending before it happens. The note stays only if nobody can say how it ended. */
export async function noted<T>(key: string, note: string | undefined, send: () => Promise<T>): Promise<T> {
  remember(key, note);
  try { const done = await send(); forget(key); return done; }
  catch (e) { if ((e as Trouble)?.problem?.code !== "TX_UNKNOWN") forget(key); throw e; }
}
