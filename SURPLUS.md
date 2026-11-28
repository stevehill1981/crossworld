# Surplus selling — v0.24.0

Business owners can now authorize a flexible barter mandate on `/mandates`. The citizen's local authority chooses the number of whole lots to export based on physical surplus, current import need and storage reservations. It signs the resulting ordinary GCP offer; the recipient decides independently whether to accept. No central marketplace or shared clock is required.

## Play the verified example

With Node.js and Python 3, open two terminals from the extracted release:

```sh
python private_commerce_demo.py --data surplus-worlds
```

```sh
python surplus_walkthrough.py
```

The walkthrough explicitly prepares two fresh, independently keyed local Steam authorities, opens a mine and a forge, funds and works both businesses, and authorizes voluntary trading on both sides. It releases both inhabitants to autonomous control and advances only the seller during the trade sequence. The first signed offer is three coal for three tools; after settlement, the mine needs only one more tool to reach its target, so the next signed offer is one coal for one tool. The forge receives four coal and spends its four tools; its clock stays fixed. Inspect the seller at http://127.0.0.1:8081/mandates and buyer at http://127.0.0.1:8082/purchases. Both remain independently playable. Stop with Ctrl-C and restart with the same `--data` path to retain their saves. The walkthrough refuses to initialize non-fresh worlds; it is not a reset command.

You can also configure the feature manually on an existing federated Node world with shipment contracts enabled. Take control of a business owner, select the trusted authority and settlement, and check **Size offers from surplus and import need**. Enter the export and import quantities for one lot, a retained export floor, maximum lots per offer, an import stock target and a lifetime number of offers. For example, one coal for one tool, batch limit three, target four tools, keep zero coal and two offers. Authorizing this mode upgrades the save to schema 19; back up first. Existing fixed offers and purchase policies keep their old semantics.

## Decisions and limits

- Lots are integral and maintain a fixed owner-approved exchange ratio. At most one outstanding private transfer per owner and one delegated offer per authority turn; cancellation counts against the finite lifetime offer budget. A larger batch still counts as one offer. Total authorized export is at most `maxLots * batchLimit * giveQuantity`; import is similarly bounded.
- Import target is a cap for this mandate's prospective new offer, not a global inventory invariant. Local purchases, production and existing commitments can raise stock independently. In-transit shipments and relevant reservations reduce headroom; signed obligations never resize or disappear when needs change.
- New offers stop when the target is met, stock is insufficient, the trust relationship is unavailable, the mandate is exhausted or revoked, or an older transfer is outstanding. Automatic municipal forge sales protect the next useful export quantity while there is import need. Other local market fills can consume stock before a new offer is issued. This is not a reservation until a signed offer exists.
- The local citizen still chooses work under the existing livelihood rules. An export mandate does not force production, travel or work. No solicitation, dynamic pricing, negotiation, remote demand discovery, or partial acceptance of an already signed offer. Seller policy is pinned to a trusted peer and settlement; discovery applies on the buyer side only.
- Matching is still explicitly invoked by a user/independent relay. The local API is for a trusted localhost operator, not authenticated multiplayer. GCP federation/1 continues to use trusted authority settlement, not a trustless cross-world transaction system.

See [GCP-SURPLUS-PROFILE.md](GCP-SURPLUS-PROFILE.md) for the local capability, bounds and conformance details. See [TESTS.md](TESTS.md) for verification.
