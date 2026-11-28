# Crossworld

Crossworld explores a federation of independently operated simulation games, connected through the Game Control Protocol (GCP).

Players should be able to live meaningful ordinary lives, pursue careers, operate businesses or manage worlds. Participation in federation is voluntary; games retain their own authority, clocks, economies and ownership. No central operator is required.

The recovered **v0.36.0** source is below. See [Import provenance](IMPORT.md) and [test instructions](TESTS.md).

## Licensing

Software, reference implementations, SDKs and tests: MIT (see LICENSE). GCP specifications and protocol documentation: [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/).

---

# Crossworld experiment 036 — Autonomous carriage schedules

Version 0.36.0, 28 November 2026. Built incrementally from the recovered v0.35 archive; existing signed protocols and clients retained.

## New: Autonomous carriage schedules

Run `python harbor_demo.py`, then `python carriage_schedule_walkthrough.py` on fresh demo saves. Residents choose a wage floor and a weekly unit allowance, then seek eligible carriage work autonomously when released. Their bookings and wages support the existing cross-world retail supply chain. See [CARRIAGE-SCHEDULE.md](CARRIAGE-SCHEDULE.md) and [GCP-CARRIAGE-SCHEDULE-PROFILE.md](GCP-CARRIAGE-SCHEDULE-PROFILE.md).

## Carriage work

Run `python harbor_demo.py`, then `python carriage_walkthrough.py` on fresh demo saves. An ordinary resident voluntarily accepts a part-time carriage contract and earns a share of actual freight fees when the goods arrive, including across restarts. Local tools support independent Haven barter and subsequent household consumption. See [CARRIAGE-WORK.md](CARRIAGE-WORK.md) and [GCP-CARRIAGE-WORK-PROFILE.md](GCP-CARRIAGE-WORK-PROFILE.md).

## Sustainable retail trading

Run `python harbor_demo.py`, then `python barter_replenishment_walkthrough.py` on fresh demo saves. A consenting shop automatically buys local tools within a separately authorized price cap, receives them by freight, barters them with an independent Python Haven supplier and finances the next order from household sales. See [BARTER-REPLENISHMENT.md](BARTER-REPLENISHMENT.md) and [GCP-BARTER-REPLENISHMENT-PROFILE.md](GCP-BARTER-REPLENISHMENT-PROFILE.md).

## Cross-world retail

Run `python harbor_demo.py` and then `python shop_federation_walkthrough.py` in another terminal on fresh demo saves. A local forge and railway supply a shop with tools; its explicitly authorized shop-linked purchase mandate trades those tools for coal from an independent Python Haven authority. Local household demand, active retail and procurement, shared inbound stock targets, and a finite lot budget govern remote acceptance. See [SHOP-FEDERATION.md](SHOP-FEDERATION.md) and [GCP-SHOP-FEDERATION-PROFILE.md](GCP-SHOP-FEDERATION-PROFILE.md).

## Retail supply chains

Start `SAVE=shop-freight-world.json node server.js`, then `python shop_freight_walkthrough.py` in another terminal. A consenting shop can procure coal over direct private freight routes, compare landed prices and receive existing delayed shipments, then sell actual delivered goods to local households. See [SHOP-FREIGHT.md](SHOP-FREIGHT.md) and [GCP-SHOP-FREIGHT-PROFILE.md](GCP-SHOP-FREIGHT-PROFILE.md). This connects settlements inside one local world; cross-authority barter remains a separate existing capability.

## Independent shopkeepers

Start `SAVE=shop-world.json node server.js`, then `python shopkeeper_walkthrough.py` in another terminal. A shop buys real wholesale coal with separately authorized working capital limits and resells to consenting households; no manufactured output or automatic personal funding. See [SHOPKEEPER.md](SHOPKEEPER.md) and [GCP-SHOPKEEPER-PROFILE.md](GCP-SHOPKEEPER-PROFILE.md).

## Recurring household retail

Start `SAVE=retail-world.json node server.js` and run `python household_retail_walkthrough.py` in another terminal on a fresh save. A mine owner can authorize recurring household-only coal offers, automatically refreshed after local production according to potential household demand, price, weekly cap and protected stock. Consumers remain ordinary wage earners. Active federation policy floors and actual reserved stock constrain the sale; no new wire format, save schema number or shared service. See [HOUSEHOLD-RETAIL.md](HOUSEHOLD-RETAIL.md) and [GCP-HOUSEHOLD-RETAIL-PROFILE.md](GCP-HOUSEHOLD-RETAIL-PROFILE.md). Tests: `node household_retail_test.js` and `python household_retail_http_test.py`.

