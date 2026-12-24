// Writes the Poseidon constants that contracts/debt-statement uses, from the library that the browser uses (6 inputs, so 7 cells).
// `--check` compares instead of writing. They are circomlib's published BN254 constants.
const { readFileSync, writeFileSync } = require("node:fs"); const { join } = require("node:path");
const root = join(__dirname, ".."); const lib = (file) => require(join(root, "packages/privacy-core/node_modules/poseidon-lite", file)); // the constants are not in its public exports
const { C, M } = lib("poseidon/unstringify").default(lib("constants/6").default);
const bytes = (list) => Buffer.from(list.map((x) => x.toString(16).padStart(64, "0")).join(""), "hex");
if (C.length !== 71 * 7 || M.length !== 7) throw new Error("unexpected Poseidon parameters");
for (const [name, want] of [["round_constants.bin", bytes(C)], ["mds.bin", bytes(M.flat())]]) {
  const path = join(root, "contracts/debt-statement/src", name);
  if (!process.argv.includes("--check")) writeFileSync(path, want);
  else if (!readFileSync(path).equals(want)) { console.error(`DIFFERENT ${name}`); process.exit(1); }
  console.log(`${process.argv.includes("--check") ? "MATCH" : "wrote"} ${name} (${want.length} bytes)`);
}
