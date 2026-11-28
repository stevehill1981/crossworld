# Haven Cooperative — Harbor authority

Crossworld v0.7.0, 27 November 2026.

## Why a separate engine?

The federation experiment should not require developers to adopt Crossworld's JavaScript data model, economy, or clock. Harbor is an independently implemented Python simulation that implements the published-in-this-release federation/1 HTTP and signed-message contract. It uses `cryptography` for Ed25519; it imports no Crossworld simulation, federation, or client code. The integration test uses the existing client and Node test harness purely as external test drivers.

## Run

Python 3.10+ and the dependency in `harbor-requirements.txt` are required. Tested with Python 3.13 and cryptography 46.0.4. Node 18+ is needed only for the cross-engine demo.

```sh
python -m pip install -r harbor-requirements.txt
python harbor.py init harbor.identity.json
python harbor.py serve harbor.identity.json harbor.save.json --port 8083
```

Open http://127.0.0.1:8083/. No peers need to be configured to play. For a paired demo use `python harbor_demo.py`. To manually trust a peer, stop the server, verify the peer fingerprint out of band, run `python harbor.py trust harbor.identity.json peer.pub.pem`, and restart. The peer must separately pin Harbor's public key. Do not share the private identity JSON, run two processes on a save/key, or roll back a federated save.

## Local game

Start with 12 food, 2 coal, 12 tools and 4 crew. Exactly four crew must be allocated to fishing, salvage or forging. A tick advances one local week: each fisher produces three food (one in an unprotected storm), each salvager produces one coal, and each forge worker converts up to two available coal into three tools. Four food are then consumed, limited by available stock; missed meals accumulate as a record. Every third week is a storm. Build one permanent breakwater for three tools to restore full fishing output in storms. This is a cooperative labour/resource economy with no money, wages, or central victory condition. All local stock is shared, not individual inventory. Four named residents now participate in this economy; no population loss, fatigue, death, maintenance, or endgame yet. Goods committed to external trade cannot be used locally while held in escrow. Exports retain a reserve of four food; coal and tools can be exported down to zero by explicit player choice.

## Individual play and cooperative planning

Open `/resident` in another browser tab. Mara, Ivo, Nell and Kit have stable local IDs `crew-1` through `crew-4`. Each has a job, control flag, meals, missed meals, hunger, weeks and cumulative units contributed. The individual page reads the same authority over HTTP, and has its own history, occupation and control commands. A player can choose fishing, salvage or forging; release returns assignment authority to the cooperative. Both pages can advance the shared local clock. There is no separate account system or exclusive identity-bound claim.

Manual mode remains the default for new and upgraded saves. A manager's allocation request assigns only uncontrolled people, retains existing jobs where possible, and rejects requests that conflict with a controlled job. An accepted allocation switches planning to manual. A controlled resident's job choice immediately changes the displayed aggregate allocation. Released residents retain the last job until reassigned. A fully controlled crew is never reassigned by the planner.

Autonomous mode enumerates at most 81 possible assignments for unclaimed residents at each weekly tick. It evaluates the known upcoming storm, current unreserved stock and existing breakwater. Lexicographic priorities are: avoid missed meals, aim for eight food in reserve after meals, retain two coal, aim for twelve tools, minimize summed excess units beyond those targets, then minimize assignment-count changes. These target values are provisional, not economic calibration. All residents work in some occupation, so surplus stock may grow; there is no leisure, maintenance or market pricing. The planner is cooperative, not a model of independently optimizing personal ambitions.

Each week assigns actual catch, salvage and successful forging to named workers. Forge priority rotates by week when fuel is scarce. Meals go to those with the highest current hunger first, with rotating priority among ties; a player is not automatically favored. An eaten meal reduces hunger by one (minimum zero), a missed meal increases it by one. The mixed-unit `produced` counter is not a score or currency; weekly records preserve the specific occupation. Counters reconcile with aggregate production and consumption.

