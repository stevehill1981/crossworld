# Business ledger (v0.11.0)

`business/1` is an optional local economic profile, requiring `employment/1` (and thus `labour/1` and `circular/1`). The Node authority is still locally playable without any federation connection; Harbor is unaffected. Activate from `/business` after backing up the save. This is a permanent schema upgrade to version 8, not a default migration. Existing workshops get empty accounts with no new cash or goods. Existing employment contracts, historical receipts, personal balances and pending federation transfers survive activation unchanged. Those contracts require newly funded inventory before the next paid batch. Old profiles retain their immediate-purchase/production/sale behavior.

## Play a workshop owner

Start a new Node Steam or combined authority (`node server.js`). In Citizen take control of Ada, choose coal mining. Build an Ironbridge–Millford food railway in Railway, then advance four turns. Ada should have 20 personal cash in a fresh world. Open her workshop (12 cash and one municipal tool). Choose rest if you want an employee; or select workshop work to operate it yourself. Activate circular economy, labour and private employment in their respective games, then activate private business accounts in Business ledger. In Workshop exchange post a job at 3 cash per batch, take control of Thomas, travel him to Ironbridge, and accept the offer. Back in Business ledger choose Ada, fund the business with 6 cash, buy one coal and advance time. Thomas receives 3 cash when he produces two private tools. The owner can still work elsewhere. Sell the tools from the Business ledger when the town can buy them. Withdraw available cash to pay living expenses, or retain it to fund further batches. No need to involve other games beyond the existing shared world state. The precise market price varies with stock.

This is a working-capital game: you can pay wages and make goods before any revenue arrives. There is no automatic sale in the controlled owner's default manual mode. A council cannot use tools in private inventory. The business can hold stock until there is municipal demand, sell it, or donate it. A workshop is not an independent legal person or world authority; it is a separate local account owned by a resident.

## Rules and accounting

- Each existing or newly opened workshop has one account keyed by the owner's stable citizen ID and fixed workshop town. Opening cost remains 12 personal cash and one town tool. Initial business cash and stock are zero. Relocation does not move assets; existing employment rules end local contracts when the owner or worker moves. The owner can manage the account remotely, but work still requires a local owner or valid local employee.
- Personal-to-business and business-to-personal transfers are positive safe integer amounts no greater than the source balance. The private account is included in Treasury's total money; opening supply is unchanged.
- Purchase 1–12 coal units from the workshop's municipal stock, respecting the existing coal consumption reserve. Sell 1–12 tools to the same town, subject to the existing stock target (maximum twice `4 + total industry`) and town cash. Reprice per unit using the existing coal/tool quote thresholds. An order is atomic: no partial fills, even when the last unit would violate a constraint. A single-tool sale can succeed when a two-tool batch would not. The displayed quote is indicative, not a locked order price. No money or goods are created by exchange.
- One batch consumes one stored coal and creates two stored tools, subject to 24-unit capacity per commodity. A worker is paid their contracted rate from business cash at production, even if there is no municipal buyer. If inputs, storage or payroll are unavailable the batch is idle and no pay is due. The owner can operate the workshop personally with zero separate wage when no employee is contracted. Existing work counters and `lastJob` prevent duplicated paid labour.
- Private tools cannot be used in council construction, railway freight or signed federation barter before being sold or donated into public stock. Federation reserves only municipal stocks and is unchanged. Municipal production still does not consume coal; only workshops model the explicit conversion.
- On closure, stock must first be sold or explicitly donated; any remaining business cash returns to the owner. The contract closes under the inherited rules, and an event retains the final ledger. A donation is an uncompensated transfer into public stock, including for an owner who has relocated. No assets silently vanish at closure.
- Each account records cumulative `contributed`, `withdrawn`, `inputs` (cash paid for coal), `revenue`, `payroll`, and `batches` since activation/opening. The invariant is `cash = contributed - withdrawn - inputs + revenue - payroll`. `operatingCashFlow = revenue - inputs - payroll` is **cash flow**, not profit, because unsold inventory is not valued. Citizen `businessProfit` is retained as historical pre-ledger operating profit; no new batches increment it under this profile. Employment `last.profit` is null for private-inventory production, not zero or a promise of eventual profit.

