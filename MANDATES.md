# Trade mandates — v0.16.0

An inhabitant's private workshop can be given a bounded standing authorization to offer its own goods to one explicitly trusted independent authority. It does not need a human to construct each offer. A peer remains free to decline, ignore or accept each offer. A mandate is local policy, not a bilateral treaty, a recurring obligation on the buyer, or a change to GCP federation/1.

## Play the sixteenth interface

Run `python harbor_demo.py` (install `harbor-requirements.txt` first if needed). Steam is at `http://127.0.0.1:8081`, Haven at `http://127.0.0.1:8083`. The following setup is reproduced from a fresh Steam authority in `mandates_http_test.py`. Use the Council, Railway, Citizen, Treasury and other existing pages, or use the documented `GCP.command` client for a quicker setup. Keep a backup of the save before authorizing a mandate.

1. Take control of Ada (`person-iron`) in Ironbridge. Set her job to coal. Build a food railway from Ironbridge to Millford and advance four local turns. Open Ada's workshop and set her job to rest. Enable circular and labour economies. Take control of Thomas (`person-mill`) and travel to Ironbridge. Enable employment, business, market, freight and shipments in that order.
2. In Business ledger, fund Ada's workshop with 4 cash, buy 2 coal, choose workshop work and advance twice. The workshop now has 4 tools.
3. Open `/mandates`. Select Ada and Haven's trusted authority. Export 2 tools, import 1 coal, remote settlement `haven`, maximum 2 offers, keep 0 tools. Authorize. The first authorization upgrades the save to schema 13; old engines cannot read it. A retry with the exact same UUID and terms returns the existing mandate, including any later revocation. Changing terms requires a fresh UUID.
4. Release Ada in Citizen. Advance Steam's local clock once. Open Mandates and refresh: the first offer is now recorded. No network connection was made by Steam. In Private border exchange, select that transfer and recover its signed offer. Paste it into Haven's Border exchange and explicitly accept. Haven's own clock need not advance.
5. Either relay the acceptance to Steam, commit there, and relay the commitment to Haven, or run the optional standard-library point-to-point relay below. Steam receives coal into Ada's private stock; Haven receives the tools in its communal stock.
6. Advance Steam again after the first local settlement. The second offer can be generated if its stock is available. Repeat Haven's explicit acceptance and relay. The mandate is now exhausted, including if an offered lot is cancelled instead of settled. Further local turns cannot generate more offers under that mandate. Each world remains playable separately.
7. To stop a mandate, take control of the owner, select it in Mandates and revoke. This stops future offers only. Existing signed exchanges still follow federation/1 commit/cancel rules. The owner can cancel an uncommitted offer at Private border exchange; relay the signed cancellation to the buyer to release its reservation.

## Independent relay client

`gcp_relay.py` uses only the existing standard-library HTTP client and the federation/1 status/action endpoints. It is not a service. Invoke it with two explicit endpoints and the full transfer key from the journal:

```sh
python gcp_relay.py http://127.0.0.1:8081 http://127.0.0.1:8083 'SELLER_FINGERPRINT:TRANSFER_UUID'
```

Replace the quoted value with the actual key. The first URL must be the seller and the second the buyer. The client checks that the reported authorities are mutually pinned and that the selected record belongs to this pair. It never creates an offer or accepts on behalf of the buyer. If the buyer has not explicitly accepted, it returns `waiting for explicit buyer acceptance` without writing anything. If the buyer has accepted, the explicit relay invocation submits the acceptance to the seller and delivers the signed commitment to the buyer. If the seller has cancelled, it relays that signed cancellation instead. Already committed, finished or cancelled exchanges can be replayed through the same command. The authorities verify signatures, recipient identity, terms and valid phase transitions themselves. The client stores no keys, never modifies save files, does not discover network destinations and never advances either clock.

## Local API and persistence

On a separately federated Node authority with shipment contracts enabled, the capability manifest includes:

```json
{"profile":"crossworld-trade-mandates/1","report":"/mandates/report","action":"/mandates/action","page":"/mandates"}
```

This is `federation.tradeMandates`, an optional local extension. A world with this feature available need not have any active mandates. The unchanged Python authority advertises no such extension. After the first successful authorization, Node advertises `local.profile: crossworld-local/13`.

`POST /mandates/action`, with `Content-Type: application/json`, accepts a `create` request like:

