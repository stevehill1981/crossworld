# Game Control Protocol — experimental HTTP draft (v0.18 release)

This is an experimental contract, not a published standard. A game client needs only HTTP and JSON, not the implementation of the simulation or other clients.

## Interoperability scope

The local commands and snapshot below describe the original Crossworld Node engine, not a required universal world model. GCP federation/1 is a separate extension that does not require these local fields, actors or clocks. The independently implemented Harbor authority uses `schema: "harbor/1"` and its own cooperative commands; only the federation status/action wire contract is shared. See [HARBOR.md](HARBOR.md). Optional capability discovery is now implemented by both engines; see [DISCOVERY.md](DISCOVERY.md). Portable local command semantics remain future work.

## Read

`GET /state` → 200 JSON snapshot. `version: 4` identifies the legacy state schema; explicit circular-economy activation changes it to `version: 5`. `turn` is the shared simulation turn. `worlds[].week` is the local clock. `towns[].id`, `worlds[].id` and `citizens[].id` are stable within a save. `events` is a chronological feed with `seq`, `turn`, `type` and `data`; it is not a complete replay ledger. The snapshot includes internal data, including receipts; filtered feeds and access control are future work.

## Write

`POST /command` with JSON object containing `id` (unique, 1–80 ASCII letters, digits, underscores or hyphens), `actor`, `type`, and fields below. Responses: 200 `{ok:true,seq}` or 400 `{ok:false,seq,error}` for rejected valid-ID commands. Malformed requests may return an error without a sequence. Bodies are capped at approximately 8 KiB. A repeated ID returns its original receipt, even if the payload is different. Clients must use fresh IDs for distinct intentions and reuse an ID only for a retry. No authentication or actor ownership is implemented. Role names are claims, not credentials.

| Actor | Type | Fields / rule |
|---|---|---|
| rail | build | `a`, `b` town IDs, `good` (food/coal/tools); 35 cash, same world, no existing route between them |
| council | invest | `a` town ID, `good`; 25 cash and 2 tools |
| council | build-housing | `a` town ID; 20 cash and 2 tools; adds one named-citizen rental unit, maximum 60 |
| merchant | open | 40 cash, once; combined multi-world mode only |
| merchant | ship | `a`, `b`, `good`, `quantity` integer 1–12; gate open, different worlds, stock and cash sufficient |
| treasury | enable-circular | no fields; one-time authority-wide opt-in to circular economy, upgrades save to v5 |
| treasury | set-wage | `a` town ID, `wage` integer 0–3; circular mode only |
| clock | advance | no fields; one shared turn, local clocks advance at their rates |
| citizen | take-control | `citizen` ID; resident must be autonomous |
| citizen | release | `citizen` ID; restores autonomous mode and auto job preference |
| citizen | choose-job | `citizen`, `job` (auto, food, coal, tools, rest, workshop (requires local owned workshop)); controlled resident only; preference, not guarantee |
| citizen | travel | `citizen`, `b` destination town ID; controlled resident only; direct railway, same world, 3 cash, population capacity |
| citizen | choose-goal | `citizen`, `goal` (security, home, enterprise); controlled only |
| citizen | rent-home | `citizen`; controlled, no existing tenancy, vacancy, at least one week's rent in cash |
| citizen | leave-home | `citizen`; controlled, existing tenancy |
| citizen | open-workshop | `citizen`; controlled, no existing workshop, 12 savings and 1 unreserved local tool |
| citizen | close-workshop | `citizen`; controlled, existing workshop; no refund |

`GET /economy` returns `{seq,towns:[{town,housingAvailable,rent,workshopCost,coalPrice,toolPrice,margin,canSupply,canBuy}]}`. `seq` matches the state snapshot sequence at quotation time. Quotes are estimates; the server recalculates at execution, after anonymous production, and neither quotes nor vacancy reserve resources. `margin` is the sale revenue for two tools minus the cost of one coal; both `canSupply` and `canBuy` must be true, and the owner needs cash to pay for the input. See [LIVELIHOODS.md](LIVELIHOODS.md).

