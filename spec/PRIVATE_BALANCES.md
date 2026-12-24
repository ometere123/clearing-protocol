# Private balances: version 2 design

Second draft, 24 December 2026, after an outside review of the first. Nothing here is built yet. Version 1 ([INTERFACE.md](INTERFACE.md)) stays as it is until this is approved. Whatever this page does not mention works as in version 1.

**Rule: a round moves no tokens. It replaces three hidden balances with three new ones, only with a valid proof and all three signatures, once.**

## The problem

In version 1 the payments are public. When a limit decides the plan, the payment equals that limit. In our demo A pays 20, its exact maximum, and B and C receive 10, their exact minimums. Anybody can read three "hidden" limits from the ledger.

## The idea

Companies deposit tokens in a vault first. The vault keeps one commitment for each company, not a balance. A round changes the commitments and nothing else. Tokens move only when a company deposits or withdraws.

## Who sees what

| | Version 1 | Version 2 |
| --- | --- | --- |
| Debts, cleared amounts, what is left | Hidden | Hidden |
| Limits | "Hidden", but a payment could equal one | Hidden. No amount appears in a settlement |
| Payments of the round: amount, payer, receiver | Public | **Hidden** |
| Who takes part, who owes whom, timing, number of retries | Public | Public |
| Deposits and withdrawals: who, how much, when | (none) | Public |
| Balance in the vault | (none) | Public after the first deposit. Hidden after the first round |
| The coordinator | Sees every amount | Sees every amount, **and each company's vault balance** |

A company sees its own debts, its own balance and its own payment. Unlike in version 1, it does not see the payments of the other two.

**What still leaks, and the page must say so:**

1. Withdrawing everything after a round shows the balance, so it shows the result. Any withdrawal shows that the balance was at least that much, and one larger than the company's deposits shows that it received money.
2. **The other two can expose you.** If the three companies trade only with each other, their balances add up to a public total. If two of them withdraw everything, the third balance is what is left.
3. A first deposit equal to a limit shows that limit. The demo makes three equal deposits.
4. The coordinator knows each new balance and its salt. It can follow that company's deposits and withdrawals until a round with another coordinator.
5. The total in the vault is public.
6. How often a company changed its limits, and a round that never settles, are visible. Both can hint that the limits did not fit.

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
| `open_account(account, amount, account_key)` | account | First deposit, once for each account. Moves the tokens in and stores the company's encryption key. **The contract computes the commitment itself** with Stellar's Poseidon function, with salt 0 |
| `deposit(account, version, amount, new_commitment, sealed, proof)` | account | Moves exactly `amount` in, if the proof is valid |
| `withdraw(account, version, amount, new_commitment, sealed, proof)` | account | Moves exactly `amount` out, to that same account, if the proof is valid. Nobody else's permission is needed |
| `settle_private(round_id, versions, proof, public_inputs, sealed)` | all three companies | Replaces three commitments, stores three remaining debts, marks the round used. Moves no tokens |
| `get_account(account)`, `get_settlement(round_id)`, `domain_tag(round_id)`, `balance_ids(account)`, `config()` | nobody | Read only |

An account record holds: commitment, version, account key, latest sealed message, and the amount of the first deposit, which is public anyway.

**The version** starts at 1 and rises by one with every change. Every call names the version that it replaces, inside what is signed. Without it, a company could withdraw what it had just deposited, choose its old salt, and bring an old commitment back. An abandoned settlement with that commitment would then be valid again.

Salt 0 is safe for the first commitment: the amount is public at that moment anyway, and each account opens only once, so the browser can always rebuild it from the account record.

`amount` is in whole tokens, from 1 to 2^30 − 1, as a `u32`. The vault multiplies by the unit with overflow checks.

For `deposit` and `withdraw` the vault builds the public inputs itself: the old commitment from storage, the new commitment from the caller, the amount, and the direction. The caller never supplies the old commitment.

Every call that moves tokens compares the vault's token balance before and after, and fails if the difference is not exact. So a token that takes a fee, in or out, cannot make the vault owe more than it holds.

### `settle_private`, in this order

1. The round is not settled, exists, has not expired, and its token is the vault's token.
2. `public_inputs` has exactly 19 values. Each value the chain knows equals the chain: domain, record ids, debt and limits commitments, and the **current** balance commitment of each of the three accounts. The three `versions` are the current ones.
3. Every debt is accepted. Every company has set limits and has an account, and the key it joined the round with is the key in its account.
4. `sealed` has exactly three messages of exactly 253 bytes.
5. All three companies signed this call with these exact arguments.
6. The proof is valid.
7. Store the three new balance commitments, each with its sealed message and the next version; store the remaining-debt commitments and the ledger; mark the round used.

Any failure reverts everything. There is no payment list, amount, payer or receiver in the arguments, storage, events, return value or errors. The event is `Settled { round_id }`.

**No lock.** A company can deposit or withdraw between approval and settlement. Then its commitment and version are no longer the ones that were signed, and step 2 refuses the round. The company must also send its limits again, because the coordinator's copy of its balance is old. This is the same nuisance as spending the money in version 1: no money moves, and the group starts again.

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

`sealed[i]` is encrypted to company `i`'s account key and holds six numbers: new balance, its salt, and the remaining amount and salt of its two debts. It is always 253 bytes. It is an argument of the call, so the signature covers it, and the vault stores the latest one for each account. In a deposit or withdrawal the company seals the new balance and salt to itself, in 125 bytes. The encryption binds the vault, the account and the new version, so nothing else is needed to open it.

