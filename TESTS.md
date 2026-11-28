# Verification — v0.36.0, 28 November 2026

Recovered v0.35 ZIP and matched four separately attached result artifacts byte-for-byte. 63 inherited non-browser suites plus schema-21 compatibility passed before edits; 66 final non-browser suites plus compatibility passed. Parallel baseline and final runs hit an outer timeout; all unrecorded suites were rerun and every exit status is recorded once. No failing exit statuses remain. Browser behavior not tested.

Reproduce sequentially:

```sh
set -e
for test in test.js *_test.js; do node "$test"; done
for test in *_test.py; do case "$test" in *browser_test.py) continue;; esac; python "$test"; done
node verification/v28-expiry-compat.js
```

New suites: `carriage_schedule_test.js` (competing offers, opt-in, controlled residents, booking unit cap, replay, immediate/delayed wages, switch and pause, save validation, conservation); `carriage_schedule_http_test.py` (local household supply chain, two autonomous wage commitments survive pause and closure, exact restart and untouched independent peer); `carriage_schedule_federation_http_test.py` (two autonomous carriage wages, two independent Haven barter trades, two heating purchases, independent clocks). The recovered [verification summary](TEST-OUTPUT.txt) accompanies this import. Raw historical runner artifacts stayed in the source archive; see [Import provenance](IMPORT.md).
