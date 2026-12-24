# Private balances: version 2 design

Draft, 24 December 2026. Nothing here is built yet. Version 1 ([INTERFACE.md](INTERFACE.md)) stays as it is until this is approved. Whatever this page does not mention works as in version 1.

**Rule: a round moves no tokens. It replaces three hidden balances with three new ones, only with a valid proof and all three signatures, once.**

## The problem

In version 1 the payments are public. When a limit decides the plan, the payment equals that limit. In our demo A pays 20, its exact maximum, and B and C receive 10, their exact minimums. Anybody can read three "hidden" limits from the ledger.

## The idea

Companies deposit tokens in a vault first. The vault keeps one commitment for each company, not a balance. A round changes the commitments and nothing else. Tokens move only when a company deposits or withdraws.

## Who sees what

| | Version 1 | Version 2 |
| --- | --- | --- |
| Debts, cleared amounts, what is left | Hidden | Hidden |
| Limits | "Hidden", but a payment could equal one | Hidden. A round shows no number that depends on one |
| Payments of the round: amount, payer, receiver | Public | **Hidden** |
| Who takes part, who owes whom, timing, number of retries | Public | Public |
| Deposits and withdrawals: who, how much, when | (none) | Public |
| Balance in the vault | (none) | Public after the first deposit. Hidden after the first round |
| The coordinator | Sees every amount | Sees every amount, **and each company's vault balance** |

A company sees its own debts, its own balance and its own payment. Unlike in version 1, it does not see the payments of the other two.

**What still leaks, and the page must say so:**

1. Withdrawing everything after a round shows the balance, so it shows the result. Any withdrawal shows that the balance was at least that much.
2. A first deposit equal to a limit shows that limit. The demo makes three equal deposits.
3. The coordinator knows each new balance and its salt. It can follow that company's deposits and withdrawals until a round with another coordinator.
4. The total in the vault is public.

## Contracts

| Contract | In version 2 |
| --- | --- |
| `private-vault` (new; replaces `confidential-proof-gate`) | Holds the tokens, the balance commitments and the settlements. One contract, so no second contract has power over the money |
| `confidential-round` (inventory) | Same calls. The limits envelope grows from 221 to 253 bytes, because it also carries the opening of the balance. New deployment |
| `groth16-verifier` | Holds two fixed keys: `require_round(proof, inputs)` and `require_balance(proof, inputs)`. Each checks its own number of inputs. New deployment |
| `debt-statement` | Points at the vault. Same question, same answer. New deployment |

The vault has no owner, no admin, no upgrade and no pause. Its verifier, inventory and token are set when it is created and never change. It accepts tokens with at most 18 decimals and stores the unit, `10^decimals`, at creation.

### Vault calls

| Call | Signer | Effect |
| --- | --- | --- |
| `open_account(account, amount)` | account | First deposit, once for each account. Moves the tokens in. **The contract computes the commitment itself** with Stellar's Poseidon function, with salt 0 |
| `deposit(account, amount, new_commitment, proof)` | account | Moves exactly `amount` in, if the proof is valid |
| `withdraw(account, amount, new_commitment, proof)` | account | Moves exactly `amount` out, to that same account, if the proof is valid. Nobody else's permission is needed |
| `settle_private(round_id, proof, public_inputs, sealed)` | all three companies | Replaces three commitments, stores three remaining debts, marks the round used. Moves no tokens |
| `get_account(account)`, `get_settlement(round_id)`, `domain_tag(round_id)`, `balance_ids(account)`, `config()` | nobody | Read only |

Salt 0 is safe for the first commitment: the amount is public at that moment anyway, and each account opens only once, so the browser can always rebuild it from the chain.

`amount` is in whole tokens, from 1 to 2^30 − 1, as a `u32`. The vault multiplies by the unit with overflow checks.

For `deposit` and `withdraw` the vault builds the public inputs itself: the old commitment from storage, the new commitment from the caller, the amount, and the direction. The caller never supplies the old commitment.

