# Labour economy (experimental, Crossworld 0.9)

## Play

Run `node server.js`, open `http://127.0.0.1:8080/treasury`, enable circular economy if necessary, then open `/labour` and enable labour economy. Select a town and a hiring priority. Advance time. Compare its employment and stocks with its Treasury and Citizen pages. A council can add capacity, but that investment does not guarantee production. The railway can deliver goods that the town cannot manufacture itself. No outside world or other client is required.

Both activation steps are permanent, authority-wide opt-ins. Back up before enabling. Version 6 requires both circular/1 and labour/1; prior engines reject the new version rather than silently applying old rules. Enabling on a v5 save preserves every existing town/citizen field, cash balance, stock, clock, event, receipt and escrow record, adding only the new policy/report fields and activation records. The report starts with `last:null` rather than inventing history. The initial priority is food. Legacy and circular-only saves retain their original rules indefinitely until activated.

## Weekly model

1. Named residents choose work using the existing citizen rules. Municipal jobs pay existing named wages and produce two units each. A named resident working a municipal job uses one of that sector's shared slots. There is still a maximum of one named municipal job per industry level; workshops are separate owner-operated businesses, not municipal jobs. Controlled residents are not forced to change job preferences.
2. Each industry level supplies four total municipal slots. Aggregate capacity per commodity is four times its industry level minus actual named jobs in that commodity. Aggregate available workers equal population minus named residents. The priority sector hires first, followed by the remaining sectors in food, coal, tools order. Each hire must receive the full posted aggregate wage (one to three); zero wage means no aggregate hires or output. Hire up to the minimum of remaining workers, sector capacity and affordable full wages. Each hire yields two units of the sector commodity. Wages are transferred from the town treasury to its pooled household wallet immediately. No automatic industrial output or second aggregate payroll remains in this mode.
3. Freight, carrier overhead, household purchases, named meals and livelihoods, and named migration follow the existing sequence. The latest production report is a snapshot from step 2, before population and stock change due to subsequent actions. Population changes affect the next local week. Electric's clock may run twice per shared turn; the snapshot records its own local week.

The authority still conserves money as defined by circular/1, but commodity production and consumption are not conserved. Named jobs have first access to municipal cash and limited dedicated hiring eligibility. These are deliberate prototype rules, not realistic labour-market claims. All aggregate residents are assumed available for employment; the population has no age, skills, individual preferences, negotiation, commuting or household-level employment histories. A priority can starve another industry; there is no automatic balancing or private employment market. Workshops still use the inherited market and cannot employ other people. Municipal tool production still requires no raw materials. The model may collapse without imports or appropriate policies. No public player authentication is introduced.

## Local API

`GET /labour/report` returns `{seq,profile,eligible,enabledTurn,towns}`. `profile` is `labour/1` or null; `eligible` indicates circular/1 active. Each town includes `id,name,world,pop,industry,stock,wage,labour`. `labour` is null until activation, then `{priority,last}`. `last` is null before the first local week; subsequently it contains `week,available,named,capacity,hired,output,unemployed,payroll`. The four maps contain all three commodities (`food,coal,tools`). `available`, `hired` and `unemployed` are aggregate labour counts, not named workers. `output` is aggregate-only production. `payroll` excludes named wages. `towns[].household.last` in the fiscal report still describes weekly actual aggregate hiring, payroll and purchases. State v6 adds root `labour:{profile,enabledTurn}` and per-town labour objects. No new money accounts.

Commands use the existing `/command` contract: `labour/enable` (no fields) and `labour/set-priority` (`a` town ID, `priority` one of food/coal/tools). Events `labour.enabled`, `labour.priority-set`, and `labour.week` record activation, policy, and actual weekly production (town plus `last` fields). Discovery advertises `local.labour`, the `labour` role and local profile `crossworld-local/6` once enabled. Federation/1 is unchanged. Harbor does not implement this extension.

## Controlled scenario

`node labour_test.js` compares two identical enabled Steam simulations in a deliberately constrained test fixture: Ashwick has four residents (one named, resting), no food, four coal, no tools and one level of each industry. Both branches have the same money and pay three workers one cash each. Only the hiring priority differs.

| After one week | Food first | Tools first |
|---|---:|---:|
| Aggregate food produced | 6 | 0 |
| Aggregate tools produced | 0 | 6 |
| Aggregate food purchased | 2 | 0 |
| Named meals | 1 | 0 |
| Ashwick population | 5 | 3 |
| Aggregate payroll | 3 | 3 |

Both retain total authority money. This demonstrates a real resource-allocation tradeoff, not long-term demographic realism or economic balance. A second 251-turn test covers combined worlds, rail freight, named job capacity and fixed-money accounting.
