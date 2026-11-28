# GCP demand profile (optional, v1)

Identifier: `gcp-demand/1`. Advisory, addressed, signed expressions of purchasing need. This profile does not change `gcp-federation/1`, settlement, local economic rules, or trust. A request is neither a promise to buy nor permission to spend someone else's resources. A compatible authority may implement only the sender or only the responder, and may decline all requests. No directory, coordinator, or common clock is required.

## Discovery and local permission

`GET /gcp/capabilities` advertises `federation.demand` with `profile: "gcp-demand/1"`, `action: "/demand/action"`, `advertiseAction: "advertise"`, `respondAction: "respond"`. This implementation advertises both operations when shipment contracts are enabled. Local purchase policy creation accepts `advertiseDemand: true` only with a stock target; local seller policy creation accepts `onDemand: true` only with surplus fields. Omission preserves old behavior. The first opt-in upgrades the local save to schema 20. Both need explicit controlled-owner approval; these local fields are not wire requirements for third parties. Either policy can be pinned to a peer/settlement or wildcarded to all explicitly trusted authorities and their settlements (both fields `"*"`). Trust is independent of demand and is never granted by a message.

## API and wire format

`POST /demand/action`, JSON:

```json
{"action":"advertise","seller":"<trusted seller fingerprint>"}
```

Returns `{"ok":true,"requests":[<signed envelopes>]}`. An empty list is normal. The buyer determines all fields, and emits only from active, opted-in policies with sufficient export stock and room below the current import target (including pending imports). Advertise is read-only; it does not consume authorization or reserve goods. It is an explicit relay-pulled snapshot, not a broadcast. The response contains one envelope per eligible local policy.

Envelope shape: exactly `payload` and `signature`, each canonical unpadded base64url. Sign the decoded payload's **exact bytes** using Ed25519 (no additional hashing); decode as UTF-8 JSON. The recipient verifies the sender public key from its local trust store, exact shape, protocol, kind, destination, and bounds before acting. Payload example (placeholders for fingerprints):

```json
{
  "protocol":"gcp-demand/1",
  "kind":"request",
  "terms":{
    "id":"0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
    "buyer":"<buyer fingerprint>",
    "seller":"<seller fingerprint>",
    "buyerTown":"iron",
    "sellerTown":"*",
    "importGood":"coal",
    "exportGood":"tools",
    "minImport":1,
    "maxImport":4,
    "maxExport":3
  }
}
```

Exact keys as above. ID and fingerprints: 64 lowercase hexadecimal characters; buyer and seller distinct. Town identifiers: 1–80 ASCII letters, digits, `_` or `-`; only `sellerTown` can be `*`. Goods: distinct `coal` and `tools`. Quantities: integers 1–12; `minImport <= maxImport`. The buyer's ID is opaque to the recipient and must identify one set of immutable terms; this implementation derives it by SHA-256 of the JSON array `[local mandate UUID, local state sequence, seller fingerprint]`. Owner identity and detailed history are not included. Quantity ceilings are for the **whole** proposed transaction, not per unit. `maxImport` is capped by remaining target and 12, `maxExport` by available stock above reserve and the policy's export ceiling. This uses the existing projected-stock and planning logic.

```json
{"action":"respond","message":{"payload":"...","signature":"..."}}
```

The seller evaluates only its explicitly opted-in policies. It checks buyer/settlement scope, goods and seller town. Under its own stock/target, retained reserves, batch size, budget, one outstanding private commitment and one offer per local turn constraints, it chooses the first eligible mandate in local creation order. From a maximum of `n` lots under its local policy, reduce to `min(n, floor(maxImport/giveQuantity), floor(maxExport/wantQuantity))`; reject if the resulting imported units are below `minImport`. It may emit a smaller lot, or no offer. The actual response is an ordinary signed federation/1 offer, addressed to the buyer, reserving only the seller's stock. A request never advances a clock. It consumes an offer budget slot only if an offer is emitted; a cancellation does not restore that slot.

A first successful response is the existing offer result `{ok:true,status:"offered",transfer:...,message:...}`. No match: `{ok:true,status:"no-match"}`. A previously fulfilled request ID (`buyer:id`) returns `{ok:true,status:<current seller transfer status>,transfer:...}` without a second reservation (fetch the existing signed offer from federation status). The journal binds the exact base64url payload digest to the request ID; a different payload with the same fulfilled ID is rejected. Invalid messages return HTTP 400; no match returns HTTP 200. A request that has not caused issuance can be retried. The client must continue with normal signed acceptance/commit/finish or cancel/unwind. Acceptance is evaluated against the buyer's **current** policy, independently of the advertisement.

## Optional batch presentation

Supporting sellers advertise `gcp-demand-competition/1` under `federation.demand.competition`. See [GCP-DEMAND-COMPETITION-PROFILE.md](GCP-DEMAND-COMPETITION-PROFILE.md) for batch semantics. The single-response API remains unchanged.

## Conformance and limitations

- No opt-in: no advertisement or demand-triggered offer. A normal local clock tick cannot emit an offer from an on-demand policy. Untrusted, tampered or misaddressed requests are rejected without changing state.
- With a seller limit of three lots of 1 coal for 1 tool, buyer max import four and max export three: offer three coal for three tools. After settlement buyer advertises deficit one and the next eligible local turn yields one for one. No clocks are synchronized. When the target or budget is exhausted, stop.
- Same fulfilled request after restart or cancellation: no second offer, even across a later local turn. Multiple independent trusted buyers share one wildcard seller budget. Revocation prevents new local advertisements/responses, but does not undo an existing signed obligation.
- A delayed, previously unfulfilled signed request may still generate an offer. There is no freshness/expiry protocol or revocation feed yet; current buyer policy can decline it. Losing/stale offers reserve stock until cancelled or settled. Do not treat the request as binding, a secure price quote or a live inventory feed.
- Relay input is explicit local endpoints, not automatic network discovery; the existing competition profile supports at most four simultaneous offers per pass. More offers can require operator narrowing/cancellation. No public endpoint authentication, global fairness, confidentiality guarantee, or trustless settlement.
- `demand_test.js` covers local semantics. `demand_http_test.py` independently verifies a Node request in Python, independently creates a Python-signed request, and settles that resulting offer against unchanged Haven through the existing protocol. Haven itself does **not** advertise demand; the second case is an explicit test of a third-party signer. No claim of a complete second autonomous implementation of this profile.
