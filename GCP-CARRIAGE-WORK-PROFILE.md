# crossworld-carriage-work/1

Optional local extension advertised at `GET /gcp/capabilities` under `local.carriage`. Public `private-freight/1` and `shipment-contracts/1` profiles are unchanged. No federation identity, shared currency, clock or central registry is needed.

Commands use existing `POST /command` receipts with `actor: "freight"`, unique command `id`, and existing line endpoints `a`, `b` (either order):

| type | Additional fields | Requirement |
| --- | --- | --- |
| post-work | wage (integer 1 to current fee) | Open route; no existing posting |
| accept-work | citizen, offer (posting command ID) | Controlled resident at either endpoint; current open vacancy; no other carriage job |
| quit-work | citizen | Controlled assigned resident; location unrestricted |
| withdraw-work | none | Existing posting |

The standing `policy.work` object is `{id,wage,worker}` with `worker` null or a resident ID. `GET /freight/report` adds `carriage: {profile,active,people}`; people have `id,name,town,controlled,earned` (lifetime cash paid by this extension). Existing reports and fields remain. When an assigned worker is present at either endpoint at booking, a delayed contract additionally contains `worker`, `unitWage`, and `workOffer`. These are immutable terms. Old contracts omit them. Existing `fee` remains the entire fee, not the railway's net earnings. `carriage.paid` records citizen, quantity, wage (total), unitWage, offer, route and quote; delayed delivery also records shipment ID. A rejected or replayed command cannot create a second posting, shipment or payment.

The first successful posting upgrades the freight storage identifier to `private-freight-worker/1`, preventing silent downgrade. This does not change the numeric save schema or public report profile. No new signed message fields or settlement steps; third-party worlds and relays need not implement or understand this profile. See [CARRIAGE-WORK.md](CARRIAGE-WORK.md).
