"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Keypair, StrKey } from "@stellar/stellar-sdk";
import { createEncryptionKey, type Policy } from "@clearing-stellar/privacy-core/private-round";
import { WalletError, connectWallet, signAuth } from "@/lib/wallet";
import { WALLET_NEXT } from "@/lib/problem";
import deploymentJson from "./deployment.json";
import { Chain, TESTNET, fromBase64, keypairSigner, type EntrySigner } from "./lib/chain.ts";
import { DEMO_MINT, PrivateRound, RoundError, type RoundCode, creditorOf, explain, isSettledRecord, moneyIn, mintTestToken, openRecord, tokenBalance, type Deployment, type Proposal, type Review, type RoundView } from "./lib/round.ts";
import { browserProver } from "./lib/prover.ts";
import { COMPANIES } from "./lib/names.ts";
import * as store from "./lib/store.ts";

export const deployment = deploymentJson as Deployment;
export type Attack = "payment" | "proof" | "signature" | "replay";
export const STEPS = ["Create", "Enter debts", "Accept", "Set limits", "Prove", "Approve", "Settled"] as const;
export interface Known { totals?: { owed: bigint; cleared: bigint; open: bigint }; reviews: Record<number, Review> }
const chain = new Chain();
/** The one answer that proves each attack was refused by the contract for the right reason. Anything else is an ordinary error. */
const REFUSED_WITH: Record<Attack, RoundCode> = { payment: "INVALID_PROOF", proof: "INVALID_PROOF", signature: "MISSING_SIGNATURE", replay: "ALREADY_SETTLED" };
/** The settlement transaction is valid for two minutes. After three, a round that is still open did not settle. */
const SETTLE_WINDOW = 180_000;
const policyOf = (p: store.SavedPolicy): Policy => ({ balance: BigInt(p.balance), reserve: BigInt(p.reserve), spendCap: BigInt(p.spendCap), minReceipt: BigInt(p.minReceipt) });

export function stepOf(v: RoundView | null, s: store.Saved | null): number {
  if (!v || v.parties.some((p) => !p.encryptionKey)) return v?.settlement ? 6 : 0;
  if (v.settlement) return 6;
  if (v.debts.some((d) => d.state === "empty" || d.state === "rejected")) return 1;
  if (v.debts.some((d) => d.state === "proposed")) return 2;
  if (v.parties.some((p) => !p.policy)) return 3;
  return s?.proposal ? 5 : 4;
}

