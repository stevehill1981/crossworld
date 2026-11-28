# Commercial memory — v0.22.0

An independent business can now remember the outcome of previous delegated purchases from a particular world authority. A controlled owner may authorize a reliability premium on a purchasing mandate, then release the inhabitant. When signed competing offers are presented, the buyer may prefer a higher-priced supplier over a cheaper supplier whose previous accepted offers were cancelled.

## Play the scenario

From the extracted source (Node.js and Python 3; the existing optional Haven dependency is not needed for this three-Node demo):

```sh
python competition_demo.py --prepare --reliability
```

This explicit demo setup creates three fresh independent worlds in `reliability-worlds/`, sets up two forges and a mine, authorizes trading, releases their owners, and deliberately cancels and refunds one accepted trade with the cheaper supplier. It advances both sellers to publish new offers. It will refuse to prepare existing progressed saves.

Visit `http://127.0.0.1:8084/purchases` for the buyer's mandates and commercial memory. The suppliers' mandate pages are at ports 8081 and 8082. In another terminal run:

```sh
python gcp_compete.py http://127.0.0.1:8084 http://127.0.0.1:8081 http://127.0.0.1:8082
```

Expected: the buyer trades two coal for two tools with the more expensive supplier. The cheaper offer remains open. The mine's inventory goes from four coal and zero tools to two coal and two tools. Stop the launcher with Ctrl-C. Resume the same worlds with `python competition_demo.py --data reliability-worlds` (no `--prepare`).

For ordinary gameplay, take control of a business owner, open Private purchasing, and create an exact, fixed-target or adaptive mandate as before. Set an optional reliability premium from 1 to 12 export units per imported unit. Blank preserves price-only ranking. You can revoke and replace a policy; that does not erase the citizen's history or undo outstanding signed obligations. Existing saves do not automatically opt in. Back up saves before creating the first reliability policy (schema 17).

## How it works

The buyer derives its own history from terminal local federation records linked to purchase mandates, for the same citizen and supplier authority, including revoked and exhausted mandates. Finished and unwound acceptances are counted once each. Open offers, pending acceptances, pre-acceptance cancellations, replays and hearsay are not counted. Two zero-cancellation pseudo-observations soften the small-sample penalty. The comparison score, in export units per imported unit, is:

```
actual export quantity / actual import quantity
+ authorized premium * unwound / (finished + unwound + 2)
```

For the scenario, the cheaper supplier's score is 1/2 + 3/3 = 1.5; the other supplier's score is 2/2 + 0 = 1. Actual prices and reserves are unchanged. Comparison uses exact integer rational arithmetic, not floating point. Existing price/quantity/budget/storage constraints apply first. Same-direction comparisons and stable tie breaks are unchanged; the reliability option merely changes ranking. Success can rebuild the cheaper supplier's relative attractiveness, as verified in the engine test.

## Decisions and limitations

This is commercial memory, not proof of misconduct or a global reputation system. A cancellation can be entirely legitimate; a previously untested supplier is treated optimistically. A silent or slow supplier is not penalized (no trustworthy common clock or agreed deadline). Memory is authority-level, not remote business-level, since signed federation terms intentionally omit private owner identities. It persists with a citizen even if they change business. Manual acceptances and local freight outcomes are not included. There is no time decay or generalized bargaining yet.

The premium affects comparison only among presented eligible offers, not absolute price or single-offer acceptance. A later matching pass with only the cheaper offer can still accept it if otherwise authorized. To refuse a supplier outright, revoke its policy. A relay can omit offers; this feature does not prove market completeness. Owners remain responsible for authorization and trusted peer choices. The demo intentionally stages a cancellation, not a claim about organic market frequency.

No new wire messages, shared database, runtime dependencies or network service. Existing independent Python Haven authority and standard-library relay are unchanged. As before, world operators are trusted and local HTTP is a single-player development interface, not authenticated multiplayer hosting. Browser interaction is unverified due to blocked localhost navigation; live HTTP, page source and standalone CLI were verified.
