# Optional local surplus mandate profile

Identifier: `crossworld-surplus-mandates/1`. This is an optional local authority policy, not a new wire protocol. An implementation that does not implement it can receive and settle the signed offers using ordinary `gcp-federation/1`.

## Discovery and local authoring

A compatible Node authority with the shipment economy enabled advertises `federation.surplusMandates` in `GET /gcp/capabilities`: `profile`, `report: /mandates/report`, `action: /mandates/action`, `page: /mandates`, `batchField: batchLimit`, `targetField: importTarget`. Advertisement is not permission or trust. The local operator uses the existing mandate `create` action with the two optional fields **together**; the original fixed-lot action remains supported without them.

```json
{
  "action": "create",
  "id": "b6a39f68-8331-4ab7-96e1-750025e5cb26",
  "owner": "person-iron",
  "peer": "<trusted authority fingerprint>",
  "localTown": "iron",
  "remoteTown": "iron",
  "giveGood": "coal",
  "giveQuantity": 1,
  "wantGood": "tools",
  "wantQuantity": 1,
  "keep": 0,
  "maxLots": 2,
  "batchLimit": 3,
  "importTarget": 4
}
```

Replace the peer placeholder with a real mutually trusted fingerprint. Original owner control, exact-ID replay, business binding, goods, quantity and budget constraints still apply. `batchLimit` is an integer 1..12; both `batchLimit * giveQuantity` and `batchLimit * wantQuantity` must be <=12, and `keep + batchLimit * giveQuantity` <=24. `importTarget` is an integer between `wantQuantity` and 24. First opt-in upgrades the local save to schema 19. Existing mandates and purchases can coexist.

## Offer generation

At the existing local turn hook, if the mandate is active, the peer trusted, the owner business available, no pending private transfer exists, and the turn is newer than creation and its last offer, calculate:

```
exportLots = floor((physicalExportStock - keep) / giveQuantity)
importLots = floor(max(0, importTarget - physicalImportStock
                      - reservedImportStorage - localIncomingShipmentQuantity)
                   / wantQuantity)
count = min(batchLimit, exportLots, importLots)
```

If count is less than one, emit no offer and consume no authorization. Otherwise sign the normal federation/1 offer with each quantity multiplied by count. Reserve goods and storage through the existing private settlement path. Each emitted offer consumes one `maxLots` slot, even after cancellation. Persist the transfer and mandate journal together; `GET /mandates/report` adds `plannedBatches` for surplus mandates and the original readiness and remaining offer fields. Revocation stops future offers only.

The recipient sees immutable concrete signed quantities, not this policy. No new signature fields, message kinds, acceptance requirements, trust rules or matching endpoint. The original independent competition and relay clients work unchanged. A seller does not automatically solicit a remote buyer or change signed terms. A buyer may decline any lot or accept according to its own independent policy.

## Conformance cases

- Stock 9, keep 1, 2 units exported for 1 imported, batch limit 3 and import target 3 from zero: offer 6 for 3. Once imports reach the target, no offer. After consuming one import, offer at most 2 for 1 if stock permits.
- An incoming shipment covering the remaining target suppresses issuance. Insufficient export stock or a non-integral remainder cannot produce a partial lot.
- A changed batch limit on the same ID is rejected; an old pending offer remains unchanged through restart or revocation. Cancellation returns reserved goods and does not restore the budget. A duplicate clock receipt cannot create an additional offer.
- Reject a persisted schema-19 state with no surplus mandate or a journal whose concrete signed quantities do not match the authorized integral ratio and limit. Old schema 18 retains discovery behavior; no automatic opt-in.

These cases are exercised by `surplus_test.js`, `surplus_http_test.py` and the persistent walkthrough. The independent Haven engine accepts a concrete variable-size signed offer with no change to its code.