A company uses its account key for every round. The page seals to that key only, and refuses to join with another. **One saved file, with that key, is therefore enough to recover every later balance from the chain.** The page makes the company save that file before its first deposit. The file does not bring back the remaining debts: the next change replaces the sealed message, so the debt record from version 1 stays.

Nothing on chain checks what is inside a sealed message. **So the browser must refuse to sign unless all of these hold:**

1. The message opens, and its balance and salt produce the new commitment in the proof inputs, with this vault and this account.
2. This browser's own saved balance and salt produce the old commitment in the proof inputs, and that is the one on chain.
3. The new salt is a valid field element, is not zero, and is not in this browser's history.
4. The remaining amounts and salts produce the remaining-debt commitments of its two debts.
5. The new balance equals the old balance minus what the cleared debts say it pays, or plus what they say it receives. Its two debts are enough to know that.
6. That payment respects its own limits.
7. Every other public input equals the chain.
8. The proof verifies with the key that ships with the page. Version 1 left this to the contract.
9. The authorization is for exactly this vault, function and arguments, has no further calls inside, and expires no later than the round.

**Keeping the salts.** A settlement that was signed can land late, and an answer can get lost. So the browser keeps **every** candidate balance and salt in its own store, apart from the rounds, listed by commitment. It saves one before it signs or sends, and never overwrites or deletes one. The chain says which one is live. "Delete this round's secrets" must not touch this store.

**Losing both the browser's store and the saved file locks the money for ever.** Nobody can restore it.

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
| Balance changed between approval and settlement | The commitment and version are not the current ones |
| An abandoned settlement, after the old commitment was brought back | The version is not the current one |
| Changed `sealed` message | The signature covers it |
| Second `open_account` | Account exists |
| A withdrawal proof used as a deposit, or with another amount | The vault builds these inputs |

**Property test:** after any random mix of deposits, rounds and withdrawals, `vault tokens = unit × sum of all balances`. Tokens that somebody sends straight to the contract address, without `deposit`, are in no balance and cannot be taken out; the test includes such gifts and counts them apart.

## The privacy test

Every run starts from the same ledger, accounts and deposits. Collect everything public: arguments, authorization entries, events, storage changes, return values, token transfers and sizes. Compare runs as trees of values.

**Run A and B:** the same secrets twice. **Run C:** different debts, limits and payers. It passes only if:

1. All three trees have the same shape and sizes, and none has a token transfer.
2. The places where C differs from A are the same places where B differs from A. All of them are commitments, proof points, sealed messages, ids, or parts of a signature (nonce, expiry, signature). Everything else is equal, so it cannot depend on a secret.
3. Between A and B, **every** commitment made during the run differs, although the secrets are equal, and so does **every 32-byte piece** of every sealed message. A fixed or repeated salt fails here. The first deposits are left out: they are public and equal on purpose.
4. No commitment made during the run opens with salt 0, an older salt, any public value or any piece of a sealed message, for any amount used in the test.

**Tests of the test.** These broken versions must each fail it: a constant salt, unencrypted numbers in a sealed message, and a payment in the event. Version 1 must fail too, and the test must name its payments.

Resource use is reported, not compared exactly: the verifier compares public bytes and stops early, so even equal secrets differ a little. The report shows the spread for equal secrets beside the spread for different ones. It all runs in CI.

## What gets worse

- **A contract now holds companies' money.** In version 1 nobody deposited anything. "No escrow", "non-custodial" and "nobody holds the money" are no longer true for Private.
- **A forged proof could steal every token in the vault.** One person made the proving keys. If that person kept the secret, they could open one account with 1 token, invent a balance and withdraw everybody's tokens. In version 1 a forged proof could only fake a plan between three companies that signed. Testnet only, until there is a key ceremony with many people and an audit.
- **A wallet shows less.** In version 1 the wallet listed the payment that it signed. In version 2 it shows only hashes, so the company relies on the page to check them.
- **The token's issuer keeps its powers.** If an issuer can freeze or claw back tokens, it can do that to the vault too.
- **One more step** for each company the first time: the deposit.
- **One key opens a company's whole history.** If its account key leaks, every sealed balance and debt of that company can be read, past and future. It cannot be used to move money. There is no way to change it yet.
- A company can block a round again and again by changing its balance. Nobody loses money.
- Balances have a ceiling of 2^30 − 1 whole tokens. A round that would pass it cannot be proved.

## What the review changed

A reviewer that had not seen the design attacked the first draft, then checked the fixes. Its verdict: safe to code. That is a review of this page, not of any code, and not an audit. It found no way to steal or create tokens, if the proving keys are honest. It did find these, all fixed above:

| Finding | Fix |
| --- | --- |
| An abandoned settlement could become valid again and lock a company out | Account versions, inside what is signed |
| "Save the salt" was too vague: a late settlement could need a salt that the browser had dropped | Keep every candidate; seal deposits and withdrawals too; one key for each account |
| When two companies withdraw everything, the third is exposed | Listed as a leak, and part of the warning |
| The privacy test excused differences where a leak could hide | Equal secrets twice, opening attempts, and broken versions that must fail |
| The browser's checks were incomplete | Nine checks |
| On the second look: a round could use another key than the account, and the privacy test refused the correct design | One key, checked by the vault; the test looks only at what the run creates |

For the build: `open_account` uses Poseidon with 5 inputs, so it needs its own constants (width 6, 60 partial rounds), tested against circomlib. `debt-statement` must read the new shapes of `config()` and the settlement. Both new verification keys must have gamma ≠ delta.