## Autonomy

Unclaimed owners automatically attempt sales before and after the local work phase. They consider market quotes, current inventory and advertised piecework rate; they restock one coal only with a positive projected margin, limited unsold stock, and available public inputs. They may fund working capital from personal savings above a reserve of two quoted meals plus two rent payments if housed. Existing stock can trigger additional wage funding. After work they may withdraw surplus cash above a buffer of at least six or the advertised wage plus three. This is a heuristic, not an optimized business agent. Controlled owners default to manual trade, but can explicitly enable automatic trading and disable it later. Unclaimed owners do not automatically post vacancies; existing employment autonomy and citizen job preference still decide who works. A controlled worker can always quit. The engine advances only on explicit clock commands.

## HTTP API

`GET /gcp/capabilities` advertises `local.business: /business/report` and the `business` role; active worlds use `crossworld-local/8`. `GET /business/report` is read-only and includes `seq`, `profile`, `eligible`, `enabledTurn`, `capacity`, `people`, `towns` (indicative quotes) and `accounts` (with derived `operatingCashFlow`). Commands use the existing `POST /command` envelope (`id`, `actor`, `type`, and fields). All owner-specific commands require `citizen` and that citizen be player-controlled; `enable` has no citizen requirement.

| type (actor `business`) | Additional fields |
|---|---|
| `enable` | none |
| `fund`, `withdraw` | `amount` positive integer |
| `buy-coal`, `sell-tools` | `quantity` integer 1–12 |
| `donate-stock` | `good` coal/tools, `quantity` positive integer within stock |
| `set-automatic` | `enabled` boolean |

Existing `citizen` commands open/close a workshop and choose work; `employment` commands manage jobs. Existing command receipt semantics apply. Events use `business.enabled`, `business.funded`, `business.withdrawn`, `business.coal-bought`, `business.tools-sold`, `business.batch`, `business.automatic-set`, `business.stock-donated`, and `business.closed`.

## Evidence and limits

`node business_test.js` compares two branches from a deliberately constrained fixture, with the same available money and stock before the sale. It transfers existing cash from the merchant to the town/owner for the experiment and sets initial tool stock to zero. One coal purchased for 1 and employee payroll of 3 yield two private tools. Selling both for 10 gives 6 net operating cash flow and enables housing; holding them prevents construction. The 593-unit money supply is identical in both branches. A separate scenario demonstrates production despite saturated public markets and all-or-nothing rejection of a partial sale. `python business_http_test.py` reproduces a funded batch and sale entirely through HTTP, with no fixture edits, and tests restart/replay plus an in-flight cross-engine barter. See TESTS.md.

Only the coal-to-tools workshop recipe is modelled; the town remains sole exchange counterparty. There is no direct private-to-private purchasing, business credit, warehouse logistics, inventory valuation, payroll guarantees, price negotiation or authenticated multiplayer ownership. Cash conservation is not proof of long-run economic balance. The Node and Python federation wire contract is unchanged. The implementation is local-development software, not a public multiplayer service.

## Optional peer market (v0.12)

The original `business/1` semantics above remain intact unless the local market profile is activated. Accounts may then specialize as private mines, buy or sell stock directly with other same-town firms, and automatically source coal from peer offers. `inputs` records all stock purchases. The local market requires an explicit schema-9 activation; see [MARKET.md](MARKET.md).

## Private border extension (v0.15)

The original public-federation restriction remains in force for ordinary federation actions. With shipment contracts enabled on an independent authority, a controlled owner can explicitly bind their own coal/tools inventory to a barter, without public-stock mediation. See [PRIVATE-BORDER.md](PRIVATE-BORDER.md).