## Local household commerce

Start `SAVE=household-market-world.json node server.js` and run `python household_private_walkthrough.py` on a fresh save. Ordinary citizens may voluntarily buy heating from explicitly opted-in private coal listings. The cheapest feasible local supply wins, with private stock preferred on a price tie. Private purchases pay the business directly without touching the municipal treasury. No new save schema number or federation dependency. See [HOUSEHOLD-MARKET.md](HOUSEHOLD-MARKET.md) and [GCP-HOUSEHOLD-MARKET-PROFILE.md](GCP-HOUSEHOLD-MARKET-PROFILE.md). Tests: `node household_private_test.js` and `python household_private_http_test.py`.

## New: Household budgets and home heating

Start `SAVE=household-world.json node server.js`, open `/citizen`, and authorize an ordinary resident's weekly heating budget with a savings goal and maximum price. Or, in another terminal on a fresh save, run `python household_walkthrough.py` for five weeks of autonomous work, rent, meals and discretionary heating without owning a business. Actual coal consumption and planned demand affect municipal stocks and new export availability. No mandatory federation, new money, or new save schema number. See [HOUSEHOLD-BUDGET.md](HOUSEHOLD-BUDGET.md) and [GCP-HOUSEHOLD-BUDGET-PROFILE.md](GCP-HOUSEHOLD-BUDGET-PROFILE.md). Tests: `node household_budget_test.js` and `python household_budget_http_test.py`.

## Time-limited commercial offers

Run `python private_commerce_demo.py --data expiry-worlds` and in another terminal `python expiry_walkthrough.py`. A business owner may explicitly authorize cancellation of uncommitted offers after 1–12 seller-local turns. The original signed GCP cancellation safely releases seller stock and, when relayed, remote buyer escrow. Committed trades are protected. First opt-in upgrades the local save to schema 21. See [OFFER-EXPIRY.md](OFFER-EXPIRY.md) and [GCP-OFFER-EXPIRY-PROFILE.md](GCP-OFFER-EXPIRY-PROFILE.md). Tests: `node expiry_test.js` and `python expiry_http_test.py`.

## Competing buyers

Run `python competition_demo.py --prepare --demand-competition` and then `python gcp_demand_compete.py http://127.0.0.1:8084 http://127.0.0.1:8081 http://127.0.0.1:8082`. A mine compares up to four signed requests under its own fixed-ratio mandate, selects the largest feasible lot, and leaves competing requests unreserved. Advance the supplier one turn and rerun to serve the smaller buyer. No new save migration or mandatory service. See [DEMAND-COMPETITION.md](DEMAND-COMPETITION.md) and [GCP-DEMAND-COMPETITION-PROFILE.md](GCP-DEMAND-COMPETITION-PROFILE.md). Tests: `node demand_competition_test.js` and `python demand_competition_http_test.py`.

## Demand-led commerce

Run `python private_commerce_demo.py --data demand-worlds` then `python demand_walkthrough.py` in another terminal. Owners voluntarily authorize signed demand advertisements and demand-only surplus responses, optionally without pinning suppliers or buyers. Independently signed requests lead to ordinary GCP offers; no automatic acceptance or common clock. First opt-in upgrades the local save to schema 20. See [DEMAND.md](DEMAND.md), [GCP-DEMAND-PROFILE.md](GCP-DEMAND-PROFILE.md), `gcp_demand.py`, `node demand_test.js` and `python demand_http_test.py`.

## Autonomous surplus-sized offers

Run `python private_commerce_demo.py --data surplus-worlds`, then `python surplus_walkthrough.py` in another terminal. A private mine offers three coal for three tools, then one for one as its own import target fills; a separate forge accepts under its own policy. Voluntary opt-in at `/mandates` upgrades the local schema to 19; existing fixed mandates and signed GCP remain unchanged. See [SURPLUS.md](SURPLUS.md) and [GCP-SURPLUS-PROFILE.md](GCP-SURPLUS-PROFILE.md). Tests: `node surplus_test.js` and `python surplus_http_test.py`.

## New: Discover suppliers without pinning their identity

