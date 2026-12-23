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

### Known and left for later

- `/private` is linked from only one documentation page. Phase 3 adds it to the homepage, navigation, footer and app.
- The two npm release tags (`npm/cli/…`, `npm/sdk/…`) exist only in the old repository. They point at a commit this repository also has. The owner decides whether to copy them.
- npm publishing from this repository needs the owner to change the Trusted Publisher setting first (`docs/RELEASE_RUNBOOK.md`).
- `docs/COMMERCIAL.md` has two links to files that never existed. Fix with the phase 7 clean-up.
- GitHub shows new commits as "Unverified": they are signed by the build environment's key, not the owner's.

## Needed from the owner later

- Phase 6: Circle Testnet USDC for one live Standard settlement. The exact address and amount will be given then. Nothing to fund yet.
