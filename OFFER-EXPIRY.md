# Time-limited commercial offers (v0.27.0)

An independent business should not have to keep its stock locked indefinitely while another world is offline or uninterested. A controlled business owner can now explicitly delegate cancellation of uncommitted offers after a chosen number of seller-local turns. Existing businesses, mandates and manual offers acquire no new permissions.

## Play the scenario

Requires Node.js 22 and Python 3, as before. In two terminals, from the extracted source directory:

```sh
python private_commerce_demo.py --data expiry-worlds
```

```sh
python expiry_walkthrough.py
```

Use a fresh data directory for the walkthrough. It refuses to change an already advanced or non-fresh world. The demo sets up a forge and mine using public game commands, takes control of each owner to authorize policies, and releases them. The player then deliberately interrupts the relay between acceptance and commit. This is a test of an interrupted commercial relationship, not a new settlement protocol. The first authorization exhausts its one-offer budget; the walkthrough takes control to grant a second authorization and completes that trade. Both worlds remain independently playable after the walkthrough. Stop and relaunch using the same directory to resume.

Visit `http://127.0.0.1:8081/mandates` for the seller's mandate journal and `http://127.0.0.1:8082/purchases` for the buyer. The seller's new checkbox enables an integer lifetime of 1–12 seller turns. The journal shows each time-limited offer's deadline and actual transfer state. `/private-border` and `/federation` retain manual recovery controls. The existing relay can deliver cancellation evidence:

```sh
python gcp_relay.py http://127.0.0.1:8081 http://127.0.0.1:8082 TRANSFER_KEY
```

## Executed scenario

The live demo issued its first offer on seller turn 7, and cancelled it on turn 9. The buyer had independently accepted before expiry but its acceptance was not relayed. Its coal remained reserved until it received the signed cancellation. Replaying that evidence did not refund again. A newly authorized second trade completed; the buyer ended with 3 coal and 2 tools, at its original turn 6. Advancing the seller past the second deadline did not undo the committed trade. Money was conserved and the persistent launcher retained both saves and identities on restart. See `verification/v27-demo.log` and `verification/v27-suites/expiry_http_test.py.log` for actual output. A separate unchanged Python Haven authority processed cancellation before seeing the offer, then rejected the stale offer without losing stock or advancing its clock.

## Decisions

- Deadline = offer issuance turn + authorized lifetime. On an advancing local command the authority runs its ordinary local economy, then cancels overdue seller-side `offered` records before processing new recurring offers. No wall-clock or remote-clock comparison is used. In particular, a two-week electric-world turn is still one authority turn.
- Cancellation restores the seller's escrow through the existing signed cancellation path. If an acceptance was already issued remotely, the buyer must still receive a signed cancellation to refund its own escrow. A seller-side `committed` record is terminal with respect to expiry even if its remote finish has not arrived. All three cases use the original GCP federation/1 messages.
- An expired offer counts against the same lifetime offer budget, exactly like manual cancellation. A still-active recurring mandate may create another authorized offer on the expiry turn if it has remaining budget and inventory. Revocation stops new offers but leaves already-authorized expiry active for earlier offers. Manual offers are not affected.
- First authorization with `offerLifetime` sets local save schema 21. Omission means indefinite (old behaviour). Policy creation requires control of the business owner, as before; policy ID retries must contain identical terms. Existing saves are loaded unchanged until opt-in. Back up before upgrading; old versions cannot open schema 21.
- Fixed, surplus and demand-only seller mandates share the same expiry semantics. Demand request replay retains its original transfer ID and terminal state; a new demand request is needed to solicit a replacement. A buyer whose advertised demand has not changed may need a new local turn to produce a new request ID.

## Limitations

An offline seller does not advance or expire offers; the policy is simulation time, not a network timeout. An offline buyer does not automatically receive cancellation; run the existing relay or matching client when both authorities are available. A late accept can still arrive after seller cancellation; the existing signed evidence resolves it. No global clock, background networking, auction, remote expiry promise, or authentication has been added. The browser interaction smoke test was attempted but localhost navigation was blocked by administrator policy; live HTTP and persistence tests passed. The next gameplay focus should be ordinary inhabitants' household needs, expenses, employment and access to services, rather than further trade optimization.
