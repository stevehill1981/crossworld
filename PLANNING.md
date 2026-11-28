# Learning inventory requirements — v0.21.0

An ordinary forge owner can now delegate *how much* coal to keep, not just whether a particular supplier is authorized. The authority derives a bounded stock target from actual coal consumed in workshop production, including employee-run batches. It rises when work increases and falls when work stops. Nothing is learned from a supplier's claimed demand, nor can a remote client alter the owner’s authorization.

## Play the three-world scenario

From the extracted release (Node.js and Python 3):

```sh
python competition_demo.py --prepare --planning
```

The launcher creates three independent identities and saves in `planning-worlds/` and explicitly authorizes the example policies. The buyer is a forge; the other two authorities are mines. The forge can exchange up to three tools per purchase, receive at least one coal per lot, and hold a forecast target capped at three coal, with a four-turn planning horizon. Each supplier has a finite two-acceptance budget. The mines offer two coal for one tool and one coal for two tools respectively. The player releases the owners to autonomous control before the first match.

In a second terminal:

```sh
python gcp_compete.py http://127.0.0.1:8084 http://127.0.0.1:8081 http://127.0.0.1:8082
```

The buyer's `/purchases` journal shows the effective forecast, owner-authorized cap, observed consumption, projected stock and deficit. The `/business` page shows physical stock and output. Actual tested scenario:

| Stage | Buyer turn | Coal consumed in trailing 4 turns | Forecast target | Physical coal |
|---|---:|---:|---:|---:|
| Before matching | 6 | 2 | 2 | 0 |
| Cheaper supplier settles | 6 | 2 | 2 | 2 |
| One production turn | 7 | 3 | 3 | 1 |
| Second supplier settles | 7 | 3 | 3 | 2 |
| Four idle turns | 11 | 0 | 1 | 2 |

1. Run the client; the cheaper supplier wins and two coal arrive. Repeat the client: the outstanding one-coal offer would fit the *cap* but does not fit the learned target, and is declined without mutating the buyer.
2. Advance the buyer's clock by one turn on its Observatory (`http://127.0.0.1:8084/`). The autonomous forge consumes one coal; its measured demand increases the target to three. Run the same client again. The previously declined offer now settles without individual approval; neither mine's clock has to advance.
3. Optionally take control of Ada on `/citizen`, choose rest, and advance four turns. The forecast drops to its one-coal minimum; the existing two coal remain owned by the business. Releasing control resumes ordinary autonomous life. Existing mandates remain voluntary and revocable; taking control does not itself revoke them.
4. Stop the launcher with Ctrl-C. Restart without `--prepare` using `python competition_demo.py --data planning-worlds` to retain the original identities and saves.

The new HTTP regression and a separate persistent-launcher/standalone-CLI run both executed these stages. See `verification/v21-suites/planning_http_test.py.log` and `verification/v21-demo.log`.

## Create your own policy

Take control of a forge owner in a federated world with shipment contracts enabled. On `/purchases`, authorize the trusted peer, remote settlement, export/import quantities, reserve and acceptance count as before. Enter a stock target (now a **ceiling**) and an adaptive planning horizon of 1–4 authority turns. Only forge coal imports support this option. Leave the horizon blank to preserve fixed-target behavior; leave both fields blank for exact terms. The first adaptive policy upgrades the save to schema 16. No old mandate is silently changed. Back up before enabling the new option.

## Decisions and limits

- The forecast is intentionally deterministic and explainable. It uses successful `business.batch` events for the same owner and settlement from the most recent four authority turns, including the current turn. The journal already records successful input consumption; no new database, telemetry, random decisions or external service is required. Recent history is reset by the owner's business opening, closure or specialization events. A non-forge suspends the adaptive policy.
- `effectiveTargetStock = min(targetStock, max(wantQuantity, ceil(observedCoal * planningTurns / 4)))`. The minimum lot is a cold-start floor. Empty or shorter-than-four-turn histories conservatively count missing observations as zero. A rate-two world can consume twice per authority turn; the forecast intentionally uses authority turns, not standardized international weeks. During an authority turn it reflects batches already completed; HTTP decisions occur outside the synchronous tick.
- Local shipment and federation reservations still count against the forecast. Matching checks the entire signed import lot, existing price bounds, reserves, trusted peer, storage, outstanding commitments and lifetime acceptance budget. The cap still bounds historical signed terms for save validation; the current forecast does not retroactively invalidate a signed acceptance. A lower forecast does not sell, discard, cancel or confiscate stock or obligations.
- Existing fixed-target and exact mandates retain their behavior. The local export-floor rule uses the learned target for forge tool sales while there is a deficit. It is not a universal inventory lock. Local cash-based procurement is unchanged; imported versus local input cost is not compared across barter and currency. Multiple supplier mandates may have different independently authorized caps and horizons.
- This is simple consumption-based forecasting, not supplier reputation, adaptive prices, profit optimization or prediction of unrealized demand. When a forge cannot obtain coal, measured consumption falls, so the minimum lot is the only recovery floor; it may underestimate latent demand. No autonomous discovery, bargaining, continuous network activity or new trust is introduced. Existing trusted-operator/local HTTP security limitations remain.
- `gcp-federation/1`, the purchase and competition request/response contracts, the Python Haven engine and independent relay clients remain unchanged. Other simulation engines need not implement the optional local planning profile to trade with this one. See [GCP-PLANNING-PROFILE.md](GCP-PLANNING-PROFILE.md).