State v4 adds `towns[].housing` and citizen fields `home` (town ID or null), `housedWeeks`, `goal`, `workshop` (town ID or null), `businessWeeks`, and `businessProfit`. `home` is always null or the citizen's current town; a workshop stays where opened. `businessProfit` is cumulative operating margin, not net worth or income after housing/setup. Old v2/v3 saves migrate on load; old commands and federation/1 envelopes are unchanged, but strict v3 readers must update for the new schema number.

Examples:

```json
{"id":"ada-1","actor":"citizen","type":"take-control","citizen":"person-iron"}
```

```json
{"id":"ada-2","actor":"citizen","type":"choose-job","citizen":"person-iron","job":"food"}
```

## Citizen events

- `citizens.initialized`: count of citizens added by migration/initial creation.
- `citizen.work`: citizen, town, good, wage, produced.
- `citizen.meal`: citizen, town, price.
- `citizen.hungry`: citizen, town, reason.
- `citizen.travel`: citizen, from, to, fare, mode (player/autonomous).
- `command.accepted`: original accepted command.
- `livelihoods.initialized`: count of citizens upgraded with livelihood fields.
- `council.housing-built`: town, capacity.
- `citizen.home-rented`: citizen, town, mode (player/autonomous).
- `citizen.home-left`: citizen, town, reason (relocation/unaffordable/player).
- `citizen.rent-paid`: citizen, town, amount.
- `citizen.workshop-opened`: citizen, town, cost, tools, mode.
- `citizen.workshop-produced`: citizen, town, coal, tools, inputCost, sales, profit.
- `citizen.workshop-closed`: citizen, town.

Existing v2 events (`shipment`, `growth`, `shortage`) remain. Events share a monotonically increasing sequence within a save, including across migrations. Local week is not recorded per event yet.

## Semantics and limits

Commands serialize in one Node process, with snapshot writes via temporary-file replacement before responding. Retries are idempotent for valid IDs. This is not a replicated, crash-durable database; there is no fsync or multiprocess locking. The legacy combined mode keeps all worlds on one authority; an optional single-world authority mode is available via [GCP federation/1](FEDERATION.md). Shipments and passenger travel are immediate; no escrow or in-flight transport. Events and receipts grow without bounds. There are no identities, authorizations, rate limits, privacy filters, or per-world subscriptions. Do not expose this server outside a trusted local environment. Citizen control is a shared boolean, not an exclusive lease or identity-bound ownership. Clock advance affects all worlds. Separate single-world authorities and a signed, manually relayed barter extension are implemented in v0.4. This is a trusted-operator prototype; see [FEDERATION.md](FEDERATION.md) for its specific limitations.

In independent-world mode, the legacy merchant gate cannot open. Use `/federation` and the extension API for cross-authority barter. JSON POSTs require `Content-Type: application/json`; requests with a foreign browser Origin are rejected. Existing federation/1 message schema remains unchanged, with the optional `federation` state extension preserved across v3-to-v4 migration.

## Optional fiscal extension (Node only)

`GET /fiscal` reports monetary balances and household flows, without mutation. The legacy profile remains `crossworld-local/4`; an enabled authority advertises `crossworld-local/5`. Discovery provides `local.fiscal` and the `treasury` role. Version 5 preserves existing fields and adds `fiscal` and `towns[].household`; it is intentionally rejected by older engines. `fiscal.enabled` records the profile and openingMoney; `fiscal.wage-set` records town and wage. See [FISCAL.md](FISCAL.md) for exact report fields and weekly semantics. Neither the extension nor the local command vocabulary is required by GCP federation/1.

## Optional labour extension (Node only)

