# Crossworld purchase reliability/1 — optional local commercial memory

An optional local policy for `gcp-purchase-competition/1`. The signed `gcp-federation/1` envelopes, buyer matching actions and response rows are unchanged. No seller, relay, marketplace or third-party simulation is obliged to implement this local strategy.

On eligible Node authorities, `GET /gcp/capabilities` advertises under `federation`:

```json
{"purchaseReliability":{"profile":"crossworld-purchase-reliability/1","report":"/purchases/report","action":"/purchases/action","premiumField":"reliabilityPremium","priorObservations":2}}
```

`POST /purchases/action`, action `create`, accepts optional integer `reliabilityPremium` in [1,12], in addition to all existing mandate fields. Missing field selects original price-only ranking. Null, zero, non-integers and out-of-range values are invalid. This field is immutable for a mandate UUID; replacement requires existing controlled-owner authorization/revocation rules. It composes with exact, fixed-target or adaptive terms. First creation with this field upgrades the local save schema to 17; existing saves and mandates are unchanged. `GET /purchases/report` includes `reliabilityPremium` and `supplierHistory: {finished, unwound}` for each opted-in entry. Counts are nonnegative integers computed from the same owner's delegated purchase records with the same seller fingerprint, across all their purchase mandates. Terminal status `finished` increments finished; terminal status `unwound` increments unwound. No other status counts. This is derived state, not relay-supplied state, and no separate counter is persisted.

For eligible candidates of the same owner's same trade direction in one validated batch, compare the rational score:

```
N = finished + unwound + 2
numerator = exportQuantity * N + importQuantity * reliabilityPremium * unwound
denominator = importQuantity * N
```

Without a premium, numerator and denominator are just exportQuantity and importQuantity. Compare by exact cross multiplication; on equality prefer the smaller actual export quantity then lexicographic transfer key as in competition/1. Existing direction selection, all-envelope verification, readiness, reservations, acceptance replay and settlement rules remain. No premium is paid, reserved or transmitted. Single-offer matching and price bounds are unchanged; the comparison is relative to the submitted batch only. Pending or terminal replays do not create additional evidence. A signed unwind remains a refund, not a new monetary charge.

Conformance examples: with offers 2 tools for 1 coal and 2 tools for 2 coal, premium 3 and no history, the former wins. If the former authority has one unwound acceptance and no finished purchases, its score becomes 1.5 versus 1, so the latter wins in either batch order. Once the former has four finished purchases as well, its score falls below 1 and it wins again. With the premium omitted, history does not change price-only ranking. Existing signed obligations survive policy changes. Neither authority needs a shared clock or external reputation data. See `reliability_test.js` and `reliability_http_test.py` for executable scenarios.