### Save continuity

The `harbor/1` snapshot gains additive fields `people`, `planning` and `individualHistory:{sinceWeek,priorMeals,priorMissed}`. Old saves retain the exact old allocation, week, stock, events, transfers, receipts and aggregate meal totals. Personal histories begin at the migration week, rather than inventing individual outcomes for old weeks. The migration is persisted at load, with the same authority binding. Back up before upgrade; **do not downgrade** a save with these new fields to v0.6 because it cannot maintain the resident invariants. Federation wire format is unchanged.

### Reproduce the experiments

1. On a fresh Harbor authority, allocate all four workers to forge and advance three weeks. Food is now zero. In the resident page, control Mara and choose fishing. Advance one more week: three residents eat. A separate clean authority with the same initial allocation and no job change feeds nobody that week.
2. From two clean authorities with all four workers assigned to forge and Mara controlled, enable autonomous planning in only one. Advance each 60 weeks. The planner branch feeds all 240 meals; the deliberately unchanged manual branch feeds only its initial 12 meals. Mara remains a forge worker in both. This is a stress test, not a comparison with an attentive human manager. It proves opt-out and deterministic resource allocation in this scenario, not general economic sustainability.

## Local API (not portable across engines)

`GET /state`: `schema: "harbor/1"`, authority, week, stock, crew, allocation, fed (cumulative meals), shortages (cumulative missed meals), breakwater (0/1), events, transfers, receipts, `people`, `planning`, `individualHistory`.

`POST /command`: JSON containing `id` (1–80 ASCII letters/digits/hyphen/underscore), `actor: "cooperative"`, `type` and any fields:

- `allocate`: `allocation: {fish: 2, salvage: 1, forge: 1}` (nonnegative integer counts summing to 4).
- `tick`: advance one week.
- `build-breakwater`: spend 3 tools, once.
- `set-planning`: `planning` is `manual` or `autonomous`.

Resident commands use `actor:"resident"`, `resident` (crew ID), `id`, `type` and any fields:

- `take-control`: only when not already controlled.
- `release`: only while controlled.
- `choose-job`: `job` (`fish`, `salvage`, `forge`), only while controlled.

`GET /gcp/capabilities` advertises both roles and the independent local profile. See [DISCOVERY.md](DISCOVERY.md).

Successful results: `{ok:true,week}`. A repeat with the same ID and identical request returns the recorded result; conflicting reuse rejects. Invalid requests do not commit a state change. This is stricter than the inherited Node command receipt semantics. `GET /federation/status` and `POST /federation/action` follow FEDERATION.md. Local settlement ID is `haven` and scenario ID is `harbor`. Identity is the public-key fingerprint, not the scenario ID.

## Reproduce the cross-engine effect

In the black-box test, Steam supplies a net five coal for four tools over two completed exchanges. Haven starts with two coal, ends trading with seven, and allocates two fishers and two forge workers, with no salvage. Build a breakwater and advance two weeks. Haven forges nine tools from six coal. An isolated clean authority with the same labour and construction choices has only two coal, so forges three tools. Production events, not net stock, are compared. Both worlds have the same local week, and Steam has not advanced at all. The test then stops Steam and advances Haven again.

## Boundaries and weaknesses

The authority is localhost-only and trusts local operator access. No user authentication, automatic peer discovery or trust, automatic relay, malicious-authority resistance, key rotation, distributed atomicity or escrow timeout. A disappeared seller may lock buyer goods. The save uses a single writer and same-directory atomic replacement with file fsync but no directory fsync or interprocess lock. Both journals and command receipts are unbounded. The launcher uses separate saves and identity files; incomplete setups require manual recovery. Harbor is a small game, not a balanced or production-ready economy. Browser interaction was not verified because Chromium loopback navigation was blocked; the actual HTTP endpoints and static HTML were tested. No external publication performed.
