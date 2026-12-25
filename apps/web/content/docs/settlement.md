---
title: Settlement lifecycle
group: Settlement
order: 30
summary: From a list of debts to a finished payment, step by step.
---
```diagram
 snapshot ─► solve ─► proposal ─► authorization preimages ─► approvals (SEP-53 / wallet auth)
                                                      │
                          execute (relayer submits)   ▼
                        Soroban settle(plan, auths) ─► BatchReceipt + events ─► indexer ─► D1
```

1. **Snapshot**: the organization freezes accepted obligations (≤ 64 parties, ≤ 256 edges) and hashes them.
2. **Proposal**: the optimizer result and certificate are attached; the plan id and transfers hash are derived deterministically (`plan_id`, `derive_transfers_hash`).
3. **Authorization**: each affected participant authorizes the exact plan through Soroban auth entries signed on their own device.
4. **Execute**: the relayer (a disposable fee payer with no participant authority) submits `settle`. Execution is a state-changing call and requires explicit confirmation.
5. **Receipt**: the contract stores a `BatchReceipt` and emits `batch_settled`, `discharged`, and `net_payment` events.

Plans expire at the latest ledger + 720 (about one hour). A stale plan is rejected (`SNAPSHOT_STALE`) before signing.

**Soroban is authoritative.** D1 mirrors chain events; it never declares settlement confirmed on its own.

> **Testnet:** One settlement always holds 16 companies and 27 debts. The deployed contract accepts at most 16 companies and 32 debts, and Stellar's limit on event data is reached first. A settlement of [exactly that size](https://stellar.expert/explorer/testnet/tx/3c669fe4a80471d686b64493219520ae31fe3335a416fab3bd21ef5981d5b764) went through on Testnet on 23 December 2026. Measurements: [docs/SCALE.md](https://github.com/ometere123/clearing-protocol/blob/main/docs/SCALE.md).
