# External beta test plan (3–10 participants): ready to start

No participant has been invited. No participant, result, quote or transaction below exists yet; this file is a plan. Participants are **usability testers**, not prospective customers, and must be recorded as such.

## 1. Technical readiness gates

| Gate | Status 2026-12-15 |
|---|---|
| Hosted app signs and settles the flagship scenario with three independent wallets | YES: test-signer run (tx `77cccf8d…3b13`) and genuine Varial extension run (tx `bab30992…7ce5`), `evidence/testnet/` |
| Real wallet-extension test (Varial): sign-in, classic and auth-entry signing, declined signatures, account change, session recovery, expiry | YES: `evidence/testnet/varial-extension-e2e.json` (automated, headless Chromium, disposable accounts; not human usability testing) |
| Hosted deployment uses Circle Testnet USDC | YES: primary Worker, D1 `clearing-usdc` and contract `CBYTDWS4…TGSW` |
| Bilateral dispute resolution, mutual cancellation, financial entities, participant-specific approvals | YES (API tests; hosted journeys recorded in `docs/ACCEPTANCE_MATRIX.md`) |
| Recovery paths (expired plan, declined signature, interrupted CSV, CSRF/session recovery, account switch) | YES, exercised with the genuine extension |
| Invoice history on the hosted app | YES: deployed frontend `888f589` and Workers `9bea07c`; verified in the genuine-extension CSV run (`evidence/testnet/prod-final-csv-recovery.json`) |
| Final production acceptance run on the consolidated release candidate | YES: flagship settled `4c6113a7…719abb`, replacement proposal settled `392654b7…433ff`, `PLAN_EXPIRED` refusal exercised (`docs/ACCEPTANCE_MATRIX.md`) |
| Bug-report intake, results template, consent text | Below and `RESULTS_TEMPLATE.md` |

All gates are YES: participants can be invited now.

## 2. Supported wallet

Only **Varial (formerly Freighter)** is implemented; its injected provider id is still `freighter`, which is the same wallet, not a second one. No other wallet provider is supported or should be advertised. Participants control their own keys; the team never requests secret keys, seed phrases or screenshots of them.

## 3. Funding (Testnet only, no real money)

1. Install the Varial extension from the Chrome Web Store (or Firefox add-ons) via the official links at docs.varialwallet.com, create a **new** Testnet account (not a personal or mainnet account), switch the wallet to Testnet.
2. Fund XLM with Stellar Friendbot (`https://friendbot.stellar.org/?addr=<your G…>`).
3. Add a trustline to the asset the hosted deployment uses. For Circle Testnet USDC the issuer is `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5` (code `USDC`).
4. Obtain test USDC from Circle's official faucet (`https://faucet.circle.com`, Stellar Testnet). If the faucet is rate limited, do not bypass it; ask the organizer, who may offer the documented DEX path-payment route (U01/U02 in `docs/EVIDENCE.md`: XLM → USDC through the Testnet DEX, with a maximum-input limit and simulation first).
5. Record in the results sheet: public key, funding transaction hashes, issuer, starting balance. Never record secrets.

## 4. Scenarios

| ID | Participants | Description | Pass criteria |
|---|---|---|---|
| A | 3 | Flagship: A→B 100, B→C 80, C→A 60; A cap 20; B and C minimum receipt 10 | 210 discharged, 20 cash, 30 outstanding; proof bundle `EXECUTION_VERIFIED` |
| B | 5–6 | Supplier network with two cycles and a chain; mixed caps | Plan certified; every participant approves their own authorization; settlement atomic |
| C | 10 | Coordinated settlement at the capacity limit (see `docs/PERFORMANCE.md`; 12-party ring executed) | Settles within Soroban limits or fails with a documented error |
| D | any | Adversarial: a participant refuses to sign; signs for the wrong plan; a plan expires; a stale snapshot; replayed approval | Every case rejected with a clear message; no funds move |
| E | any | Interruption: browser closed after signing; wallet locked; RPC unreachable; duplicate click | State recoverable from the app; no duplicate settlement |

## 5. Participant roles

Fictional businesses only (no real invoices or company data). Classify each participant as **general usability tester** or **prospective commercial customer**; report them separately.

## 6. Questionnaire (after each scenario)

1. Could you complete the scenario without help? (yes / with hints / no) Where did you get stuck?
2. How clear was it what you were authorizing before you signed? (1–5)
3. Did the amounts, caps and outstanding balances match your expectation? What surprised you?
4. Would your business use multilateral clearing? What would block adoption? (free text)
5. Anything that felt unsafe or confusing about the wallet prompts?
6. Which document or screen was missing?

## 7. Bug reporting

GitHub issue template: environment (browser, wallet version), scenario ID, steps, expected/actual, Testnet transaction hash if any, screenshot with keys redacted.

## 8. Results report (anonymized)

Participant counts by type, completion rate per scenario, time-to-complete, failure causes, quotes only with consent, Testnet transaction identifiers, negative feedback unedited. Template: `docs/beta/RESULTS_TEMPLATE.md`. **No results exist yet.**

## 9. Consent text

"This is an experimental Stellar Testnet research project. You will use a new Testnet wallet with no real value. Your feedback may be summarized anonymously. You may stop at any time. We will never ask for your secret key."


## 10. Participant onboarding kit (copy to each participant)

1. **Wallet.** Install Varial from the links on docs.varialwallet.com. Create a brand-new wallet used only for this test. Never import a wallet that holds real funds. Switch it to Testnet.
2. **Funds.** Follow section 3: Friendbot XLM, USDC trustline, Circle faucet USDC. If the faucet is rate limited, wait or ask the organizer; do not work around it.
3. **Sign in** at https://clearing-web.vercel.app/app with "Connect wallet" and approve the connection and the sign-in message.
4. **Organization.** Create an organization named for your fictional business, then accept the network invitation sent by the organizer (the organizer sends your public key; you send yours).
5. **Run the scenario** you were assigned from section 4. Register only the invoices your role is the creditor of; accept those you are the debtor of; set the limits stated in the scenario.
6. **Settlement.** Open the proposed settlement, check the plan and the certificate verification, and approve only your own authorization. Check the proof page and download the bundle.
7. **Recovery.** If a step fails, reload the page; sign-in survives a reload. A declined signature changes nothing and can be retried. An expired plan needs a new proposal from the Engine. An interrupted CSV import resumes from the banner without re-signing registered rows. If your wallet's active account differs from the signed-in account the app refuses to sign: switch back or sign out and in.
8. **Never share** a secret key, recovery phrase or screenshot of either. Public keys and transaction hashes are fine.

## 11. Larger exercises (within verified limits)

- **Five-to-six participants (scenario B).** Design a network with two cycles and one chain, each participant a creditor and a debtor, one participant with a spend cap and one with a minimum receipt. Keep every plan within the verified limits in `docs/PERFORMANCE.md`.
- **Ten participants (scenario C).** One ring of ten with a chord. The executed Testnet maximum is a 12-party ring (`docs/PERFORMANCE.md`); stay at or below it.
Exact assignments and expected results: `docs/beta/ASSIGNMENTS.md`.

Invitations: send each participant their onboarding kit, their fictional business name, their role in the scenario and the network invitation. Collect feedback with the questionnaire in section 6 and the results template; report only anonymized results.
