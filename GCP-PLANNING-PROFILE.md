# Crossworld purchase planning/1 — optional local forecast policy

This is an optional local policy extension of [crossworld-purchase-needs/1](GCP-NEEDS-PROFILE.md). It does not extend the signed GCP envelope or require a matching client, seller or third-party engine to understand Crossworld's economic model. It adds no central directory, service, shared clock or delegation override.

Discovery under `federation` in `GET /gcp/capabilities` on an eligible Node authority:

```json
{"purchasePlanning":{"profile":"crossworld-purchase-planning/1","report":"/purchases/report","action":"/purchases/action","horizonField":"planningTurns","capField":"targetStock","windowTurns":4}}
```

In addition to the existing locally authorized targeted-mandate creation fields, POST `/purchases/action` accepts optional integer `planningTurns` from 1 through 4. It requires a `targetStock` cap, import good `coal`, a controlled forge owner, and all other targeted-policy checks. Missing horizon means unchanged fixed-target policy. Changing the horizon under an existing mandate UUID is rejected. The first adaptive creation upgrades local schema to 16; no pre-existing policy is upgraded or enabled automatically. The local capability profile becomes `crossworld-local/16`.

## Reference algorithm and reporting

The authority counts successful forge coal-consumption events for that business in authority turns `turn-3` through `turn`, after the most recent opening, closure or specialization event. Only actual `business.batch` events consuming one coal count (owner and employee production alike). Four is the fixed sample denominator. The current effective stock target is:

```
min(targetStock, max(wantQuantity, ceil(observedCoal * planningTurns / 4)))
```

`targetStock` is the owner-authorized ceiling and `wantQuantity` the minimum import lot/floor. Every adaptive report entry includes `effectiveTargetStock`, `observedCoal`, and `windowTurns` (4), alongside the existing `projectedImportStock`, `importDeficit`, `readiness` and authorization fields. If the business is unavailable or is no longer a forge, effective target and deficit are null and the policy cannot accept new offers. No report constitutes authority to accept a specific offer.

For both single and batch matching, the signed lot must fit the effective target minus projected stock, as well as all existing identity, price, reserve, capacity and budget constraints. Current forecast is checked only for new acceptance. Replay of a pending delegated acceptance remains identical even if its forecast later declines; delivery/cancellation follow the original protocol and reservation rules. Terminal historical transfer validation uses immutable signed terms and authorized cap, not a retrospective forecast. No stock is discarded when the forecast falls.

The relay still sends ordinary signed offers to `match-purchase` or `match-purchase-batch` and settles via unchanged federation/1. A third-party authority may implement different local demand strategies or no autonomous policy at all. Tests: `planning_test.js` (including a schema-15 fixture produced by the recovered v0.20 source) and `planning_http_test.py` (three independent authorities, real production and idleness, unmodified competitive relay).
