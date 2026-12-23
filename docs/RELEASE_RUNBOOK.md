# Release runbook (owner steps and exact commands)

## 1. npm Trusted Publishing (owner, once per package)
For each of `schema`, `verifier`, `optimizer`, `soroban`, `sdk`, `cli`, `baselines` under `@clearing-stellar`: npmjs.com → package → Settings → Trusted Publisher → GitHub Actions:
- Organization or user: `ometere123`
- Repository: `clearing-protocol` (it was `clearing` for the versions already published; npm refuses a publish from this repository until the owner changes it)
- Workflow filename: `release.yml`
- Environment name: `npm-release`

Create the GitHub environment `npm-release` (Settings → Environments), optionally with a required reviewer. Then revoke **both** temporary npm tokens (the first one was pasted into a chat and must be treated as exposed).

## 2. Publish (done for `0.1.0-testnet.1`; use for later versions)
1. Confirm CI is green on the head commit of `main`.
2. Actions → `release` → Run workflow with `publish=true`, `dry_run=true` first; it rebuilds the WASM, requires rebuilt == committed == browser copy == packed tarball, validates all seven archives and smoke-installs them.
3. Re-run with `dry_run=false`. Published versions are immutable; never republish an existing version.
4. Run Actions → `runtimes` with the new version to confirm registry installs on Node 20/22/24 × Ubuntu/Windows.

## 3. Production deployment (after Vercel capacity is confirmed and the owner authorizes)
1. Worker (backward compatible; deploy both): from `apps/api`, `wrangler deploy --var RELEASE_SHA:<sha> --var SOLVER_WASM_SHA256:439716207d7a4cf6f217c8d540137e8515ffde30d4c8ed9f6982d45de2739630` for the primary config and the sandbox config. Check `GET /v1/config` reports the sha and WASM hash.
2. Frontend: one deployment only. The Vercel project must first be connected to this repository; until then a push here deploys nothing. Push a commit whose message contains `[deploy]` (the Vercel `ignoreCommand` builds only those), or create one deployment from the dashboard for that sha, never both.

## 4. Final production acceptance run
Against `https://clearing-web.vercel.app`: sign in with Varial; `/app` loads each module (obligations, invoice history shows events, reconciliation, exports, approvals); run the flagship with three wallets; download and verify the bundle (`npx clearing verify-bundle <file> --online` → EXECUTION_VERIFIED); recovery cases (decline, reload, expired plan → fresh approval); `node apps/web/qa/keyboard.cjs`; capture footage and the thumbnail. Record results in `docs/ACCEPTANCE_MATRIX.md`. Invite beta participants only after this passes.

## 5. Last
Revoke the temporary Cloudflare token. Authorize (or not) the DoraHacks submission from `docs/submission/`.
