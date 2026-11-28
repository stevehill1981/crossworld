# GCP federation/1 — experimental bilateral barter

This extension is independent of the existing local command API. It is deliberately a small, manually relayed protocol: it neither assumes a central coordinator nor requires an online connection between world servers. Both participants use ordinary local HTTP calls; an untrusted courier can carry the signed envelopes. Different applications can implement the contract without sharing code or state.

## Authority and trust

An authority is a single independently persisted world, identified by the lowercase hexadecimal SHA-256 digest of its Ed25519 public key in DER SubjectPublicKeyInfo format. Each authority pins explicitly trusted peer public keys. No central discovery (optional per-server capability manifests are described in [DISCOVERY.md](DISCOVERY.md)), account system, common currency, or global clock exists. Local identifiers are scoped by authority; `steam` and `electric` are scenario names, not globally unique identities.

Run `node federation_cli.js init steam steam.identity.json` (or `electric`) to generate an identity, and `node federation_cli.js trust steam.identity.json electric.identity.json.pub.pem` to pin another authority. Verify the fingerprint out of band before trusting a peer. Keep the private identity JSON private, and share only the `.pub.pem` file. Restart after changes to peer configuration. Do not run two processes or use two saves with the same identity. Do not open a federated save in an older Crossworld server. Do not restore an old snapshot and continue trading under the same key: that can invalidate previously signed commitments. A saved federation authority must be reopened with the same key, and cannot silently become a different world.

## Local HTTP API

- `GET /federation/status`: returns `{enabled:false}` on the legacy combined server, or `{enabled:true, protocol:"gcp-federation/1", authority, world, peers:[fingerprints], transfers:{...}}`. `transfers` is a durable journal, keyed by `sellerFingerprint:offerUUID`. It contains terms, local status and saved signed messages.
- `POST /federation/action`: accepts `application/json`; response is `{ok:true,status,transfer,message?}` or HTTP 400 `{ok:false,error}`. A signed message can be relayed as opaque JSON; it is not a URL. Calls are synchronous, and the new state is persisted before a successful response. Use an unchanged offer ID and terms when retrying creation. The server does not need to contact a peer.
- `GET /state` in the original Node engine returns schema version 4. Independent engines may expose different local snapshot schemas (Harbor uses `harbor/1`); this endpoint is not part of the portable barter contract. The optional `federation` object is an additive extension. No private key is in the public state. Existing combined saves are unchanged; splitting a live combined save is not supported.

Offer request example:

```json
{"action":"offer","id":"123e4567-e89b-42d3-a456-426614174000","peer":"<64-character trusted buyer fingerprint>","give":{"town":"iron","good":"coal","quantity":4},"want":{"town":"port","good":"tools","quantity":3}}
```

Both legs must have `town` (1–80 ASCII letters, digits, underscores or hyphens), `good` (`food`, `coal`, `tools`), and integer `quantity` (1–12). The origin and destination town names are local to the seller and buyer respectively; a leg is also the settlement where that side receives imported goods. Only exportable surplus above local demand is eligible. The buyer can reject an offer simply by not accepting it. No reserve is made on the buyer's world until acceptance.

## Envelope wire format

```json
{"payload":"<unpadded base64url encoded UTF-8 JSON bytes>","signature":"<unpadded base64url encoded 64-byte Ed25519 signature>"}
```

The signature covers the exact decoded payload bytes, without reserialization or prehashing. The payload JSON has exactly these fields:

```json
{"protocol":"gcp-federation/1","kind":"offer","terms":{"id":"123e4567-e89b-42d3-a456-426614174000","seller":"<seller fingerprint>","buyer":"<buyer fingerprint>","give":{"town":"iron","good":"coal","quantity":4},"want":{"town":"port","good":"tools","quantity":3}}}
```

