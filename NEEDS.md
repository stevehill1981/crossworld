# Need-driven purchasing — v0.20.0

A forge imports coal because it needs an input, not because a supplier happens to have another offer. A business owner can explicitly authorize a stock target, a maximum export quantity per lot, a minimum import quantity per lot, a retained export reserve, a trusted supplier and a finite lifetime acceptance count. All of these restrictions apply simultaneously. The local authority makes the decision at acceptance, based on actual signed terms and projected stock. Neither a relay nor a seller can modify the policy.

## Play the three-world scenario

Requires Node.js and Python 3 (no new dependencies). From the extracted source directory:

```sh
python competition_demo.py --prepare --needs
```

The launcher creates separate Steam-derived authorities, keys and saves in `needs-worlds/`. It explicitly creates the demo mandates and releases the inhabitants. The two mines offer one coal for one and two tools respectively. The forge wants one coal on hand, can pay at most three tools per lot and has two acceptance slots per supplier.

In another terminal:

```sh
python gcp_compete.py http://127.0.0.1:8084 http://127.0.0.1:8081 http://127.0.0.1:8082
```

1. The forge accepts the cheaper offer, obtains one coal and rejects the expensive offer without changing its buyer-side state.
2. Repeat the command. The other offer is still open but is declined because the forge has reached its target. Inspect `http://127.0.0.1:8084/purchases` (target, projected stock, deficit) and `/business` (physical stock and production).
3. Advance the buyer's week using the Observatory at `http://127.0.0.1:8084/`. The autonomous forge uses its coal in production; it now has a deficit of one. Its automatic municipal sales protect stock for the next authorized lot when a deficit exists.
4. Repeat the matching command: the previously declined offer can now settle. The forge receives one coal for two tools without any individual trade approval.
5. Advance either mine's clock to generate subsequent offers within its independent authorization. All three worlds can continue separately. Stop the launcher with Ctrl-C. To restart the same worlds, use `python competition_demo.py --data needs-worlds` without `--prepare`.

The automated HTTP test and actual launcher/standalone CLI demonstration both executed the first four steps successfully. In the tested production week the forge's coal fell from one to zero, batches increased from two to three, and two tools were available for the next transaction. The second seller did not need to advance its clock again. Monetary supply was conserved in all three worlds.

## Custom play

On a federated Node world with shipment contracts enabled, take control of a business owner and open `/purchases`. Select the peer and goods, then enter a maximum number of export units, minimum import units, a stock target, reserve and maximum acceptances. Leaving the target blank preserves the previous exact-term interpretation. The target must be an integer from the minimum import quantity through 24. Authorized lot quantities remain 1–12. The owner can be released to autonomous control; the mandate can later be revoked by taking control again. No existing policy is broadened or activated automatically. An exhausted budget stays exhausted, even after cancellation.

## Decisions and limitations

- Projected import stock is on-hand stock plus the existing shipment/federation inbound reservations. The entire incoming lot must fit the remaining deficit and storage limit. No partial fills, speculative overbuying or automatic network calls.
- With a target present, the two quantity fields are bounds rather than exact terms. Both bounds, pinned supplier and settlements, retained export stock and lifetime count are enforced. Competing offers are ranked by the existing exact integer ratio algorithm; the cheaper offer may win even if it offers fewer units. Multiple suppliers share the same physical inventory, but can have different independently authorized targets. One pending federation commitment per business remains enforced.
- While an active targeted policy has room for at least its minimum import lot, autonomous municipal sales retain the maximum next export commitment plus the reserve, using the largest such floor rather than summing floors. This is not an inventory lock: manual sales, production and other legitimate transactions can still reduce stock. A stale or untrusted supplier can leave stock idle until the owner revokes the policy. This rule currently affects forge tool sales only; it is not a universal inventory planner.
- The first targeted mandate upgrades schema 14 (or an earlier eligible schema) to 15; existing exact policies and seller policies retain their behavior. Retain backups. Old binaries cannot safely interpret these policies and reject schema 15. The new code loads unchanged schema-14 saves and does not upgrade them absent a target.
- The target is player-chosen, not learned from consumption forecasts. No autonomous trust establishment, new supplier negotiation, market search, cross-currency pricing or automatic target optimization. The relay remains explicitly invoked and the batch limit remains four. No authenticated multiplayer or trustless settlement.
- The Python Haven authority, GCP signed wire format and independent matching client remain unchanged. `crossworld-purchase-needs/1` is local capability metadata, not a mandatory federation extension. See [GCP-NEEDS-PROFILE.md](GCP-NEEDS-PROFILE.md).

**v0.21 follow-up:** Fixed-target policies retain the above behavior. For an optional forecast derived from actual coal consumption, see [PLANNING.md](PLANNING.md).
