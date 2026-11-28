# Private freight — Crossworld 0.13.0

## Why

A mine, railway and forge should be meaningful independent roles. A mine need not relocate to its customer, the railway need not buy or own the cargo, and the forge need not obtain supplies from a municipality. The carrier is paid for actual successful carriage. Nobody is required to join the market, and no cross-world service or registry is required.

This is deliberately a small, atomic delivery model, not yet an in-transit logistics simulation. A direct line carries private coal or tools bidirectionally. Public freight and passenger services keep their previous rules; private capacity is separate. The railway account remains one account per local authority.

## Play

Run `node server.js` and visit `/`. In Treasury, Labour office, Workshop exchange, Business ledger and Local market enable the preceding optional profiles (in that order). Back up the save first. At `/freight` enable private freight. This is a permanent opt-in to schema 10, with no money, stock, listing or existing federation transaction changed. All lines are initially closed for private carriage.

For a shorter reproducible start, copy `fixtures/v12-save.json` to a new path and launch with `SAVE=./freight-demo.json node server.js` (copy, do not overwrite the fixture). This fixture was produced by the original v0.12 engine from the prior genuine fixture. In it Ada already controls a forge in Ironbridge with a posted job.

1. In Workshop exchange withdraw Ada's job offer; in Local market specialize her workshop as a mine. In Citizen choose workshop work. In Railway build the Ironbridge–Ashwick line (any public commodity is fine).
2. Take control of Ellen in Ashwick, open a workshop there, choose workshop work and fund the business with 6 cash. Keep both residents in their original towns.
3. Advance one turn. Ada has produced two coal. In Local market select Ada, list two coal at 2 cash each and tick **Allow delivery by private railway**. The offer is now eligible for remote buyers.
4. At Private freight select the Ironbridge–Ashwick line, post 1 cash per unit and capacity 1. In Local market select Ellen, select Ada's reachable offer, and buy one unit. Her business pays 3; Ada's business receives 2; the railway receives 1. Neither town pays or supplies the coal. The line has no remaining private capacity this local week.
5. Advance a turn. Ellen's forge produces two tools and the line's private capacity renews. Compare by repeating from the same pre-purchase save without buying the coal: the forge produces zero tools.

The Railway and Local market pages can be used separately in different tabs; all state changes happen on the authority. For independent HTTP play, `python freight_http_test.py` executes the complete sequence from a fresh Steam world, including a separate Haven authority and a pending GCP barter. `node freight_test.js` executes the controlled comparison.

## Contract

`private-freight/1` is an optional Node local extension, not part of GCP federation/1. Discovery exposes `local.freight: "/freight/report"`, a `freight` role and `crossworld-local/10` when enabled. Clients must check whether the authority implements and has activated the profile. The report is read-only and returns `{seq,profile,eligible,rail,lines,towns}`. `profile` is null before activation; `eligible` means peer market is enabled. Each line is `{a,b,publicGood,policy}`, with `policy` null until posted; otherwise it has `a,b,id,open,fee,capacity,week,used,available`. `week` is the last persisted accounting week; `used` and `available` in the report reflect the current week even if the stored week is older. Closed lines report zero available.

All changes use the existing `POST /command` receipt rules; use unique IDs and reuse only for retries.

| Actor / type | Fields | Conditions |
|---|---|---|
| `freight / enable` | none | peer-market/1 active, freight not enabled |
| `freight / offer` | `a`, `b`, `fee`, `capacity` | existing direct same-world line; fee integer 1–99 cash per unit; capacity integer 1–12 per local week |
| `freight / close` | `a`, `b` | open private policy on existing line |
| `market / list` | usual listing fields, optional `remote: true` | controlled owner; remote requires active freight; absent/false means same-town only |
| `market / buy` | usual purchase fields; additionally `freightId`, `freightFee` for cross-town purchase | seller opted in, direct open line, exact current carrier ID and unit fee, stock, buyer inventory room, cash and available capacity |

Example (replace IDs with the current report values):

```json
{"id":"rail-quote-1","actor":"freight","type":"offer","a":"iron","b":"ash","fee":1,"capacity":4}
```

```json
{"id":"ada-list-1","actor":"market","type":"list","citizen":"person-iron","good":"coal","quantity":2,"unitPrice":2,"remote":true}
```

```json
{"id":"ellen-buy-1","actor":"market","type":"buy","citizen":"person-ash","seller":"person-iron","listing":"ada-list-1","good":"coal","quantity":1,"unitPrice":2,"freightId":"rail-quote-1","freightFee":1}
```

The carrier quote ID is the posting command ID; replacing terms invalidates previous quotes. Closing and reopening or changing capacity does not erase usage in the current local week. Lowering capacity below used yields zero remaining capacity. Capacity is shared in both directions, independent of the public freight commodity. A new local week renews the quota lazily. A same-town purchase has no freight fields or cost. A purchase between different worlds is not possible through this extension, even in combined-world mode.

Every delivered purchase is all-or-nothing: validate current listing, quoted fee, remaining capacity, inventory and total buyer cash first; then transfer goods, credit seller with the goods price, credit railway with fee, and debit buyer with both. The buyer's ledger `inputs` includes delivery fees. Seller `revenue` excludes them. The current model creates no new money and transfers no public stock. `freight.delivered` records endpoints, buyer/seller IDs, good, quantity, total fee and quote ID; `market.filled` includes `from` and total `freightFee` for remote purchases. The usual command receipt makes HTTP replay safe after restart. Rejected orders leave inventories, balances and capacity untouched (a rejection receipt may be written).

## Autonomy

Existing automatic forge sourcing compares the full landed cost of remote and local coal with municipal prices. It may buy remote coal only from an explicitly opted-in listing and an open carrier with capacity. A controlled owner must opt into business automation; otherwise orders remain manual. Automated mines retain a still-available explicit remote listing rather than repricing it; automatically generated replacement listings are local-only. This is intentionally conservative: the carrier never seizes private inventory or forces sellers to export.

## Limits and next step

- Delivery is instantaneous and restricted to direct lines within one world; no warehouse, cargo in flight, timetable, routing, loss or insurance. Private capacity is separate from existing public shipments, not a shared physical train model.
- The railway is a pooled account inside each authority, with no distinct owner identities or competing carriers; fees and capacity are chosen by a player rather than an autonomous carrier. Existing municipal maintenance is unchanged; no per-load operating expense is simulated.
- No cross-authority private freight yet; only the previous signed municipal barter remains federated. Haven continues to use its own economy and local API. The local extension imposes no new requirements on third-party worlds.
- Still a trusted local prototype, with no authenticated player ownership. Save writes, receipts and federation trust limitations are inherited. No claims of economy-wide balance.

The next logical step is to make cargo in transit and settlement explicit, with persistent shipment contracts and independent carriers. Those contracts can then inform a signed cross-authority commercial protocol without requiring remote engines to share local money, inventories or ownership models.

## Optional v0.14 delayed settlement

The rules above remain valid in private-freight/1 without shipment-contracts/1. When the latter is enabled, standing remote terms must be reposted with `shipmentDelay: 2`, and payment occurs on delivery two local weeks later. See [SHIPMENTS.md](SHIPMENTS.md).
