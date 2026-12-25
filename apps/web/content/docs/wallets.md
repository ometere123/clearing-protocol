---
title: Wallet support
group: Platform
order: 52
summary: Which wallets work, and what we tested.
---
Clearing needs a wallet to perform **three** distinct signing operations. A wallet that only connects and signs ordinary transactions is **not** sufficient.

| Operation | Used for |
|---|---|
| Sign a message (SEP-53) | Signing in; proves control of the address and authorises nothing |
| Sign a transaction | Registering, accepting, disputing, policies, funding, trustlines |
| Sign a Soroban authorization entry | Approving a settlement or a mutual cancel/resolve for **your own** address, so each party authorises independently |

## Compatibility matrix

| Wallet | Message | Transaction | Auth entry | Status |
|---|---|---|---|---|
| Varial (formerly Freighter) | `signMessage` | `signTransaction` | `signAuthEntry` | **Supported.** Verified with the real browser extension on Testnet. See *What was verified* |
| Albedo | Not documented | Popup-based; per-method support not documented in sources read | Not documented | **Not supported.** Evaluated from public documentation only (Stellar Wallets Kit matrix lists it as a popup-based hot wallet); no auth-entry signing is documented, and it has not been run against Clearing |
| xBull | Not documented | Listed as a hot wallet in the Stellar Wallets Kit matrix; per-method support not documented in sources read | Not documented | **Not supported.** Same limits as Albedo; the xBull documentation host was not reachable from the evaluation environment |
| LOBSTR (browser extension) | `signMessage` documented (SEP-53 not named) | `signTransaction` documented (base64 XDR) | **No auth-entry method in the documented API** | **Not supported.** Cannot sign the per-participant Soroban authorization entries Clearing's settlement needs; every request also requires approval in the LOBSTR phone app, so it cannot be driven by the automated browser tests |

Sources for the three rows above: the Stellar Wallets Kit supported-wallets matrix and signing-actions pages (stellarwalletskit.dev) and the LOBSTR signer-extension API README (github.com/Lobstrco/signer-extension-api). They state only what the documentation says; where it is silent the table says "not documented" rather than assuming support or lack of it.

A wallet moves to *Supported* only after it has signed Clearing's real transactions **and** authorization entries on Testnet and the contract accepted them. Connection alone is never treated as compatibility.

## Varial (formerly Freighter)

The Stellar Development Foundation renamed Freighter to **Varial** ([announcement](https://stellar.org/blog/foundation-news/freighter-is-now-varial), [developer docs](https://docs.varialwallet.com/)). It is the same wallet: existing integrations keep working, and the injected provider id is still `"freighter"`, which is a legacy identifier and not a second wallet. Clearing uses the current [`@stellar/varial-sdk`](https://www.npmjs.com/package/@stellar/varial-sdk) 7.0.0, which is API-compatible with the former `@stellar/freighter-api`.

Install it from the Chrome Web Store or Firefox Add-ons links on docs.varialwallet.com, switch it to **Test Net**, and use a disposable Testnet account.

## What was verified

Testnet only, disposable accounts, a dedicated browser profile per participant.

- **Provenance:** the extension package was taken from the Chrome Web Store id linked from docs.varialwallet.com. Its manifest reports `Varial Wallet` 5.54.0, which equals the version in the maintained source repository (`stellar/freighter`, `extension/package.json`). The package displays the name Varial, as the rename announcement says.
- **Genuine extension runs:** see `evidence/testnet/varial-extension-e2e.json` for the exact results of each test (connection, network, authentication, classic transaction signing, authorization-entry signing, declined signatures, session recovery, settlement).
- **Protocol test signer:** an earlier run used a signer that speaks the same message protocol with disposable keys. It lives only under `apps/web/qa`, is never imported by the app, and CI fails if it is referenced elsewhere or appears in the production bundle. It is test infrastructure, not evidence of wallet compatibility.
- A user also reported successfully connecting to Clearing with Varial. That is a connection report, not proof that every financial workflow was exercised.

## Network safety

Clearing is Testnet only. It refuses to proceed if the wallet reports another network, and it verifies the contract, token and network passphrase in your browser before showing any signing request.
