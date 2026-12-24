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
| 7 | **No coordinator who sees everything,** with multi-party computation (MPC) | See below | See below |

## Who should be the coordinator

The coordinator is whoever opens the round. Their browser reads every debt and limit, finds the plan and makes the proof. The companies trust them with their privacy, but not with their money: nothing moves without all three approvals, and Stellar checks that no other plan clears more within the limits.

It can be one of the three companies. That company then sees a debt that is not its own, and how much the others can pay. Between competitors that is an unfair advantage. It should not be Clearing either: one place with everybody's numbers is a target.

So in real use it should be someone neutral. These examples are made up:

| Coordinator | How it would work | Why the companies would trust it | What to watch |
| --- | --- | --- | --- |
| **A group's head office** | Three branches of one company owe each other for shared costs. At month end, head office opens the round. Each branch enters its debts and approves | Head office can usually see these numbers already | Tax and currency rules between countries still apply. Clearing does not handle them |
| **An accountant** | Three businesses that trade with each other appoint one accountant, who opens the round and collects the approvals | It is paid to be neutral and to keep secrets | It costs a fee, and the round waits if the accountant is away |
| **A network operator** | Payment companies on the same network settle every Friday. The operator opens the round for its members | It already handles their transfers and does not compete with them | It sees its members' debts, so it needs a confidentiality agreement |

We would start a pilot with a head office, because it asks for the least new trust. A network operator is the larger market, because one operator can bring many companies. The roles work today, on Testnet, for three companies in a circle. Somebody opens each round by hand.

## Later: nobody sees everything

With **multi-party computation (MPC)**, several computers work out one answer together, and none of them shows its numbers to the others. The companies would find the plan and make the proof this way, and no coordinator would see all the amounts.

- **Why it matters:** the coordinator is the largest privacy limit in Clearing today.
- **Why we think it is possible:** open tools can already make a Groth16 proof jointly from circom circuits, which is what Clearing uses. [One of them](https://github.com/TaceoLabs/co-snarks) calls itself experimental and unaudited. We have not tried it with our circuit.
- **What makes it hard:** the plan must be found jointly too, not only proved. Every company has to be online at the same time, it is slower, and companies that work together against another one could still learn its numbers in some designs. It would also change the round, which today sends an encrypted copy of each amount to the coordinator.
- **Why not now:** new cryptography needs time and its own security review. A clear limit is better than a rushed fix.

## More with Stellar's X-Ray

Clearing's contracts already use both parts of [X-Ray](https://stellar.org/blog/developers/announcing-stellar-x-ray-protocol-25): they check a zero-knowledge proof for every private round, and they confirm one remaining debt with Poseidon. Two more steps would fit:

1. **Link one round to the next.** Today a company enters its remaining debt again, and the chain cannot stop somebody entering the same debt twice. A contract could keep a list of open debts, still hidden, in a tree built with Poseidon, and mark each one as used. This needs a new circuit, new keys and new contracts.
2. **More than three companies.** The cost of checking the proof on Stellar grows little with the group. The work is in the circuit: today it knows one shape, a circle of three.

Hiding the two payments as well would need confidential tokens. Stellar has described them as a [prototype](https://stellar.org/blog/ecosystem/strategy-for-privacy-on-blockchain).

## Where escrow fits

Clearing has no escrow today: nobody deposits, and nobody holds another company's money. The price is certainty. If a payer spends its money after it approved, the whole settlement stops. No money moves, but the group has to start again.

An optional lock could close that gap, for groups that want it:

- **Only the companies that pay** would lock money, and only the final difference, not the full debt. In the README's example, A would lock 20, not 100.
- **Only for a short time,** from the approval to the settlement. If the round expires, the money goes back by itself.
- **Standard mode first.** In Private mode the lock would show the public what a company pays before the round settles.

It would stay optional, because a deposit ties up the cash that companies are short of. It would also mean that a contract holds money for a while, so it needs an audit and legal advice first.