Run `python competition_demo.py --prepare --discovery` and the existing competitive relay below twice. One controlled-owner policy authorizes purchases from any explicitly trusted authority and remote settlement, with a shared finite acceptance budget, stock target, price ceiling and optional per-supplier commercial memory. Offers still must be signed and addressed to the buyer. First discovery opt-in upgrades save schema to 18. See [SUPPLIER-DISCOVERY.md](SUPPLIER-DISCOVERY.md) and [GCP-SUPPLIER-DISCOVERY-PROFILE.md](GCP-SUPPLIER-DISCOVERY-PROFILE.md). Tests: `node supplier_discovery_test.js` and `python supplier_discovery_http_test.py`.

## Supplier reliability

Run `python competition_demo.py --prepare --reliability` and the existing `gcp_compete.py` command below. A citizen may authorize a bounded reliability premium on a purchase mandate. Their own history of finished and cancelled accepted trades changes competitive ranking without changing actual barter prices. Revocation and replay preserve history. First opt-in upgrades save schema to 17. See [RELIABILITY.md](RELIABILITY.md) and [GCP-RELIABILITY-PROFILE.md](GCP-RELIABILITY-PROFILE.md). Tests: `node reliability_test.js` and `python reliability_http_test.py`.

## Learn from actual production

Run `python competition_demo.py --prepare --planning` and the existing `gcp_compete.py` command below. A forge owner can delegate a bounded coal-stock forecast based on actual production over the last four authority turns. The target rises with consumption, falls during idleness and cannot exceed the authorized cap; signed commitments survive target changes. First adaptive authorization upgrades the save to schema 16. Existing fixed and exact mandates remain unchanged. See [PLANNING.md](PLANNING.md) and [GCP-PLANNING-PROFILE.md](GCP-PLANNING-PROFILE.md). Tests: `node planning_test.js` and `python planning_http_test.py`.

## Purchase to meet actual inventory needs

Run `python competition_demo.py --prepare --needs`, then the existing `gcp_compete.py` command below. The forge imports coal up to its authorized stock target, compares variable signed prices, stops when stocked, and resumes when production consumes its input. The first targeted mandate upgrades the save to schema 15; exact mandates remain unchanged. See [NEEDS.md](NEEDS.md) for the verified three-world walkthrough and [GCP-NEEDS-PROFILE.md](GCP-NEEDS-PROFILE.md) for local policy discovery and semantics. No changes to the signed protocol, matcher or Haven. Tests: `node needs_test.js` and `python needs_http_test.py`.

## Competing independent suppliers

Run `python competition_demo.py --prepare` to initialize three separate local worlds, then in another terminal run `python gcp_compete.py http://127.0.0.1:8084 http://127.0.0.1:8081 http://127.0.0.1:8082`. The buyer chooses among signed offers using its own exact-term purchase mandates and delivered barter ratio; neither seller nor the relay controls that decision. Inspect `/purchases` on the buyer and `/mandates` on either supplier. Restart without `--prepare` to retain the same keys and saves. No additional save schema, dependency or mandatory central service. See [COMPETITION.md](COMPETITION.md) and [GCP-COMPETITION-PROFILE.md](GCP-COMPETITION-PROFILE.md). Tests: `node competition_test.js` and `python competition_http_test.py`.

## New: Private purchasing and portable matching

Run `python private_commerce_demo.py`, then `python private_commerce_walkthrough.py` in a second terminal for a complete fresh-world example of two autonomous, independently owned private businesses trading. Visit `/purchases` on a federated Node authority after enabling shipment contracts to authorize exact-term purchases from pinned suppliers. First authorization upgrades the save to schema 14. Multiple supplier mandates, bounded budgets, reserved inventory, revocation and restart-safe matching are supported. See [PRIVATE-PURCHASES.md](PRIVATE-PURCHASES.md) and [GCP-PURCHASE-PROFILE.md](GCP-PURCHASE-PROFILE.md). The Python authority and the signed federation wire remain unchanged. Run `node private_purchase_test.js` and `python private_purchase_http_test.py`.

## New: Haven Purchasing

Open `/purchases` on the Python Haven authority to authorize finite, exact-term recurring purchases from a trusted seller. The independent `gcp_match.py` client can match signed offers against buyer-side mandates and relay the original federation messages. Both parties authorize independently; neither clock needs to advance for settlement. No new wire protocol or shared service. See [PURCHASES.md](PURCHASES.md) for a complete walkthrough, limitations and optional API. Run `python purchase_http_test.py` (optional `python purchase_browser_test.py`).

