"use client";
// Wallet = signature only. Nothing here moves funds: sign-in signs a plain-text challenge; settlement approvals sign one exact auth entry.
import { Trouble } from "./problem";
import { isConnected, requestAccess, signMessage, signAuthEntry, getNetworkDetails, getAddress } from "@stellar/varial-sdk";

export class WalletError extends Error { constructor(readonly code: "NO_WALLET" | "REFUSED" | "WRONG_NETWORK" | "ACCOUNT_CHANGED" | "FAILED", message: string) { super(message); } }
const b64 = (v: unknown): string => (typeof v === "string" ? v : btoa(String.fromCharCode(...new Uint8Array(v as ArrayBuffer))));

export async function connectWallet(expectedPassphrase: string): Promise<string> {
  const c = await isConnected();
  if (!c.isConnected) throw new WalletError("NO_WALLET", "No Stellar wallet was found in this browser.");
  const a = await requestAccess();
  if (a.error || !a.address) throw new WalletError("REFUSED", "Access to your wallet was declined.");
  const n = await getNetworkDetails();
  if (!n.error && n.networkPassphrase !== expectedPassphrase) throw new WalletError("WRONG_NETWORK", `Your wallet is on “${n.network}”, not on Stellar Testnet.`);
  return a.address;
}
const short = (a: string) => `${a.slice(0, 5)}…${a.slice(-4)}`;
/** Fails closed unless the wallet's active, site-approved account is exactly the signed-in account (guards account switches and revoked access). */
export async function assertActiveAccount(expected: string): Promise<void> {
  let a: { address?: string; error?: unknown } = {};
  try { a = await getAddress(); } catch { /* treated as not connected */ }
  if (a.error || !a.address) throw new WalletError("ACCOUNT_CHANGED", `Varial has not given this site access to ${short(expected)}.`);
  if (a.address !== expected) throw new WalletError("ACCOUNT_CHANGED", `Varial's active account is ${short(a.address)}, but you are signed in as ${short(expected)}.`);
}
/** A person signs in only to the site they are on. A request that names another site may have been passed on from there, so the wallet is not asked. */
export function assertNamesThisSite(message: unknown, host: string) {
  if (typeof message !== "string" || message.split("\n")[0] !== `${host} wants you to sign in with your Stellar account:`) throw new Trouble("WRONG_SITE", "The sign-in request names another website, so your wallet was not asked.", "Check the address of this page, reload it and try again.");
}
export async function signChallenge(message: string, address: string): Promise<string> {
  const r = await signMessage(message, { address });
  if (r.error || !r.signedMessage) throw new WalletError("REFUSED", "The signature request was declined.");
  return b64(r.signedMessage);
}
/** `preimageXdr` is the exact HashIdPreimage the contract will check; the wallet signs its SHA-256. */
export async function signAuth(preimageXdr: string, address: string, passphrase: string): Promise<string> {
  await assertActiveAccount(address);
  const r = await signAuthEntry(preimageXdr, { address, networkPassphrase: passphrase });
  if (r.error || !r.signedAuthEntry) throw new WalletError("REFUSED", "The approval was declined in your wallet.");
  return b64(r.signedAuthEntry);
}

/** The network the wallet is actually on, or null when it cannot be determined (callers must then fail closed). */
export async function walletPassphrase(): Promise<string | null> {
  try { const n = await getNetworkDetails(); return n.error ? null : n.networkPassphrase ?? null; } catch { return null; }
}
