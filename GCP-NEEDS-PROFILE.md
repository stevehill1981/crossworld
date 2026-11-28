# Crossworld purchase needs/1 — optional local policy

This local implementation profile extends the reference Node purchase-mandates/1 buyer policy. It does not alter signed federation/1 envelopes, matching request/response shapes, competition/1 or the independent relay. Third parties may implement any internal policy consistent with their own authorization model, and need not implement this profile to participate in ordinary GCP commerce.

Discovery, under `federation` in `GET /gcp/capabilities` on an eligible Node authority:

```json
{"purchaseNeeds":{"profile":"crossworld-purchase-needs/1","report":"/purchases/report","action":"/purchases/action","page":"/purchases","targetField":"targetStock"}}
```

A local owner creates a mandate using the existing POST `/purchases/action` create fields (see GCP-PURCHASE-PROFILE.md and PRIVATE-PURCHASES.md), optionally adding integer `targetStock`. No target field means exact legacy terms. When present:

- `giveQuantity` is the maximum export quantity per acceptance; `wantQuantity` is the minimum import quantity. Both are integer 1–12.
- `targetStock` is an integer between `wantQuantity` and 24 inclusive. `keep + giveQuantity` must not exceed 24.
- Actual signed export quantity must be between 1 and `giveQuantity`; actual import quantity must be between `wantQuantity` and min(12, `targetStock`). All identity, direction, settlement and trust checks still apply.
- At matching, projected import stock plus the actual signed import quantity must be at most `targetStock` and 24. Actual export stock must cover `keep` plus the actual signed export quantity. Pending federation commitment and finite acceptance-count checks apply. A declined match does not debit a budget or reserve stock. A pending replay returns its original signed receipt regardless of later policy changes; terminal transfers cannot be accepted again.
- A targeted record returned by GET `/purchases/report` includes `projectedImportStock` and `importDeficit` (null if business closed). `readiness` describes whether some minimum-size lot could fit; an actual offer can still fail its price, size or signed identity checks. A target creates no purchase on its own.

Matching clients still submit ordinary signed offers with `match-purchase` or `match-purchase-batch`. The target and quantities are local policy, never included in a signed message. The existing competition client therefore works unchanged. Do not treat discovery or a projected deficit as consent to a specific transaction. No reservation/settlement changes; no shared clock, keys, database or central marketplace. Owner authorization remains a local action, not a relay operation.

Conformance for the reference local policy: absent target retains exact matching; invalid target rejects authorization; different terms under the same UUID reject; out-of-bounds signed offers decline without mutation; an incoming shipment reduces the available deficit; a full stock target declines a subsequent offer; production opens new deficit; variable signed terms are ranked by actual cost; replay and cancellation retain budget semantics; revoked/closed mandates stop new commitments; older saves load unchanged, targeted saves require schema 15. See needs_test.js and needs_http_test.py.