export function useRound() {
  const [saved, setSaved] = useState<store.Saved | null>(null);
  const [view, setView] = useState<RoundView | null>(null);
  const [wallet, setWallet] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<RoundError | null>(null);
  // Kept apart from an action's error: the page reads every few seconds, and a failed read must never replace what an action found out.
  const [readError, setReadError] = useState<RoundError | null>(null);
  const [known, setKnown] = useState<Known>({ reviews: {} });
  const [refusals, setRefusals] = useState<Partial<Record<Attack, string>>>({});
  const [ready, setReady] = useState(false);
  const [loaded, setLoaded] = useState<Record<number, string> | null>(null);
  // Latest secrets for actions that run in parallel, which must not overwrite each other.
  const current = useRef<store.Saved | null>(null);
  const update = useCallback((change: (s: store.Saved) => void) => { const s = store.withOtherTabs(structuredClone(current.current!)); change(s); store.save(s); current.current = s; setSaved(s); return s; }, []);
  /** Like update, but keeps the change in this tab even if the browser refuses to store it. For facts that are already true on the chain. */
  const keep = useCallback((change: (s: store.Saved) => void) => { const s = store.withOtherTabs(structuredClone(current.current!)); change(s); current.current = s; setSaved(s); store.save(s); }, []);
  useEffect(() => {
    const heard = (e: StorageEvent) => { const s = current.current; if (!s || e.key !== store.key(s.roundId)) return; const x = store.withOtherTabs(structuredClone(s)); if (JSON.stringify(x) !== JSON.stringify(s)) { current.current = x; setSaved(x); } };
    window.addEventListener("storage", heard); return () => window.removeEventListener("storage", heard);
  }, []);
  const round = useMemo(() => (saved ? new PrivateRound(chain, deployment, saved.roundId) : null), [saved?.roundId]);

  const open = useCallback((s: store.Saved) => { store.save(s); current.current = s; setSaved(s); setView(null); setRefusals({}); setKnown({ reviews: {} }); setLoaded(null); window.history.replaceState(null, "", `?round=${s.roundId}`); }, []);
  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get("round");
    const id = asked && /^[0-9a-f]{64}$/.test(asked) ? asked : null;
    if (id) try { open(store.load(id) ?? store.newSaved(id, "wallet")); } catch (e) { setError(explain(e, deployment)); }
    setReady(true);
  }, [open]);

  const refresh = useCallback(async () => { if (!round) return null; const v = await round.read(); setView(v); setReadError(null); return v; }, [round]);
  const readFailed = useCallback((e: unknown) => { const x = explain(e, deployment); setReadError(new RoundError(x.code, x.message, x.next, "read")); }, []);
  /** After an action: its result is already known, so a failed read is only a failed read. */
  const reread = async () => { try { await refresh(); } catch (e) { readFailed(e); } };
  useEffect(() => {
    if (!round) return; let live = true;
    const tick = async () => { try { const v = await round.read(); if (live) { setView(v); setReadError(null); } } catch (e) { if (live) readFailed(e); } };
    void tick(); const t = setInterval(() => { if (document.visibilityState === "visible") void tick(); }, 8000);
    return () => { live = false; clearInterval(t); };
  }, [round, readFailed]);
  // The chain answered: messages that only said "we do not know yet" are out of date.
  const step = stepOf(view, saved); const settled = Boolean(view?.settlement);
  useEffect(() => { setError((e) => (e?.code === "UNCONFIRMED" ? null : e)); }, [step, Boolean(view)]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (settled) setError((e) => (e?.code === "NETWORK" ? null : e)); }, [settled]);
  // Decided while drawing, not when an event fires: the page can read the settled round just before the action reports that it could not.
  const answered = settled && error !== null && ["SETTLEMENT_UNCONFIRMED", "SETTLED_UNREAD"].includes(error.code);
  useEffect(() => { if (saved?.sentAt && view && (view.settlement || Date.now() - saved.sentAt > SETTLE_WINDOW)) { try { const old = saved.sentAt; keep((s) => { if (s.sentAt === old) delete s.sentAt; }); } catch { /* kept in this tab */ } } }, [view, saved?.sentAt, keep]);
  // After a reload the page knows which transaction it sent, but not whether that one settled the round. Only Stellar can say.
  useEffect(() => {
    const hash = saved?.sentHash; if (!settled || !hash || saved?.transaction) return; let live = true;
    const ask = () => void chain.succeeded(hash).then((yes) => { if (live && yes) keep((s) => { s.transaction ??= hash; }); }).catch(() => { /* asked again */ });
    ask(); const t = setInterval(ask, 8000); return () => { live = false; clearInterval(t); };
  }, [settled, saved?.sentHash, saved?.transaction, keep]);

  /** Runs one action, shows progress, and turns any failure into one plain sentence. */
  const run = useCallback(async (label: string, action: () => Promise<void>) => {
    setBusy(label); setError(null);
    try { await action(); } catch (e) { setError(e instanceof WalletError ? new RoundError("WALLET", e.message, WALLET_NEXT[e.code]) : explain(e, deployment)); }
    finally { setBusy(null); }
  }, []);

  const relay = () => Keypair.fromSecret(current.current!.relaySecret);
  const fundedRelay = async () => { const k = relay(); await chain.fundIfNew(k.publicKey()); return k; };
  /** The key or wallet that can sign for a party here, and the account that pays the fee. */
  const actor = useCallback(async (party: number): Promise<{ source: Keypair; signer: EntrySigner }> => {
    const mine = current.current!.parties[party];
    if (mine?.signingSecret) { const k = Keypair.fromSecret(mine.signingSecret); return { source: k, signer: keypairSigner(k) }; }
    const address = view?.parties[party]?.address;
    if (!address || wallet !== address) throw new RoundError("NOT_PARTICIPANT", `This step belongs to ${COMPANIES[party]}.`, `Connect ${COMPANIES[party]}'s wallet.`);
    return { source: await fundedRelay(), signer: { address, signPreimage: async (p) => fromBase64(await signAuth(p, address, TESTNET.passphrase)) } };
  }, [view, wallet]);
  const controls = useMemo(() => [0, 1, 2].filter((i) => saved?.parties[i]?.signingSecret || (wallet !== null && view?.parties[i]?.address === wallet)), [saved, view, wallet]);
  const isCoordinator = Boolean(saved?.coordinator);

  // ---- actions ----
  /** Stores the round before it is opened, so an unanswered opening can still be found again after a reload. */
  const openRound = async (s: store.Saved, send: () => Promise<unknown>) => {
    store.save(s, false);
    try { await send(); } catch (e) { if (explain(e, deployment).code === "UNCONFIRMED") open(s); else store.forget(s.roundId); throw e; }
    open(s);
  };
  /** `before` continues a settled demo round with the same three throwaway accounts. */
  const createJudge = (ledgers: number, before?: store.Saved) => run(before ? "Opening the next round with the same three accounts" : "Opening three test accounts and the round", async () => {
    const s = store.newSaved(PrivateRound.newId(), "judge"); const people = [0, 1, 2].map((i) => (before ? Keypair.fromSecret(before.parties[i]!.signingSecret!) : Keypair.random()));
    s.coordinator = store.packKey(createEncryptionKey()); people.forEach((k, i) => { s.parties[i] = store.newParty(k); });
    if (before) { s.relaySecret = before.relaySecret; s.continues = before.roundId; }
    const relayKey = Keypair.fromSecret(s.relaySecret);
    if (!before) await Promise.all([relayKey, ...people].map((k) => chain.fund(k.publicKey())));
    const r = new PrivateRound(chain, deployment, s.roundId);
    const expires = (await chain.ledger()) + ledgers;
    await openRound(s, () => r.open(relayKey, store.unpackKey(s.coordinator!).public, deployment.testToken, people.map((k) => k.publicKey()), expires));
    // Everyone gets the same fixed amount now, before any limit exists, so the public mint cannot depend on one.
    await Promise.all(people.map(async (k, i) => { await r.join(k, keypairSigner(k), store.partyKey(s.parties[i]!).public); await mintTestToken(chain, deployment, k, k.publicKey(), DEMO_MINT); }));
    try { setView(await r.read()); } catch (e) { readFailed(e); }
  });
  const createWallet = (addresses: string[], token: string, ledgers: number) => run("Opening the round on Testnet", async () => {
    if (addresses.some((a) => !StrKey.isValidEd25519PublicKey(a)) || new Set(addresses).size !== 3) throw new RoundError("BAD_PARTICIPANTS", "These are not three different Stellar addresses.");
    if (!StrKey.isValidContract(token)) throw new RoundError("BAD_TOKEN", "This is not a token address.");
    const s = store.newSaved(PrivateRound.newId(), "wallet"); s.coordinator = store.packKey(createEncryptionKey());
    const relayKey = Keypair.fromSecret(s.relaySecret); await chain.fund(relayKey.publicKey());
    await Promise.all(addresses.map((a) => chain.fundIfNew(a))); const expires = (await chain.ledger()) + ledgers;
    await openRound(s, () => new PrivateRound(chain, deployment, s.roundId).open(relayKey, store.unpackKey(s.coordinator!).public, token, addresses, expires));
  });
  const connect = () => run("Waiting for your wallet", async () => { setWallet(await connectWallet(TESTNET.passphrase)); });
  const join = (party: number) => run("Joining the round", async () => {
    if (!current.current!.parties[party]) update((s) => { s.parties[party] = store.newParty(); });
    const { source, signer } = await actor(party);
    await round!.join(source, signer, store.partyKey(current.current!.parties[party]!).public); await reread();
  });
  const needKey = (party: number) => { const p = current.current!.parties[party]; if (!p) throw new RoundError("NO_KEY", "This browser does not hold this company's private key for the round."); return p; };
  const enterDebts = (amounts: Record<number, bigint>) => run("Encrypting the debts and sending them to Stellar", async () => {
    const v = (await refresh())!;
    const results = await Promise.allSettled(Object.entries(amounts).filter(([slot]) => ["empty", "rejected"].includes(v.debts[Number(slot)]!.state)).map(async ([k, amount]) => {
      const slot = Number(k); needKey(slot); const { source, signer } = await actor(slot);
      await round!.proposeDebt(source, signer, v, slot, amount, (c) => update((s) => { s.parties[slot]!.debts[String(c)] = String(amount); }));
    }));
    await reread(); const bad = results.find((r) => r.status === "rejected"); if (bad) throw (bad as PromiseRejectedResult).reason;
  });
  const answerDebts = (slots: number[], accept: boolean) => run(accept ? "Accepting the debts" : "Rejecting the debt", async () => {
    const v = (await refresh())!;
    const results = await Promise.allSettled(slots.map(async (slot) => {
      const c = creditorOf(slot); const mine = needKey(c); const { source, signer } = await actor(c);
      if (!accept) { await round!.rejectDebt(source, signer, slot); return; }
      const o = await round!.readDebt(v, slot, store.partyKey(mine), "creditor");
      const { commitment } = v.debts[slot]!; update((s) => { s.parties[c]!.debts[String(commitment)] = String(o.amount); });
      await round!.acceptDebt(source, signer, slot, commitment);
    }));
    await reread(); const bad = results.find((r) => r.status === "rejected"); if (bad) throw (bad as PromiseRejectedResult).reason;
  });
  const readAsCreditor = useCallback(async (slot: number) => { const mine = current.current?.parties[creditorOf(slot)]; return mine && view ? (await round!.readDebt(view, slot, store.partyKey(mine), "creditor")).amount : null; }, [round, view]);
  const setLimits = (policies: Record<number, store.SavedPolicy>) => run("Encrypting the limits and sending them to Stellar", async () => {
    const v = (await refresh())!; update((s) => { s.proposal = undefined; s.signed = {}; });
    const results = await Promise.allSettled(Object.entries(policies).map(async ([k, p]) => {
      const party = Number(k); needKey(party); const { source, signer } = await actor(party);
      await round!.setPolicy(source, signer, v, party, policyOf(p), (c) => update((s) => { const x = s.parties[party]!; x.limits[String(c)] = p; x.policy = p; }));
    }));
    await reread(); const bad = results.find((r) => r.status === "rejected"); if (bad) throw (bad as PromiseRejectedResult).reason;
  });
  const getTokens = (party: number) => run("Getting test tokens", async () => { await mintTestToken(chain, deployment, await fundedRelay(), view!.parties[party]!.address, 1000n); });

  const makeProof = () => run("Making the proof in this browser", async () => {
    const v = (await refresh())!; const c = current.current!.coordinator;
    if (!c) throw new RoundError("NOT_COORDINATOR", "Only the coordinator's browser can make the proof.");
    // A demo that was interrupted while it was being created may have missed its fixed mint. The amount never depends on what a party declares.
    if (current.current!.mode === "judge") await Promise.all(v.parties.map(async ({ address }, i) => { if (await tokenBalance(chain, deployment.testToken, address) < DEMO_MINT * 10n ** BigInt(v.decimals)) await mintTestToken(chain, deployment, (await actor(i)).source, address, DEMO_MINT); }));
    const made = await round!.prove(v, store.unpackKey(c), browserProver(deployment));
    const proposal = await round!.propose(await fundedRelay(), v, made);
    update((s) => { s.proposal = proposal; s.signed = {}; });
  });
  const loadProposal = (text: string) => run("Reading the approval request", async () => {
    let p: Proposal; try { p = JSON.parse(atob(text.trim())); } catch { throw new RoundError("BAD_PROPOSAL", "This is not an approval request."); }
    if (p.roundId !== current.current!.roundId) throw new RoundError("BAD_PROPOSAL", "This approval request is for another round.");
    update((s) => { s.proposal = p; s.signed = {}; });
  });
  const reviewFor = useCallback((v: RoundView, s: store.Saved, party: number) => {
    const mine = s.parties[party]; if (!mine) throw new RoundError("NO_KEY", "This browser does not hold this company's private key for the round.");
    // The chain names the debts and limits that count; this browser knows what it agreed to under each name.
    const limits = mine.limits[String(v.parties[party]!.policy)]; if (!limits) throw new RoundError("NO_KEY", "This browser does not know the limits this company set.");
    const owed = Object.fromEntries([party, (party + 2) % 3].flatMap((slot) => { const x = mine.debts[String(v.debts[slot]!.commitment)]; return x === undefined ? [] : [[slot, BigInt(x)]]; }));
    return new PrivateRound(chain, deployment, s.roundId).review(v, s.proposal!, party, store.partyKey(mine), owed, policyOf(limits));
  }, []);
  const approve = (party: number) => run("Checking and signing the exact settlement", async () => {
    const v = (await refresh())!; await reviewFor(v, current.current!, party);
    const { signer } = await actor(party); const entry = await round!.approve(current.current!.proposal!, signer);
    update((s) => { s.signed[signer.address] = entry; s.approved = true; });
  });
  const addApproval = (text: string) => run("Reading the approval", async () => {
    let entry: string, who: string | null; try { entry = text.trim(); who = Chain.entryAddress(entry); } catch { throw new RoundError("BAD_APPROVAL", "This is not an approval."); }
    if (!who || !view!.parties.some((p) => p.address === who)) throw new RoundError("BAD_APPROVAL", "This approval is not from one of the three companies.");
    update((s) => { s.signed[who!] = entry; });
  });
  const settle = () => run("Settling on Stellar Testnet", async () => {
    const source = await fundedRelay(); const s = current.current!; const before = s.sentAt;
    const at = Date.now(); update((x) => { x.sentAt = at; }); // stored before sending, so a reload also knows that money may have moved
    const note = (hash: string) => { try { keep((x) => { x.sentHash = hash; }); } catch { /* kept in this tab */ } };
    const done = await round!.settle(source, s.proposal!, s.signed, note).catch((e) => {
      // Only this step moves money, so only here an unanswered transaction leaves that open.
      const known = explain(e, deployment); if (known.code === "UNCONFIRMED") { try { keep((x) => { if (!x.transaction) x.sentAt = Date.now(); }); } catch { /* kept in this tab */ } throw new RoundError("SETTLEMENT_UNCONFIRMED", known.message); }
      try { keep((x) => { if (x.sentAt === at) x.sentAt = before; }); } catch { /* kept in this tab */ } throw known;
    });
    // From here the money has moved. Nothing below may say otherwise.
    let stored = true; try { keep((x) => { x.transaction = done.hash; delete x.sentAt; }); } catch { stored = false; }
    try { await refresh(); } catch { throw new RoundError("SETTLED_UNREAD", `The settlement went through in transaction ${done.hash.slice(0, 10)}…, but the page could not read the result.`); }
    if (!stored) throw new RoundError("STORAGE", "The settlement went through, but this browser could not store its record.", "Download each company's record below before you close this page.", "once");
  });
  /** Judge only: asks the live contract to run a deliberately wrong settlement and reports its refusal. Nothing is sent to the ledger. */
  const attack = (kind: Attack) => run("Asking Stellar to run a wrong settlement", async () => {
    const s = current.current!; const p = s.proposal!; const source = await fundedRelay(); let answer: RoundError | null = null;
    try {
      if (kind === "signature") await chain.simulate(source, p.prepared, p.prepared.entries.map((e) => s.signed[Chain.entryAddress(e) ?? ""]).filter((e): e is string => Boolean(e)).slice(0, 2));
      else await chain.prepare(source.publicKey(), deployment.gate, "settle_private", round!.tampered(p, kind));
    } catch (e) { answer = explain(e, deployment); }
    if (!answer) throw new RoundError("ATTACK_ACCEPTED", "Stellar did not refuse this.");
    if (answer.code !== REFUSED_WITH[kind]) throw answer;
    setRefusals((r) => ({ ...r, [kind]: answer!.message }));
  });

  // What this browser may show in the "What you know" column, recomputed from ciphertext.
  useEffect(() => {
    if (!view || !saved?.proposal) { setKnown({ reviews: {} }); return; }
    let live = true;
    void (async () => {
      const reviews: Known["reviews"] = {};
      for (const i of [0, 1, 2]) if (saved.parties[i]) { try { const r = await reviewFor({ ...view, ledger: 0 }, saved, i); if (!view.settlement || isSettledRecord(view, r.own)) reviews[i] = r; } catch { /* shown when the party tries to approve */ } }
      let totals: Known["totals"];
      if (saved.coordinator && round) { try { const { debts } = await round.openAll(view, store.unpackKey(saved.coordinator)); const open = Object.values(reviews).flatMap((r) => r.own.filter((o) => o.role === "debtor")).reduce((t, o) => t + o.remaining.amount, 0n); const owed = debts.reduce((t, d) => t + d.amount, 0n); if (Object.keys(reviews).length === 3) totals = { owed, open, cleared: owed - open }; } catch { /* totals stay hidden */ } }
      if (!live) return; setKnown({ reviews, totals });
      const amounts = Object.fromEntries(Object.values(reviews).flatMap((r) => r.own.map((o) => [o.slot, String(o.remaining.amount)])));
      if (view.settlement && !saved.remaining && Object.keys(amounts).length) update((x) => { x.remaining = { token: view.token, parties: view.parties.map((p) => p.address), ledger: view.settlement!.ledger, amounts }; });
    })().catch((e) => { if (live) setError(explain(e, deployment)); });
    return () => { live = false; };
  }, [view, saved, round, reviewFor, update]);

  /** What was still owed after an earlier round between these three parties: from this browser, or from a downloaded record. */
  const [earlier, setEarlier] = useState<"checking" | "known" | "unsure">("known");
  // This browser may have missed how an earlier round ended, for example if the tab was closed after approving. Look first, so an older record is never shown as the latest.
  useEffect(() => {
    if (!view || view.settlement || saved?.mode !== "wallet") return;
    let live = true; const here = `${view.token}${view.parties.map((p) => p.address).join()}`; setEarlier("checking");
    void Promise.all(store.withoutResult(saved.roundId).map(async (s) => {
      const v = await new PrivateRound(chain, deployment, s.roundId).read().catch((e) => { if (e instanceof RoundError && e.code === "ROUND_MISSING") return null; throw e; });
      if (!v?.settlement || `${v.token}${v.parties.map((p) => p.address).join()}` !== here || !Object.keys(s.parties).length) return true;
      const own = (await Promise.all(Object.keys(s.parties).map((i) => reviewFor({ ...v, ledger: 0 }, s, Number(i))))).flatMap((r) => r.own); if (!isSettledRecord(v, own)) return false;
      store.save({ ...s, remaining: { token: v.token, parties: v.parties.map((p) => p.address), ledger: v.settlement.ledger, amounts: Object.fromEntries(own.map((o) => [o.slot, String(o.remaining.amount)])) } }, false); return true;
    })).then((r) => live && setEarlier(r.every(Boolean) ? "known" : "unsure"), () => live && setEarlier("unsure"));
    return () => { live = false; };
  }, [view?.roundId, Boolean(view?.settlement), saved?.mode, reviewFor]); // eslint-disable-line react-hooks/exhaustive-deps
  const carried = useMemo(() => {
    if (!view || !saved || view.settlement) return null;
    if (loaded) return loaded;
    if (saved.mode === "judge") return saved.continues ? store.load(saved.continues)?.remaining?.amounts ?? null : null;
    if (earlier !== "known") return null;
    return store.carriedOver(view.token, view.parties.map((p) => p.address), saved.roundId)?.amounts ?? null;
  }, [view, saved, loaded, earlier]);
  const loadRecord = (file: File) => run("Checking the record against Stellar", async () => {
    const r = await openRecord(chain, deployment, await file.text());
    if (r.view.token !== view!.token || r.view.parties.map((p) => p.address).join() !== view!.parties.map((p) => p.address).join()) throw new RoundError("BAD_RECORD", "This record is for other companies, another order or another token.");
    setLoaded(r.amounts);
  });
  /** Coordinator only. Opens a new round; both sides of every debt accept again. */
  const startNext = (ledgers: number) => saved!.mode === "judge" ? createJudge(ledgers, saved!) : createWallet(view!.parties.map((p) => p.address), view!.token, ledgers);

  const leave = () => { setSaved(null); current.current = null; setView(null); setError(null); setReadError(null); setKnown({ reviews: {} }); window.history.replaceState(null, "", window.location.pathname); };
  const forget = () => { if (current.current) store.forget(current.current.roundId); leave(); };
  const latest = (answered ? null : error) ?? readError;
  const shown = latest && new RoundError(latest.code, latest.message, latest.next, moneyIn(latest, { settled: settled || Boolean(saved?.transaction), mayHaveSettled: Boolean(saved?.sentAt) || (saved?.mode === "wallet" && !isCoordinator && Boolean(saved.approved)) }));
  /** The limits the chain holds for a party, if this browser set them. */
  const limitsNow = (party: number) => saved?.parties[party]?.limits[String(view?.parties[party]?.policy)];
  return { ready, saved, view, wallet, busy, error: shown, known, limitsNow, waiting: Boolean(saved?.sentAt) && !settled, refusals, controls, isCoordinator, step, expired: Boolean(view && !view.settlement && view.ledger > view.expiresLedger),
    createJudge, createWallet, connect, join, enterDebts, answerDebts, readAsCreditor, setLimits, getTokens, carried, unsure: earlier === "unsure" && !loaded, loadRecord, startNext, makeProof, loadProposal, approve, addApproval, settle, attack, leave, forget, dismiss: () => { setError(null); setReadError(null); } };
}
export type RoundApi = ReturnType<typeof useRound>;
