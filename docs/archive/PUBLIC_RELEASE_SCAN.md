# Public-release security scan

Scanned revision: the `main` head at the time of this commit (114 commits, all reachable refs). Method: `git grep` over every commit, `git log --name-only` over every path ever committed, and visual review of screenshots and the walkthrough video. This is a pattern-and-inspection review by the author, not an independent audit.

| Check | Result |
|---|---|
| Stellar secret seeds (`S…`, 56 chars) in any commit | none (pattern verified against a dummy value) |
| npm / GitHub / `sk-`-prefixed API keys / AWS tokens, PEM private keys in any commit | none |
| Long token-like strings near `token`/`key`/`secret` | none |
| Hard-coded `secret/password/passphrase/mnemonic = "…"` assignments | none |
| Seed or recovery phrases in QA scripts | none (wallets are created inside the extension; phrases are never read or stored) |
| Files ever committed matching `.env`, `.keys`, `.pem`, `.npmrc`, `.dev.vars`, cookies, browser profiles, `.crx`, HAR | only `.env.example` (no values) |
| Tracked binary media | PNG screenshots and `docs/media/walkthrough.webm`; sampled visually, no keys, cookies or CSRF tokens; only public Testnet addresses |
| Commit author data | no-reply addresses only; no personal email |
| Gitignored local secrets (`.keys/`, `*.secret`, `.dev.vars`) | present locally, never tracked or committed |
| Worker secrets (`AUTH_ENC_KEY`, `RELAYER_SECRET`, sandbox equivalents) | stored only as Cloudflare Worker secrets |
| npm tarballs from the release dry run | built from the tracked tree; contain no env or key files |
| Licence | MIT, `LICENSE` (copyright ometere123 / PAPITO); `THIRD_PARTY_NOTICES.md` present |

Test-only values that are visible and intentionally disposable: the extension test password `Testnet-only-pass-1!` in `apps/web/qa/varial.cjs` protects empty Testnet profiles only. All wallets named in evidence are disposable Testnet accounts.

## Credentials to rotate (owner actions, none leaked into the repository)
- The first pasted npm token was exposed in chat: revoke it. Revoke the `NPM_TOKEN` environment token too, after the last release step.
- Revoke the temporary Cloudflare token after the final deployment.

## Verdict
No secret was found in the working tree or in history. The repository is safe to make public. No history rewrite is needed.
Scan results describe committed content only; Actions run logs/artifacts for private runs are deleted with visibility rules of GitHub and contained only the `npm-tarballs` artifact.
