# Demand-led commerce — v0.25.0

A forge's need for coal can now create a commercial opportunity rather than merely consume an already published offer. Its inhabitant can publish an advisory request to a trusted supplier; a mine's inhabitant can respond if its own surplus and import needs permit. Neither business must name the other in its authorization. Neither can force the other to trade.

## Play the persistent demo

Prerequisites: Node.js and Python 3; install `harbor-requirements.txt` only if also running the Haven demonstration or cross-engine tests. Use a fresh directory:

```sh
python private_commerce_demo.py --data demand-worlds
# in another terminal:
python demand_walkthrough.py
```

The walkthrough sets up a mine and forge through public local gameplay APIs, opts both in, releases their owners, advances the seller and exchanges two lots (3 coal for 3 tools, then 1 for 1). No offer exists before the relay presents a signed request. Buyer stock rises 0 → 3 → 4; the buyer clock does not advance; both money totals remain unchanged. It refuses already advanced saves. Relaunch without rerunning the fresh-world walkthrough to keep playing the saved worlds. The demo does not expose keys or publish anything.

## Play manually

Enable the preceding profiles up to shipment contracts in each federated world. Create and fund a business, arrange mutually trusted identities using the existing federation setup, and produce inventory. At the mine's `/mandates`, choose the controlled owner, `All trusted authorities (demand only)`, coal for tools at 1:1, surplus mode, batch limit three, import target four, budget two, and the signed-request checkbox. At the forge's `/purchases`, select the controlled owner, all trusted authorities, tools (maximum three) for coal (minimum one), target four, budget two, and the demand-advertising checkbox. Release both owners in `/citizen`. Advance the seller clock once, then invoke:

```sh
python gcp_demand.py http://127.0.0.1:8082 http://127.0.0.1:8081
```

Advance the seller once more and run the same command again. The buyer needs only one unit this time. The client presents signed requests to explicitly selected authorities and passes ordinary signed offers through the existing competitive matching/relay path. It does not sign, authorize, set prices or advance time. It recovers accepted commitments before asking for new offers. Inspect the journals and inventories independently; revoke policies by taking control of the owner. Existing commitments remain valid. Do not rerun the walkthrough on non-fresh saves.

## Design decisions

Demand publication is a separate affirmative opt-in, not inferred from a purchase mandate. A seller can choose demand-only mode to avoid unsolicited reservations and authorize either a named buyer or any explicitly trusted buyer, with one shared budget. Demand is read-only until a supplier independently reserves goods in a concrete signed offer. A relay is replaceable; there is no global exchange or centrally allocated citizen identity. Local production, purchasing forecasts, supplier memory, prices, private stock, and clocks remain local. Ordinary GCP settlement is unchanged and a game can ignore this extension entirely.

First opt-in upgrades only that local save to schema 20. Back up before opting in; earlier versions cannot read it. There is no automatic opt-in or migration of existing policies. The two opt-ins are independent and can coexist with older policies. The profile is documented in [GCP-DEMAND-PROFILE.md](GCP-DEMAND-PROFILE.md).

## Limitations and next work

Demand is pulled manually, not continuously advertised. No bargaining, dynamic price discovery, cryptographic expiry, unsolicited push, order book, or automatic trust. A valid stale request can reserve an offer; a current buyer may refuse and the seller must cancel stale/losing offers. Seller selection among requests is first eligible relay order, not a fair market or profit optimizer. Existing localhost operator interfaces remain unauthenticated; do not expose them publicly. The independent Python test signs a demand advisory, but Haven itself remains an unchanged settlement authority, not an autonomous demand publisher. Browser smoke test could not navigate localhost under administrator policy; live HTTP gameplay and syntax checks passed.

Next: introduce seller-side comparison of competing signed requests and a bounded local offer lifetime/cancellation policy, without weakening commitments or using remote clock comparisons. Improve economy beyond barter: ordinary households' needs, recurring labour and consumer commerce.
