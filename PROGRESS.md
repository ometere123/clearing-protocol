# Progress

Working notes for the merge and submission. Deleted in phase 7. Dates are UTC.

## Rules that are easy to forget

- Push only to `ometere123/clearing-protocol`. Never touch `ometere123/clearing` or `ometere123/clearing-confidential`.
- Ask before any deploy, publish, new contract, paid service or public post.
- Commits: PAPITO, noreply email, no attribution lines.
- Do not change circuits, keys, deployed contracts or `spec/INTERFACE.md` before submission.

## Phase 1: merge

Acceptance tests, written before the work:

1. `git log` reaches `e656f38` (Clearing) and `89cd06b` (Private) through one merge commit.
2. `cargo metadata` works inside `contracts/clearing`, `contracts/smart-account` and `contracts/`.
3. `scripts/check-contract-hashes.sh all` prints seven MATCH lines: Standard with Rust 1.97.0, Private with 1.100.1.
4. `pnpm docs:check` accepts a documentation link to `/private` and still fails on a broken link.
5. `pnpm reproduce` passes from a fresh clone of the target.
6. All ten CI jobs pass on the target's `main`.
7. Both source repositories have no commits after the ones above.

### Test results of the two sources (23 Dec, this container: 4 cores, Node 22.24)

| | Clearing `e656f38` | Private `89cd06b` |
| --- | --- | --- |
| Rust | 45 passed (Rust 1.97.0) | 27 passed (Rust 1.100.1, private contracts) |
| TypeScript packages and API | 292 passed | 294 passed |
| Commitments and circuit | | 13 passed |
| Type check, docs check, web build | passed | passed |
| Lint, format, proof-page evidence | passed | not part of that repository's checks here |
| Solver WASM equals the committed file | yes | built; not compared |

## Phase 2: known faults

Acceptance tests, written before the work:

1. `packages/privacy-core/test/readme.test.mjs`: the README's private example equals `fixtures/round-240.json` (cleared 80/70/60, open 20/10/0). It fails on 90/80/40.
2. `scripts/report-fees.mts` reads the fee charged for at least five settlements from the chain and compares it with `evidence/private-round/fees.json`.
3. `apps/web/qa/private-round-balance.cjs`: a distinctive declared balance appears in no transaction the page sends, nor in its result, while the fixed test mint does appear (so the search is known to work).
4. `apps/web/qa/private-round-next.cjs`: remaining debts are filled in, a zero debt is not, the missing link is explained, and the creditor must accept again. The page says the chain does not link the rounds.
5. `apps/web/qa/standard-priority.cjs`: the debtor sees the priority, read from the chain, before Accept can be pressed. Everyone sees it before approving. The result says "optimal for the selected invoices", and invoices left out are listed.
6. The cause of the sandbox Worker failures is stated with measurements. A fix is written and tested locally, not deployed.
7. `apps/web/test/chain.test.mts`: when Testnet answers "queue full; retry later", reads wait and ask again for a limited time, then fail with a plain sentence. Found by running `pnpm reproduce` from a fresh clone.

### Results (23 Dec)

