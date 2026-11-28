# Recurring household retail (v0.30.0)

## Play

Run `SAVE=retail-world.json node server.js`, then `python household_retail_walkthrough.py` against the fresh world. The walkthrough creates a mine, brings a wage earner to its town, rents a home, opts both sides in and advances four weeks. The mine remains player-directed for its job; its retail policy runs independently. After the demonstration, retail is paused; reauthorize it at `/market` to continue. The customer can opt out on `/citizen`.

In `/market`, take control of a mine owner and cancel any existing manual listing. Authorize a price of 1–3 cash, maximum weekly offer of 1–12 coal, and retained coal of 0–24. This does not authorize business auto-funding, work, employment, cross-border trade or freight. After actual local production, the policy publishes at most one coal per eligible household, up to the cap and available surplus above the largest local reserve and existing seller/purchase policy export floors. A household with a private-heating budget independently checks food, rent, savings, price and available supply before purchase. Payment and stock transfer use the existing household settlement. Recurring offers are household-only, not wholesale inventory; other businesses cannot buy them. No remote consumer or central marketplace is involved.

Pause or cancel immediately withdraws the retail listing. A manual listing cannot silently replace an enabled policy. A mine cannot change specialty while retail is enabled. A paused policy can be discarded by changing specialty or closing the firm. Existing automatic wholesale behavior resumes under its original rules after pause. Existing manual household-enabled listings are unaffected.

## Verified outcome

Four successive sales after a single authorization: Ada, an ordinary worker and tenant, purchased one coal in each of weeks 6–9. Ellen's cumulative business revenue reached 4, coal inventory rose from 2 initially to 6, Ada's cash reached 22, and total money stayed constant. The independent electric world did not change. A restart midway preserved the policy; the final pause stopped private sales. A separate standalone walkthrough and exact restart succeeded with no federation identity.

A targeted test also creates a real signed export authorization after a retail offer is published, checks that the new floor blocks its consumption, creates a signed export offer, verifies the retail process cannot modify the signed record, and cancels it to recover inventory. Floors are conservative estimates for the next permitted export lots, not hard reservations; already committed stock is removed from ordinary stock by existing federation rules. Manual stock disposal and explicit federation operations remain player/authority decisions.

## Limits and next increment

This is recurring direct-from-producer retail, not yet a separate shopkeeper or autonomous wholesale procurement. The system observes potential local household demand, not willingness or ability to pay after essentials, so unsold stock may remain. It uses a fixed authorized price and count, not learning or dynamic pricing. One offer per business remains. Service labor, wages for shop staff, dedicated retail businesses buying wholesale inventory and inventory-cost accounting remain future work. No health mechanic or universal economic law is imposed. Browser navigation was attempted and blocked; HTTP behavior and static UI assets were verified.