`GET /labour/report` is a read-only snapshot of workforce policy and latest local-week production. `local.labour` advertises this endpoint; discovery lists the `labour` role. Only enabled authorities advertise `crossworld-local/6` and save version 6. `POST /command` accepts `actor: "labour", type: "enable"` only after circular/1 is active, and `type: "set-priority", a: <town ID>, priority: "food" | "coal" | "tools"` only in labour/1. These commands retain normal idempotency. Activation never changes stock, money or pending federation records. See [LABOUR.md](LABOUR.md) for report/event fields and weekly semantics. No changes to GCP federation/1 or Harbor local semantics.

## Optional private employment extension (v0.10)

`GET /employment/report` provides the current vacancies, accepted contracts and batch/pay records. `local.employment` in discovery advertises this endpoint and the `employment` role. Activated authorities advertise `crossworld-local/7`. `POST /command` with actor `employment` accepts `enable`, `post-job`, `withdraw-job`, `accept-job` and `quit-job` as specified in [EMPLOYMENT.md](EMPLOYMENT.md). Enable requires labour/1 and changes no existing money, commodity stock or pending federation records. Commands continue to use the existing receipt semantics; local contracts are not federation transactions. No changes to GCP federation/1 or Harbor local semantics.

## Optional private inventory extension (v0.11)

`GET /business/report` exposes business accounts, private stock, quotes and cash flow. Discovery advertises `local.business` and the `business` role; active authorities advertise `crossworld-local/8`. The `business` actor supports `enable`, `fund`, `withdraw`, `buy-coal`, `sell-tools`, `donate-stock`, `set-automatic`. See [BUSINESS.md](BUSINESS.md) for fields, validation, contract behavior and events. In this profile private production pays from business cash and records inventory; it does not automatically sell. Employment `last.profit` is null on those batches. GCP federation/1 and Harbor local semantics remain unchanged.

## Optional peer market extension (v0.12)

`GET /market/report` and the `market` actor advertise direct local business-to-business trading and private mine specialization via `peer-market/1`, optional state schema 9. Capability discovery advertises `local.market` and `crossworld-local/9` when active. See [MARKET.md](MARKET.md) for exact fields, offer lifecycle, trade validation and examples. Each local purchase transfers cash and stock atomically; an offer authorizes voluntary sales but does not reserve inventory. No universal commodity model, central market or change to the federation wire protocol is required. Harbor remains independent and does not advertise this local profile.

## Optional private freight extension (v0.13)

`GET /freight/report`, `local.freight` discovery and the `freight` role advertise optional `private-freight/1`; active authorities expose `crossworld-local/10` and state schema 10. The `freight` actor supports `enable`, `offer` and `close`. Existing `market/list` accepts an explicit `remote: true`; a cross-town `market/buy` includes `freightId` and `freightFee` quoted from the current carrier policy. A direct, same-world rail line, seller consent, available weekly capacity and full buyer payment are required. Both goods and money settle atomically; rejected and replayed orders cannot duplicate cargo or payments. See [FREIGHT.md](FREIGHT.md) for report fields, validation, examples and events. No changes to GCP federation/1, third-party authority requirements or Harbor semantics.

## Optional shipment contracts (local/11)

`GET /shipments/report` is advertised as `local.shipments` and the `shipments` role. `actor: "shipments", type: "enable"` requires private-freight/1 and permanently enables shipment-contracts/1 (state schema 11). Existing remote listings revert to local-only and freight quotes close; capacity already consumed is preserved. Under this profile, remote `market/list`, carrier `freight/offer`, and remote `market/buy` require `shipmentDelay: 2`, explicitly agreeing to two local weeks and deferred settlement. Commands for immediate transactions must omit the field. Booking debits the buyer and reserves stock and carriage capacity; it emits `shipment.booked`, not `market.filled`. On arrival `shipment.delivered` records the delivered contract and payment; no separate client settlement call is required. `/fiscal` includes `shipmentEscrow` in total money. Discovery profile `crossworld-local/11` distinguishes this behavior; older profiles retain immediate freight. See [SHIPMENTS.md](SHIPMENTS.md) for exact fields and semantics. This extension is local only: federation/1 and independent Harbor require no changes.

