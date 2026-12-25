# Clearing

Three companies settle their debts. Stellar verifies it was the best possible deal, without seeing what they owed.

- **Live:** https://the-clearing-protocol.vercel.app
- **Code:** https://github.com/ometere123/clearing-protocol
- **Film:** https://youtu.be/f-emT43bHeY
- **Testnet contract:** `CCZPO7LP6V74WFTSC62UO5WZNSB76CQN6V4W3PE24XAD44VQCDGBL6KT`

## The problem

Take three payment companies: Alpha, Bravo and Charlie. They pay out for each other's customers, so they owe each other in a circle: 240 in all. Each waits to be paid, although most of it could cancel. But someone has to see every number, and nobody wants to publish what they owe.

## What it does

Each company sets its limits: the most it will pay, the balance it keeps, the least it must receive. The browser that opens the round, the coordinator, finds the plan that clears the most debt within those limits, and makes a zero-knowledge proof. All three sign. A Stellar contract verifies the proof and makes the proven payments, all or none.

The round clears 210 with 20 in cash, and the public sees two payments of 10.

## Try it

Open a [finished round](https://the-clearing-protocol.vercel.app/private/recorded), or [settle your own](https://the-clearing-protocol.vercel.app/private) in two minutes without a wallet. Try to cheat: the live contract refuses.

- Three separate wallets settled a round: `f128379b60d996eb8f7c321e953f4ca7d37ee93b3e386cba1d6228125e8909c5`
- 16 companies settled 27 debts, with public amounts: `3c669fe4a80471d686b64493219520ae31fe3335a416fab3bd21ef5981d5b764`
- `pnpm reproduce` runs the tests, settles a new round and tries ten attacks

## What is different

The contract verifies that no other plan clears more. We have not seen this in another Stellar project ([comparison](https://github.com/ometere123/clearing-protocol/blob/main/docs/COMPARISON.md)). It uses Stellar's X-Ray upgrade twice: BN254 checks the proof, and Poseidon confirms one debt to an auditor.

## Market

Today payment companies and Stellar anchors keep idle cash with each partner, or net in pairs, and a pair can't see a circle.

Cancelling debts in a group already works elsewhere: more than 580 airlines and travel companies settle through [IATA's clearing house](https://www.iata.org/en/iata-repository/pressroom/fact-sheets/fact-sheet-iata-financial-services/), and more than 75 institutions settle currency trades through [CLS](https://www.cls-group.com/communities/settlement-members/). Clearing brings the idea to payment companies on Stellar, without publishing what they owe.

## Built during the event

The last commit before 14 December 2026, 16:00 UTC is `da7d151`. It had the public-amounts contract, optimizer, checker, SDK, API, a first site and one USDC settlement. **All of Private mode is new.** It began in the repository `clearing-confidential` and was merged with its history.

## Limits

- Testnet only, not audited. One person made the proof keys, for a demo.
- The coordinator sees the amounts. The payments are public, and one can equal a limit.
- Private rounds: exactly three companies, whole tokens.
- Each company declares its own balance. If a payer holds less, nothing settles.
- Only the Varial wallet was tested.

[All limits](https://github.com/ometere123/clearing-protocol/blob/main/LIMITS.md)
