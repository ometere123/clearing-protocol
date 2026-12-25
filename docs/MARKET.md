# Who Clearing is for

| The problem | Who suffers | What it costs them |
| --- | --- | --- |
| Shared systems for payments between countries typically use "prefunding, ie keeping balances in relevant accounts" | Their members | It "can add costs for participants (eg in the form of idle buffer balances)": [Bank for International Settlements](https://www.bis.org/publ/qtrpdf/r_qt2003h.pdf), March 2020 |
| Netting one partner at a time cannot see a circle | Companies that owe each other in a circle | In our example, 240 is owed and no two companies owe each other, so netting pairs cancels nothing. Clearing cancels 210 |

Cancelling debts in a group already works elsewhere: more than 580 airlines and travel companies settle through [IATA's clearing house](https://www.iata.org/en/iata-repository/pressroom/fact-sheets/fact-sheet-iata-financial-services/), and more than 75 institutions settle currency trades through [CLS](https://www.cls-group.com/communities/settlement-members/). Clearing brings the idea to payment companies on Stellar, without publishing what they owe.

The rest of this page is our assumption.

| | |
| --- | --- |
| Who it is for | Payment companies and Stellar anchors that pay each other in both directions |
| Who decides, who uses it | The head of treasury decides. The settlement team uses it |
| How they do it today | They keep money ready with each partner and pay each debt in full, or net one partner at a time |
| Why that falls short | One company's shortage stops the others |
| Why join | More debt can be cleared with the cash that is there, and each company keeps its own limits and its veto |
| How to start | Load past debts in [/savings](https://the-clearing-protocol.vercel.app/savings), then try one round with two partners |
| How it could earn | A fee per settled round, or a subscription for the group that runs it |

**When it does not help:** when every company has enough cash and no limits, or when money flows only one way. In more than half of 718 generated networks it cleared no more than simple netting: [BENCHMARKS.md](BENCHMARKS.md).
