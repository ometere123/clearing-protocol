---
title: Known limitations
group: Help
order: 71
summary: Everything that is not done, not tested, or not claimed.
---
> **Limitation:** This page is deliberately blunt. If a statement elsewhere conflicts with it, this page wins.

| Area | Limitation |
|---|---|
| Network | Stellar **Testnet only**; no mainnet, no real funds |
| Audit | No independent security audit |
| Optimality | Verified off-chain only; not enforced by the contract |
| Privacy | Obligation graph and amounts are public on-chain |
| Smart account | Minimal single-signer reference; not a production financial firewall |
| Browser | Bilateral dispute resolution and mutual cancellation unavailable in browser (need two signatures on one transaction) |
| Wallet prepare endpoints | `POST /v1/obligations/prepare`, `/v1/obligations/:id/actions/prepare`, `/v1/policies/prepare` return `NOT_IMPLEMENTED`; build transactions locally with the SDK |
| Access control | Network access redesign (app members vs financial entities) is open |
| Commitments | Snapshot hash does not yet include due dates / reference day (versioned commitment pending) |
| All-or-nothing debts | At most eight in one plan. With more, the optimizer cannot prove that its plan is the best, and Clearing does not settle such a plan |
| Capacity | One Standard settlement always holds 16 companies and 27 debts. The contract would accept 32 debts, but every debt and every payment writes an event, and Stellar limits event data to 16,384 bytes for one transaction. With fewer companies or fewer payments, up to 32 debts fit. The API refuses a plan that is too big before anyone signs. Smart accounts add their own signature data, so they may fit fewer. Largest settled on Testnet: [16 companies and 27 debts](https://stellar.expert/explorer/testnet/tx/3c669fe4a80471d686b64493219520ae31fe3335a416fab3bd21ef5981d5b764). Largest settled on a local network with the real contract: 20 |
| Retention | Stellar RPC retains ~7 days; archival not implemented |
| Adoption | No customers, interviews or pilots |
| Benchmarks | Synthetic networks, and a replay of public payments that were not confirmed debts |