## Optional local private inventory binding (v0.15)

A federated Node authority with shipment contracts advertises `federation.privateInventory.profile: crossworld-private-border/1` and its report/page in discovery. The existing `/federation/action` accepts an optional `privateOwner` on `offer` and `accept` only. It binds the local leg to a controlled workshop account, reserves outgoing goods and storage for either refund or incoming goods, and persists the binding before returning a signed envelope. Replays must match the local binding; follow-up actions resolve it automatically. The first reservation upgrades the local save to schema 12. There are no new signed fields, message kinds or mandatory peer features; `gcp-federation/1` remains unchanged. See [PRIVATE-BORDER.md](PRIVATE-BORDER.md) for the exact conditions, walkthrough and limitations.

## v0.16: optional local trade mandates

The Node authority can advertise `federation.tradeMandates` with profile `crossworld-trade-mandates/1`, local action, report and page paths. `POST /mandates/action` supports explicit `create` and `revoke` operations, and `GET /mandates/report` describes bounded delegations. Authorizing a first mandate changes the local schema/profile to 13; existing local profiles remain valid. Signed offers are issued on a new local clock advance within the specified stock and lifetime bounds. There is no new federation/1 message kind or remote mandate obligation. The receiver still makes its own acceptance decision, and the same signed commit/cancel steps settle the existing private or public bindings. The independent `gcp_relay.py` client uses only existing federation status/action endpoints and an explicitly supplied authority pair and transfer key; it never creates offers or acceptances. See [MANDATES.md](MANDATES.md) for the complete local request schema, replay, revocation and trust limitations.


## Optional buyer-side matching (v0.17)

Haven advertises `harbor-purchase-mandates/1` in `federation.purchaseMandates` on `/gcp/capabilities`. Local cooperative commands explicitly authorize or revoke exact terms, pinned peer, export reserve and a finite lifetime lot budget. An independent relay may submit an existing signed offer via `match-purchase`; the buyer verifies it and either returns `no-match` without mutation or atomically issues a normal signed federation/1 acceptance. No mandate metadata is transmitted in signed envelopes. Existing accept/commit/finish/cancel/unwind operations retain their semantics. A manifest is not trust or consent. See [PURCHASES.md](PURCHASES.md) for endpoint contracts, replay rules and limitations.

## Optional portable purchasing profile (v0.18)

See [GCP-PURCHASE-PROFILE.md](GCP-PURCHASE-PROFILE.md) for buyer matching discovery, request/response semantics, retry behavior and conformance scenarios. See [PRIVATE-PURCHASES.md](PRIVATE-PURCHASES.md) for the Node local authoring interface. No signed message kinds or terms have changed.

## Competitive purchase batches

The optional `gcp-purchase-competition/1` discovery profile advertises a bounded signed-offer batch operation. The buyer selects locally authorized offers and issues ordinary federation/1 acceptances; no relay can grant consent. See [GCP-COMPETITION-PROFILE.md](GCP-COMPETITION-PROFILE.md).

## Need-driven purchase policy

The optional local `crossworld-purchase-needs/1` capability describes target-stock purchase mandates with flexible quantity bounds. Matching still uses the same signed offers and acceptance/settlement operations; local policy is never sent on the wire. See [GCP-NEEDS-PROFILE.md](GCP-NEEDS-PROFILE.md).

## Optional local purchase planning (v0.21)

The Node reference implementation can derive a bounded stock target from actual forge production via an optional local policy. The signed federation and matching contracts are unchanged. See [GCP-PLANNING-PROFILE.md](GCP-PLANNING-PROFILE.md).

### Optional local reliability policy

