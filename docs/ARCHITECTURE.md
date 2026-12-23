# How Clearing is built

**One rule:** only Stellar decides what is settled. The site, the API, the optimizer and the coordinator can all be wrong or offline, and still no money can move without the signatures of the companies in the plan.

## Standard

```
company's wallet ── signs its own part ─────────────────────────┐
                                                                ▼
site ── API ── optimizer ── certificate ── checker ──► one Stellar transaction
         │     (Rust/WASM)                (TypeScript)          │
         └── database (a cache, rebuilt from Stellar) ◄─────────┘
```

1. A company adds a debt, and the other side accepts it. Both are transactions on the contract.
2. Each company sets its limits on the contract: most it will spend, balance it keeps, least it must receive.
3. The optimizer finds the plan that clears the most, then moves the least cash. It also writes a certificate.
4. A separate checker, in another language, verifies the certificate: in the API, in the browser and on the command line.
5. Every company in the plan signs that exact plan. The contract checks every limit again, records what was cleared, and makes the payments. All of it happens, or none of it.

## Private

1. The coordinator opens a round for three companies in a circle.
2. Each debt and limit is put on Stellar as a commitment. The amounts are encrypted for the two sides of the debt and the coordinator.
3. The coordinator's browser finds the plan and makes a Groth16 proof that the plan is right.
4. Each company checks the plan on its own page, and signs.
5. The contract verifies the proof, works out the payments **from the proven numbers**, and pays.

**Who sees what**

| | Amounts of debts and limits | Payments |
| --- | --- | --- |
| The two companies in a debt | Their own debts only | Yes |
| The coordinator | **All of them** | Yes |
| Everyone else | No | Yes |

## Where things are

| Part | Place | Trusted with |
| --- | --- | --- |
| Standard contract | `contracts/clearing` | Money rules, limits, signatures |
| Private contracts | `contracts/confidential-*` | The same, and the proof |
| Circuit and keys | `circuits` | The proof. The keys were made by one person, for a demo |
| Optimizer | `crates/optimizer` | Nothing: its answer is checked |
| Checker | `packages/verifier` | Saying whether a plan is the best one |
| API and its database | `apps/api` | Sign-in, team roles, invoice notes. Not money |
| Site | `apps/web` | Showing people what they sign |

Threats: [SECURITY.md](../SECURITY.md). File formats: [certificate](spec/CERTIFICATE_FORMAT.md), [private round](../spec/INTERFACE.md). API: [/developers](https://the-clearing-protocol.vercel.app/developers).
