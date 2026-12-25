# Future plans

These are plans, not features. The order is our guess. Clearing stays on Stellar Testnet until it is audited.

| | Plan | Why | What it needs |
| --- | --- | --- | --- |
| 1 | **Hide the payments too** | A public payment can equal a company's limit | The [design](https://github.com/ometere123/clearing-protocol/blob/a3b662d71250c183763d5bdcbf7e2531ff3eefe8/spec/PRIVATE_BALANCES.md) is written, not built. Companies would put money into a vault first. Putting it in and taking it out would still be public |
| 2 | **Private rounds for more than three companies** | Real groups are larger | A new circuit: today it knows one shape, a circle of three. Checking the proof on Stellar would cost only a little more |
| 3 | **Fewer confirmations,** from 15 today | It is the biggest obstacle for a finance team | Perhaps new contracts. Protocol 27 lets one account delegate its authorization ([CAP-71](https://github.com/stellar/stellar-protocol/blob/master/core/cap-0071.md)), which may help |
| 4 | **No coordinator who sees everything** | It is the largest privacy limit | Multi-party computation, see below |
| 5 | **Link one round to the next** | Today the chain cannot stop somebody entering the same debt twice | A hidden list of open debts on Stellar, with a new circuit, keys and contracts |
| 6 | **Passkeys and more wallets** | Sign with a fingerprint, without a wallet extension | Account creation, recovery, and tests for each wallet |
| 7 | **Files from accounting software, and reminders** | A round waits for its slowest company | Presets for each format, and contact details, which Clearing does not collect |
| 8 | **Optional escrow** | A payer who spends the money too early stops the round | Payers would lock only the final difference, for a short time. A contract would hold money, so it needs an audit and legal advice first |

## Who should be the coordinator

The coordinator opens the round, and their browser reads every debt and limit. They cannot move money: that takes all three approvals. If it is one of the three companies, it sees a debt that is not its own. So in real use it should be someone neutral. With example companies, that could be:

| Coordinator | Why the companies would trust it | What to watch |
| --- | --- | --- |
| **A group's head office,** for branches that owe each other | It can usually see these numbers | Tax and currency rules between countries |
| **An accountant,** for three businesses that trade together | It is paid to be neutral and discreet | A fee, and the round waits if the accountant is away |
| **A network operator,** for its payment companies | It handles their transfers and does not compete with them | It needs a confidentiality agreement |

## Nobody sees everything

With **multi-party computation (MPC)**, the companies' computers would find the plan and make the proof together, without showing each other their numbers. [Open tools](https://github.com/TaceoLabs/co-snarks) can already make this kind of proof jointly, but they are experimental, and we have not tried them. It is slower, every company must be online at once, and it needs its own security review.