[Crossworld purchase reliability/1](GCP-RELIABILITY-PROFILE.md) optionally adjusts competitive ranking using the citizen’s own terminal purchase history. It does not modify signed offers, match actions, settlement, or third-party requirements.

### Optional local supplier discovery

See [GCP-SUPPLIER-DISCOVERY-PROFILE.md](GCP-SUPPLIER-DISCOVERY-PROFILE.md) for the buyer-local `crossworld-purchase-discovery/1` profile. The signed federation/1 and competition/1 wire contracts are unchanged.

### Optional local surplus selling (v0.24)

See [GCP-SURPLUS-PROFILE.md](GCP-SURPLUS-PROFILE.md) for the optional `crossworld-surplus-mandates/1` seller-local policy. Concrete signed offers are ordinary federation/1 messages and remain compatible with independent authorities and relays.


## Optional demand advisories (v0.25.0)

[GCP-DEMAND-PROFILE.md](GCP-DEMAND-PROFILE.md) defines a separate addressed, signed `gcp-demand/1` advisory request. Compatible buyers can expose stock deficits under an explicit publishing policy; compatible sellers can choose a demand-only surplus policy. Neither side is obligated to trade. Actual signed offers, acceptance and settlement remain `gcp-federation/1`. The local schema advances to 20 only on opt-in. The independent relay uses capabilities and explicit endpoints, not a central directory.

## Optional seller-side demand competition

[GCP-DEMAND-COMPETITION-PROFILE.md](GCP-DEMAND-COMPETITION-PROFILE.md) defines `gcp-demand-competition/1`, a bounded batch response API using unchanged signed demand requests and signed federation offers. The seller chooses within its own authorizations; the buyer retains independent acceptance. No additional save schema or central coordination.

## Optional seller-local offer lifetime (v0.27)

See [GCP-OFFER-EXPIRY-PROFILE.md](GCP-OFFER-EXPIRY-PROFILE.md) for the opt-in local authorization and discovery contract. The federation/1 wire is unchanged: expiry is ordinary signed cancellation, not a new message or a remote deadline guarantee.

### Optional household budgets

The Node authority advertises `local.householdBudget` with `crossworld-household-budget/1`, a read-only `/household/report` and the controlled-citizen `set-household-budget` command. Residents may voluntarily authorize a recurring, price-bounded local heating purchase with a cash savings goal and next-meal/rent reserve. A separately versioned citizen policy persists without changing the underlying local save schema number. Planned household coal demand influences new municipal offer availability; existing signed obligations and `gcp-federation/1` wire messages are unchanged. See [GCP-HOUSEHOLD-BUDGET-PROFILE.md](GCP-HOUSEHOLD-BUDGET-PROFILE.md) for the API and [HOUSEHOLD-BUDGET.md](HOUSEHOLD-BUDGET.md) for gameplay.

### Optional household private heat

The discoverable `crossworld-household-private-heat/1` local profile adds separate buyer `privateHeat` and seller `households` consent flags. See [GCP-HOUSEHOLD-MARKET-PROFILE.md](GCP-HOUSEHOLD-MARKET-PROFILE.md). No signed wire changes or remote participation requirement.

## Optional carriage work (v0.35)

See [GCP-CARRIAGE-WORK-PROFILE.md](GCP-CARRIAGE-WORK-PROFILE.md) for additive local freight worker commands, fee-funded wages and shipment wage snapshots. No changes to federation/1.

## Optional autonomous carriage schedules (v0.36)

`local.carriage.schedule` advertises optional `crossworld-carriage-schedule/1`: resident-authorized minimum wage and weekly unit allowance for autonomous carriage. `freight/set-work-schedule` requires controlled resident consent; release permits local weekly matching. `GET /freight/report` exposes schedule state and auto assignment. Existing signed federation and shipment fields are unchanged. See [GCP-CARRIAGE-SCHEDULE-PROFILE.md](GCP-CARRIAGE-SCHEDULE-PROFILE.md).
