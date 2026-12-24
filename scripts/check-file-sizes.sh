#!/usr/bin/env bash
# Fails if a tracked file is over 5 MB, so that recordings do not come back. To allow one, add it here with a reason.
set -euo pipefail
cd "$(dirname "$0")/.."
allowed=(
  circuits/artifacts/proving_key.zkey       # the site and the tests make proofs with it
  docs/submission/media/clearing-demo.mp4   # the film that the README links to
)
bad=0; total=0
while IFS= read -r -d '' f; do
  size=$(wc -c < "$f"); total=$((total + size))
  [ "$size" -le 5000000 ] && continue
  for a in "${allowed[@]}"; do [ "$f" = "$a" ] && continue 2; done
  echo "too large: $f ($((size / 1000000)) MB)"; bad=1
done < <(git ls-files -z)
echo "tracked files: $((total / 1000000)) MB"
exit $bad
