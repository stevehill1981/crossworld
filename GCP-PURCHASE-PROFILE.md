# GCP purchase mandates/1 — optional matching profile (draft)

This is an experimental interoperability profile layered on existing `gcp-federation/1`, not a new signed message format. It standardizes transport of a signed offer to a local, independently authorized purchase policy. It does not standardize local inhabitants, roles, ownership, resources or the policy authoring UI. Implementations can opt out completely.

## Discovery

`GET /gcp/capabilities` returns the existing `gcp-capabilities/1` manifest. An eligible buyer advertises the following optional entry under `federation`:

```json
{"purchaseMandates":{"profile":"gcp-purchase-mandates/1","action":"/federation/action","matchAction":"match-purchase","report":"/purchases/report","page":"/purchases"}}
```

The `report` and `page` fields are optional local affordances; their content is not portable. The current transport uses the fixed federation/1 `/federation/status` and `/federation/action` paths. `action` and `matchAction` must have the values shown above. The v0.17 `harbor-purchase-mandates/1` profile remains supported by the independent client as a legacy alias with equivalent matching semantics. Unknown profiles are not assumed compatible. The buyer must support the base federation/1 contract, which still governs trust, signature validation, commit and cancel.

## Request and response

`POST /federation/action`, `Content-Type: application/json`:

```json
{"action":"match-purchase","message":{"payload":"<base64url signed federation offer bytes>","signature":"<base64url Ed25519 signature>"}}
```

Verify the exact envelope, signature, pinned issuer, recipient and terms before consulting the local policy. An untrusted or malformed offer is rejected with a non-success response; it must not reserve goods or use authorization. No authorization or unavailable terms/resources return HTTP 200 with `ok: true`, `status: no-match` and the transfer key; no state mutation is required or allowed for a valid non-match. An accepted match returns HTTP 200 with `ok: true`, `status: accepted`, `transfer: <seller fingerprint>:<transfer UUID>` and `message: <signed accept envelope>`. The local transfer status must expose the acceptance and an opaque truthy `purchaseMandate` marker for recovery by a matching client. The marker is local metadata, never part of the signed envelope. Policy debit, reservations and signed acceptance must be committed atomically before responding. No caller-supplied inventory or delegation overrides are permitted.

Replay of an existing delegated acceptance returns the same acceptance, without further stock or budget changes. A matching request for a manually accepted or terminal transfer returns no-match. A transfer ID with different signed terms is rejected. The buyer never needs to advance its own clock to accept or settle a message.

## Independent client behavior

The reference `gcp_match.py` uses only standard-library HTTP. For an explicitly supplied pair, check mutual trust and supported buyer profile. For each open seller offer addressed to the selected buyer, relay the signed offer to `match-purchase` if the buyer has no record. Relay a resulting delegated acceptance to the seller, then relay the seller's signed commit or cancellation to the buyer using `gcp_relay.py`. Existing pending delegated acceptances may be resumed. Do not create trust, sign for authorities, invent local mandates, automatically adopt manual acceptances, or mutate world clocks. An implementation can be used without this client, via manual relay or another implementation of the same behavior.

## Conformance scenarios

An implementation should pass: valid signed offer with no policy (no mutation); wrong terms (no mutation); invalid signature and untrusted issuer (reject); locally authorized exact match (single reservation, atomic receipt); replay (identical acceptance); conflicting transfer ID (reject); restart before settlement (recover); signed cancellation (release reservation per base protocol); exhausted or revoked policy (no new acceptance); manual transfer (not adopted); independent clocks. Local policy may impose additional inventory constraints and approval requirements. The provided Node private-purchase and Python Harbor tests exercise these scenarios through HTTP and the same matching client. A third independently authored simulation has not yet been implemented or tested.

An optional competitive batch extension is described in [GCP-COMPETITION-PROFILE.md](GCP-COMPETITION-PROFILE.md). Single-offer implementations need not implement it.

**Reference v0.20 extension:** Local Node owners may optionally authorize stock targets and bounded flexible terms rather than exact terms; see [GCP-NEEDS-PROFILE.md](GCP-NEEDS-PROFILE.md). This does not change the matching protocol or existing exact mandates.

**Reference v0.21 extension:** A forge owner may optionally delegate a consumption-based stock forecast, with a finite horizon and ceiling; see [GCP-PLANNING-PROFILE.md](GCP-PLANNING-PROFILE.md). Matching and settlement clients need no changes.

### Optional local reliability policy

[Crossworld purchase reliability/1](GCP-RELIABILITY-PROFILE.md) optionally adjusts competitive ranking using the citizen’s own terminal purchase history. It does not modify signed offers, match actions, settlement, or third-party requirements.
