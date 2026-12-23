// Every number shown in the video, with the file or transaction it comes from. Nothing here is invented.
export const FLAGSHIP = {
  // docs/EVIDENCE.md S17; evidence/testnet/varial-extension-e2e.json ("240 original / 210 discharged / 20 transferred / 30 remaining")
  obligations: [
    { from: "A", to: "B", amount: 100, discharged: 80 }, // evidence/testnet/flagship-usdc-receipt.json clearings: 800000000, remaining_after 200000000
    { from: "B", to: "C", amount: 80, discharged: 70 }, //  700000000, remaining_after 100000000
    { from: "C", to: "A", amount: 60, discharged: 60 }, //  600000000, remaining_after 0
  ],
  capA: 20, floorB: 10, floorC: 10, // flagship policies (docs/EVIDENCE.md S17)
  owed: 240, discharged: 210, cash: 20, open: 30, // receipt gross_discharge 2100000000, cash_moved 200000000
  cashArcs: [{ from: "A", to: "B", amount: 10 }, { from: "A", to: "C", amount: 10 }], // Horizon effects of the tx: two 10 USDC transfers from GBIE… (A)
  plainNettingCash: 40, // /demo with A's cap at 40: 240 discharged, 40 cash (recorded footage, public/footage/demo.mp4)
  tx: "bab30992ae4af68edec3a3af05cd08f0f5c1b7b843911e365dbd5576259a7ce5",
  ledger: 6249781,
  contract: "CBYTDWS4P7RJR73UTXCF23FZ5HESZIQ7HG655Z3RWJZ2ODQABTQGBTSW", // deployments/testnet-usdc.json
  batch: "aeccd6d99410f1dc9a11168dac45fcf8ad92187b3d8f6cba842e1450e8add033",
  certHash: "28cc669f1d0b66773b9f887a8f74838a9982494fcc26a8eb470f6109e38e118c",
  snapshotHash: "ef7e0df382647ae6401b20b04eb513f04b0d8857054c6c4d69e9e8aaba350a83",
};
export const RECOVERY = {
  // evidence/testnet/prod-final-edge-cases.json
  observedExpiredLedger: 6262279, // results.expired.current_ledger: the plan shows EXPIRED
  prepareAuth: "PLAN_EXPIRED", prepareAuthHttp: 410, // results.stale_attempts["old_prepare-auth"]
  execute: "CONFLICT", executeHttp: 409, // results.stale_attempts.old_execute
  replacementTx: "392654b7b71c83db383811e76f8eddd62747fb73782f87fc1751a959972433ff", // results.stale_attempts.new_tx
  replacementLedger: 6263734, // Horizon /transactions/392654b7…
};
export const BENCH = {
  // benchmarks/RESULTS.md, row multilateral_net (synthetic, seeded)
  instances: 718, clearingBetter: 307, tie: 411, baselineBetter: 0,
};
export const LINKS = { site: "clearing-web.vercel.app", repo: "github.com/ometere123/clearing-protocol" };
export const short = (h: string, n = 8) => `${h.slice(0, n)}…${h.slice(-4)}`;
