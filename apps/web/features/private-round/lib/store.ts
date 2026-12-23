"use client";
// Secrets for one round, kept only in this browser. Testnet demo storage: any
// script on this origin could read it, so it is not suitable for real money.
import { Keypair } from "@stellar/stellar-sdk";
import { createEncryptionKey, fromHex, toHex, type EncryptionKey } from "@clearing-stellar/privacy-core/private-round";
import { RoundError, type Proposal } from "./round.ts";

export interface SavedPolicy { balance: string; reserve: string; spendCap: string; minReceipt: string }
export interface SavedParty { signingSecret?: string; encryptionSecret: string; encryptionPublic: string;
  /** What each commitment stands for, stored before it is sent. The chain then says which one counts, so a lost answer or a reload cannot leave a wrong amount here. */
  debts: Record<string, string>; limits: Record<string, SavedPolicy>;
  /** The limits this party entered last, to fill in the form. */
  policy?: SavedPolicy }
export interface Saved {
  roundId: string; mode: "judge" | "wallet"; relaySecret: string;
  coordinator?: { secret: string; public: string };
  parties: Record<number, SavedParty>;
  /** What was still owed when this round settled, by debt. Only the debts this browser's parties are in. */
  remaining?: { token: string; parties: string[]; ledger: number; amounts: Record<number, string> };
  /** No-wallet demo only: the settled round this one continues. */
  continues?: string;
  proposal?: Proposal; signed: Record<string, string>; transaction?: string;
  /** When this browser last sent the settlement, while its outcome is not known. */
  sentAt?: number;
  /** The last settlement this browser sent. It becomes `transaction` only when Stellar says that it succeeded. */
  sentHash?: string;
  /** A party here approved a settlement, so whoever holds that approval may send it. Stays true when a newer request replaces the signatures. */
  approved?: boolean;
}
export const key = (roundId: string) => `clearing.private-round.${roundId}`;
/** Adds what another tab with the same round has stored since: whether money may have moved, and the secrets behind amounts it entered. Never takes anything away. */
export function withOtherTabs(s: Saved): Saved {
  const o = load(s.roundId); if (!o) return s;
  s.transaction ??= o.transaction; s.sentHash ??= o.sentHash; s.remaining ??= o.remaining; if (o.approved) s.approved = true;
  if (o.sentAt && !s.transaction && o.sentAt > (s.sentAt ?? 0)) s.sentAt = o.sentAt;
  for (const [i, p] of Object.entries(o.parties)) { const mine = s.parties[Number(i)]; if (mine) { mine.debts = { ...p.debts, ...mine.debts }; mine.limits = { ...p.limits, ...mine.limits }; } }
  return s;
}
const LAST = "clearing.private-round.last";
export const load = (roundId: string): Saved | null => { try { return JSON.parse(localStorage.getItem(key(roundId)) ?? "null"); } catch { return null; } };
export const lastRound = (): string | null => { try { return localStorage.getItem(LAST); } catch { return null; } };
const allRounds = (): Saved[] => { try { return Object.keys(localStorage).filter((k) => /^clearing\.private-round\.[0-9a-f]{64}$/.test(k)).flatMap((k) => load(k.slice(k.lastIndexOf(".") + 1)) ?? []); } catch { return []; } };
/** Wallet rounds in this browser whose result it has not recorded. */
export const withoutResult = (except: string) => allRounds().filter((s) => s.mode === "wallet" && s.roundId !== except && !s.remaining);
/** What this browser recorded as still owed between the same three parties, in the same order and token, when their latest round settled. */
export function carriedOver(token: string, parties: string[], except: string): { from: string; amounts: Record<number, string> } | null {
  let best: { from: string; ledger: number; amounts: Record<number, string> } | null = null;
  for (const s of allRounds()) { const r = s.remaining; if (r && s.roundId !== except && r.token === token && r.parties.join() === parties.join() && (!best || r.ledger > best.ledger)) best = { from: s.roundId, ledger: r.ledger, amounts: r.amounts }; }
  return best;
}
export function save(s: Saved, latest = true) { try { localStorage.setItem(key(s.roundId), JSON.stringify(s)); if (latest) localStorage.setItem(LAST, s.roundId); } catch { throw new RoundError("STORAGE", "This browser blocks local storage, so it cannot keep your private round record."); } }
export function forget(roundId: string) { try { localStorage.removeItem(key(roundId)); if (lastRound() === roundId) localStorage.removeItem(LAST); } catch { /* nothing is stored when storage is blocked */ } }

export const packKey = (k: EncryptionKey) => ({ secret: toHex(k.secret), public: toHex(k.public) });
export const unpackKey = (k: { secret: string; public: string }): EncryptionKey => ({ secret: fromHex(k.secret), public: fromHex(k.public) });
export const partyKey = (p: SavedParty): EncryptionKey => unpackKey({ secret: p.encryptionSecret, public: p.encryptionPublic });
export function newParty(signer?: Keypair): SavedParty { const k = packKey(createEncryptionKey()); return { signingSecret: signer?.secret(), encryptionSecret: k.secret, encryptionPublic: k.public, debts: {}, limits: {} }; }
export const newSaved = (roundId: string, mode: Saved["mode"]): Saved => ({ roundId, mode, relaySecret: Keypair.random().secret(), parties: {}, signed: {} });