```json
{
  "action":"create",
  "id":"a5bf204d-64fe-4a3b-8219-e47020c96f00",
  "owner":"person-iron",
  "peer":"<64 lowercase hex digits: trusted peer fingerprint>",
  "localTown":"iron",
  "remoteTown":"haven",
  "giveGood":"tools",
  "giveQuantity":2,
  "wantGood":"coal",
  "wantQuantity":1,
  "maxLots":2,
  "keep":0
}
```

Use a fresh UUIDv4 for a new mandate and replace the peer placeholder. The owner must currently be controlled and have a business in the local settlement. Only coal and tools are supported and the two goods must differ. Both quantities and the maximum lifetime number of offers are integers 1–12. The stock floor is an integer 0–24; floor plus export quantity cannot exceed the 24-unit storage limit. Only one unrevoked, unexhausted mandate per business is permitted. Authorization creates no trade, consumes no goods and makes no connection to a peer. It persists the exact terms and creation turn. `{"action":"revoke","id":"<mandate UUID>"}` is idempotent and requires the owner's current control. Closing a business revokes all its mandates; a new workshop does not revive them. `GET /mandates/report` exposes `enabled`, `profile`, and `entries`, including remaining lots and readiness. Authorization and revocation return `{ok:true, mandate:...}`; invalid actions return an HTTP 400 JSON error without saving changes.

A new successful `clock.advance` HTTP command runs the planner after the ordinary local simulation advances. The offer and its mandate record are written in the same atomic replacement of the local save. Retrying the same command ID cannot run another turn or consume another lot. Direct engine-only `dispatch` is deliberately separate from the operator's authority/signing context; it does not sign or schedule federation messages. The internal tick is also directly testable with a local identity.

Eligibility is re-evaluated at each local turn. The mandate cannot exceed its lifetime lot count, create two offers in the same turn or create a new offer while any of that business's local private border exchanges are still `offered` or `accepted`. The trusted peer must still be pinned. The export stock must cover the lot plus the chosen floor, and import storage must be available after inbound local shipments and other reservations. The same private inventory reservation and settlement functions used by manually controlled businesses are reused; the HTTP federation action cannot opt into the internal delegation path. The export floor also causes the autonomous forge's ordinary municipal tool-sale loop to retain the next lot while a mandate remains active. It is not a global storage lock: controlled local sales and other legitimate transactions can still consume stock, and a mine's local listings remain independent. An unavailable stock or destination delays an offer; it does not spend its lot budget.

The budget counts **offers issued**, including later cancellations, not just successful deliveries. Maximum total authorized exports are `maxLots * giveQuantity`; maximum intended imports are `maxLots * wantQuantity`. No money or shared currency is involved. Cancellation/refund, capacity holds, account bindings and settlement are unchanged. A valid accepted contract cannot be undone by revoking a mandate. A seller-side commitment is locally final even if the buyer has not yet received the signed commit; the local planner does not have a remote acknowledgement protocol. Operators must keep and relay messages to finish both sides.

The save stores the optional mandate ledger only in schema 13. Previous schema 11 and 12 saves remain unchanged on load and gain no mandates until an explicit authorization. Save validation checks unique mandate IDs, valid terms, eligible active accounts, one active mandate per owner, ordered turn history, bounded usage and references to matching locally issued signed transfer records. Historical revoked mandates remain visible after closure. No changes to federation/1 envelope formats, trust anchors or Harbor source.

## Verified scenario and limits

The live HTTP test produces four tools through Ada's workshop, explicitly authorizes two lots of two tools for one coal, releases Ada, and observes two autonomous offers. Haven accepts them separately. The unchanged Python world gains four tools and loses two coal, without advancing its own week. Steam's total money is unchanged. A repeated clock command and an additional clock advance while a transfer is pending create no duplicate offers. Replay after restarting both authorities is harmless. The test also verifies that the relay refuses to accept on the buyer's behalf and handles signed cancellation. Revocation prevents later offers, and unit tests cover a revoked but still outstanding offer, cancellation consuming budget, a retained stock floor, full import storage, invalid mandate history, and business closure.

This is a deliberately small first delegation model. It is not dynamic cross-world price discovery, portable citizen identity, guaranteed recurring delivery, bilateral auto-acceptance, credit, legal contracting, insurance, automatic network relay, or protection against a dishonest operator. The peer's individual inventory/ownership model is opaque. Trust remains manually pinned; the development HTTP service binds to localhost and assumes a trusted local operator. No account authentication, internet-facing security, signed capability manifest or distributed atomic commit is claimed. Local agents may still sell, move or choose different jobs; a mandate does not force labour or production. No central registry or owner is needed, and independent games without this extension can continue trading through federation/1. Nothing is published externally.
