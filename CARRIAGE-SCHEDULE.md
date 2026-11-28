# Autonomous carriage schedules (v0.36.0)

A resident can voluntarily authorize supplemental carriage work without owning a workshop or railway. They choose their minimum pay per delivered unit and maximum number of units to accept in each local week. Once released to autonomous play, they seek the best paying eligible route at either endpoint. Manual contracts remain as before.

## Play

Start `python harbor_demo.py` with fresh demo saves and run `python carriage_schedule_walkthrough.py` in another terminal. The walkthrough authorizes a resident and releases her, then exercises an independent Python Haven barter supply chain and local consumption. Afterward, visit Steam `/freight` and `/citizen`. Alternatively use a standalone world, enable circular economy, labour, employment, business, market and private freight, construct a railway, offer carriage and post work. Control a resident, select them in `/freight`, authorize a schedule and release them via `/citizen`. Advance the local simulation.

## Rules

- A controlled resident explicitly authorizes or pauses their own schedule. Nobody is automatically enrolled. Policy edits do not reset the current week's usage. Taking control stops new automatic job selection; a previously assigned route remains until quit, pause or release and reassessment.
- At the start of each local week, after settlement and before new production, uncontrolled residents reassess autonomous route assignments. Eligible offers must be open, vacant, at an endpoint where the resident lives, within their wage floor and have capacity. Choose highest wage per unit, then offer ID. Rotate resident priority by local week for competing vacancies. Manual assignments are never displaced.
- A consignment booked while an autonomous assignment is active uses the resident's weekly unit allowance immediately. If the entire consignment cannot fit, it is handled by the railway without an assigned resident; no unpaid work is implied. The route itself still has its independent freight capacity. Unstaffed and manual carriage are unchanged.
- Immediate bookings pay the worker from the freight fee. Delayed shipments snapshot the worker and wage at booking and pay on delivery, even after opt-out, relocation, closure, or reassignment. No additional escrow or currency is needed.
- Explicitly pausing removes the automatic assignment, but not accrued commitments. A resident who quits manually with an active schedule can be recruited again after release and the next local week; pause to prevent this.

## Boundaries

This is a weekly cap on autonomous supplemental carriage units, not a general working-hours simulator. Ordinary wage employment, workshops, manual carriage and household actions retain their own existing rules. A rail operator can carry freight without an assigned named worker; worker availability does not gate the railway's capacity. No partial assignment or job splitting; no guaranteed income, commuting, stamina, operating expenses or matching on expected actual demand. Highest nominal wage per unit is not necessarily highest expected income. Transport is still local to an engine, though the goods can participate in independent federation afterward. Browser interaction was not tested.

The new freight storage marker prevents old binaries from silently ignoring schedules; backup before authorizing. No numeric save schema change or signed GCP field change. The independent Python Haven engine, signed messages and relay tools are unmodified.
