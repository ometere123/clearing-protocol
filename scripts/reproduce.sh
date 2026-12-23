#!/usr/bin/env bash
# One command that checks Standard and Private mode from a fresh clone and settles a private round on Stellar Testnet.
# Needs Node 22+, pnpm 10 and rustup (it fetches Rust 1.97.0 and 1.100.1 by itself). No keys or accounts.
set -euo pipefail
cd "$(dirname "$0")/.."
command -v rustup >/dev/null || { echo "rustup is required: Standard and Private contracts use different Rust versions. See https://rustup.rs"; exit 1; }
LOGS=$(mktemp -d); declare -A PIDS; ORDER=()
check() { local name=$1; shift; ORDER+=("$name"); ("$@") > "$LOGS/${#ORDER[@]}.log" 2>&1 & PIDS[$name]=$!; }
echo "== Install"; pnpm install --frozen-lockfile
echo; echo "== Local checks, run together (logs in $LOGS)"
check "Commitments, encryption and clearing rule" pnpm test:privacy-core
check "Committed keys match the circuit, and the circuit refuses wrong plans" bash -c "pnpm circuit:check && pnpm circuit:test"
check "Private contracts and every attack (Rust 1.100.1)" bash -c "cd contracts && cargo test --workspace --locked"
check "Standard optimizer, brute-force oracle and contract (Rust 1.97.0)" cargo test --workspace --profile ci --locked
check "TypeScript packages, API and page logic" bash -c "bash scripts/build-solver-wasm.sh && cargo build --release --locked -p clearing-optimizer && pnpm -r --filter '!@clearing/circuits' --filter '!@clearing-stellar/privacy-core' --if-present test"
check "Type check, lint, documentation links" bash -c "pnpm typecheck && pnpm lint && pnpm docs:check"
fail=0; i=0
for name in "${ORDER[@]}"; do i=$((i+1)); if wait "${PIDS[$name]}"; then echo "PASS $name"; else echo "FAIL $name"; tail -40 "$LOGS/$i.log"; fail=1; fi; done
[ "$fail" = 0 ] || exit 1
echo; echo "== The deployed contracts are the recorded ones"; pnpm exec tsx scripts/check-deployed-contracts.mts
echo; echo "== Settle on Testnet and send every attack"; pnpm round --attacks
echo; echo "ALL PASSED. The transaction link is above, after SETTLED."
