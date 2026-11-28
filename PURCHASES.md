# Haven Purchasing — bilateral delegation, v0.17.0

## Why

The v0.16 seller mandate removed one player's repetitive decisions, but Haven still needed manual acceptance for each lot. This increment makes the buyer an independent decision-maker too. The Python authority owns its purchasing policy; the Node authority does not need to know that a purchase mandate exists. A separate standard-library client can move signed messages between an explicitly selected pair, without access to their keys, engine code or saves.

## Play

1. Install the existing dependency (`python -m pip install -r harbor-requirements.txt`) and launch `python harbor_demo.py`. Steam is at port 8081 and Haven at port 8083. Start from fresh demo saves or back up the existing ones; never discard existing private identities.
2. Follow [MANDATES.md](MANDATES.md) to enable Steam's preceding optional economic profiles, fund Ada's workshop, produce four tools, and authorize two lots of 2 tools for 1 coal from Haven. Keep 0 tools and release Ada to autonomy. Do not advance Steam beyond the first offer until Haven is ready. On a fresh Haven save, coal starts at 2 and tools at 12.
3. Visit `http://127.0.0.1:8083/purchases`. Select Steam's pinned authority, settlement `iron`, pay 1 coal, receive 2 tools, keep 0 coal, lifetime budget 2. Click Authorize. This is an explicit cooperative decision, independent of the Steam player's decision.
4. Advance Steam a local week to generate the first seller offer (or use the existing first offer if already generated). Run:

   ```sh
   python gcp_match.py http://127.0.0.1:8081 http://127.0.0.1:8083
   ```

   The client checks mutual trust and the buyer's advertised extension, submits the signed offer for local matching and relays acceptance/commit. It prints the transfer key and `finished` or `no-match`. The first settlement gives Haven two tools and costs one coal. No Haven clock command is required.
5. Advance Steam another local turn and run the same command. After two completed lots, Haven has four additional tools and two fewer coal (assuming no other actions). Both mandate budgets are exhausted. No further trade is authorized by these mandates. Revoke an active mandate at any time on its respective local page.
6. Alternatively paste an offer envelope on Haven's purchasing page, click Check and accept if authorized, and relay the resulting signed acceptance via the existing federation UI. The independent client is optional, not a broker.

## Local interface

Existing `harbor-local/1`, `harbor/1` save schema, and `gcp-federation/1` wire format are unchanged. New optional discovery metadata is under `federation.purchaseMandates`: profile `harbor-purchase-mandates/1`, `report: /purchases/report`, `page: /purchases`, `action: /federation/action`, `matchAction: match-purchase`.

`POST /command` with JSON:

```json
{"actor":"cooperative","type":"authorize-purchase","id":"unique-command-id","peer":"<trusted seller fingerprint>","remoteTown":"iron","giveGood":"coal","giveQuantity":1,"wantGood":"tools","wantQuantity":2,"keep":0,"maxLots":2}
```

The command ID is also the mandate ID; the existing receipt system handles exact replay and conflicting command IDs. Revoke with a new command ID, actor `cooperative`, type `revoke-purchase` and `mandate` set to the mandate ID. `GET /purchases/report` lists the terms, revocation, transfer keys and remaining budget. Before first authorization, the list is empty; there is no automatic migration that invents consent. After first authorization the additive `purchaseMandates` field is written in the same save transaction as the command receipt. Do not downgrade an active save to an old Harbor binary: old binaries do not understand or enforce the delegated policy. Existing residents, jobs, personal histories and cooperative planning retain their behavior.

`POST /federation/action` with `{ "action": "match-purchase", "message": <signed offer envelope> }` verifies signature, issuer, recipient and all signed terms using the existing federation verifier. An absent match returns `ok: true, status: no-match` without saving or consuming a lot. A match invokes the original accept operation and atomically records its transfer key in the mandate and the local transfer's `purchaseMandate` field. This field is not sent inside signed messages. An accepted replay returns the same signature and consumes no additional stock or budget. Terminal and manual transfers are not adopted into mandates.

Rules: exactly one active unexhausted purchase mandate per cooperative; pinned trusted seller and remote settlement; exact goods and quantities (different goods, 1–12 units per leg); 1–12 lifetime acceptance attempts; retained stock floor 0–1,000,000, with the original crew food floor also enforced; one in-flight delegated acceptance across all mandates. No cash, automatic repricing, partial fills or automatic acceptance via ordinary `accept`. A lot is charged at acceptance even if subsequently cancelled. Revocation prevents new commitments; outstanding accepted trades can finish or unwind. Manual transactions use the existing independent consent path and do not consume a mandate budget. All mutations occur on Harbor's copied state and are persisted atomically with the transfer.

## Interoperability and limitations

`gcp_match.py` reads only HTTP status and discovery and invokes the advertised buyer matching action and the original relay. It works in a single explicitly invoked pass, not a background daemon. It neither creates mandates nor establishes trust, and it ignores manually accepted transfers. It retries existing delegated acceptances, including cancelled sellers, on later passes; each authority controls its own clock. It uses the current local HTTP endpoint names and this particular optional profile, not arbitrary capabilities; a different implementation can independently implement these same endpoints and semantics. It does not inspect or sign federation payloads. No registry, shared database, shared currency, mandatory federation feature or new dependency.

The existing federation trust and failure assumptions still apply. A trusted world may lie about resources, retain old offers or fail to respond; no consensus or independent dispute adjudication exists. A stale signed offer can reserve buyer stock until the seller's signed cancellation arrives, as with manual acceptance. There is no timeout-based unilateral refund. `keep` is a floor at acceptance, not a permanent reserve against future local consumption or manual sales. Local HTTP endpoints are designed for trusted loopback players, not authenticated multi-user internet deployment; the cooperative owner is not an individually authenticated citizen. The buyer is a communal entity, not an autonomous private purchasing business. No bargaining, relationship scoring, background scheduling or generalized discovery of arbitrary offers is included. A future increment should extend buyer-side delegation to private businesses and introduce a portable matching profile with conformance tests against a third implementation.
