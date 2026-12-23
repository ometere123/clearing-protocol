#!/usr/bin/env bash
# Builds every deployed contract with the Rust version it was deployed from and compares the WASM with the Testnet record.
#   scripts/check-contract-hashes.sh [standard|private|all]
# Needs stellar-cli 30.0.1. Standard uses Rust 1.97.0 (root); Private uses Rust 1.100.1 (contracts/).
set -euo pipefail
cd "$(dirname "$0")/.."; ROOT=$PWD; WHICH=${1:-all}; FAIL=0
export CARGO_TARGET_DIR="$ROOT/target"
stellar --version | grep -q '^stellar 30\.0\.1' || { echo "stellar-cli 30.0.1 is required"; exit 1; }
hash() { sha256sum "$1" | cut -d' ' -f1; }
want() { node -p "const d=require('./$1'); $2"; }
compare() { if [ "$2" = "$3" ]; then echo "MATCH $1 $2"; else echo "DIFFERENT $1: built $2, deployed $3"; FAIL=1; fi; }
if [ "$WHICH" != private ]; then
  rustc --version | grep -q '^rustc 1\.97\.0 ' || { echo "Standard needs Rust 1.97.0, got $(rustc --version)"; exit 1; }
  stellar contract build --package clearing
  built=$(hash target/wasm32v1-none/release/clearing.wasm)
  compare "clearing (Circle USDC)" "$built" "$(want deployments/testnet-usdc.json d.wasm_sha256)"
  compare "clearing (CLRUSD)" "$built" "$(want deployments/testnet.json d.wasm_sha256)"
  compare "clearing (website download)" "$(hash apps/web/public/contract/clearing.wasm)" "$built"
fi
if [ "$WHICH" != standard ]; then
  (cd contracts && { rustc --version | grep -q '^rustc 1\.100\.1 ' || { echo "Private needs Rust 1.100.1, got $(rustc --version)"; exit 1; }; } && stellar contract build)
  for pair in verifier:clearing_confidential_groth16_verifier inventory:clearing_confidential_round gate:clearing_confidential_proof_gate test_token:clearing_test_token; do
    compare "${pair%%:*}" "$(hash "target/wasm32v1-none/release/${pair##*:}.wasm")" "$(want deployments/private-round-testnet.json "d['${pair%%:*}'].wasm_sha256")"
  done
fi
exit $FAIL
