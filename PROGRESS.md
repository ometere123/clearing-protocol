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

## Needed from the owner later

- Phase 6: Circle Testnet USDC for one live Standard settlement. The exact address and amount will be given then. Nothing to fund yet.
