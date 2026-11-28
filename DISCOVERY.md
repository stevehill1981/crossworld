# GCP capability discovery/1

Experimental, optional, read-only extension introduced in Crossworld v0.7. No central discovery service, mandatory world engine, shared currency, or shared local command vocabulary.

A client obtains a base URL from its operator (or another mechanism outside this profile), then requests `GET /gcp/capabilities`. A supporting server responds with HTTP 200 and a JSON object. A 404 means discovery is not supported; the client must not assume any local profile. A manifest describes a server, not a grant of authority or an authentication credential.

## Manifest fields

| Field | Meaning |
|---|---|
| `profile` | `gcp-capabilities/1` |
| `implementation` | implementation identifier, informational |
| `authority` | federation public key fingerprint, or null in non-federated mode |
| `worlds` | list of `{id,settlements:[{id,name}]}`. IDs are local to this server or authority; display names are informational |
| `local` | `{profile,state,command,roles}`; optional `economy` and `fiscal` URLs. Local profile names identify engine-specific semantics, not a portable state model |
| `local.roles` | list of `{id,page,commands}`; page is a UI path, commands are names, not schemas or permissions |
| `federation` | null if disabled, or `{profile,status,action,page,goods,maxQuantity}`; supported barter profile, endpoints, commodity identifiers and maximum quantity per leg |

Endpoint/page strings in this profile are root-relative paths on the selected server. Clients should only invoke known protocol versions with understood semantics, and must not infer permissions or auto-trust a server based on its manifest. Unknown fields may be ignored. The manifest is unsigned; verify public keys separately using the federation trust procedure. It neither establishes authenticity nor implies that a world is currently willing to trade. No automatic linking, trust, dispatch, or remote scanning is provided.

Node's combined world reports `authority:null` and `federation:null`, lists both worlds, and advertises its local merchant commands. Its independent authority mode advertises federation and omits the unavailable legacy merchant commands. Harbor reports one world with a different local profile (`harbor-local/1`) and its own resident and cooperative roles. `crossworld-local/4` and `harbor-local/1` remain engine-specific; their local command field semantics are documented in GCP.md and HARBOR.md respectively.

## Inspect two running servers

```sh
python gcp_discover.py http://127.0.0.1:8081 http://127.0.0.1:8083
```

The standard-library inspector reads only the capability endpoint and shows roles, settlement IDs and federation availability. It imports no simulation implementation, does not follow advertised action paths, and never performs transactions. It returns a nonzero exit status for failed or unsupported discovery. It is a minimal example, not a general-purpose manifest validator or browser.

## Compatibility and future work

This is a static capability catalog, not a negotiable action schema. It advertises supported commands, not current per-player authorization, prerequisites, availability or prices. There is no discovery of unknown peers, version negotiation, signed catalog, pagination, capability-based access control, or portable resident protocol. Federation/1 envelopes and trust pinning are unchanged. Both authority implementations are independently tested over HTTP, including the absence of federation in combined mode.

In v0.8 Node also advertises `local.fiscal` and Treasury commands. The local profile is `crossworld-local/4` in legacy mode and `crossworld-local/5` after circular-economy activation. Harbor remains unchanged. Clients should re-read discovery after a profile-changing operation. See FISCAL.md.

In v0.9, Node also advertises `local.labour` and the Labour Office role. Only labour-enabled authorities advertise `crossworld-local/6`; legacy and circular-only profiles are unchanged. See [LABOUR.md](LABOUR.md).

In v0.10, Node also advertises `local.employment` and the Workshop Exchange role. Only employment-enabled authorities advertise `crossworld-local/7`; all earlier profiles and Harbor remain unchanged. See [EMPLOYMENT.md](EMPLOYMENT.md).

In v0.11, Node advertises `local.business` and the Business ledger role. Only business-enabled authorities advertise `crossworld-local/8`. Existing discovery profiles and Harbor remain unchanged. See [BUSINESS.md](BUSINESS.md).

In v0.12, Node advertises `local.market: "/market/report"` and the Local market role. Enabled authorities advertise `crossworld-local/9`; other authorities retain their existing profile. Harbor does not need to implement this role. See [MARKET.md](MARKET.md).

### Shipment contracts (v0.14)

Node manifests advertise `local.shipments: "/shipments/report"` and the `shipments` role. Active `crossworld-local/11` worlds support the delayed contract semantics in [SHIPMENTS.md](SHIPMENTS.md); other local profiles remain unchanged. An endpoint or advertised role is not a claim that its optional profile is currently enabled. Harbor does not need to implement local shipping.

### Private border and trade mandates (v0.15–0.16)

A separate Node authority with shipment contracts advertises `federation.privateInventory` and `federation.tradeMandates` as optional local extensions. Private inventory reservation changes the local profile to `crossworld-local/12` unless the save already has a mandate ledger; the first explicit mandate authorization changes it to `crossworld-local/13`. Neither extension is required for a federation peer. Discovering these fields does not grant access or imply a currently authorized mandate. Harbor advertises neither extension and continues to understand the same signed federation/1 messages. See [PRIVATE-BORDER.md](PRIVATE-BORDER.md) and [MANDATES.md](MANDATES.md).


Optional Haven extension (v0.17): `federation.purchaseMandates` advertises profile `harbor-purchase-mandates/1`, report and page paths, the action endpoint and `matchAction: match-purchase`. The extension advertises capability, not a standing authorization or trusted identity. See [PURCHASES.md](PURCHASES.md).
