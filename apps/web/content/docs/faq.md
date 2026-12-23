---
title: FAQ
group: Help
order: 72
summary: Short answers.
---
**Is this on mainnet?** No. Testnet only.

**Does the contract guarantee the plan is optimal?** No. It guarantees feasibility, authorization and atomicity. Optimality is checked off-chain via the certificate.

**Who holds my funds?** Nobody. Settlement moves tokens directly between participants' accounts under their own authorization.

**Do I need an API key?** No. There are none; sessions use wallet-signed challenges.

**Can the relayer move my money?** No. It only pays transaction fees.

**Is the data private?** It depends on the mode you choose at the start. In Standard, everyone can check the amounts. In a [private round](/docs/private-rounds), the public never sees the amounts, but the coordinator does. Who takes part and the final payments are public in both modes.

**Can a public invoice become private later?** No. Public invoices never become private, and a private round that fails never becomes a public one.
