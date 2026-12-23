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

## 3. Go live on `clearing-web.vercel.app`

The API accepts sign-in only from this address, so the same Vercel project is used. Checked on 23 December 2026: the live site is commit `2c1202f`, deployment `dpl_58FThKesYFSaNAVpViY9htsbCkNQ`, Hobby plan.

**On this plan you can go back one production deployment only.** So there is one production deployment, made once. A second one would push today's site out of reach of Instant Rollback.

### Connect the new repository (owner)
1. Open https://vercel.com/delealufejoel-4184s-projects/clearing-web/settings/git
2. Under **Connected Git Repository** it says `ometere123/clearing`. Press **Disconnect** and confirm. The live site keeps running.
3. Press **GitHub** and choose `ometere123/clearing-protocol`. If it is not in the list, press **Adjust GitHub App Permissions**, add that repository, and come back.
4. Open **Settings → Build and Deployment**. **Root Directory** must be `apps/web`, with "Include files outside the root directory" on.
5. Open **Settings → Environments → Production**. **Branch Tracking** must be `main`.
6. Open **Settings → Environment Variables**. `CLEARING_API_ORIGIN` must still be there for Production and Preview. Do not change it.

Connecting does not deploy. A push deploys only when its last commit message contains the deploy marker described in `apps/web/vercel.json`.

### Deploy (only after the owner says yes)
1. All CI jobs are green on the commit.
2. Push one commit with the deploy marker in its message to `main`. Do not also press Redeploy.
3. `curl https://clearing-web.vercel.app/release` must show that commit.
4. Test the live site: Standard demo, wallet sign-in, one Standard settlement, one private round, every "Try to cheat" button, docs, and old proof links.

### Go back to the site from before
1. Open https://vercel.com/delealufejoel-4184s-projects/clearing-web
2. On the **Production Deployment** card press **Instant Rollback**, choose commit `2c1202f`, and confirm. It takes seconds and builds nothing.
3. `curl https://clearing-web.vercel.app/release` must show `2c1202f381ab196742b9817a4e1bc5842666e686`.
4. After a rollback Vercel stops giving the address to new deployments. To go forward again, open the wanted deployment, press **⋯ → Promote to Production**.

### Reconnect the old repository
1. Do the rollback above first.
2. In **Settings → Git**, disconnect `clearing-protocol` and connect `ometere123/clearing`.
3. Check Root Directory (`apps/web`) and Branch Tracking (`main`) again. Reconnecting deploys nothing.

### The API (optional, separate decision)
The new site works with the API that is live now. The API in this repository also stops the resource failures described in `docs/PERFORMANCE.md`, refuses a settlement that is too big before anyone signs, and explains refusals in plain words. Deploy the sandbox first, then the main one: from `apps/api`, `wrangler deploy --var RELEASE_SHA:<sha> --var SOLVER_WASM_SHA256:439716207d7a4cf6f217c8d540137e8515ffde30d4c8ed9f6982d45de2739630`. No migration is needed. `GET /v1/config` must report the new sha. To go back: `wrangler rollback 76bca938-b287-4b02-97aa-28172f636611` (sandbox) or `305d331c-4bea-4360-8c55-cf7843139b92` (main).

## 4. Final production acceptance run
Against `https://clearing-web.vercel.app`: sign in with Varial; `/app` loads each module (obligations, invoice history shows events, reconciliation, exports, approvals); run the flagship with three wallets; download and verify the bundle (`npx clearing verify-bundle <file> --online` → EXECUTION_VERIFIED); recovery cases (decline, reload, expired plan → fresh approval); `node apps/web/qa/keyboard.cjs`; capture footage and the thumbnail. Record results in `docs/ACCEPTANCE_MATRIX.md`. Invite beta participants only after this passes.

## 5. Last
Revoke the temporary Cloudflare token. Authorize (or not) the DoraHacks submission from `docs/submission/`.
