# Private employment — employment/1

Crossworld v0.10.0 introduces voluntary, local piecework contracts. The Workshop Exchange is a separate HTTP client at `/employment`. Existing Citizen and Council clients share consequences through the authority, not direct client messaging. Python Harbor and federation/1 are unchanged.

## Play

On a fresh Steam authority (or a combined world), use Citizen to control Ada and choose mining. Build a food railway between Ironbridge and Millford. Advance four turns. Ada has 20 savings and can open a workshop for 12 cash and one local tool. Set her job preference to rest. Enable circular economy in Treasury, labour economy in Labour Office, and private employment in Workshop Exchange. Take control of Thomas and travel to Ironbridge. Select Ada in Workshop Exchange, post a job paying 3 per completed batch, select Thomas and accept it. Advance once. In the verified Steam-only scenario Thomas earns 3, Ada receives 2 net operating profit and the workshop creates 2 tools from 1 coal. The two residents are independently controllable, but the local prototype does not authenticate players.

## Contract rules

- Activation is optional, requires `labour/1` and therefore `circular/1`, upgrades the save to schema 7 and creates an empty offer list. Prior states, money, stocks, events and federation escrow are retained. Back up your save first. Previous profiles are unchanged.
- A controlled resident with a local workshop can post one vacancy, at an integer rate of 1–9 cash per successful batch. A controlled resident in the same town, without a workshop or an existing job, may accept a vacant offer that is not their own. Neither side can change the rate in place. A player may quit, or an owner withdraw the offer; no penalties or debt. A worker leaving the town frees the slot. An owner moving or closing the workshop withdraws the offer (the workshop itself stays behind on relocation, as before).
- When not controlled, residents with the `auto` job preference, no workshop and no existing contract may accept a locally viable offer that pays strictly more than the highest currently affordable municipal wage in that town. A current autonomous employee may quit if the next batch appears unviable or its wage is below that benchmark. Ties between offers are resolved by stable owner ID; candidate priority rotates by local week. Controlled residents are never automatically recruited or dismissed by this heuristic. Owners currently post jobs only through explicit player commands, and can withdraw them through those commands. Releasing control does not withdraw an offer or contract automatically.
- A filled job reserves the worker's work opportunity until it ends, even when a batch fails. Workers can quit before choosing a different municipal job or opening their own workshop. Their old work preference is preserved, except that voluntarily releasing player control restores `auto` as in the existing engine. Owners may work in municipal jobs while a hired worker operates their workshop; the owner cannot also produce a batch personally. Owners with vacant offers may operate their own workshops as before.
- After the local clock advances, the employment phase runs before municipal work and aggregate hiring. It reuses the existing workshop market quote. A batch needs one surplus coal, municipal demand and cash for two tools, positive or zero owner profit after wages, and enough owner cash to cover input cost plus pay. The completed batch transfers the coal purchase and sale proceeds, with net changes `owner += sales - input - wage`, `town -= sales - input`, `worker += wage`. One coal leaves town stock and two tools enter it. The worker's weeks worked increases once, while the owner's business output and profit records reflect the business, not a second labour shift. No cash is minted. An unviable batch changes no cash or stock and pays zero; this is explicitly piecework, not guaranteed weekly employment. Existing town consumption, prices and fiscal flows follow afterwards.

## Local HTTP contract

`GET /employment/report` returns `seq`, `profile` (null if disabled), `eligible`, `enabledTurn`, named `people` with control, job, cash and workshop status, local `towns` with current workshop quotes, and `offers` with `owner`, `town`, `worker` (nullable), `wage`, cumulative `batches`, `paid`, and `last` (nullable; latest attempted batch: `week`, `worker`, `produced`, `wage`, `profit`). Counters accumulate per posting; withdrawal removes the live posting, not historical events. `last` resets on hiring or leaving. Quotes and reports are observational, not reservations.

`POST /command` uses the existing command envelope and idempotent receipts. `actor: "employment"` supports:

| type | fields (in addition to id/actor/type) |
|---|---|
| enable | none; requires labour/1 |
| post-job | citizen (controlled owner ID), wage (integer 1–9) |
| withdraw-job | citizen (controlled owner ID) |
| accept-job | citizen (controlled worker ID), owner (employer ID) |
| quit-job | citizen (controlled worker ID) |

Events: `employment.enabled`, `employment.posted`, `employment.accepted` (includes mode), `employment.batch` (owner, citizen, town, coal, tools, inputCost, sales, wage, profit), `employment.idle`, `employment.ended`, `employment.withdrawn`. Historical `command.accepted` events remain unchanged. Capability discovery advertises `local.employment`, the employment role, and `crossworld-local/7` only when active. The Python standard-library client provides `GCP.employment()`.

## Counterfactual and boundaries

The engine test constructs a depleted Ironbridge with two named residents, an already opened workshop, municipal aggregate wages suspended, both residents explicitly resting, sufficient cash, no tools and abundant coal. The branches differ only in whether Thomas accepts Ada's job. In the private-job branch, Thomas works once for 6 cash, Ada earns 3 net business profit, and two tools enter stock. Council can immediately build housing. Without acceptance neither works, there are zero tools and construction fails. The test asserts the exact stock/cash/worker outcomes and money conservation. This is a controlled fixture, not a forecast of general economic success. The separate HTTP test uses only real gameplay commands, with a rate of 3, and exercises signed cross-engine trade while private employment is active.

The system models just one local named worker per workshop, not a full labour market. Employees have no wages in idle weeks; owner risk is limited because loss-making batches do not run. Autonomous job selection is heuristic, not a personality model. Municipal tools still do not consume raw materials. Workshop inventory is the town's common stock; no independent accounting entity, capital equipment wear, taxes, bargaining, debt, labour law, or remote ownership is modelled. Autonomous entrepreneurship can open workshops, but posting a vacancy is currently a player choice. The local prototype still has no authentication, permissions or public multiplayer safety. Federation remains explicitly trusted and opt-in; private jobs do not cross authority boundaries. No new dependencies.

## Interaction with business/1 (v0.11)

When private business accounts are enabled, contract batches use private inventory and business cash instead of an immediate municipal purchase and sale. The worker gets piecework pay at production; `last.profit` is null, because the output has not yet been sold. The owner manages cash and stock in `/business`. See [BUSINESS.md](BUSINESS.md). Earlier employment-only saves retain the original mechanism.
