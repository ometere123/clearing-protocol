#!/usr/bin/env bash
# Builds every deployed contract with the Rust version it was deployed from and compares the WASM with the Testnet record.
#   scripts/check-contract-hashes.sh [standard|private|all]
# scripts/check-deployed-contracts.mts then compares that record with the contracts on Testnet.
# Needs stellar-cli 30.0.1. Standard uses Rust 1.97.0 (root); Private uses Rust 1.100.1 (contracts/).
set -euo pipefail
cd "$(dirname "$0")/.."; ROOT=$PWD; WHICH=${1:-all}; FAIL=0
export CARGO_TARGET_DIR="$ROOT/target"
stellar --version | grep -q '^stellar 30\.0\.1' || { echo "stellar-cli 30.0.1 is required"; exit 1; }
OUT=target/wasm32v1-none/release
hash() { sha256sum "$1" | cut -d' ' -f1; }
want() { node -p "const d=require('./$1'); $2"; }
# Both sides must be real SHA-256 values, so two missing answers can never count as a match.
compare() {
  local h='^[0-9a-f]{64}$'
  if [[ ! $2 =~ $h || ! $3 =~ $h ]]; then echo "NOT CHECKED $1: built '$2', recorded '$3'"; FAIL=1
  elif [ "$2" = "$3" ]; then echo "MATCH $1 $2"; else echo "DIFFERENT $1: built $2, recorded $3"; FAIL=1; fi
}
if [ "$WHICH" != private ]; then
  rustc --version | grep -q '^rustc 1\.97\.0 ' || { echo "Standard needs Rust 1.97.0, got $(rustc --version)"; exit 1; }
  rm -f "$OUT/clearing.wasm" # never compare a file from an earlier build
  stellar contract build --package clearing
  built=$(hash "$OUT/clearing.wasm")
  usdc=$(want deployments/testnet-usdc.json d.wasm_sha256); clrusd=$(want deployments/testnet.json d.wasm_sha256); site=$(hash apps/web/public/contract/clearing.wasm)
  compare "clearing (Circle USDC)" "$built" "$usdc"
  compare "clearing (CLRUSD)" "$built" "$clrusd"
  compare "clearing (website download)" "$site" "$built"
fi
if [ "$WHICH" != standard ]; then
  PAIRS="verifier:clearing_confidential_groth16_verifier inventory:clearing_confidential_round gate:clearing_confidential_proof_gate test_token:clearing_test_token statement:clearing_debt_statement"
  for pair in $PAIRS; do rm -f "$OUT/${pair##*:}.wasm"; done
  (cd contracts && { rustc --version | grep -q '^rustc 1\.100\.1 ' || { echo "Private needs Rust 1.100.1, got $(rustc --version)"; exit 1; }; } && stellar contract build)
  for pair in $PAIRS; do
    name=${pair%%:*}; built=$(hash "$OUT/${pair##*:}.wasm"); recorded=$(want deployments/private-round-testnet.json "d['$name'].wasm_sha256")
    compare "$name" "$built" "$recorded"
  done
fi
exit $FAIL
