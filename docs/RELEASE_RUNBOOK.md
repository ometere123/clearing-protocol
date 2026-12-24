# Release runbook (owner steps and exact commands)

## 1. npm Trusted Publishing (owner, once per package)
For each of `schema`, `verifier`, `optimizer`, `soroban`, `sdk`, `cli`, `baselines` under `@clearing-stellar`: npmjs.com → package → Settings → Trusted Publisher → GitHub Actions:
- Organization or user: `ometere123`
- Repository: `clearing-protocol` (it was `clearing` for the versions already published; npm refuses a publish from this repository until the owner changes it)
- Workflow filename: `release.yml`
- Environment name: `npm-release`

Create the GitHub environment `npm-release` (Settings → Environments), optionally with a required reviewer. Then revoke **both** temporary npm tokens (the first one was pasted into a chat and must be treated as exposed).

The two npm release tags (`npm/cli/…`, `npm/sdk/…`) exist only in the old repository, `ometere123/clearing`. They point at a commit that this repository also has; the owner decides whether to copy them.

## 2. Publish (done for `0.1.0-testnet.1`; use for later versions)
1. Confirm CI is green on the head commit of `main`.
2. Actions → `release` → Run workflow with `publish=true`, `dry_run=true` first; it rebuilds the WASM, requires rebuilt == committed == browser copy == packed tarball, validates all seven archives and smoke-installs them.
3. Re-run with `dry_run=false`. Published versions are immutable; never republish an existing version.
4. Run Actions → `runtimes` with the new version to confirm registry installs on Node 20/22/24 × Ubuntu/Windows.

## 3. Go live on `the-clearing-protocol.vercel.app`

The new site is its own Vercel project, `the-clearing-protocol`. The old project, `clearing-web`, is the backup: do not disconnect it, change its settings, deploy it or roll it back. Both sites use the same API, `clearing-api`.

### Step 1: the API
The API signs people in only from the exact addresses in `APP_ORIGINS` (`apps/api/wrangler.jsonc`): `https://clearing-web.vercel.app` and `https://the-clearing-protocol.vercel.app`. The message in the wallet names the site the person is on, and a request from one site fails on the other. Preview addresses cannot sign in.

No migration and no new secret is needed. Keep the existing Workers: every free scheduled slot is taken. Run from `apps/api`, on a commit whose CI is green.

Sandbox first. `--env sandbox` is required; without it the command deploys the main API:
```bash
npx wrangler deploy --env sandbox --var RELEASE_SHA:$(git rev-parse HEAD) --var SOLVER_WASM_SHA256:439716207d7a4cf6f217c8d540137e8515ffde30d4c8ed9f6982d45de2739630
```
Then the main API, only after the owner says yes:
```bash
npx wrangler deploy --env="" --var RELEASE_SHA:$(git rev-parse HEAD) --var SOLVER_WASM_SHA256:439716207d7a4cf6f217c8d540137e8515ffde30d4c8ed9f6982d45de2739630
```
After each one, check:
- `/v1/config` shows the new commit and `/v1/health` says `ok`.
- `npx wrangler secret list --env sandbox` (sandbox) or `npx wrangler secret list --env=""` (main) still shows `AUTH_ENC_KEY` and `RELAYER_SECRET`.
- From the root of the repository, `pnpm exec tsx scripts/check-sign-in.mts <api address>` passes.

**If it says `degraded` with `gap_detected`,** the reader may have missed events. The flag is never cleared by itself. On 23 December the old version set it wrongly on the sandbox, because a Testnet server was one ledger behind; it was cleared the same day. To clear it, first compare the position in `reconcile_discrepancies` with `oldest` in the same row. If the position was not older, nothing was lost, and this clears it (sandbox shown):
```bash
npx wrangler d1 execute clearing --env sandbox --remote --command "UPDATE indexer_cursor SET gap_detected = 0 WHERE contract_id = 'CAVLOS45PYAXMLD4ACFPEQEF47QL5XL3E5BO2JVZZGLUXSMH4SKMGMMA'"
```

### Undo an API deploy
Going back changes the code and its settings, not the database. It takes seconds. Run from `apps/api`:

