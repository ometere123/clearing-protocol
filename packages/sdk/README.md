# @clearing-stellar/sdk

TypeScript SDK for Clearing: API client, local WASM solver, independent verifier, and strict invoice CSV parsing.

> **Experimental, Stellar Testnet only.** Not audited. Published under the `testnet` dist-tag.

Install the coordinated Testnet release:

```sh
npm install @clearing-stellar/sdk@testnet
```

`parseObligationCsv` accepts `ref,debtor,creditor,amount` columns and optional `weight`, `partial`, and `due` columns. Amounts are integer stroops. A due date must be an unambiguous UTC `YYYY-MM-DD` date; the returned `dueUnix` field is an optional `bigint` containing Unix seconds.

```ts
import { parseObligationCsv } from "@clearing-stellar/sdk";

const csv = "ref,debtor,creditor,amount,due\ninv-42,GDLFXPFVWHYCNI2O2VNOWKBK6MJN3Z4DGGAQFPQP67OOEYT2BHMNHGHV,GDHMC3BGQ2ZLFHBPOQ2XWI7BUOTOL4PXZYNLWQP43YB4DKOYDN5XEVUH,25000000,2027-03-31";
const { rows, errors } = parseObligationCsv(csv);
if (errors.length) throw new Error(errors.map((e) => `${e.line}: ${e.message}`).join("\n"));
console.log(rows[0]?.dueUnix); // 1806451200n
```

Docs: https://the-clearing-protocol.vercel.app/developers