- Phase 1: all ten CI jobs passed on `f68c1ed` ([run 51291174042](https://github.com/ometere123/clearing-protocol/actions/runs/51291174042)). A fresh reviewer then found that `check-contract-hashes.sh` could report MATCH when nothing had been built or recorded. Fixed, and tried again with the same tricks: exit 1 each time.
- The merge had dropped two Private-repo tests (Standard and Private agree on the 240 example; the API never logs exception text) and the log fix. Restored. That was the 294 against 292 difference above.
- `scripts/check-deployed-contracts.mts` reads the code hashes from Testnet itself. Six of six match.
- Cause of the sandbox failures: `getLatestLedger` returns the whole ledger (1.47 MB) and the SDK decodes it. Replaced with `getHealth` everywhere. Details in `docs/PERFORMANCE.md`. Not deployed.
- First fresh-clone run of `pnpm reproduce` failed: Testnet answered "queue full". Reads now wait and ask again for up to 30 s; sending is never repeated.

- `pnpm reproduce` then passed from a fresh clone of `4b8eb01`. Hosted CI on that commit passed nine of ten jobs. `localnet` failed because the generated API reference was not regenerated (fixed in `dae3095`).
- A second fresh reviewer found twelve problems, all fixed. The main ones: reloading while the demo was being created left a round that could never settle; "nothing was sent" could appear after a transaction was sent; the priority rule promised an order the optimizer does not follow; Accept did not compare partial discharge with Stellar; an older saved record could be shown as the latest; the fee check compared nothing; and three private contracts were paid for only until about 30 December.
- Storage of those three contracts was extended to 60 days ([transaction](https://stellar.expert/explorer/testnet/tx/9ceadf5575a982a4d58e9fedd2189f0804b3ebe0edaaf33f77fe0ea36f0ebc8a)). No code or state changed. `scripts/private-contracts-lifetime.mts` checks it in CI.

### Known and left for later

- What the private page does if its contracts are ever archived is untested.
- `qa/app-a11y.cjs` needs a signed-in test wallet that is not in the repository, so it was not run. `two-modes.cjs` checks the same kind of pages with a stand-in API.

- The two npm release tags (`npm/cli/…`, `npm/sdk/…`) exist only in the old repository. They point at a commit this repository also has. The owner decides whether to copy them.
- npm publishing from this repository needs the owner to change the Trusted Publisher setting first (`docs/RELEASE_RUNBOOK.md`).
- `docs/COMMERCIAL.md` has two links to files that never existed. Fix with the phase 7 clean-up.
- GitHub shows new commits as "Unverified": they are signed by the build environment's key, not the owner's.

## Phase 3: one product

Acceptance tests, written before the work:

1. `apps/web/qa/two-modes.cjs`, homepage: one sentence says what Clearing does, then two choices with these words. Standard: "Everyone can check the amounts." Private: "The public never sees the amounts. The coordinator does."
2. Both modes are in the site navigation (desktop and phone menu), the footer and the app sidebar.
3. In the app, "New settlement" shows the choice of mode, and no amount or invoice, until a mode is chosen. Registering an invoice says its amount will be public before the amount field.
4. Nothing moves a public invoice into a private round, or a failed private round into a public one. The private page sends no request to the Clearing API except reading its settings, and says that public invoices stay public.
5. When the faucet refuses, the private demo explains it and offers a round labelled "Recorded". The recorded page works with Testnet blocked, has no button that signs or sends, and its amounts match the commitments on the chain.
6. `apps/web/test/problem.test.mts`: every error code of the API, the wallet, a Standard transaction and a private round has three parts: what happened, whether money moved, what to do next. After a transaction was sent, no message says that nothing was sent.
7. Home, both modes, the choice, loading, empty and error states at 390, 768 and 1280 px: no sideways scroll, no axe violations, visible keyboard focus.

### Results (23 Dec)

- All seven tests pass locally, with eight live Testnet rounds through the page.
- The recorded round is a real one: [`6b7f3c23…`](https://stellar.expert/explorer/testnet/tx/6b7f3c23ff46d241dd1201e07a81fd2b4195966f2d2a7c409f0134204131cf15).

- Hosted CI: all ten jobs passed on `eef67a2` ([run 51303475974](https://github.com/ometere123/clearing-protocol/actions/runs/51303475974)).
- A third fresh reviewer found nine groups of problems. The serious ones: the page could say "No money moved" after money had moved, when an answer was lost; and it could offer to submit again while the first result was unknown. All fixed.
- New tests: `apps/web/qa/settlement-truth.ts` (Standard, stand-in API, real plan and wallet messages) and `apps/web/qa/private-round-lost.cjs` (Private, real Testnet, answers cut after sending). Both run in CI. Faults planted on purpose make them fail: 11 of 11 in the unit tests, and all three browser scripts tried.
- Those tests found two more faults, also fixed: the "Outcome not yet known" banner could crash the page, and a browser that blocks storage got a blank page on the whole site, homepage included.
- One of about 45 demo rounds said "This round is not on Testnet" straight after opening it. Testnet's servers can differ by a ledger (measured: 1 of 7,289 answers with fresh connections, 0 of 594 on a kept connection). The page now ignores an answer older than its own last confirmed transaction and asks again. The original failure was not recorded in detail, so this cause is very likely but not proven.
- "The page could not read the result" could stay on screen for ever if the page had read the settled round a moment earlier. Fixed, with a browser test that forces that order.

## Phase 4: prove scale

Acceptance tests:

1. `pnpm bench:scale` solves networks of 50, 500, 2,000 and 5,000 companies, three of each. The separate TypeScript checker must accept every result and refuse the same result changed by one unit. Time, memory and machine are written to `benchmarks/scale.json`.
2. `pnpm bench:flow --check` recomputes the week of public USDC payments from the saved file and fails if the saved result differs. The sample is refused if any payment could be missing.
3. `pnpm bench:chain` settles 3 to 20 companies with the real contract on a local network and compares each with the limits read from Testnet.
4. `scripts/scale-doc.ts --check` fails if a number in `docs/SCALE.md` differs from those files.

### Results (23 Dec)

- Optimizer, one core of an Intel Xeon at 2.10 GHz: 5,000 companies and 20,000 debts in 11.5 s (median of three), or 24.3 s when every paying company is limited to half. 42 MB. All results accepted by the separate checker; all changed copies refused. Every debt in these networks may be paid in part.
- **One settlement always holds 16 companies and 27 debts.** We said 32, then 31. Both were wrong. The fourth fresh reviewer found a limit we had not measured: event data, 16,384 bytes. `pnpm bench:chain` now settles every size a second time on a network with all of Testnet's limits, so Stellar decides what fits. The API refuses a plan that is too big, or that the contract would not accept, before anyone signs.
- Signing a hash of the plan would not allow more companies by itself, because the event data stays the same. The estimate of 49 companies was wrong and is gone. This matters for v2 part B: the contract must also write fewer events.
- A week of public USDC payments (16 to 22 Dec 2026): 2,758 payments between 12 institutions, 221,150,904 USDC. Netted per day, Clearing saves 0.5% to 46.1%. Over the whole week 86.1%, but netting pairs alone gives 86.05%. These are payments, not confirmed debts.
- The same reviewer found seven more money messages that could be wrong. The serious ones: "No money moved" could stay on the screen after a settlement went through; a direct payment could be called unpaid although it may have arrived; and a purchase on the Testnet exchange could be sent twice. All fixed. `apps/web/lib/pending.ts` remembers what was sent without an answer, also after a reload. `qa/settlement-truth.ts` has eight new scenes for this, and `qa/private-round-wallets.cjs` one.
- Hosted CI on `1712749`: nine of ten jobs. `private-round-testnet` failed once with "Account … does not exist on Testnet" for an account that had just been created. Same cause as before: one Testnet server was a ledger behind the other. The page now remembers in which ledger it saw the account. The unit test for this fails without the fix.

## Phase 5: savings report

Acceptance tests, written before the page:

1. `apps/web/test/savings.test.mts`: the totals equal the optimizer's on 60 random networks, and equal the public USDC week in `docs/SCALE.md`.
2. The same file: every bad line is named with what to write instead. A file with one bad line gives no totals. Amounts that could mean two numbers are refused, not guessed.
3. When Clearing saves no more than netting pairs, or nothing cancels, or the saving is under 5%, the page and the report say so.
4. `apps/web/qa/savings.cjs`: after loading, the page works without any network, no request carries anything from the file, nothing is stored, and a leak made on purpose is noticed. At 390, 768 and 1280 px.

### Results (23 Dec)

- All four pass. A reviewer planted 27 faults and the first tests missed 15 of them, mostly in the report. One network worked out by hand now covers them: 17 of 17 planted faults are caught.

- Hosted CI: all ten jobs passed on `9e4d3a5` ([run 51355013534](https://github.com/ometere123/clearing-protocol/actions/runs/51355013534)), including `private-round-testnet`.
- A fifth fresh reviewer tried to break phases 4 and 5 and found 15 problems. 14 are fixed, each with a test. The serious ones:
  - Savings: `12.500` in a European file was read as twelve and a half, without an error. Amounts that could mean two numbers are now refused, unless another amount in the file shows how decimals are written.
  - The size check ignored spending budgets. A plan with 32 debts could pass it and then be refused by Stellar after everyone had signed. Budgets are now counted and measured (`other_runs` in `benchmarks/settlement-size.json`). 27 debts still always fit.
  - A slow, old answer could put "Ready to submit" back on the screen after the settlement was confirmed.
- Also fixed: messages and "three minutes" no longer depend on the computer's clock, two tabs no longer erase each other's notes, and the wallet page no longer waits for ever.
- Left as it is: for USDC the size check is up to 128 bytes too careful, so a few plans that would just fit are refused. That is the safe side.

- Hosted CI: all ten jobs passed on `290e72f` ([run 51359643995](https://github.com/ometere123/clearing-protocol/actions/runs/51359643995)).

## Phase 6: go live

The owner changed the plan on 23 December: a new Vercel project, `the-clearing-protocol`. The old project `clearing-web` stays as it is and is the backup.

Acceptance tests, written before the work:

1. `apps/api/test/api.test.ts`, "wallet session": both sites sign in and the message names the right one; 16 unknown, lookalike, http, preview and wildcard addresses are refused for sign-in, use and refresh; a challenge from one site fails on the other; programs without an Origin header work as before.
2. `scripts/check-sign-in.mts <address>` checks the same on a deployed API. It fails 15 times on the API that was live before.
3. After the sandbox deploy: health, the right commit, both secrets still there, scheduled work running, test 2 passes. Show the owner, then ask before the main API.
4. After the main API deploy: the same, and the old site still signs in and works.
5. `/release` on the new site shows the commit. Then, live: Standard demo, wallet sign-in, a Standard settlement, a private round, every "Try to cheat" button, Savings, docs, old proof links.
6. How to undo each API deploy is in `docs/RELEASE_RUNBOOK.md`, section 3.

Done so far: the API change is on the sandbox. A fresh reviewer could not break the two-site sign-in, but found that the first gap fix could stall forever after a Testnet reset, and faults in the runbook and the menu width. All fixed with tests. The main API is unchanged and waits for the owner's yes.

The sandbox database still has one false gap flag from the old version. Clearing it is a database change: ask first (runbook, section 3).

Phase 7 so far: README, EVIDENCE, LIMITS, SECURITY rewritten; old files in `docs/archive/`. The README has an "until the release" note to remove at the release. Video script, submission text and interview pack are drafts outside the repository.

STOP/GO: 27 December 20:00 UTC. If the new site is not fully working, the owner submits the old one.

## Needed from the owner later

- Nothing to fund. The live Standard settlement needs Testnet USDC, and our throwaway wallets can buy it with free Testnet XLM (100 USDC for about 48 XLM on 23 December).
- Phase 6: a yes or no to updating the main API, after the sandbox results.
- Check the DoraHacks page: use of AI, length of the video, work done before 14 December.
