// Minimal Soroban transport for a private round. Runs in the browser and in Node.
// One signing path for everyone: a fee-paying source account submits, and each
// party signs only the authorization entry that names it.
import { Account, Contract, Keypair, Operation, TransactionBuilder, authorizeEntry, buildAuthorizationEntryPreimage, inspectAuthEntry, StrKey, rpc, scValToNative, xdr } from "@stellar/stellar-sdk";

export const TESTNET = { rpcUrl: "https://soroban-testnet.stellar.org", friendbotUrl: "https://friendbot.stellar.org", passphrase: "Test SDF Network ; September 2015", explorer: "https://stellar.expert/explorer/testnet" } as const;
/** About an hour at five seconds a ledger. */
export const APPROVAL_LEDGERS = 720;

export interface EntrySigner {
  address: string;
  /** Signs SHA-256 of the given HashIdPreimage XDR (base64) and returns the 64-byte signature. */
  signPreimage(preimageXdrBase64: string): Promise<Uint8Array>;
}
export const keypairSigner = (kp: Keypair): EntrySigner => ({
  address: kp.publicKey(),
  async signPreimage(preimage) { return kp.sign(new Uint8Array(await crypto.subtle.digest("SHA-256", fromBase64(preimage)))); },
});

export class ChainError extends Error {
  readonly kind: "simulation" | "submission" | "network" | "signature" | "faucet" | "unconfirmed" | "no-account"; readonly contractCode?: number; readonly contractId?: string;
  constructor(message: string, kind: ChainError["kind"], contractCode?: number, contractId?: string) { super(message); this.kind = kind; this.contractCode = contractCode; this.contractId = contractId; }
}
export const fromBase64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)) as Uint8Array<ArrayBuffer>;
export const toBase64 = (b: Uint8Array) => { let s = ""; for (const x of b) s += String.fromCharCode(x); return btoa(s); };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** The server's answer when its queue is full. It is given before anything runs, so asking the same question again is safe. */
const BUSY = -32004;
/** Asks again for about 30 seconds while Testnet says it is busy. Used only for questions, never for sending a transaction.
 *  A contract's refusal comes back as an answer, so anything thrown here means that Testnet gave no usable answer. */
export async function whileBusy<T>(ask: () => Promise<T>, waits = [1000, 2000, 4000, 8000, 15_000]): Promise<T> {
  for (let i = 0; ; i++) {
    try { const answer = await ask(); if (answer === undefined || answer === null) throw new ChainError("Testnet could not be reached.", "network"); return answer; } catch (e) {
      if (e instanceof ChainError) throw e;
      if (e instanceof Error) throw new ChainError("Testnet could not be reached.", "network");
      // The SDK throws the server's error object as it came.
      const { code, message } = (e ?? {}) as { code?: number; message?: string };
      if (code !== BUSY) throw new ChainError(`Testnet could not answer: ${message ?? "no reason given"}.`, "network");
      if (i >= waits.length) throw new ChainError("Testnet is too busy right now.", "network");
      await sleep(waits[i]!);
    }
  }
}
const QUESTIONS = ["simulateTransaction", "getHealth", "getLedgerEntries", "getTransaction"] as const;

