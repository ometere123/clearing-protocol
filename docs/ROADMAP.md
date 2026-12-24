# Future plans

**Nothing on this page is built.** The order is our guess until we have [talked to companies](PILOT.md). Clearing stays on Stellar Testnet until it is audited.

| Order | Plan | Why | What makes it hard |
| --- | --- | --- | --- |
| 1 | **Fewer confirmations** in Private mode, from 15 today | It is the biggest obstacle for a finance team | May need new contracts. Protocol 27 lets one account delegate its authorization ([CAP-71](https://github.com/stellar/stellar-protocol/blob/master/core/cap-0071.md)), which may help |
| 2 | **Passkeys** | Sign with a fingerprint or face, without a wallet extension | The site and the API accept only `G…` addresses today. It also needs account creation, recovery and someone to pay the fees |
| 3 | **More wallets** | Only the Varial wallet (formerly Freighter) is tested | Each wallet must be able to sign the approval that Clearing uses, so each one needs its own tests |
| 4 | **Accounting files:** presets for QuickBooks and Xero exports | Companies bring their own debts without editing a file. CSV import already works | The formats differ and change |
| 5 | **Invitations and reminders** | A round waits for its slowest company | Needs contact details, which Clearing does not collect today |
| 6 | **Optional escrow** | See below | See below |

## More with Stellar's X-Ray

Clearing already uses the main part of [X-Ray](https://stellar.org/blog/developers/announcing-stellar-x-ray-protocol-25): its contract checks a zero-knowledge proof for every private round. Three more steps would fit:

1. **Show one number, and only to one reader.** A company could show a remaining debt to an auditor or a lender, without showing the rest of the round. The reader's browser can already check that number against the commitment on Stellar, so this needs a page and no new contract. A contract would check it with X-Ray's Poseidon function only when the contract must act on the number, and then the number is public.
2. **Link one round to the next.** Today a company enters its remaining debt again, and the chain cannot stop somebody entering the same debt twice. A contract could keep a list of open debts, still hidden, in a tree built with Poseidon, and mark each one as used. This needs a new circuit, new keys and new contracts.
3. **More than three companies.** The cost of checking the proof on Stellar grows little with the group. The work is in the circuit: today it knows one shape, a circle of three.

Hiding the two payments as well would need confidential tokens. Stellar has described them as a [prototype](https://stellar.org/blog/ecosystem/strategy-for-privacy-on-blockchain).

## Where escrow fits

Clearing has no escrow today: nobody deposits, and nobody holds another company's money. The price is certainty. If a payer spends its money after it approved, the whole settlement stops. No money moves, but the group has to start again.

An optional lock could close that gap, for groups that want it:

- **Only the companies that pay** would lock money, and only the final difference, not the full debt. In the README's example, A would lock 20, not 100.
- **Only for a short time,** from the approval to the settlement. If the round expires, the money goes back by itself.
- **Standard mode first.** In Private mode the lock would show the public what a company pays before the round settles.

It would stay optional, because a deposit ties up the cash that companies are short of. It would also mean that a contract holds money for a while, so it needs an audit and legal advice first.
