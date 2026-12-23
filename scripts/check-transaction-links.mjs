// Asks Horizon for every Testnet transaction that the current documents link to, and checks that it exists.
//   node scripts/check-transaction-links.mjs
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
const files = execSync("git ls-files --cached --others --exclude-standard '*.md' ':!docs/archive'", { encoding: "utf8" }).trim().split("\n"); const where = new Map();
for (const f of files) for (const [, hash] of readFileSync(f, "utf8").matchAll(/testnet\/tx\/([0-9a-f]+)/g)) where.set(hash, f);
const todo = [...where]; const bad = []; let good = 0;
await Promise.all(Array.from({ length: 6 }, async () => { while (todo.length) { const [hash, file] = todo.pop(); let status = 0;
  for (let n = 0; n < 5; n++) { status = await fetch(`https://horizon-testnet.stellar.org/transactions/${hash}`).then((r) => r.status, () => 0); if (status === 200 || status === 404 || status === 400) break; await new Promise((r) => setTimeout(r, 1500 * (n + 1))); }
  if (status === 200) good++; else bad.push(`${file}: ${hash} (${status || "no answer"})`); } }));
console.log(`${good} of ${where.size} transactions found`); if (bad.length) { console.error(bad.join("\n")); process.exit(1); }