`deposit` and `open_account` compare the vault's token balance before and after the transfer and fail if the difference is not exact, so a token that takes a fee cannot make the vault owe more than it holds.

### `settle_private`, in this order

1. The round is not settled, exists, has not expired, and its token is the vault's token.
2. `public_inputs` has exactly 19 values. Each value the chain knows equals the chain: domain, record ids, debt and limits commitments, and the **current** balance commitment of each of the three accounts.
3. Every debt is accepted. Every company has set limits and has an account.
4. `sealed` has exactly three messages of exactly 253 bytes.
5. All three companies signed this call with these exact arguments.
6. The proof is valid.
7. Store the three new balance commitments, each with its sealed message; store the remaining-debt commitments and the ledger; mark the round used.

Any failure reverts everything. There is no payment list, amount, payer or receiver in the arguments, storage, events, return value or errors. The event is `Settled { round_id }`.

**No lock.** A company can deposit or withdraw between approval and settlement. Then its commitment is no longer the one in the proof, and step 2 refuses the round. This is the same nuisance as spending the money in version 1: no money moves, and the group starts again.

## Commitments

All hashes are circomlib's Poseidon over BN254. `H` is defined in INTERFACE.md. Version 2 uses new domain strings, so nothing from version 1 can be replayed.

- Round domain = `H("CC-PRIVATE-ROUND-DOMAIN-V2" ‖ network id ‖ vault ‖ verifier ‖ inventory ‖ token ‖ round id ‖ expiry u32 ‖ A ‖ B ‖ C)`
- Vault domain = `H("CC-VAULT-DOMAIN-V2" ‖ network id ‖ vault ‖ token)`
- Account id = `H("CC-VAULT-ACCOUNT-V2" ‖ account)`
- Debt and remaining debt: as in version 1, tags 1 and 2.
- Limits = `Poseidon(3, domain, party, reserve, spend cap, minimum receipt, salt)`. The declared balance is gone.
- **Balance = `Poseidon(4, vault domain, account id, balance, salt)`**

Except for the first deposit, every new balance gets a fresh random salt, even if the balance did not change.

## Circuit 1: the round

Public inputs, exactly 19, in this order:

| Index | Value |
| --- | --- |
| 0 | round domain |
| 1–3 | record ids |
| 4–6 | debt commitments |
| 7–9 | limits commitments |
| 10–12 | remaining-debt commitments |
| 13–15 | **old balance commitments, companies A, B, C** |
| 16–18 | **new balance commitments, companies A, B, C** |

The net positions are now private. For each company `i` the circuit proves:

- The old balance opens commitment `13+i`, and `0 ≤ old < 2^30`.
- `new = old − debit + credit`, and `0 ≤ new < 2^30`.
- The new balance opens commitment `16+i`, with the **same** vault domain and account id signals as the old one, and a salt that differs from the old salt.
- `available = old − reserve`, and `available ≥ 0`. This old balance is the one from the commitment. There is no other balance input.

Everything else is unchanged from version 1, line for line: openings, `0 ≤ cleared ≤ owed`, flow balance, `debit · credit = 0`, the spending and receipt rules, and the proof of optimality with potentials.

**Why no money is created.** Adding the three flow equations gives total debit = total credit, so the three new balances add up to the three old ones. Every value is far below the field size, so no sum wraps around.

**Why the vault domain and account id are not public inputs.** They are fixed by the old commitment. Every commitment in storage came from `open_account`, where the contract computed it with the right ids, or from a proof that copied the ids from an earlier commitment. To use other ids, a prover would need a Poseidon collision.

**Size.** Measured parts: version 1 has 5,581 constraints; `Poseidon(5)` costs 321, and there are six more. The estimate is about 7,600. The current official setup file allows 8,192, so we keep it, with the hash we already check.

## Circuit 2: deposit and withdraw

Public inputs, exactly 4: old commitment, new commitment, amount, direction (0 in, 1 out).

