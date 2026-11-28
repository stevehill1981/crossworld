# Optional local capability: crossworld-household-retail/1

This is a local Crossworld capability, not an extension to the signed federation/1 wire protocol. Independently operated games may ignore it entirely. Existing GCP relays and Haven are unchanged.

Discover via `GET /gcp/capabilities` (see `gcp_discover.py`), under `local.householdBudget.privateHeat.retail`. Read `GET /market/report` for account `retail` policies and offers with `retail: true`. Commands use existing `POST /command` idempotency and controlled-citizen rules:

```json
{"id":"retail-example-1","actor":"market","type":"set-retail","citizen":"person-ash","enabled":true,"unitPrice":1,"maxQuantity":2,"keep":2}
```

All numeric terms are safe integers: `unitPrice` 1–3, `maxQuantity` 1–12, `keep` 0–24. Requires peer market and a controlled mine owner, no manual listing. Same terms with `enabled:false` pause the policy; `market/cancel` also pauses it. No command grants automatic production or transfers personal funds. Updating or pausing clears the outstanding retail listing. Manual `market/list` rejects while enabled. A generated listing is local only, household-enabled and marked `retail:true`; `market/buy` rejects it and autonomous wholesale selection excludes it. The existing household purchase path is the only consumer of this offer.

Per local week, after business production, generate the lesser of opted-in same-town housed non-owner households with an acceptable price, the quantity cap, and actual coal stock above the maximum of the retained stock and current seller/purchaser federation export floors. Clamp to zero. Withdraw an unusable listing; retain the ID if the same quantity is already listed. At read and settlement time recheck current stock and floor. The policy is stored on the business account as `retail: {profile,enabled,unitPrice,maxQuantity,keep}`; a generated listing adds `retail:true` to the existing coal listing shape. Save validation rejects inconsistent policy/listing states. No change to existing schema numbers or signature canonicalization. Back up before upgrading; older executables do not know the new policy and should not operate on opted-in saves.

Other engines may model retail differently; no mandatory price, currency, clock or authority is introduced.