## Trade mandates

Open `/mandates` on a separately federated Node authority with shipment contracts enabled. A controlled business owner can authorize a fixed barter with a pinned peer, a retained export-stock floor and a finite lifetime lot budget. After a new local turn, the authority can issue a signed offer even after the player releases the inhabitant. The other world must independently accept every lot, either manually or under its own explicit purchase mandate. Revocation stops future offers, not existing commitments. First authorization permanently upgrades the save to schema 13; back up first. The optional `gcp_relay.py` client relays explicitly accepted or cancelled transactions without accessing keys or creating offers or acceptances. See [MANDATES.md](MANDATES.md) for a reproducible walkthrough, protocol and limitations. Run `node mandates_test.js` and `python mandates_http_test.py`; the optional browser test is `python mandates_browser_test.py`.

## New: Private border exchange

A controlled business can now barter its own coal or tools directly with a trusted independent authority, including the unchanged Python Haven cooperative. Run `python harbor_demo.py`, enable the prior optional profiles through shipment contracts, and visit `/private-border` on Steam. Reserve private inventory, relay signed federation/1 messages and receive imported resources into the same business without municipal mediation. The first private reservation upgrades the local save to schema 12; back up first. [PRIVATE-BORDER.md](PRIVATE-BORDER.md) gives a playable walkthrough, API, capacity guarantees and limits. Run `node private_border_test.js` and `python private_border_http_test.py`.

## New: Shipment desk and persistent carriage contracts

Open `/shipments` after enabling private freight. Activate binding two-local-week deliveries (permanent schema 11; back up first). Remote sellers and carriers must repost their terms and buyers explicitly accept the delivery delay. Goods and full payment enter a persistent contract, buyer inventory space is reserved, and payment is released to supplier and carrier only when the goods arrive. Same-town trade remains immediate. Autonomously managed firms take inbound orders into account. See [SHIPMENTS.md](SHIPMENTS.md) for a playable walkthrough, contract fields, accounting and limits. Run `node shipments_test.js` and `python shipments_http_test.py` (optional `python shipments_browser_test.py`).

## Private freight and inter-town commerce

Open `/freight` after enabling peer market. Back up and explicitly activate private freight (permanent schema version 10). Post revocable carriage terms on an existing railway. In Local market sellers can opt into delivery, while buyers accept the goods price and current freight quote. Goods, buyer payment, seller revenue, railway income and capacity change atomically. Capacity resets each local week; automatic forge sourcing compares delivered costs. Same-town trades and independent worlds remain playable without this feature. [FREIGHT.md](FREIGHT.md) describes the reproducible scenario, API, accounting and limitations. Run `node freight_test.js` and `python freight_http_test.py` (optional `python freight_browser_test.py` requires Playwright/Chromium).

## Local market and private production chains

Open `/market` after enabling private business accounts. Back up and explicitly activate peer market (permanent schema version 9). Choose a specialization for an empty workshop, operate a mine or forge, post a standing offer, or buy goods directly from another local business. The seller sets the price, and cash and physical stock transfer directly between businesses without municipal intermediation. Unclaimed owners and opted-in controlled owners can automatically list coal or source affordable peer coal. There is no required connection to another world. See [MARKET.md](MARKET.md) for the playable scenario, exact contract, autonomous behavior and limitations. Run `node market_test.js` and `python market_http_test.py` (optional `python market_browser_test.py` requires Playwright/Chromium).

## New: Business ledger and working capital

Open `/business` after enabling circular, labour and private employment. Back up the save and activate private business accounts (permanent schema version 8). Fund a workshop from its owner’s savings, buy coal, produce into private inventory, pay employees before sale and sell tools separately. Unclaimed owners manage their accounts automatically; controlled owners can opt into automatic trading. Private stocks are unavailable to councils and ordinary public federation; the optional private border extension permits explicitly controlled businesses to commit their own goods. [BUSINESS.md](BUSINESS.md) describes the API, playable sequence and accounting. Run `node business_test.js` and `python business_http_test.py`; optional `python business_browser_test.py` requires Playwright/Chromium. Earlier profiles keep their original behavior.

## Workshop Exchange and private jobs