`kind` is `offer`, `accept`, `commit` or `cancel`. The seller signs offer/commit/cancel; the buyer signs accept. All messages carry identical terms, including both recipient identities, and are rejected for an incorrect recipient or an untrusted signer. JSON field ordering is not part of the contract; implementations normalize the defined term fields for comparison. Unknown fields inside signed structures are rejected. Payload encoding must be canonical unpadded base64url, and HTTP bodies are limited to 8 KiB. IDs are lowercase UUIDv4. Receivers must check the signature, kind, peer, recipient, terms, local phase and resource availability before modifying state.

## State machine

| Local action | Input | Seller state | Buyer state | Resource effect |
|---|---|---|---|---|
| `offer` | ID, peer, give, want | offered | absent | reserve seller goods; return signed offer |
| `accept` | `message` (offer) | offered | accepted | reserve buyer goods; return signed acceptance |
| `commit` | `message` (accept) | committed | accepted | credit buyer goods locally; return signed commitment |
| `finish` | `message` (commit) | committed | finished | credit seller goods locally |
| `cancel` | `transfer` journal key | cancelled | absent/accepted | return seller reserve; sign cancellation; allowed only before commit |
| `unwind` | `message` (cancel) | cancelled | unwound | return buyer reserve if held; otherwise create cancellation tombstone |

On an accepted but uncommitted trade, the buyer must not reclaim its reserve without a signed cancellation. The seller's commit and cancel are mutually exclusive. If cancellation wins a race, the seller returns its recorded cancellation to a late acceptance. The buyer must relay it to `unwind`, not `finish`. If the seller has committed, it cannot cancel. A lost commitment is recoverable from the seller's journal and may be replayed. If the seller disappears after acceptance, buyer goods remain locked; this blocking behavior is deliberate, not a claim of atomic distributed consensus. A cancellation received before an offer creates a tombstone to reject a stale offer. All duplicate phase transitions are non-crediting; a retry can return current phase evidence rather than the original response.

Escrowed goods are removed from available local stock immediately. After seller commit and before buyer finish, the seller's contribution is logically in transit and the buyer's contribution has been credited at the seller. The buyer still retains the acceptance record; summing both servers' raw accepted/offered records and available stock in this intermediate phase would double-count the credited buyer goods. The protocol conserves commodities across completed or fully cancelled exchanges under honest durable authorities, independent of local production and consumption. It does not guarantee a simultaneous atomic view at both sites.

## Threat model and limitations

The protocol authenticates messages from pinned keys and prevents accidental duplicates, tampering and incorrect recipients in the tested implementation. It assumes mutually trusted, honest, non-forking authorities, uncompromised keys, a single writer per save and durable storage. It does not enforce honesty about stock or prevent a malicious operator signing contradictory messages, rolling back or cloning a save. This is not a blockchain or consensus mechanism. No transport encryption or public player authentication is implemented; the server is localhost-only. The local HTTP API is trusted-operator access, not a multi-user security boundary. Peer removal during an unfinished trade can block recovery; there is no key rotation/revocation workflow. The current persistence mechanism is temporary-file rename, not fsync-backed crash durability. Journal records are unbounded. The current relay is manual (browser copy/paste or Python), with no routing, discovery, deadlines or automatic escrow resolution.

## Independently implemented client

`gcp_client.py` implements the local HTTP transport using the Python standard library. `federation_test.py` uses it to relay opaque signed messages between two separately running servers, tests cancellation, replay, persistence, tampering and commodity conservation, and compares local development with a third isolated authority. This verifies client interoperability, not an independently implemented server or signature implementation. Future work should include independent implementations and cross-language signing fixtures.

## Cross-engine implementation (v0.6)

`harbor.py` implements the federation/1 wire contract independently in Python with the cryptography Ed25519 implementation, a different settlement model, and a separate journal and local state format. `harbor_test.py` exercises both seller/buyer directions with the unchanged Node server, including signature rejection, restart, cancellation, tombstones, idempotency and resource conservation. The original manual relay client works against both. Harbor is a second experimental implementation, not a comprehensive conformance certification. It rejects duplicate JSON keys and non-integer Python JSON numeric values (e.g. `1.0`); use ordinary integer literals for interoperability. The accepted protocol's trust, blocking, key lifecycle and single-writer limitations are unchanged.
