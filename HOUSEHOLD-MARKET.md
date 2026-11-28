# Household-to-business commerce — v0.29.0

A wage earner can now buy heating directly from a local private producer. The buyer does not need a workshop, business ledger or federation identity. Existing household budgets and existing listings remain unchanged unless each party separately opts in.

## Play

On a fresh save, start `SAVE=household-market-world.json node server.js`, then run `python household_private_walkthrough.py` in another terminal. The walkthrough builds food and coal rail links, invests in local food production, moves Ada to Ashwick, opens Ellen's mine, enables circular money, labour, employment, private business and the peer market, and gives Ada an ordinary wage-earning life. It executes two autonomous heating purchases, then switches private purchasing off to demonstrate opt-out. Continue at `/citizen` (Ada) or `/market` (Ellen). Reauthorize private buying and post more household-enabled coal to continue.

For an existing peer-market save: a controlled owner with coal can post an offer in Local Market with **Allow local household coal purchases**. A controlled resident with a home can enable their budget in Citizen and select **Also buy from local private listings**. Choose a savings goal and price cap, return to autonomy, and advance the world. The offer may also be used by businesses as before. Both parties can stop future sales: the buyer pauses or unchecks private purchasing, the seller cancels or replaces the listing without the household flag.

## Rules and decisions

- The buyer chooses the cheapest eligible private local listing, breaking equal private prices by seller ID, and compares it with the current municipal quote if the town has coal above the basic reserve. A private offer wins a price tie. A higher-priced private offer loses to available municipal supply. Private stock can be consumed when the town cannot sell without breaching its essential reserve.
- Eligibility requires both explicit opt-ins, same town, actual remaining listed coal, and a distinct buyer and seller. No remote delivery, self-trading, forced sale, household debt or new permissions. The posted price remains fixed; the buyer's 1–3 cash cap, food and housing priority and protected cash floor still apply.
- The settlement consumes one real private coal and one listed unit, transfers personal cash into the seller's business cash, increases the seller's revenue ledger by the same amount and removes a fully filled listing. It does not modify town stock or treasury. It executes inside the existing local weekly state transition, so replaying the advance command does not duplicate payment. No new currency or escrow.
- Municipal planned demand is deliberately conservative: every enabled housed resident still contributes one planned unit regardless of anticipated supplier. Existing federation reservations and signed obligations remain valid. Private purchases use actual stock remaining after existing reservations and ordinary business trading, not promises of imported goods.

## Executed demonstration

Ada bought one coal in weeks 6 and 7 from Ellen's mine in Ashwick. Ada's cash after decisions was 19 then 20, while the mine's cumulative revenue rose from zero to one then two. Both listed units were consumed; production continued. Ada worked two weeks without owning any business. The same scenario passed in a standalone game and in a separately persisted authority with a trusted but unaffected independent electric world. The fixed-money economy conserved all cash and restarted exactly. See `verification/v29-demo.log` and `verification/v29-standalone.log`.

## Limitations

This is local retail of one consumable, not a generalized shop or service profession. Sellers explicitly opt in per listing; newly created automatic listings do not inherit permission (a manual listing may be replaced by the existing automation). No household delivery, recurring replenishment contract, price negotiation, or price-learning algorithm. Business customers trade during the work phase before household heating; scarce stock is not yet allocated by a fairness or reservation mechanism. Municipal demand may overestimate actual municipal purchases. The local prototype remains trusted and loopback-only, not a public multiplayer service. Browser navigation was attempted but blocked; actual HTTP and persistence tests passed. No new dependency or mandatory central service.

Next: voluntarily delegated retail replenishment and then local services, with revenue supporting employment and ordinary livelihoods rather than requiring everyone to be a producer.