/** Finds which contract raised the final error: codes repeat between contracts, so the code alone is ambiguous. */
export function simulationError(sim: { error: string; events?: xdr.DiagnosticEvent[] }): ChainError {
  const found = sim.error.match(/Error\(Contract, #(\d+)\)/); const code = found ? Number(found[1]) : undefined;
  let origin: string | undefined;
  for (const { event } of sim.events ?? []) {
    const topics = ((event.body as any).v0?.topics ?? []) as xdr.ScVal[];
    // ScVal::Error is 12 bytes: type 2, contract error 0, then the code.
    const raw = topics[1]?.toXDR();
    if (!origin && event.contractId && topics[0] && scValToNative(topics[0]) === "error" && raw?.length === 12 && raw[3] === 2 && raw[7] === 0 && new DataView(raw.buffer, raw.byteOffset).getUint32(8) === code) origin = StrKey.encodeContract(fromHexString(String(event.contractId)));
  }
  const auth = (sim.events ?? []).some(({ event }) => ((event.body as any).v0?.topics ?? []).some((t: xdr.ScVal) => { const r = t.toXDR(); return r[3] === 2 && r.length === 12 && r[7] === 9; }));
  return new ChainError(auth && !/Error\(Auth/.test(sim.error) ? `${sim.error} Error(Auth)` : sim.error, "simulation", code, origin);
}
const fromHexString = (h: string) => Uint8Array.from(h.match(/../g)!, (x) => parseInt(x, 16));

export interface Prepared { contractId: string; method: string; args: string[]; entries: string[]; validUntil: number }
export interface Submitted { hash: string; ledger: number; value: any; envelopeBytes: number; resources: { instructions: number; readBytes: number; writeBytes: number; minResourceFee: string } }

export class Chain {
  readonly server: rpc.Server;
  readonly passphrase: string;
  constructor(passphrase: string = TESTNET.passphrase, rpcUrl: string = TESTNET.rpcUrl) { this.passphrase = passphrase; this.server = new rpc.Server(rpcUrl, { allowHttp: rpcUrl.startsWith("http://localhost"), timeout: 30_000 });
    const server = this.server as any;
    for (const name of QUESTIONS) { const ask = server[name].bind(server); server[name] = (...args: unknown[]) => whileBusy(async () => this.upToDate(await ask(...args))); }
    server.getAccount = async (address: string) => { const found = await this.account(address); if (!found) throw new ChainError(`Account ${address.slice(0, 4)}…${address.slice(-4)} does not exist on Testnet.`, "no-account"); return found; };
  }
  /** The last ledger in which we know that something happened: our transaction was confirmed, or a new account was there. */
  private confirmed = 0;
  /** Testnet has several servers, and one can be a ledger behind. Its answer would deny what we already know happened, so it is asked again like a busy server. */
  private upToDate<T>(answer: T): T {
    const at = (answer as { latestLedger?: number } | null)?.latestLedger;
    if (at !== undefined && at < this.confirmed) throw { code: BUSY, message: "behind" };
    return answer;
  }
  /** null when the account does not exist. The SDK's getAccount reports every failure, even a lost connection, as "Account not found". */
  async account(address: string): Promise<Account | null> {
    const { entries, latestLedger } = await this.server.getLedgerEntries(xdr.LedgerKey.account(new xdr.LedgerKeyAccount({ accountId: Keypair.fromPublicKey(address).xdrPublicKey() })));
    if (entries[0]) this.confirmed = Math.max(this.confirmed, latestLedger); // or a server that is behind could say that this account does not exist
    return entries[0] ? new Account(address, String((entries[0].val as any).value.seqNum)) : null;
  }
  async fundIfNew(address: string) { if (!(await this.account(address))) await this.fund(address); }

  /** From getHealth, because getLatestLedger downloads the whole ledger (over 1 MB) to give the same number. */
  async ledger() { return (await this.server.getHealth()).latestLedger; }

  async fund(address: string) {
    for (let attempt = 0; ; attempt++) {
      try {
        const r = await fetch(`${TESTNET.friendbotUrl}/?addr=${address}`);
        if (r.ok) break;
        const body = await r.text();
        if (/already|op_already_exists/i.test(body)) break;
        throw new Error(`friendbot ${r.status}`);
      } catch { if (attempt >= 4) throw new ChainError("The free Testnet faucet did not give this round's accounts their test money. It is a public service and is sometimes busy or down.", "faucet"); await sleep(1000 * 2 ** attempt); }
    }
    for (let i = 0; i < 30; i++) { try { await this.server.getAccount(address); return; } catch { await sleep(1000); } }
    throw new ChainError("The Testnet faucet answered, but the new account did not appear in time.", "faucet");
  }

  private build(account: Account, contractId: string, method: string, args: xdr.ScVal[], auth?: xdr.SorobanAuthorizationEntry[], until?: number) {
    let op = new Contract(contractId).call(method, ...args);
    if (auth) op = Operation.invokeHostFunction({ func: (op.body as any).invokeHostFunctionOp.hostFunction, auth });
    return new TransactionBuilder(new Account(account.accountId(), account.sequenceNumber()), { fee: "1000000", networkPassphrase: this.passphrase }).addOperation(op).setTimebounds(0, until ?? 0).build();
  }
  /** Two minutes from now by Stellar's clock. A computer's clock that runs ahead would keep a settlement valid after the page said that it no longer is. */
  private async validUntil() { const t = Number((await this.server.getTransaction("0".repeat(64))).latestLedgerCloseTime); if (!(t > 0)) throw new ChainError("Testnet could not be reached.", "network"); return t + 120; }

  /** Read-only call; no signature and no fee. */
  async read(contractId: string, method: string, args: xdr.ScVal[] = []): Promise<any> {
    const source = new Account("GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF", "0");
    const sim = await this.server.simulateTransaction(this.build(source, contractId, method, args));
    if (rpc.Api.isSimulationError(sim)) throw simulationError(sim);
    return scValToNative(sim.result!.retval);
  }

  /** Simulates the call and returns the authorization entries that still need a party's signature. */
  async prepare(source: string, contractId: string, method: string, args: xdr.ScVal[], ttl = APPROVAL_LEDGERS): Promise<Prepared> {
    const sim = await this.server.simulateTransaction(this.build(await this.server.getAccount(source), contractId, method, args));
    if (rpc.Api.isSimulationError(sim)) throw simulationError(sim);
    return { contractId, method, args: args.map((a) => a.toXDR("base64")), entries: sim.result!.auth.map((e) => e.toXDR("base64")), validUntil: sim.latestLedger + ttl };
  }

  static entryAddress(entryXdr: string): string | null {
    return inspectAuthEntry(xdr.SorobanAuthorizationEntry.fromXDR(entryXdr, "base64")).address;
  }

  /** Signs one entry. The SDK checks the signature against the address before returning. */
  async signEntry(entryXdr: string, validUntil: number, signer: EntrySigner): Promise<string> {
    const entry = xdr.SorobanAuthorizationEntry.fromXDR(entryXdr, "base64");
    const signature = await signer.signPreimage(buildAuthorizationEntryPreimage(entry, validUntil, this.passphrase).toXDR("base64"));
    try { return (await authorizeEntry(entry, async () => ({ signature, publicKey: signer.address }), validUntil, this.passphrase, signer.address)).toXDR("base64"); }
    catch (e) { throw new ChainError(`Signature rejected: ${e}`, "signature"); }
  }

  /** Asks the contract what it would do with these signed entries. Nothing is sent. Throws the contract's refusal. */
  async simulate(source: Keypair, p: Prepared, signedEntries: string[], until?: number) {
    const auth = signedEntries.map((e) => xdr.SorobanAuthorizationEntry.fromXDR(e, "base64"));
    const raw = this.build(await this.server.getAccount(source.publicKey()), p.contractId, p.method, p.args.map((a) => xdr.ScVal.fromXDR(a, "base64")), auth, until);
    const sim = await this.server.simulateTransaction(raw);
    if (rpc.Api.isSimulationError(sim)) throw simulationError(sim);
    return { raw, sim };
  }

  /** Submits with the given signed entries. A call that would fail is refused by simulation before any fee is paid. */
  async submit(source: Keypair, p: Prepared, signedEntries: string[], sending?: (hash: string) => void): Promise<Submitted> {
    const until = await this.validUntil(); // before anything slow
    const { raw, sim } = await this.simulate(source, p, signedEntries, until);
    // Another party may grow the shared round record between simulation and
    // execution, so leave headroom. Unused refundable fees come back.
    const need = sim.transactionData.build().resources;
    sim.transactionData.setResources(Math.ceil(need.instructions * 1.1) + 500_000, need.diskReadBytes + 2_000, need.writeBytes + 2_000).setResourceFee(String(BigInt(sim.minResourceFee) * 12n / 10n + 100_000n));
    const tx = rpc.assembleTransaction(raw, sim).build();
    tx.sign(source);
    const data = need;
    const done = await this.send(tx, sending);
    return { hash: done.txHash, ledger: done.ledger, value: done.returnValue ? scValToNative(done.returnValue) : undefined, envelopeBytes: fromBase64(tx.toXDR()).length,
      resources: { instructions: data.instructions, readBytes: data.diskReadBytes, writeBytes: data.writeBytes, minResourceFee: sim.minResourceFee } };
  }

  /** `sending` hears the transaction's hash before anything leaves the browser, so that a reload can still find it. */
  async send(tx: ReturnType<TransactionBuilder["build"]>, sending?: (hash: string) => void) {
    const hash = Buffer.from(tx.hash()).toString("hex"); sending?.(hash);
    // Once sent, the transaction may land even if no answer comes back, so say that instead of "nothing was sent".
    const unconfirmed = () => new ChainError(`Stellar has not confirmed transaction ${hash.slice(0, 10)}… yet. It may still go through.`, "unconfirmed");
    const post = () => this.server.sendTransaction(tx).catch(() => { throw unconfirmed(); });
    let sent = await post();
    for (let i = 0; sent.status === "TRY_AGAIN_LATER" && i < 10; i++) { await sleep(2000); sent = await post(); }
    if (sent.status === "ERROR" || sent.status === "TRY_AGAIN_LATER") throw new ChainError(`The network refused the transaction: ${sent.errorResult?.toXDR("base64") ?? sent.status}`, "submission");
    for (let i = 0; i < 60; i++) {
      const r = await this.server.getTransaction(sent.hash).catch(() => null); // a missed answer is asked for again
      if (r?.status === rpc.Api.GetTransactionStatus.SUCCESS) { this.confirmed = Math.max(this.confirmed, r.ledger); return r; }
      if (r?.status === rpc.Api.GetTransactionStatus.FAILED) throw new ChainError(`Transaction ${sent.hash.slice(0, 10)}… failed, and it changed nothing.`, "submission");
      await sleep(1000);
    }
    throw unconfirmed();
  }

  /** True only when Stellar says that this transaction succeeded. */
  async succeeded(hash: string) { return (await this.server.getTransaction(hash)).status === rpc.Api.GetTransactionStatus.SUCCESS; }

  /** Prepare, sign with every available signer and submit. */
  async invoke(source: Keypair, contractId: string, method: string, args: xdr.ScVal[], signers: EntrySigner[] = []): Promise<Submitted> {
    const p = await this.prepare(source.publicKey(), contractId, method, args);
    const signed: string[] = [];
    for (const entry of p.entries) {
      const who = Chain.entryAddress(entry);
      if (who === null) { signed.push(entry); continue; }
      const signer = signers.find((s) => s.address === who);
      if (!signer) throw new ChainError(`No signature available for ${who}`, "signature");
      signed.push(await this.signEntry(entry, p.validUntil, signer));
    }
    return this.submit(source, p, signed);
  }

  async deploy(source: Keypair, wasm: Uint8Array, args: xdr.ScVal[] = []): Promise<{ contractId: string; wasmHash: string; uploadTx: string; createTx: string }> {
    const run = async (op: xdr.Operation) => {
      const raw = new TransactionBuilder(await this.server.getAccount(source.publicKey()), { fee: "10000000", networkPassphrase: this.passphrase }).addOperation(op).setTimebounds(0, await this.validUntil()).build();
      const sim = await this.server.simulateTransaction(raw);
      if (rpc.Api.isSimulationError(sim)) throw simulationError(sim);
      const tx = rpc.assembleTransaction(raw, sim).build(); tx.sign(source);
      return this.send(tx);
    };
    const up = await run(Operation.uploadContractWasm({ wasm }));
    const wasmHash = up.returnValue!.toXDR().slice(-32);
    const { Address } = await import("@stellar/stellar-sdk");
    const cr = await run(Operation.createCustomContract({ address: Address.fromString(source.publicKey()), wasmHash, constructorArgs: args, salt: crypto.getRandomValues(new Uint8Array(32)) }));
    return { contractId: scValToNative(cr.returnValue!), wasmHash: [...wasmHash].map((b) => b.toString(16).padStart(2, "0")).join(""), uploadTx: up.txHash, createTx: cr.txHash };
  }
}
