# Larger groups: Standard mode

**Standard mode** settles up to 16 companies and 27 debts at once, in any pattern, in Circle's Testnet USDC, with public amounts. That size [settled on Testnet](https://stellar.expert/explorer/testnet/tx/3c669fe4a80471d686b64493219520ae31fe3335a416fab3bd21ef5981d5b764). A separate checker, not the contract, verifies that the plan is the best one. Try the [calculator](https://the-clearing-protocol.vercel.app/demo), which sends no transaction, or [check a real USDC settlement](https://the-clearing-protocol.vercel.app/proof/latest).

## The two modes, side by side

|  | Private | Standard |
| --- | --- | --- |
| Amounts | Hidden from the public. The coordinator, whose browser makes the proof, sees all of them. Whole tokens only, from 1 to 1,000,000 for each debt | Public |
| Who can take part | Exactly 3 companies in a circle | Up to 16 companies and 27 debts in one settlement, in any pattern |
| Limits each company sets | Most it will spend, balance it keeps, least it must receive | Most it will spend, balance it keeps, least it must receive, budget per period |
| Is the balance checked? | No, each company declares its own. If a payer holds too little, the whole settlement reverts | Yes, against the live balance |
| What makes the plan trustworthy | A zero-knowledge proof. **The contract verifies it on Stellar** | A certificate that a separate checker verifies. The contract checks every limit again, but not that the plan is the best one |
| Token | A test token, `CLRTEST`, in the demo. One round was settled in USDC by a script | Circle's Testnet USDC |

When it helps and when it does not: [BENCHMARKS.md](BENCHMARKS.md). Measured sizes: [SCALE.md](SCALE.md). All limits: [LIMITS.md](../LIMITS.md).