Enable circular economy and labour economy, then open `/employment` and explicitly enable private employment (save version 7; back up first). Workshop owners can offer a paid job, another resident can accept or quit, and an autonomous resident may choose better-paying, viable work. Workers produce real goods, owners earn the remaining business proceeds, and municipal hiring respects the existing named/aggregate separation. No forced recruitment, duplicate workshop batches or new money. For a complete reproducible playable scenario, contract semantics and limitations, see [EMPLOYMENT.md](EMPLOYMENT.md). Run `node employment_test.js` and `python employment_http_test.py` for the new regressions; optional `python employment_browser_test.py` requires Playwright/Chromium. Federation wire semantics are unchanged.

## New: Labour Office and capacity-constrained production

Enable circular economy in Treasury, then open `/labour` and explicitly activate the labour economy. Back up the save first (permanent upgrade to version 6). Choose a town's hiring priority and advance time to observe real paid employment, capacity, unemployment, output and stocks. Named residents retain their existing job choices; named municipal employment takes one slot from shared capacity. Legacy and circular-only saves keep their existing production rules. See [LABOUR.md](LABOUR.md) for the model and controlled experiment. GCP federation/1 and Harbor are unchanged.

## Treasury and circular economy

Open `/treasury` on a Node authority to inspect cash balances and voluntarily enable the new fixed-money economy. Back up before enabling: activation upgrades the save to version 5, allocates a portion of municipal cash to pooled household wallets, removes the old weekly cash mint and redirects construction and transport overhead into household income. Set household wage rates and observe purchases, population and cash flows. All previous mechanics remain available; legacy worlds remain version 4 until explicitly enabled. Federation and the Python Harbor engine are unchanged. See [FISCAL.md](FISCAL.md) for exact rules and a reproducible 20-week policy comparison.

## Individual life and capability discovery

Haven now has four persistent residents with occupations, individual meals and production records. Open `/resident` on the Harbor server to play an individual, and `/` for the cooperative manager. Both read the same local authority through HTTP without direct communication. In the cooperative UI, select autonomous planning and click Set planning mode; the planner allocates unclaimed residents around shared food, coal and tool requirements, preserving every controlled resident's job. The initial mode and migrated saves default to manual, retaining existing gameplay. See [HARBOR.md](HARBOR.md) for the model and migration details.

Both Node and Python authorities now expose `GET /gcp/capabilities`, an optional read-only description of worlds, settlements, local roles and federation support. Run `python gcp_discover.py http://127.0.0.1:8081 http://127.0.0.1:8083` with the demo running. Discovery is not trust, registration or portable local command semantics; see [DISCOVERY.md](DISCOVERY.md).

## A separately implemented world authority

Haven Cooperative is a standalone Python simulation with four crew members, fishing, salvage, forging and storm protection. It has its own local commands and state schema and implements the existing GCP federation/1 wire contract independently. No Node engine or federation module is imported. See [HARBOR.md](HARBOR.md).

To run the cross-engine demo (Python 3.10+, Node.js 18+):

```sh
python -m pip install -r harbor-requirements.txt
python harbor_demo.py
```

Open Steam at http://127.0.0.1:8081/federation and Haven at http://127.0.0.1:8083/. In Steam, offer 4 coal from `iron` for 3 tools from `haven`. Paste the signed response into Haven, accept, relay the acceptance back to Steam, commit there, and relay the commitment to Haven to finish. Each world controls its own clock and save. No network publication is required. Stop with Ctrl-C; never share the private identities in `harbor-demo-worlds/`.

For a standalone Harbor authority, see HARBOR.md. The original Node-only demo and combined-world mode below do not require the new Python dependency.

## Run

Requires Node.js 18+; no npm dependencies. Extract the release and run `node server.js`. Visit http://127.0.0.1:8080. Open Railway, Council, Merchant and Citizen in separate tabs. Time is manual: advance it from Observatory or Citizen. The server binds to localhost only. Set `PORT` or `SAVE` to change the port or save filename. Stop the server before editing/deleting `world.json`. Back up a v2 or v3 save before upgrading: it is migrated in memory on load and written in the new format on the next command; older servers cannot read it.

### Try these experiments

