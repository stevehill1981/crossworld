# Circular economy (experimental, Crossworld 0.8)

## Playing Treasury

Run `node server.js`, visit `http://127.0.0.1:8080/treasury`, and back up the save before clicking Enable circular economy permanently. Treasury is a separate HTTP client; it does not import engine code. It shows municipal balances, household wallets, named citizens' total cash, carrier balances, last local week's household purchases and cumulative construction/maintenance receipts. Select a town and change its aggregate wage rate between 0 and 3 per worker per local week. Advance time from any of the existing clients or Treasury. Changes affect subsequent weekly processing, not past pay. No other games are required to be open.

A reproducible experiment: launch two fresh independent Steam saves, enable circular in both, and set Ashwick's wage to zero in only one. Advance 20 local weeks in each, with no other actions. The default-wage town ends with population 12 and 237 cumulative household purchases; the zero-wage town ends with population 1 and 23 purchases. Both authorities still have 550 total cash. This deliberately extreme policy comparison illustrates purchasing power, not a claim that basic pay guarantees prosperity.

## Rules and accounting

The legacy economy continues unchanged until activation. Activation sets save version 5, records the current money stock and turn, and moves floor(one quarter of treasury cash) into each town's pooled anonymous household wallet. It never transfers named residents' cash or resets history, clock, stock, escrow or receipts. It is permanent in this release; an older server rejects version 5 rather than silently applying legacy rules. Back up before enabling. Existing version 4 remains readable by old engines until explicitly enabled. The newly advertised local profile becomes `crossworld-local/5` only when enabled.

All amounts are nonnegative integer cash units. The initial money stock includes municipal cash, named-citizen cash, household cash, railway and merchant balances, including any unused legacy merchant balance. Money is local to the authority, not a multiverse currency. The federation protocol remains commodity barter.

- Anonymous physical production remains the previous six goods per industry level per local week; the new payroll uses up to four aggregate workers per industry level, capped by anonymous population. Production is not yet constrained by employment or payment.
- Named citizen wages, business costs and proceeds, food purchases, rent and passenger fares are unchanged; all are transfers rather than money creation.
- Anonymous households receive `min(treasury cash, employed aggregate workers * wage)` each week. They spend one cash per unit of food and then coal, up to actual needs, stocks and remaining household cash. Their purchases credit the town treasury. Named citizens subsequently buy their own meals at the existing dynamic price. Any shortage affects the existing population growth rules.
- Construction costs no longer disappear: a railway's 35 cash goes to the two endpoints' household wallets (18 and 17 in command order); council industry and housing payments (25 and 20) go to local households; the legacy combined-mode gate's 40 cash is divided equally across all towns, assigning integer remainder in snapshot order. Tool consumption remains unchanged.
- Railway maintenance pays one cash per route endpoint per local week while the carrier has cash; a combined-mode open gate pays one cash per local week to the first town of that world. These are transfers to household wallets. This is a crude recycling mechanism, not a physical maintenance simulation; unpaid overhead does not suspend operations.
- Weekly order: aggregate production and named jobs, existing freight, carrier overhead, household payroll and purchases, named meals/rent/ambitions, then autonomous named migration. No weekly cash minting remains. Commodity stocks can grow and shrink; the conserved quantity is cash, not all resources.

`GET /fiscal` reports the current seq, profile (`legacy/1` or `circular/1`), money, openingMoney (null in legacy), enabledTurn (null in legacy), rail and merchant balances, and towns with id, name, world, treasury, citizens (sum of named cash), household (null in legacy). In circular mode household contains cash, wage, cumulative payroll, purchases, contracts and maintenance, and last (null before first local week, then workers, payroll, food, foodNeeded, coal, coalNeeded). Purchases is both a quantity and cash total because each unit costs one. No history is fabricated before activation. The profile and roles are advertised via discovery; see GCP.md. There is no new shared federation contract.

## Limitations

Money conservation is not economic balance. A liquidity shortage or missing commodity can shrink a town to its minimum population even when total authority cash is unchanged. Pooled households are not individual agents and their balances remain with towns. Named workers can accumulate cash; household wage changes don't change the named-citizen wage schedule. Price controls, household priority for food, automatic anonymous production, no taxes/credit, simplistic maintenance, an idle merchant balance, and pre-existing population growth rules limit realism. Carrier income may become stranded and there is no insolvency or liquidation system. No actor authentication or public deployment is provided. Further work should target liquidity and actual labor/production constraints, rather than treating a fixed supply of money as an end in itself.

**v0.9 optional extension:** after explicit labour/1 activation, aggregate production and payroll occur together after named jobs and before freight; household purchasing no longer pays a second payroll. The money invariant is unchanged. See [LABOUR.md](LABOUR.md). The original circular-only profile retains the rules above.

## Private business cash (v0.11)

Under optional business/1, business cash is included in `money` and separately reported as `businessCash`. Funding, purchases, payroll, sales and withdrawals transfer existing money. See [BUSINESS.md](BUSINESS.md).
