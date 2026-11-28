#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
count=0
for test in test.js *_test.js; do
  echo "=== $test ==="
  node "$test"
  count=$((count+1))
done
for test in *_test.py; do
  case "$test" in *browser_test.py) continue;; esac
  echo "=== $test ==="
  python "$test"
  count=$((count+1))
done
node verification/v28-expiry-compat.js
printf 'Passed %s non-browser suites plus schema-21 compatibility\n' "$count"