1. Start a fresh world. In Citizen, take control of Ada in Ironbridge. Choose agriculture: initially there is no agricultural job there. Advance one turn and observe no paid work. Open Council, invest in food in Ironbridge, and advance another turn. Ada now has work.
2. Start fresh. Advance four turns with no food railway. Ada has eaten twice and accumulated two hunger points. Repeat from a fresh save, building a food railway between Ironbridge and Millford first. Ada eats all four weeks.
3. Build a railway between Ironbridge and Millford. Take control of Ada and travel to Millford. The fare is transferred to the railway company, and the population moves with her. Return her to autonomy. The world continues without an active citizen player.
4. Try using a coal-only railway instead. If Ada is autonomous, she may relocate when food scarcity persists and the destination has food and a viable job. A controlled resident will never be moved by this AI.

## New: citizen livelihoods

Citizen now supports housing, personal ambitions and a small workshop business. Council can build housing; all clients see occupancy. Fresh worlds seed a mixture of autonomous ambitions, while migrated citizens begin with a conservative savings goal. These are named-citizen mechanics, not a housing model for the anonymous population.

**A reproducible citizen-to-council experiment:** start fresh in combined mode. In Council, invest in food in Ironbridge three times. In Citizen, control Ada and advance four turns; she now has 20 savings. Open her workshop (12 cash and one town tool). In Council, invest in Ironbridge food once more; this leaves just one tool. In Citizen, choose workshop work and advance one turn. Ada earns nine operating profit and makes two tools from one coal. Choose rest and advance once more, then build housing in Council. Without the workshop production, the same town has insufficient tools for housing even though its cash is sufficient. This is verified by the engine test.

For an autonomous experiment, set Ada's ambition to enterprise instead of directly opening a workshop, then release her. After establishing local food production, she can build up savings, choose to open a workshop and operate it when the market supports her. Set the home ambition to prioritise renting a home instead. Food always comes first; rent is paid after meals. A missed rent or relocation ends a tenancy, returning the citizen to basic shelter. No debt or death is modelled.

See [LIVELIHOODS.md](LIVELIHOODS.md) for rules, market prices, accounting and limitations.

## Run two independent worlds

For a quick local demo with Python 3 and Node.js 18+, run `python federation_demo.py`. It generates separate identity files and saves in `demo-worlds/` on first run, pins the two public keys, and opens two servers (not browser windows):

- Steam: http://127.0.0.1:8081/federation
- Electric: http://127.0.0.1:8082/federation

Visit the two links in separate tabs. Ctrl-C stops the servers; rerun the launcher to resume. The combined-world mode above still works independently. Do not publish the demo directory or private keys.

Try the initial trade:

1. In Steam's Border exchange, select Ironbridge (`iron`), offer 4 coal and request 3 tools from Port Meridian (`port`). Click Reserve and sign offer. Copy the signed response.
2. Paste into Electric's incoming field, inspect the unverified terms preview, then click Accept offer (the server verifies the signature and terms). Copy the signed acceptance.
3. Paste into Steam, click Commit acceptance, and copy the signed commitment.
4. Paste into Electric, click Finish exchange. Ironbridge has 13 tools instead of 10, and Port Meridian has 24 coal instead of 20. No common money is required.
5. Open Council in Steam and invest in food production; the imported tools are available for local projects. Advance Steam's clock from Observatory. Electric's local week remains unchanged.

The manual relay is intentional: it demonstrates the minimum interoperability contract and makes interrupted phases inspectable. Each server's journal can recover outbound evidence after restart. To cancel an uncommitted offer, select it in the seller journal and click Cancel my offer, then relay the cancellation to the buyer's Process cancellation action. Buyer escrow cannot be cancelled unilaterally. See [FEDERATION.md](FEDERATION.md) for the wire protocol, independent setup and trust requirements.

## Model and decisions

Five named, persistent citizens initially represent one existing unit of population per settlement, not additional population. Their initial savings are transferred from town cash. Aggregate food demand excludes them, while coal demand remains pooled. They have personal cash, hunger, cumulative work and meals, and a job preference. Each local week, jobs are allocated from industry capacity (one slot per industry level), with a rotating priority among residents. Work produces two extra units of the chosen commodity and wages of 3, 4 or 5 are transferred from the town treasury. The anonymous economy retains its v2 production and tax income. After railway freight, remaining food is purchased at a bounded price (1–4) based on local stock relative to demand; unaffordable or unavailable food increases hunger. Hungry autonomous residents can relocate using existing railway connections at a fare of 3; movement changes population but does not create people or money. The fixed five residents never die in this experiment. Local market prices, wages, migration criteria and the representative-citizen abstraction are provisional game-design choices, not calibrated economic claims.

