# GCP demand competition profile (optional, v1)

Identifier `gcp-demand-competition/1`. This is an optional batch presentation extension to [gcp-demand/1](GCP-DEMAND-PROFILE.md). It uses the existing signed demand envelopes and existing signed federation/1 offers. It does not grant trust or authorization, impose a ranking algorithm on third-party simulations, or require a central marketplace.

## Discovery and request

A supporting seller adds the following object to `federation.demand` in `GET /gcp/capabilities`:

```json
{"competition":{"profile":"gcp-demand-competition/1","action":"respond-batch","maxRequests":4}}
```

Use the parent demand action URL (`/demand/action` in Crossworld). Submit JSON with action `respond-batch` and an array `messages` of one to four existing signed demand envelopes addressed to this seller. The HTTP body remains subject to the existing 8192-byte limit. The recipient verifies all signatures, trust, destinations and demand constraints before reserving anything. Within a batch `buyer:id` keys must be unique, even for byte-identical repeats. Any invalid input or conflicting previously fulfilled ID rejects the entire request (HTTP 400, no persisted mutation). A successful request returns HTTP 200 with `{ "ok":true, "results":[...] }`, one result per submitted envelope, in input order. Each row contains `request` (`buyer:id`), `ok:true`, and the existing single-response fields. Status `no-match` has no transfer; a newly created `offered` row includes `transfer` and the signed federation offer `message`. A replay returns the existing transfer and current seller status (`offered`, `committed`, or `cancelled`) without issuing a new offer; the existing signed offer or cancellation is retrievable through federation status. A losing request is not a binding rejection and can be presented again. No signed advisory format or settlement wire changes.

## Crossworld selection policy (not a portable economic rule)

Evaluate each existing explicitly authorized demand-only mandate in local creation order. Compute the feasible number of lots under the local stock/keep, import target and pending inventory, batch, budget, owner and local-turn constraints, additionally bounded by floor(request.maxImport / giveQuantity) and floor(request.maxExport / wantQuantity); require delivered quantity >= request.minImport. Choose the maximum positive lot count for that mandate; break ties by lexicographically smallest `buyer:id` key. Mark a chosen request used for the rest of the batch. Existing replay rows are not candidates. The original single-message `respond` operation is equivalent to a one-message batch with the `request` field removed. Existing policies opt into demand response, not a new authorization; no save format change.

## Conformance examples

- One eligible mandate, one-unit and three-unit requests at the same fixed ratio: three-unit request wins even when presented second; loser has `no-match` and no stock is reserved for it.
- Equal feasible lots choose the same request in either input order. A different simulation may have a different documented local preference policy.
- One valid and one tampered/untrusted request: both rejected as a batch with no new stock reservations. Duplicate request IDs rejected. Previously fulfilled ID with changed payload rejected.
- Replaying a successful batch does not duplicate reservations or budget use. Once cancelled or committed, the same fulfilled ID remains terminal. An unfulfilled request can become eligible in a later local turn.
- Existing independent buyer-side matching still controls acceptance. No signed request obliges its issuer to accept, and a seller's choice does not advance either clock.

The reference relay `gcp_demand_compete.py` uses explicitly selected authorities and capability discovery, collects at most four signed requests, and hands them to the supplier unmodified. It recovers previously authorized acceptances for the selected supplier before soliciting more demand. It validates response correspondence and delegates settlement to the existing buyer competition/relay path. It never signs or changes prices. Legacy clients can continue using `respond`; a seller that does not support the batch extension need not implement it. Relay coverage is not proof of global fairness or completeness; no automatic expiry, network discovery, or third independently implemented batch authority is claimed.
