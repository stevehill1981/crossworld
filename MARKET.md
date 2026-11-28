# Local market — private suppliers and posted-price exchange

Version 0.12.0, 27 November 2026. `peer-market/1` is an optional Node-local profile layered on `business/1` (and its prerequisites). Activation upgrades save schema 8 to 9, initializes existing accounts as forges with no listing, and does not alter cash, stock, existing contracts, citizen histories or federation records. Earlier saves keep their rules until enabled. No central directory, global money, or peer authority is required to play. The Harbor engine and signed federation/1 contract are unchanged.

## Play a supplier or a manufacturer

Start `node server.js`, use Treasury, Labour Office, Workshop Exchange and Business Ledger to enable their economic profiles, then open `/market` and enable the local market. Back up the save before enabling each profile. Citizens can take control, open workshops, and choose workshop work from `/citizen`; fund working capital from `/business`; hire voluntarily from `/employment`. In `/market`, specialize one empty local workshop as a mine. It produces two private coal per successful labour batch, with no other input. A forge retains the existing one-coal-to-two-tools recipe. Both retain the one-batch-per-week and 24-unit-per-good storage bounds. Paid workers receive the posted piecework wage from the firm's cash regardless of whether output sells. The owner must withdraw any posted job (including a filled contract) before changing specialization, so a worker is never silently reassigned to mining.

Once two businesses are in the same town, a mine owner can post an offer for coal; the forge owner can choose that offer and purchase it with business cash. The seller can set the price, and does not have to be present or online for a standing offer to fill. The forge can use that coal next week, then sell its tools into municipal stock or list them for another firm. Both coal and tools can be traded directly. A workshop remains in the town in which it was opened; two firms in different towns cannot trade directly. A controlled owner may manage an existing account remotely. Private rail freight, inter-world business delivery and private mining geology/depletion are not modelled yet.

### Reproducible scenario

`python market_http_test.py` starts separate Steam and Harbor authorities and executes this scenario entirely through an independent Python HTTP client, with no test modifications to the world state:

1. Establish Ada's workshop in Ironbridge using four weeks of mining and a food railway from Millford (see `employment_http_test.prepare`). Enable the circular, labour, employment, business and market profiles. Specialize Ada's empty workshop as a mine and select workshop work.
2. Build a food railway from Ashwick to Ironbridge. Control Ellen, travel to Ironbridge, open her own workshop (a forge by default), choose workshop work, and contribute four cash to her account.
3. Advance one turn. Ada has two coal; Ellen has no tools or coal. Post Ada's two coal at a price of two per unit.
4. As Ellen buy one coal directly. Ada receives two business cash and Ellen has two remaining business cash. Neither municipal stock nor municipal cash changes in this transaction.
5. Advance one turn. Ellen's forge consumes the purchased coal and creates two private tools. Ada may continue supplying coal. Hold the tools, sell to the town if it can afford them, or list the tools to another business.

The engine counterfactual in `market_test.js` compares two identical worlds immediately before step 4, with only the purchase omitted in one branch. In the trading branch the mine receives 2 and the forge produces 2 tools; in the nontrading branch the mine receives 0 and the forge produces 0 tools. Both retain a 593-unit total money supply. This verifies a direct production dependency, not general market balance.

## Local HTTP contract

Read `GET /market/report`: `{seq,profile,eligible,enabledTurn,people,accounts,offers,towns}`. `profile` is null before activation; `eligible` indicates the prerequisite is present. Account fields extend `business/1` with `specialty` (`forge` or `mine`) and `listing` (null or `{id,good,quantity,unitPrice}`); report-only `employmentPosted` is a boolean. An offer in `offers` contains `seller` (owner citizen ID), `town`, listing fields and `available`. `quantity` is remaining authorized quantity, `available` is its minimum with actual private stock. Only positive-availability offers are shown.

All commands use existing `POST /command` and unique `id` receipt semantics. Actor is `market`:

