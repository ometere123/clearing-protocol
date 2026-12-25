---
title: Known limitations
group: Help
order: 71
summary: Everything that is not done, not tested or not claimed.
---
> **Limitation:** This page is deliberately blunt. If a statement elsewhere conflicts with it, this page wins.

| Area | Limitation |
|---|---|
| Network | Stellar **Testnet only**; no mainnet, no real funds |
| Audit | No independent security audit |
| Optimality, Standard | Verified off-chain only; not enforced by the contract. In Private mode the contract verifies a proof of it |
| Privacy, Standard | Obligation graph and amounts are public on-chain. Private mode hides the amounts, with the limits below |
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

## Private mode

| Area | Limitation |
|---|---|
| Who sees the amounts | The coordinator, whose browser makes the proof, sees every amount. The public does not |
| Payments | Public. In a circle of three they also show the differences between the cleared amounts |
| Limits you set | Your limits are not published, but a public payment can equal one |
| Encrypted copies | The encrypted amounts and limits are stored on the public ledger. Anyone who later gets a recipient's key can read them |
| Proving keys | One person made the last step. Whoever made them could forge a proof if they kept the secret, but could not move money without all three signatures. Demo use only |
| Size | Exactly three companies in a circle, one debt each |
| Amounts | Whole tokens only, from 1 to 1,000,000 for each debt |
| Balances | Each company declares its own. The contract does not compare them with the live balance. If a payer holds too little, the whole settlement reverts |
| Confirmations | Each company confirms five things, 15 in all |
| Next round | What stays open is not linked to the next round on-chain, and may no longer form a circle |
