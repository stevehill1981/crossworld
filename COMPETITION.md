# Competitive private purchasing — v0.19.0

A buyer can now compare simultaneous offers from independent suppliers instead of accepting whichever relay arrives first. This is bounded commercial decision-making, not an auction or a universal market. Existing exact-term mandates provide consent and define the allowed terms. No mandates or trades are created by upgrading the software.

## Play it

From the extracted source, with Node 18+ and Python 3.10+:

```sh
python competition_demo.py --prepare
```

This explicitly initializes three local independent demo worlds (with separate keys, saves and clocks), pairs each supplier with the buyer, establishes two private tool suppliers and a private coal-producing buyer, authorizes one lot per relationship, releases all three owners, and advances the suppliers to generate signed offers. The cheaper supplier asks for one coal for two tools; the other asks for two coal for two tools. The buyer starts with four coal and no tools. Inspect the worlds at:

- Cheap supplier: `http://127.0.0.1:8081/mandates`
- Other supplier: `http://127.0.0.1:8082/mandates`
- Buyer: `http://127.0.0.1:8084/purchases`

In another terminal run:

```sh
python gcp_compete.py http://127.0.0.1:8084 http://127.0.0.1:8081 http://127.0.0.1:8082
```

The buyer chooses the cheaper authorized offer, not the first supplier on the command line. It receives two tools and spends one coal. The other supplier's offer remains open with its inventory reserved; that supplier can independently cancel or wait. Re-running the client is a *new* pass: the other offer may then be accepted under its own still-active mandate. To prevent that, the buyer may take control of the owner and revoke that mandate. To continue any of the games, use `/citizen`, `/business`, `/market` or the observatory `/` of that authority. Stop with Ctrl-C; restart without `--prepare` to retain saves. `--data` selects an alternate data directory. Do not reuse a directory that contains unrelated keys/saves. These are local demo identities, not production credentials.

## Decision rules

The existing exact-term purchase policies remain the only authorization. A policy must be live, trusted, locally feasible and have remaining lots. Each signed offer is first mapped to the first eligible local mandate, as in single-offer matching. The buyer groups candidates by assigned business, prioritizes the earliest authorized eligible direction if directions differ (there is no common unit of account), then compares export quantity divided by imported quantity for that direction using integer cross multiplication. Ties prefer a smaller total export commitment, then the lexicographically smaller transfer key. At most one new acceptance per business per batch. An existing pending commitment blocks new matches for that business, and duplicate transfer IDs within a batch are rejected. Every candidate's signature and destination are verified before any acceptance, including losing offers. A batch runs on a cloned state and commits by the same local atomic save replacement as existing federation actions.

The policy budgets, stock floor and capacity checks are unchanged. Each accepted lot counts against its own mandate even if cancelled later. Manual single-offer acceptance remains available. This is an optional new endpoint action, no schema migration beyond existing v14 and no signed-wire changes. All prior worlds and games remain independently playable. A relay may propose a subset of available signed offers; the local buyer, not the relay, selects from the presented batch. No automatic discovery, bargaining, shared currency, global clearinghouse, cross-supplier budget or guarantee of globally optimal price is claimed. Terms are preauthorized exactly, not inferred from prices. Comparison is not a live quote or fresh stock verification; a concurrent seller cancellation can unwind an acceptance by the existing protocol. Losing offers do not automatically cancel or release seller reserves. A seller can elect not to participate or cancel its own offer. No remote trust is created by the matching client. Existing local HTTP endpoints remain unauthenticated and loopback-only; do not expose them to untrusted users or networks.

## Verified scenario

The real three-process test starts the buyer with 4 coal, 0 tools. Both suppliers have signed offers for 2 tools. With the expensive offer deliberately presented first, the buyer still selects the one-coal offer. After restart and settlement it has 3 coal, 2 tools; the expensive offer is still open. A separate later pass buys the second lot, leaving 1 coal and 4 tools. All three money supplies are unchanged, and the buyer's clock and public stock are unchanged. The demo launcher and standalone CLI were also executed against three actual local processes; see verification logs. The Python Haven engine remains unchanged; it supports the previous single-offer profile, not competitive batches.
