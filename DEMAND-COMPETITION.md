# Competing buyers — v0.26.0

A mine with a finite trading budget can now choose between signed requests from independent buyers rather than reserve its surplus for whichever arrives first. The existing demand-only mandate authorizes exactly the same goods, exchange ratio, stock floor, import target, partner scope and lifetime budget as before. Competitive presentation adds no trading permission.

## Play three independently operated worlds

Start from fresh local saves (Node.js and Python 3):

```sh
python competition_demo.py --prepare --demand-competition
# in another terminal:
python gcp_demand_compete.py http://127.0.0.1:8084 http://127.0.0.1:8081 http://127.0.0.1:8082
```

The supplier at port 8084 is a mine with a maximum three-unit lot and a four-tool import target. The two forge owners at ports 8081 and 8082 independently authorize purchases targeting one and three coal respectively. They only need mutual trust with the mine, not with each other. The walkthrough explicitly authorizes these policies and releases all three owners; it refuses non-fresh saves.

The relay deliberately presents the smaller request first. The mine selects the three-unit request and the large buyer independently accepts and settles. The small buyer retains its stock and authorization. Advance the mine by one local turn in its observatory (`http://127.0.0.1:8084/`) and run the same relay command again: the small request now wins and one coal is exchanged for one tool. The mine's two-offer budget is exhausted. The two buyers' clocks do not advance. No money is created or destroyed. Inspect `/mandates` or `/purchases` on the respective worlds. Stop with Ctrl-C; resume with `python competition_demo.py --demand-competition` (omit `--prepare`). If using a custom `--data` path, use it again when resuming. The relay uses only public local HTTP endpoints, not private keys or save files.

## Decisions

Compare candidate requests *within* each ready local mandate, maximizing the feasible number of integral lots at that mandate's fixed exchange ratio. Equal lots use lexicographic `buyer:id` order, independent of relay input order. Multiple mandates are evaluated in local creation order, with one offer per request and existing per-owner pending/turn limits. All signatures, trust, destinations and request identities are validated before mutation. Losing requests reserve nothing; no-match is nonterminal. Existing fulfilled requests return their current settlement status. The independent buyer may still reject the signed offer; the existing acceptance/commit/finish or cancel/unwind protocol handles actual settlement.

No new authorization field, migration, global marketplace, common clock or protocol change to signed demand or signed barter. The new optional batch API is documented in [GCP-DEMAND-COMPETITION-PROFILE.md](GCP-DEMAND-COMPETITION-PROFILE.md). The single-request response endpoint is preserved, so existing clients still work.

## Limitations

This is a bounded quantity comparison, not an auction, profit optimizer, bargaining system or global market. An operator chooses which endpoints and requests to present, and a relay can omit competitors. There is no promise of fairness; a recurring large request could starve smaller buyers. Prices are fixed by local mandates. Stale requests and unaccepted offers remain possible; automatic expiry is deferred pending explicit lifetime-policy design and late-acceptance recovery testing. Existing operator endpoints remain unauthenticated and localhost-only. Haven and the original federation engine are unchanged; Haven has not implemented batch demand response. Browser smoke test was blocked by administrator policy; live HTTP and CLI demonstration passed.

Next: voluntary local offer expiry with signed cancellation/recovery; broaden ordinary household consumption and recurring work rather than treating business ownership as the only meaningful role.
