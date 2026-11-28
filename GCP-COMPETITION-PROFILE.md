# GCP purchase competition/1 — optional experimental profile

An extension to federation/1 and purchase-mandates/1. It does not define a new signed envelope or local authorization format. A buyer may advertise the optional capability under `federation` in `GET /gcp/capabilities`:

```json
{"purchaseCompetition":{"profile":"gcp-purchase-competition/1","action":"/federation/action","matchAction":"match-purchase-batch","maxOffers":4}}
```

The reference client supports `maxOffers` from 1 to 4. Requests are HTTP POST with `Content-Type: application/json`, to the advertised fixed federation action endpoint:

```json
{"action":"match-purchase-batch","messages":[{"payload":"<signed offer bytes, base64url>","signature":"<Ed25519 signature, base64url>"}]}
```

The batch has between 1 and maxOffers distinct transfer IDs; the reference HTTP server also enforces its existing 8192-byte body limit. The buyer validates all envelopes, exact signed terms, addressed recipient and pinned issuers before mutation. Duplicate IDs, conflicting known terms, malformed or untrusted offers reject the whole request, with no new acceptance. No local owner or terms override is accepted. Each candidate must satisfy the buyer's independently authorized local policy and resource constraints. Selection is the buyer's responsibility; the Node reference selection rule is described in COMPETITION.md. Other implementations need not use identical economic or citizen models. They must enforce the same single-offer consent and reservation semantics. A buyer may decline every candidate.

Success is HTTP 200 with `{"ok":true,"results":[...]}`. Results contain exactly one row per submitted transfer (reference order: request order). Each row is the purchase-mandates/1 acceptance or no-match response: `ok: true`, `transfer`, `status: accepted|no-match`, with the normal signed accept `message` only on accepted rows. A previously delegated pending acceptance returns the existing receipt; terminal or manually accepted transfers are not adopted. Nonselected offers do not mutate their buyer-side record. New acceptances, budget debit, local reservations and receipts are committed together before the response. Settlement still uses the original commit/finish or cancel/unwind exchange.

Replay is transfer-idempotent, not batch-idempotent: a repeated pending accepted transfer returns the same acceptance without duplicate debit; after settlement, a later invocation can select a previously losing candidate if its policy remains eligible. Clients should recover outstanding delegated acceptances before opening new commitments. The reference client makes a recovery-only pass when it sees pending acceptances for any selected seller, then returns. Otherwise it collects currently open offers addressed to the selected buyer, verifies distinct explicitly selected mutually trusted authorities and supported discovery metadata, and submits one batch. It refuses an oversized batch rather than silently choosing a subset. It relays only accepted rows using the existing independent relay. No signing, trust creation, policy editing or clock advancement by the relay. Concurrent cancellation remains governed by federation/1. A client is not a trusted clearinghouse; it can withhold or reorder offers, but cannot alter signed terms or create local authorization. Third-party implementations may omit this profile and continue ordinary single-offer matching.

Conformance examples: reject malformed or duplicate candidate without partial mutation; compare distinct eligible offers of different exchange ratios; ignore unauthorized terms; deterministic result when input order changes under the reference policy; preserve losing offers; replay pending acceptance after restart; settle without buyer clock advancement; later pass may consume a different authorized lot. The reference implementation is tested with three independent Node processes and a standard-library Python client. Harbor continues to exercise base federation and the earlier profile; there is no second independent implementation of this extension yet.

### Optional local reliability policy

[Crossworld purchase reliability/1](GCP-RELIABILITY-PROFILE.md) optionally adjusts competitive ranking using the citizen’s own terminal purchase history. It does not modify signed offers, match actions, settlement, or third-party requirements.
