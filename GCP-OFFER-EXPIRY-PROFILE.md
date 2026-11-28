# Optional local policy: crossworld-offer-expiry/1

This is an optional authority-local Crossworld profile, not a modification of the universal GCP federation/1 wire contract. Other authorities may implement expiry differently or not at all. No peer needs to implement this profile to process the ordinary signed cancellation.

## Discovery

`GET /gcp/capabilities` on a federated Node world with shipment contracts enabled includes the following under `federation.offerExpiry`:

```json
{"profile":"crossworld-offer-expiry/1","report":"/mandates/report","action":"/mandates/action","lifetimeField":"offerLifetime","clock":"seller-local-turn","minTurns":1,"maxTurns":12}
```

The local snapshot capability becomes `crossworld-local/21` only after opt-in. A local UI can include `offerLifetime` in the existing `POST /mandates/action` create request. It must be an integer in [1,12] if present; omit for no expiry. This is explicit seller permission, subject to all existing business ownership, peer trust and mandate validation. A retry using the original mandate ID must include the original lifetime, if any. The new policy requires no other fields beyond those already required for the chosen mandate type. No existing mandate is edited in place.

`GET /mandates/report` adds `deadline` (seller-local turn) and `status` (federation record state) to each offer in time-limited mandates. The saved offer record itself retains its original turn and transfer reference. The deadline is derived, not received from the relay. `mandate.expired` local events include `id`, `transfer` and `deadline`. The existing `federation.cancelled` event records the corresponding signed state transition. The local journal is not a signed remote deadline guarantee.

## Settlement and conformance

1. An offer issued at turn T with lifetime L remains available until the seller's advancing command reaches T+L. At that command, the ordinary local simulation runs first, then the authority issues the original signed `cancel` if the transfer is still `offered`, before processing new recurring offers.
2. Cancellation refunds the seller's reserved goods exactly once. No acceptance or commit is fabricated; the original signed envelope remains available via `/federation/status`.
3. A late valid `accept` relayed to `commit` receives the original signed cancellation. The buyer runs `unwind` against it, restoring its escrow if present or recording a tombstone if not. Repeated cancellation delivery is idempotent. A buyer MUST NOT infer refund permission from its own time or from an unsigned deadline.
4. A seller-side `committed` transfer is unaffected; a delayed `finish` remains valid. Existing manual cancellation semantics and signature/trust checks remain unchanged.
5. Expired offers use their original budget slot; request replay returns the original transfer and its status. Existing mandates without opt-in never expire automatically. No new network discovery or required relay service.

Executable examples: `node expiry_test.js`, `python expiry_http_test.py`, and `python expiry_walkthrough.py`. Independent Node–Python settlement is covered with the original Python Haven code, which does not need to interpret this profile.
