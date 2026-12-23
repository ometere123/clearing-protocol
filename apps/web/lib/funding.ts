"use client";
// Testnet funding helpers for a user's own wallet: Friendbot (XLM), a USDC trustline, and an OPTIONAL, explicitly confirmed Testnet-DEX
// purchase with a hard maximum XLM input. Nothing here touches mainnet; transactions are signed by the user's wallet.
import { Asset, Horizon, Networks, NotFoundError, Operation, TransactionBuilder } from "@stellar/stellar-sdk";
import { signTransaction } from "@stellar/varial-sdk";
import { assertNoneOpen, noted } from "./pending";
import { Trouble, unreachable } from "./problem";
import { server, stellarTime } from "./trust";
import { WalletError, walletPassphrase, assertActiveAccount } from "./wallet";

export const HORIZON = "https://horizon-testnet.stellar.org";
export const FRIENDBOT = "https://friendbot.stellar.org";
export const CIRCLE_FAUCET = "https://faucet.circle.com";
const h = () => new Horizon.Server(HORIZON);
/** No answer after half a minute counts as unreachable, so a page never waits for ever. Only for questions, never for sending. */
const inTime = <T,>(question: Promise<T>, ms = 30_000): Promise<T> => { let t: ReturnType<typeof setTimeout>; return Promise.race([question, new Promise<never>((_, no) => { t = setTimeout(() => no(unreachable()), ms); })]).finally(() => clearTimeout(t)); };

export interface Balances { exists: boolean; xlm: string | null; asset: string | null; hasTrustline: boolean }
export async function loadBalances(address: string, code: string, issuer: string | null): Promise<Balances> {
  try {
    const a = await inTime(h().loadAccount(address));
    const xlm = a.balances.find((b: any) => b.asset_type === "native")?.balance ?? null;
    const line: any = issuer ? a.balances.find((b: any) => b.asset_code === code && b.asset_issuer === issuer) : undefined;
    return { exists: true, xlm, asset: line?.balance ?? null, hasTrustline: !!line };
  } catch (e) { if (e instanceof NotFoundError) return { exists: false, xlm: null, asset: null, hasTrustline: false }; throw unreachable(); }
}
export async function friendbot(address: string): Promise<void> {
  // Without a clear answer the faucet may still have funded the account.
  const unclear = () => new Trouble("FAUCET_UNKNOWN", "The free Testnet faucet did not answer, so this account may or may not be funded.", "Wait a minute, press Refresh and look at your XLM balance before you try again.", "unknown");
  const r = await fetch(`${FRIENDBOT}?addr=${encodeURIComponent(address)}`, { signal: AbortSignal.timeout(60_000) }).catch(() => { throw unclear(); });
  if (r.status >= 500) throw unclear();
  if (!r.ok && r.status !== 400) throw new Trouble("FAUCET", `The free Testnet faucet did not fund this account (it answered ${r.status}).`, "Wait a minute and try again, or use an account that already has Testnet XLM.");
  if (r.status === 400) { const t = await r.text().catch(() => { throw unclear(); }); if (!/already funded|createAccountAlreadyExist/i.test(t)) throw new Trouble("FAUCET", "The free Testnet faucet refused this address.", "Check the address, or use an account that already has Testnet XLM."); }
}
async function signSend(address: string, build: (acct: Horizon.AccountResponse) => TransactionBuilder, once?: string): Promise<string> {
  if (once) assertNoneOpen(once);
  if ((await walletPassphrase()) !== Networks.TESTNET) throw new WalletError("WRONG_NETWORK", "Your wallet is not on Stellar Testnet.");
  const acct = await inTime(h().loadAccount(address)).catch((e) => { throw e instanceof NotFoundError ? new Trouble("NO_ACCOUNT", "This account does not exist on Testnet yet.", "Fund it with Testnet XLM first, then try again.") : unreachable(); });
  const tx = build(acct).setTimebounds(0, (await stellarTime(server())) + 120).build();
  await assertActiveAccount(address);
  const r = await signTransaction(tx.toXDR(), { networkPassphrase: Networks.TESTNET, address });
  if (r.error || !r.signedTxXdr) throw new WalletError("REFUSED", "You declined the transaction in your wallet.");
  const send = () => submit(h(), TransactionBuilder.fromXDR(r.signedTxXdr, Networks.TESTNET));
  return once ? noted(once, undefined, send) : send();
}
export async function submit(server: Pick<Horizon.Server, "submitTransaction">, signed: any): Promise<string> {
  const res = await server.submitTransaction(signed).catch((e: any) => {
    const codes = e?.response?.data?.extras?.result_codes;
    // A result code means Stellar decided. Anything else, such as a timeout, means we do not know.
    if (codes) throw new Trouble("TX_FAILED", `Stellar refused the transaction (${[codes.transaction, ...(codes.operations ?? [])].filter(Boolean).join(", ")}).`, "Reload your balances, then try again.");
    throw new Trouble("TX_UNKNOWN", "Stellar has not confirmed the transaction yet. It may still go through.", "Do not repeat it yet. Wait three minutes, then reload your balances.", "unknown");
  });
  return res.hash;
}
export const addTrustline = (address: string, code: string, issuer: string) =>
  signSend(address, (a) => new TransactionBuilder(a, { fee: "100000", networkPassphrase: Networks.TESTNET }).addOperation(Operation.changeTrust({ asset: new Asset(code, issuer) })));

export interface DexQuote { destAmount: string; sendMax: string; path: string[]; sourceAmount: string }
/** Read-only quote from Horizon's pathfinder: how much XLM would be needed to receive `destAmount` of the asset right now. */
export async function quoteDex(code: string, issuer: string, destAmount: string): Promise<DexQuote | null> {
  const records = await inTime(h().strictReceivePaths([Asset.native()], new Asset(code, issuer), destAmount).call()).then((r) => [...r.records]).catch(() => { throw unreachable("Stellar's price service could not be reached, so there is no quote."); });
  const best = records.sort((a: any, b: any) => Number(a.source_amount) - Number(b.source_amount))[0] as any;
  if (!best) return null;
  return { destAmount, sourceAmount: best.source_amount, sendMax: (Number(best.source_amount) * 1.05).toFixed(7), path: (best.path ?? []).map((p: any) => p.asset_code ?? "XLM") };
}
/** Path payment with a hard XLM ceiling (`sendMax`): the network rejects the transaction rather than spend more. */
export const buyKey = (address: string) => `buy.${address}`;
export const buyOnDex = (address: string, code: string, issuer: string, destAmount: string, sendMax: string) =>
  signSend(address, (a) => new TransactionBuilder(a, { fee: "100000", networkPassphrase: Networks.TESTNET }).addOperation(Operation.pathPaymentStrictReceive({ sendAsset: Asset.native(), sendMax, destination: address, destAsset: new Asset(code, issuer), destAmount })), buyKey(address));