| API | Command | Version from before |
| --- | --- | --- |
| Sandbox | `npx wrangler rollback 76bca938-b287-4b02-97aa-28172f636611 --name clearing-api-sandbox` | commit `2509c4a` |
| Main, to the version before 24 December | `npx wrangler rollback d967c71b-91fc-40e9-b50c-9892aaae6a51 --name clearing-api` | commit `8aad2c3` |
| Main, to the version that knows only the old site | `npx wrangler rollback 305d331c-4bea-4360-8c55-cf7843139b92 --name clearing-api` | commit `2509c4a` |

After it, `/v1/config` must show the commit in the table. At `8aad2c3` both sites work, but the first-settlement guide on the new site says that it could not be loaded. At `2509c4a` the old site works, and nobody can use their session on the new one.

### Step 2: the Vercel project (once)
Name `the-clearing-protocol`, repository `ometere123/clearing-protocol`, production branch `main`, root directory `apps/web` with files outside it included, Next.js, Node 26. `CLEARING_API_ORIGIN` is `https://clearing-api.delealufejoel.workers.dev` for Production and Preview. Vercel Authentication is off, as on the old project, so that anyone can open the site.

### Step 3: deploy the site (once, only after the owner says yes)
1. The API step works and every CI job is green on the commit.
2. Push one commit with the deploy marker in its message to `main`. Vercel ignores every other push (`apps/web/vercel.json`).
3. `curl https://the-clearing-protocol.vercel.app/release` must show that commit.
4. Test the live site: Standard demo, wallet sign-in, one Standard settlement, one private round, every "Try to cheat" button, Savings, docs, and old proof links.

### If the new site does not work
Use the old site, https://clearing-web.vercel.app. It is not changed by any of these steps. If a later deployment of the new site is bad, open the project in Vercel and press **Instant Rollback**; the free plan goes back one production deployment only.

### Change the site address (not done yet)
When a new domain is ready, do these in order. Nobody can sign in on the new address before step 2.

1. Vercel project `the-clearing-protocol` → Settings → Domains: add the domain. Keep the old address, so that old links still work.
2. `apps/api/wrangler.jsonc`, `APP_ORIGINS`, in both places (main and sandbox): add the exact address, such as `https://example.com`. If `www` is used too, it is a separate address. Update the addresses in `apps/api/test/api.test.ts` and `SITES` in `scripts/check-sign-in.mts`, then deploy the API as in step 1 above. **Ask the owner first.**
3. Generated pages: change the address in `scripts/gen-docs.ts` and `apps/api/test/docs-capture.test.ts`, then run `pnpm docs:gen`.
4. What a judge reads: `README.md`, `EVIDENCE.md`, `docs/SUBMISSION.md`, `docs/MARKET.md`, `docs/ARCHITECTURE.md`, `apps/web/content/developers/overview.md`, `apps/web/content/developers/quickstart.md`, `apps/web/content/docs/quickstart.md`.
5. Records and tools: `deployments/hosting.json`, this file, the `README.md` and `package.json` of each package in `packages/`, and the defaults in `apps/web/qa/`, `scripts/` and `external-acceptance/`. They keep working with the old address.

This finds what is left: `git grep -n "the-clearing-protocol.vercel.app" -- ':!evidence' ':!docs/archive'`

## 4. Final production acceptance run
Against `https://the-clearing-protocol.vercel.app`: sign in with Varial; `/app` loads each module (obligations, invoice history shows events, reconciliation, exports, approvals); run the flagship with three wallets; download and verify the bundle (`npx clearing verify-bundle <file> --online` → EXECUTION_VERIFIED); recovery cases (decline, reload, expired plan → fresh approval); `BASE=https://the-clearing-protocol.vercel.app node apps/web/qa/keyboard.cjs`; capture footage and the thumbnail. Record results in `EVIDENCE.md`.

## 5. Last
Revoke the temporary Cloudflare token. Authorize (or not) the DoraHacks submission.

## The debt statement contract, 24 December 2026

`scripts/deploy-debt-statement.mts` put it on Testnet beside the four private contracts and changed none of them. The site reads its address from `apps/web/features/private-round/deployment.json`. No other contract and no API route uses it, so to undo it, release the site at `1628cb7` again: the page and its links disappear, and rounds work as before.