## Verify

- `python harbor_people_test.py`: actual HTTP test of both engines' capability manifests, separate resident page, individual choices, conflicting allocation, opt-out, 60-week planning and resource accounting, and genuine v0.6 Harbor save upgrade.
- `python harbor_test.py`: prior cross-engine federation regressions and paired production experiment.
- `python harbor_browser_test.py`: optional two-page Harbor interaction test, still blocked by Chromium loopback policy.

- `node test.js`: original v2 regression tests plus citizen work, freight and council effects, travel conservation, migration, control opt-out, save upgrades, idempotency and 200-turn invariants.
- `node livelihood_test.js`: housing capacity, rent, evictions, workshop accounting, a player-driven council counterfactual, autonomous ambitions, market constraints, v3 fixture and 250-turn invariants.
- `python livelihood_http_test.py`: real v3 save upgrade, new commands and market quotes through an independent Python client, workshop retry, restart persistence.
- `python integration_test.py`: real HTTP integration using standard-library Python; starts a temporary server, upgrades a genuine v2 save, tests static assets and citizen commands, checks duplicate commands and restart persistence.
- `python gcp_client.py`: independent read-only example client, against a running server. This is a separate language implementation of the client contract, not a separately owned world implementation.
- `python browser_test.py`: optional end-to-end browser test (requires Python Playwright and Chromium). **Not verified in the development environment**: Chromium blocked loopback navigation with ERR_BLOCKED_BY_ADMINISTRATOR. Run in an ordinary local development environment. HTTP integration and JS syntax checks passed.

## GCP experimental HTTP contract

The existing HTTP wire format remains compatible with v2 clients. See [GCP.md](GCP.md) for the contract and known limitations. The default state schema remains version 4; optional profiles advance it as far as version 11, with an unchanged federation extension. Existing commands remain available. This is a localhost prototype, not a secure public or multiplayer service.

## Federation verification and limits

- `python federation_test.py`: actual separate processes and saves; Ed25519 envelope verification, pinned trust, rejection of tampered messages and wrong recipients, restart after each phase, retries, cancellation races and tombstones, commodity conservation, local clock independence, and an unconnected control world demonstrating that imported tools enable six rather than five farm investments. It uses a Python relay client, not shared simulation code.
- `python federation_browser_test.py`: optional end-to-end browser test for the new Border exchange page. Browser loopback navigation remains blocked by the development environment policy; the HTTP/engine tests and JavaScript syntax checks are verified.
- Old combined saves continue to work. A live combined save cannot be partitioned into separate authorities by this release. Each new authority begins with its own full local rail/merchant budgets. Independent authorities use their own local clock; no global turn is assumed.
- The trust model is honest, pinned authorities with a single writer per save, not public multiplayer or trustless exchange. Acceptance can block indefinitely if the seller disappears. Rollback, dishonest authorities, crash-level durability and key recovery remain unsolved. The protocol is manual and local; no hosting or external publication took place.

## Next priorities

Extend private shipment contracts across independently operated authorities without assuming a shared clock, currency, ownership or trusted central coordinator. Make automatic supplier/buyer decisions more responsive to scarcity and real demand, then introduce bounded event feeds, authenticated player capabilities and more meaningful long-term household choices. The old default anonymous economy still mints revenue; opt-in circular profiles conserve money but do not establish general economic sustainability. Haven planning is deliberately simple and can be overridden; add more differentiated individual needs and maintenance costs before claiming long-term balance. Add transport-independent federation conformance fixtures and a controlled, restart-safe relay without implying trustless settlement. Continue from this release.

## Additional v0.8 tests

`node fiscal_test.js` and `python fiscal_http_test.py` verify opt-in activation, fixed-money flows, policy effects, citizen businesses, persistence and cross-engine exchange. Optional `python fiscal_browser_test.py` requires Playwright and Chromium. See [TESTS.md](TESTS.md).

## Additional v0.9 tests

`node labour_test.js` and `python labour_http_test.py` cover genuine v8 save migration, paid production and capacity bounds, controlled economic consequences, 251-turn monetary invariants, discovery and live cross-engine federation. Optional `python labour_browser_test.py` checks real browser interaction. See [TESTS.md](TESTS.md).
