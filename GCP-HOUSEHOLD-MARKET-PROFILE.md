# Optional local household private heat profile

`crossworld-household-private-heat/1` is an optional local capability. It is not a requirement for independent games implementing `gcp-federation/1`. Signed federation messages and the independent Python engine are unchanged.

Discover using `GET /gcp/capabilities`, `local.householdBudget.privateHeat`:

```json
{"profile":"crossworld-household-private-heat/1","field":"privateHeat","sellerField":"households","scope":"same-town","tieBreak":"private"}
```

Buyer: existing controlled-citizen command with optional boolean `privateHeat` (omission or false means municipal-only, including when updating an existing budget). All base terms remain required. Seller: existing controlled-business `market/list` command with optional boolean `households`; true is valid only for coal. Omission or false means business customers only; legacy listings lack this field. A new listing replaces the old authorization. Example requests to `POST /command`:

```json
{"id":"ada-budget-2","actor":"citizen","type":"set-household-budget","citizen":"person-iron","enabled":true,"savingsGoal":0,"maxHeatPrice":3,"privateHeat":true}
```

```json
{"id":"ellen-list-2","actor":"market","type":"list","citizen":"person-ash","good":"coal","quantity":2,"unitPrice":1,"households":true}
```

The market must be enabled and the seller must own the listed inventory. The buyer and seller must be in the same town (seller's business location). The buyer need not own a business. The weekly simulation chooses and settles the transaction; no separate purchase API, shared currency or remote authorization exists. Existing local receipt conventions apply.

`GET /market/report` exposes `households:true` on eligible listings; `/household/report` exposes the optional buyer flag and last decision. A successful private heating decision adds `seller` (citizen ID) and `listing` (listing ID) to the usual decision record. A private quote exceeding the cap adds `quoteSeller` and may have `price` greater than 3 (up to the peer market price ceiling of 99); no purchase occurs. `citizen.household-budget` remains the consumption journal. The new `market.household-filled` event records `citizen`, `owner`, `town`, `good`, `quantity`, `unitPrice`, `amount`, `listing`. Both describe the same transaction; consumers must not count them as two purchases. Read-only polling has no effects. Existing saves without the optional fields remain compatible; downgrade with active policies is unsupported.

Selection is local policy, not a normative federation behavior. An implementation may use different rules or omit this capability entirely. Municipal demand planning and existing signed obligations retain their original meaning. See [HOUSEHOLD-MARKET.md](HOUSEHOLD-MARKET.md) for decisions and limitations.