It proves: direction is 0 or 1; both commitments open with the same vault domain and account id; `new = old + amount` or `new = old − amount`; both balances are in `0 … 2^30 − 1`, so there is no underflow and no wrap-around; the new salt differs from the old one.

It uses the same setup file and a separate key.

## What each company gets, and checks before it signs

`sealed[i]` is encrypted to company `i`'s own key and holds six numbers: new balance, its salt, and the remaining amount and salt of its two debts. It is always 253 bytes. It is an argument of the call, so the signature covers it, and the vault stores the latest one for each account.

Nothing on chain checks what is inside. **So the browser must refuse to sign unless all of these hold:**

1. The message opens, and its balance and salt produce the new commitment in the proof inputs, with this vault and this account.
2. The remaining amounts and salts produce the remaining-debt commitments of its two debts.
3. The new balance equals the old balance minus what the cleared debts say it pays, or plus what they say it receives.
4. That payment respects its own limits.
5. Every other public input equals the chain.
6. The proof verifies.

It saves the new balance and salt in the browser **before** it signs, and offers a download. Deposits and withdrawals do the same with the new salt before they send.

**Losing the salt locks the money for ever.** Nobody can restore it. The sealed copy on chain helps only a browser that still has the round's key.

## Attacks that must fail

Each one runs as a contract test and on live Testnet.

| Attack | Refused by |
| --- | --- |
| The ten attacks of version 1 | As today. "Low balance" now fails because no proof can be made |
| Old balance used again | The commitment is not the current one |
| Another company's balance used | The commitment is not that account's |
| New balance too high, or total created from nothing | Proof |
| Withdraw more than you own; number wrap-around | Proof: range of 30 bits |
| Withdraw without a signature | Host authorization |
| Balance or proof from another vault or token | Round domain, or the vault domain inside the commitment |
| Deposit or withdrawal proof sent again | The old commitment has changed |
| Balance changed between approval and settlement | The commitment is not the current one |
| Changed `sealed` message | The signature covers it |
| Second `open_account` | Account exists |
| A withdrawal proof used as a deposit, or with another amount | The vault builds these inputs |

**Property test:** after any random mix of deposits, rounds and withdrawals, `vault tokens = unit × sum of all balances`. Tokens that somebody sends straight to the contract address, without `deposit`, are not in any balance and cannot be taken out.

## The privacy test

Settle two rounds with the same deposits but different debts, limits and payers. Collect everything public: arguments, signatures' contents, events, storage changes, return values, token transfers, sizes and resource use. Compare the two as trees of values.

It passes only if:

- both trees have the same shape and sizes;
- every value that differs is on a fixed list: commitments, proof points, sealed messages, and ids that also differ between two equal rounds;
- every value not on that list is the same in both rounds, so it cannot depend on a debt, limit, amount or payer;
- there is no token transfer.

As a control, the same test on version 1 must fail and name the payments. It runs in CI.

## What gets worse

- **A contract now holds companies' money.** In version 1 nobody deposited anything. "No escrow", "non-custodial" and "nobody holds the money" are no longer true for Private.
- **A forged proof could steal every token in the vault.** One person made the proving keys. If that person kept the secret, they could open three accounts, invent balances for them and withdraw other companies' tokens. In version 1 a forged proof could only fake a plan between three companies that signed. Testnet only, until there is a key ceremony with many people and an audit.
- **A wallet shows less.** In version 1 the wallet listed the payment that it signed. In version 2 it shows only hashes, so the company relies on the page to check them.
- **The token's issuer keeps its powers.** If an issuer can freeze or claw back tokens, it can do that to the vault too.
- **One more step** for each company the first time: the deposit.
- Balances have a ceiling of 2^30 − 1 whole tokens. A round that would pass it cannot be proved.

## Open questions for the reviewer

1. Is the induction argument for leaving the ids out of the public inputs sound, or should they be explicit?
2. Can anyone but the owner change or block an account?
3. Is there any public value that depends on a private one, including fees, resource use and failed attempts?
4. Can a coordinator make a company sign a state that it cannot open?
