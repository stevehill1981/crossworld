# crossworld-shopkeeper/1

Optional Crossworld-local capability advertised under `local.householdBudget.privateHeat.retail.shop` in `GET /gcp/capabilities`. It changes no signed GCP message or settlement protocol. Third-party engines may omit it entirely; independent clients can discover and use the local HTTP commands.

`POST /command` with unique command ID, `actor: "market"`, `type: "specialize"`, `citizen`, `specialty: "shop"` requires a controlled local business and the existing empty-inventory/no-listing/no-employment/no-shipment conditions. `type: "set-procurement"` requires the controlled shop owner and fields `enabled` (boolean), `targetStock` (integer 1–24), `maxQuantity` (integer 1–12), `maxUnitPrice` (integer 1–3), `cashReserve` (integer 0–1000). The save holds the optional `procurement` object with `profile` and these fields. Pausing uses the same fields with `enabled: false`. `GET /market/report` and `/business/report` expose the account and policies. The existing `set-retail` command now also accepts shops. No existing schema number changes; previous saves lack the optional object. Older binaries may reject a new shop specialty; save a backup before specializing.

Procurement is a once-per-local-week engine decision, not a new remote trading endpoint. Existing `market.filled` events have `mode: "shop-procurement"`; no new federation event semantics. Signed GCP obligations and actual escrowed goods remain governed by the original protocol. See SHOPKEEPER.md for local economic rules and limitations.

Optional v0.32 extension: [crossworld-shop-freight/1](GCP-SHOP-FREIGHT-PROFILE.md) adds explicitly authorized direct-route freight procurement; missing extension fields retain local-only semantics.
