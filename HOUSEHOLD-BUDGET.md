> v0.29 adds optional private heating purchases; the municipal-only rules below remain the default. See [HOUSEHOLD-MARKET.md](HOUSEHOLD-MARKET.md).

# Household budgets and home heating — v0.28.0

The citizen game should be rewarding without requiring business ownership. This milestone gives an ordinary wage earner a voluntarily delegated recurring expense, a savings goal and observable trade-offs between present comfort and future security. Coal already exists in the local and federated economy; no new commodity, currency or service is required.

## Play

Start a fresh standalone server in one terminal (Node 22 or compatible):

```sh
SAVE=household-world.json node server.js
```

Open `http://127.0.0.1:8080/citizen`. Choose Ellen (Ashwick), take control, rent a home, select the security ambition and authorize a household budget. Enter a savings goal of 5 and maximum heat price of 3. Return to autonomy and advance time. Her ordinary manufacturing work earns cash; meals and rent take precedence over heating. The Household budget panel shows actual heated weeks, spending, the current cash balance and the last reason for buying or declining. Take control to revise or pause the standing instruction. You may also play manually; the instruction is active in both modes until paused.

For a reproducible five-week introduction, start with a fresh save and run `python household_walkthrough.py` in another terminal. It opts into the existing fixed-money economy first and plays the same citizen scenario through public HTTP only. Continue in the citizen UI after it exits; restart the server with the same save to retain the resident's history. The walkthrough deliberately refuses an already-advanced or fiscal-enabled save. `SAVE=...` is a path, not a world identifier; choose another name for a new game.

## Rules

- Every opted-in resident may consume one coal per **local week**, after today's meal and rent, before autonomous ambitions. A world that runs two weeks per authority turn can make two decisions. Taking control does not silently cancel a standing instruction; only a controlled citizen can create, change or pause it.
- The resident must have a rented home and zero accumulated hunger. The town must have more coal than its basic aggregate-population requirement (`ceil(pop/3)`), and the price must be within the authorized limit (1–3). The normal municipal coal quote is used, including planned household demand.
- The transaction must leave personal cash at or above `savingsGoal + current food price + next rent`. Food price is the current quote after today's meal, not a prediction guaranteed to hold. Cash moves to the local town treasury and coal is consumed, not placed into a hidden account. No debt or subsidy is created.
- If a purchase is infeasible, the resident skips it and records one outcome: not housed, hungry, no surplus, price limit or savings reserve. No forced work, borrowing, or new punishment is imposed. Heated weeks are a comfort indicator, not a new health model.
- Each active housed resident contributes one unit of planned coal demand to municipal `need()`. This is a conservative demand signal, including residents who may not ultimately buy. Railway transfers, municipal export reservations and local coal quotes already use `need()`. Existing reservations and signed obligations are not revoked if demand increases.
- The savings goal is a **soft floor for heating purchases only**. Existing choices (travel, business funding, rent, food, ambitions) may spend that cash; the resident can have a balance below the goal. The goal is not escrow or a new savings account. The budget never authorizes federation, opens a business, or changes employment.

## Actual results

In the five-week HTTP scenario in a separate steam authority, Ellen worked five weeks and bought five meals. She chose heating in weeks 2, 3 and 5, skipped it for savings in weeks 1 and 4, spent three cash and finished with ten. The unit regression runs a matching scenario without the policy: meals are unchanged, the unheated resident has three more cash and the town has three more coal. Both conserve all money in circular mode.

A second resident in Millford authorized heating. At week 2, six coal would otherwise have been available for a municipal export. The seller refused that offer while one additional unit of heating demand was planned; after the resident voluntarily paused the policy, the same offer became feasible. Cancellation returned all stock; the electric authority's state never changed. See `verification/v28-demo.log`. This demonstrates local consumption influencing federation without a central market or implicit household cross-border permission.

## Limitations and next steps

This is a budget for one discretionary recurring expense, not a household economy with dependants, durable goods, utility networks or credit. Municipal coal is the only purchase source; the resident does not yet compare private merchants or negotiate services. Demand is a planning hint, not a promise of payment. The current quote and housing system are simplified. The new controls were served over HTTP, but actual browser navigation was blocked in the verification environment. Next: ordinary local services and household-to-private-business purchases, so discretionary expenditure can pay another inhabitant rather than only the town.