| Type | Additional fields / conditions |
|---|---|
| `enable` | `business/1` active, not already enabled; no other fields |
| `specialize` | `citizen`, `specialty` (`forge` or `mine`); different specialization, local controlled owner, empty inventory, no standing listing or posted job |
| `list` | `citizen`, `good` (`coal` or `tools`), `quantity` integer 1–12, `unitPrice` integer 1–99; stock sufficient; creates/replaces one offer; listing ID is the command ID |
| `cancel` | `citizen`; existing listing; removes remaining authorization |
| `buy` | `citizen` (buyer), `seller`, `listing` (exact listing ID), `good`, `unitPrice`, `quantity` integer 1–12; different firms in same town, matching terms, sufficient seller stock, buyer cash and storage capacity |

All firm-specific commands require a controlled owner with an existing business. A standing offer authorizes fills without the seller having to confirm each one. A successful fill transfers both cash and physical stock atomically in the local authority. It increments the buyer's `inputs` and seller's `revenue` and decrements the listed quantity; a fully filled listing is removed. `inputs` now includes any purchased stock, not just coal. Neither cash nor stock is reserved by an offer: a municipal sale, donation, or production may reduce stock; remaining authorized quantity becomes available again if stock is replenished. An empty offer can be cancelled/replaced and is deleted when the firm closes. Failed orders leave balances, inventory and listing terms unchanged (a rejection receipt is recorded). There is no order book matching, shipping, global price or transaction tax.

Example, after reading an actual offer with ID `ada-offer-1`:

```json
{"id":"ellen-buy-1","actor":"market","type":"buy","citizen":"person-ash","seller":"person-iron","listing":"ada-offer-1","good":"coal","unitPrice":2,"quantity":1}
```

The offer ID, commodity and price are checked at execution. Retrying the same command ID returns its receipt without another fill. Autonomous offer IDs begin `auto:` (outside the manual command ID alphabet). `GET /gcp/capabilities` advertises `local.market`, the `market` role and `crossworld-local/9` after activation; older local profiles are retained. `GCP.market()` is available in the standard-library Python client. No changes to GCP federation/1 are needed or implied. All fields and role commands are specific to this local profile.

Events: `market.enabled`, `market.specialized`, `market.listed`, `market.cancelled`, `market.filled`. A fill includes buyer, seller, town, good, quantity, unitPrice, amount, listing and mode (`player` or `autonomous`). Mine production emits `business.batch` with `good: "coal"`, `produced: 2`, `coal: 0` (input consumed), `tools: 0` and wage. Employment last-batch reports add `good: "coal"` for successful extraction; historical forge reports retain their original fields and default to tools. Municipal stocks remain the only stocks that can enter signed federation exchange.

## Autonomy and limitations

An unclaimed owner or a controlled owner who explicitly enables automatic trading may automatically post coal from a mine at the town's indicative coal price, fund payroll and withdraw surplus cash. Automatic forge owners consider the cheapest available peer coal offer; they prefer it if no municipal supply exists or the offer is no dearer than the town quote, and if expected margin and stock targets permit production. The actual purchase checks the current listing atomically. Auto trading uses the firm's existing working capital, respects the personal cash reserve, and remains deterministic. A manual controlled owner receives no automatic purchase or listing changes, although existing standing offers can still fill. Opting out does not cancel an existing listing; cancel it separately. Automatic mine owners may replace prior listings. No forced specialization, forced recruitment or mandatory federation. Specialization is currently chosen by a player rather than an entrepreneurial AI. Mines have unlimited underlying geology and no separate land, extraction equipment or maintenance costs; production is limited by labour and inventory only. Town mining and manufacturing remain simplified. Business-to-business transport, cross-world privately owned stock, long-term pricing strategy and demand forecasting remain unimplemented. Authentication, multi-user authorization, concurrent operator control and robust public deployment are outside this localhost prototype. Browser navigation was blocked in the development environment; real HTTP tests passed.

## v0.13 compatibility

The optional [private freight extension](FREIGHT.md) permits cross-town deliveries only when separately activated, seller listing explicitly opts in and an existing direct railway offers current carriage terms. Without freight activation all v0.12 same-town semantics remain in place. Automatic coal sourcing compares delivered costs in the new profile.
