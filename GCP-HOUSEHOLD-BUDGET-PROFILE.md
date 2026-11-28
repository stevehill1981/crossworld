# Optional local household budget profile — crossworld-household-budget/1

This is a **local capability**, not a new signed federation wire protocol. Independent games can implement their own household model or none. The signed `gcp-federation/1` messages, portable matcher and Python Haven remain unchanged. The local API is usable by an independently authored HTTP client.

## Discover and inspect

`GET /gcp/capabilities`: under `local.householdBudget`, this implementation advertises:

```json
{"profile":"crossworld-household-budget/1","report":"/household/report","actor":"citizen","command":"set-household-budget","savingsGoalRange":[0,1000],"maxHeatPriceRange":[1,3]}
```

`GET /household/report` returns `profile`, `seq` (same snapshot sequence as `/state`), `citizens` (citizen ID, town ID, cash, housed boolean, and budget object or null), and `towns` (town ID and `plannedHeatingCoal`, an integer per local week). Polling is read-only; it never advances the clock, changes permissions or executes purchases.

## Authorize

`POST /command` with `Content-Type: application/json`, using the local command receipt conventions:

```json
{"id":"ellen-budget-1","actor":"citizen","type":"set-household-budget","citizen":"person-ash","enabled":true,"savingsGoal":5,"maxHeatPrice":3}
```

A controlled citizen is required. `enabled` is a JSON boolean; `savingsGoal` is an integer 0–1000; `maxHeatPrice` is an integer 1–3. All three fields are required, including on pause. An accepted command updates only the policy, not money, stock, or past statistics. Reusing the same command ID returns the original receipt according to the existing local idempotency contract. A rejected command changes no policy. Existing local commands still allow control and release; the budget remains authorized until paused. The local server is a trusted, loopback-only prototype, not multi-user authentication.

## State and persistence

An opted-in or paused citizen has `householdBudget` with `profile`, `enabled`, `savingsGoal`, `maxHeatPrice`, `heatedWeeks`, `spent`, and `last` (null until the first enabled decision). The last decision contains `town`, `world`, `week` (local), `turn` (authority), `price`, `protectedCash`, `cashAfter` and `outcome`. Outcomes are `heated`, `not-housed`, `hungry`, `no-surplus`, `price-limit`, `savings-reserve`. The chronicle event `citizen.household-budget` adds actual `spent` and `coal` (0 or 1). A pause preserves statistics and the historical last decision.

The extension is independently versioned on each citizen; it does not increment the existing numbered local save schema, which describes the underlying economy/federation layer. Missing fields mean no authorization and have no effect on legacy saves. The current loader validates extension fields and rejects malformed budgets. There is no promise that old engines execute the extension; downgrades with active policies are not supported. No old events are fabricated.

A local planned heating unit affects the seller's existing municipal surplus check before a new signed offer. It never modifies the message format or cancels accepted commitments. A foreign peer need not know why a new offer was refused. It has no access to the local policy through the signed federation wire. No shared clock, service, registry or central reputation is introduced.
