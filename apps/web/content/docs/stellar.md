---
title: Stellar integration
group: Platform
order: 50
summary: How Clearing uses Stellar, and the addresses on Testnet.
---
Clearing uses Soroban (`soroban-sdk` 30) with Stellar Asset Contracts (SAC) for tokens. Authorization uses Soroban auth entries; the SDK builds preimages and the wallet signs. Testnet deployment:

| Item | Value |
|---|---|
| Contract `clearing` v2 | `CAVLOS45PYAXMLD4ACFPEQEF47QL5XL3E5BO2JVZZGLUXSMH4SKMGMMA` |
| CLRUSD SAC | `CDKZBYEH5Z6MYPUEORZC6WQIPYODL5HPNQL2TVBMLL4EYKHZYWXGPRBN` |
| Circle Testnet USDC SAC | `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA` |
| WASM sha256 | `1f2f963a3c34e402f5472d51ee837e75dae0762d7a7ae2289c7f5f7d08c6569b` |

The web app checks the deployed code hash against the pinned value before it asks a wallet to sign (`assertDeployedCodeIsPinned`). See [Deployment & evidence](/developers/deployment).
