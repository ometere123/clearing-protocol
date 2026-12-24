# External acceptance project

A standalone project outside the monorepo's workspace. It installs `@clearing-stellar/sdk` and `@clearing-stellar/cli` **from the npm registry** (dist-tag `testnet`) and checks the public workflow end to end: solve, verify, tamper-reject, explore constraints, read a Testnet receipt and transaction, and verify a proof bundle with the CLI. This is a live integration check, separate from the offline package archive smoke test.

```bash
npm install && npm test
```

When using Node 22.21 or newer behind an environment-configured HTTPS proxy, run `NODE_USE_ENV_PROXY=1 npm test` so Node's built-in `fetch` uses that proxy. Direct-network environments can use the command above unchanged.

Passes against the published `testnet` packages (2026-12-14). See [the acceptance log](https://github.com/ometere123/clearing-protocol/blob/3fd2a7746c87a9551add89d90ced9a67a18b8845/docs/archive/EXTERNAL_ACCEPTANCE.md) for the tarball rehearsal that was run before publication and what it does not prove.
