# Retail supply chains (v0.32.0)

A shopkeeper can voluntarily extend procurement to directly connected settlements within its own simulation world. Enable private freight (and optionally shipment contracts), build a rail route, authorize a carrier quote, and post a remote-enabled wholesale coal listing. In `/market`, authorize the shop's household retail and procurement, including the new Allow private freight checkbox. All three authorizations are independent. Old policies are local only by default.

## Play

Start a fresh standalone save with `SAVE=shop-freight-world.json node server.js` and run `python shop_freight_walkthrough.py` in a second terminal. Ada produces coal in Ironbridge, Thomas runs a shop in Millford and Ellen lives and works there. The route can carry one unit each week at one cash per unit. Thomas pays one cash for coal plus one for carriage and charges three on retail sale. He starts with six cash, retains two, and orders two units across two weeks. The shipment profile pays the producer and rail account only on delivery two local weeks later. After the second booking the walkthrough pauses procurement and closes the route; both existing deliveries still arrive and heat Ellen's home. Thomas finishes with eight cash and no stock (two cash gross surplus, not net profit). Reopen the carrier offer and reauthorize procurement to continue playing. Use `/shipments` to inspect contracts and `/freight` for rail terms.

## Rules

- Compare local and explicitly reachable remote coal listings by landed unit price (price plus carriage); prefer local on a tie, then seller ID. The same maximum price and positive gross margin rules apply to landed cost.
- Limit orders by current demand eligibility, stock target including all pending inbound goods, per-week procurement cap, actual inventory, supplier federation floors, current route capacity, and cash remaining above the working-capital reserve. Recheck route quote and capacity for each order. Never spend household savings or borrow implicitly.
- Existing freight settlement is used unchanged. Immediate carriage remains supported when shipment contracts are not enabled; otherwise physical stock and payment arrive after two local weeks, and the escrow is conserved on restart. Pausing procurement or closing a route prevents new bookings, not delivery of already committed cargo.
- Retail remains local, consensual and based on actual delivered stock. No remote household purchase is implied.

## Limits

This is one direct rail leg in a single local simulation world, **not** a new cross-authority freight protocol. It does not make a shop automatically accept signed international barter, route through multiple hops, negotiate rates, or employ drivers. Rail fees go into the existing rail account, not a named worker's personal account. The existing fixed integer retail price ceiling of three constrains profitable freight to inexpensive goods and routes. Demand is potential, not a guaranteed sale; local household affordability, municipal competition and supplier availability can change. Scheduling retains the existing town-by-town production order. Third-party engines can ignore the optional local profile. No new runtime dependency, central registry or service.
