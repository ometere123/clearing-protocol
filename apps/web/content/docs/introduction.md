---
title: Introduction
group: Getting started
order: 1
summary: What Clearing is, what it proves, and what it does not claim.
---
Clearing is a **multilateral obligation-clearing protocol for Stellar Testnet**. Organizations record payable/receivable obligations, an exact optimizer finds the settlement plan that discharges the most value with the least cash, and a Soroban contract executes that plan atomically, if any leg fails, nothing moves.

> **New here?** Start with [Private rounds](/docs/private-rounds): three companies settle a circle of debts without publishing the amounts. This page describes the engine for larger groups, where the amounts are public.

> **Testnet:** Everything on this site runs on Stellar Testnet. There is no mainnet deployment, no real funds, and no custody. Test assets (CLRUSD and Circle's Testnet USDC) have no monetary value.

## The idea in one example

Alpha owes Bravo 100, Bravo owes Charlie 80, Charlie owes Alpha 60. Settling each debt bilaterally moves 240 units of cash. Clearing the cycle discharges 60 of every edge's face value around the ring using **zero** cash, leaving residual obligations of 40, 20 and 0. With liquidity limits (for example, Alpha will only pay out 20 in cash, and Bravo and Charlie only accept receipts of at least 10) the optimizer still finds the best feasible plan: the flagship scenario discharges **210** of 240 with **20** cash moved and **30** outstanding, and that run executed on Testnet with both CLRUSD and Circle USDC.

## What you get

| Component | What it does | Status |
|---|---|---|
| Rust optimizer | Exact integer min-cost circulation with lexicographic objective and certificates | Implemented, tested |
| TypeScript verifier | Independent re-checker of every result and certificate | Implemented, tested |
| Soroban contract `clearing` v2 | Obligation lifecycle, policies, delegation, atomic settlement, receipts, events | Implemented, deployed on Testnet |
| Cloudflare Worker + D1 | Wallet-signed sessions, organizations, networks, proposals, event indexer | Implemented, deployed |
| Web app and these portals | Organization workflow, Lab, docs, playground | Implemented, deployed |
| CLI and SDK | Local solve/verify/inspect and typed API/chain client | Implemented, tested |

## What Clearing does not claim

- **Optimality is not enforced on-chain.** The contract verifies feasibility, authorization, conservation and plan binding. Optimality is established off-chain by a certificate that anyone can check with the independent verifier.
- **An internally consistent proof bundle does not prove execution.** Only a bundle whose transaction is confirmed against Stellar evidence reaches `EXECUTION_VERIFIED`.
- **Public invoice-graph data is not confidential.** Obligation parties and amounts are written to a public ledger.
- No independent security audit has been performed. See [Security model](/docs/security-model) and [Known limitations](/docs/limitations).

## Where to go next

- [Quickstart](/docs/quickstart), run a solve and verify the certificate in minutes.
- [Clearing fundamentals](/docs/fundamentals), the finance behind netting.
- [Developer portal](/developers), endpoints, SDK, CLI, contract and a live playground.
