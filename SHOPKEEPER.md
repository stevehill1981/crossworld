# Independent shopkeepers (v0.31.0)

A shop is a local private business that resells actual inventory instead of extracting or manufacturing goods. Open a workshop, enable the private market, and specialize as a shop in `/market` with empty stock, no listing or employment contract, and no pending freight. Fund working capital from `/business` explicitly. Authorize retail and procurement separately. A shopkeeper can remain a wage earner while operating the shop; retail and procurement are delegated commercial activities, not a simulated work shift.

## Play

Run `SAVE=shop-world.json node server.js`, then `python shopkeeper_walkthrough.py` against a fresh save. The scenario brings Ada (mine owner), Thomas (shopkeeper) and Ellen (worker and tenant) to Millford. Ada lists six coal at one cash each; Thomas contributes five cash and authorizes buying up to two units per week towards a stock target of two, reserving one cash, and retailing at two. Ellen independently authorizes private heating. After five weeks Thomas withdraws four cash and pauses both policies. To resume, replenish Ada's wholesale listing and reauthorize Thomas's policies in `/market`.

## Policy

After producers publish offers and before households consume, a shop with both authorizations enabled, its owner locally present and at least one eligible household, buys from local non-retail coal listings in ascending price (seller ID breaks ties). The purchase is bounded by stock target (including private inbound shipments), per-week quantity, maximum unit price, a positive gross unit margin against the current authorized retail price, current business cash less its reserve, real supplier stock and existing supplier federation policy floors. All payment and inventory movement uses existing local market settlement. No personal cash transfer, borrowing, municipal stock acquisition, remote procurement, employment authorization or manufacturing follows from opting in. A household-only retail listing cannot supply a shop. Manual wholesale and signed trade remain independently authorized actions.

Retail uses the existing household-only listing mechanism, including the shop's retained stock and export floors. A procurement pause stops new automatic orders; a retail pause withdraws the standing household offer and also stops automatic procurement. Neither pause undoes a completed sale. Shop accounts retain ordinary cash-flow accounting; owner-directed withdrawals remain available. Switching specialization requires empty stock, no listing or employment offer or pending shipment, and both policies paused; closing an otherwise eligible empty account discards its local policies. Shops cannot post piecework contracts or produce workshop batches. Older specializations and policies remain unchanged.

## Limits

Only local coal is supported. Demand is potential, not a guaranteed sale: municipal competition and household affordability can leave unsold stock. Gross margin is not realized profit: the ledger counts cash inputs immediately, not cost of goods sold or inventory valuation. No dedicated shop work shifts, shop staff, wholesale solicitation, freight optimization, or automatic owner drawings yet. The demo uses a finite manually posted wholesale lot; existing automatic mine listings also qualify when priced below retail. No universal occupational or economic rule is imposed on independently operated games. No new runtime dependency or central service. Browser UI interaction is not asserted as verified.

**v0.32 extension:** explicitly opted-in shops can use local-world private freight; see [SHOP-FREIGHT.md](SHOP-FREIGHT.md). All original local-only authorizations remain valid.
