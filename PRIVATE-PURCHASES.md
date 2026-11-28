# Private purchasing — v0.18.0

A citizen-owned business can now authorize its authority to accept signed barter offers, even while the owner is autonomous. A buyer may authorize multiple independent suppliers (one active mandate per peer per business). Each supplier is explicitly pinned, and each mandate has its own exact terms and finite lifetime acceptance budget. There is no common marketplace, shared currency, clock or ownership requirement. Seller and buyer can be different games or different instances of the same game.

## Play a complete private production exchange

From a fresh extracted release, use two terminals:

```sh
python private_commerce_demo.py
```

This launches two independent Steam template worlds with different generated keys, separate saves and mutual trust, bound to loopback ports 8081 and 8082. No third-party library is needed for this demo. Leave it running, then in the other terminal:

```sh
python private_commerce_walkthrough.py
```

The walkthrough uses only HTTP. It explicitly authorizes both local businesses for this demo, and refuses previously advanced worlds. Each Ada saves enough to open a workshop, then activates the preceding optional economic profiles. Supplier Ada operates a forge, buyer Ada a mine. The supplier produces four tools, buyer four coal; each authorizes two lots of 2 tools for 1 coal and is released to autonomous control. The supplier advances twice and the independent matching client completes each exchange. The buyer finishes with two coal and four tools, and its clock does not advance. This was executed against the actual demo processes.

Inspect the results at `http://127.0.0.1:8081/mandates` and `http://127.0.0.1:8082/purchases`, and the separate Business Ledger pages (`/business`). To set up manually, follow the workshop setup in [MANDATES.md](MANDATES.md), using the same Steam steps on each world. On the buyer specialize the empty workshop as a mine in `/market` before production. On the supplier authorize export 2 tools, import 1 coal, remote settlement `iron`, two lots. On the buyer authorize export 1 coal, import 2 tools, remote settlement `iron`, two lots. Select the pinned peer on each page. Release the owners in `/citizen`. Advance supplier in `/`, then run `python gcp_match.py http://127.0.0.1:8081 http://127.0.0.1:8082` after each advance. The other world can continue playing normally. Reclaim either citizen at any time; take control of an owner to revoke or change that owner's mandate.

## Local API and save

`GET /purchases/report` shows the private purchase journal, including current readiness. `POST /purchases/action` uses `action: create`, a fresh UUIDv4 `id`, `owner`, `peer` (pinned authority fingerprint), `localTown`, `remoteTown`, `giveGood`, `wantGood`, `giveQuantity`, `wantQuantity`, `keep`, and `maxLots`. Revoke via `{ "action": "revoke", "id": "<mandate UUID>" }`. Goods are distinct coal/tools, quantities and budget 1–12, reserve 0–24, reserve plus lot at most 24. Exact creation retries are idempotent; conflicting reuse is rejected. Only a controlled owner of a local business can create or revoke. Closure revokes every mandate for that business; pending transfers prevent closure.

First authorization upgrades the Node save to schema 14. Back up the save and its original private identity first. Existing seller mandates, signed transfers and economic profiles remain intact. No buyer authority is invented during migration. Creating seller mandates later cannot downgrade a schema 14 save. Restart validation checks every purchase journal link against its transfer, inventory binding, signed terms as recorded by the authority and budget. It does not reverify stored signatures on load; the trusted local save assumption is unchanged.

The buyer verifies each signed offer before matching. The full terms must match, outbound stock must exceed the retained floor by the lot quantity, and incoming storage (including all existing shipment and federation reservations) must fit. A business may have only one pending private federation transaction at a time for delegated purchases. If multiple businesses qualify, the oldest eligible authorization wins in local insertion order. The original private escrow path reserves both refund and import space; a completed exchange credits only the bound private business. A signed cancellation returns stock, not budget. Revocation stops future matches, not already accepted obligations. The local report may expose internal business IDs; they are not added to signed federation messages.

## Limitations and next direction

This is exact-term barter, not a price-discovering market. Multiple suppliers are possible, but the matching client processes explicitly selected pairs in invocation order, not globally optimized offers. Floors are checked at acceptance, not permanent reservations against ordinary local production, sales or other voluntary transactions. Mandates allow an acceptance regardless of whether the owner is currently controlled or autonomous; take control and revoke to stop it. There is no real-time service, automatic trust, timeout refund, universal identity, multiplayer authentication, or cross-world dispute resolution. Authority operators remain trusted. Browser interaction could not be verified in this environment; live HTTP and the playable walkthrough were executed. See [GCP-PURCHASE-PROFILE.md](GCP-PURCHASE-PROFILE.md) for the portable transport contract.
