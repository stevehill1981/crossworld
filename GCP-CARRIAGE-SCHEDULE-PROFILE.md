# Optional crossworld-carriage-schedule/1

This local extension is advertised at `GET /gcp/capabilities`, `local.carriage.schedule`. It imposes no obligations on independent worlds or GCP federation participants. A third-party engine may omit it or use its own labour model. No network authority, common clock or shared ownership is necessary.

`POST /command` with the existing command envelope:

```json
{"id":"resident-schedule-1","actor":"freight","type":"set-work-schedule","citizen":"person-ash","enabled":true,"minWage":1,"maxUnits":2}
```

Requires active private freight and a controlled resident. `minWage` is an integer 1–99 cash per delivered unit; `maxUnits` is an integer 1–12 assigned units per local week. To pause, send a new ID with `enabled:false`, omitting the numeric fields. An existing authorization is required to pause. Release via existing citizen command to allow autonomous matching. The normal command replay receipt applies.

`GET /freight/report` adds `carriage.scheduleProfile` and each resident's `schedule` (null or `{citizen,enabled,minWage,maxUnits,week,used}` with `used` normalized to the current local week). An auto assignment is marked `policy.work.auto:true`; legacy manual assignments omit it. `carriage.schedule-set` records consent, and `carriage.auto-assigned` records citizen, endpoints, offer, wage and local week. Existing booking/delivery and `carriage.paid` events remain unchanged.

Internally the optional `private-freight-worker-schedule/1` save marker replaces the freight profile only after authorization, retaining existing freight and wage commitments. Public freight profile and numeric schema do not change. Older binaries fail closed on the unknown marker. Pausing retains policy and usage history for the current week. Existing signed federation/1, shipment contract format and monetary settlement rules are unchanged. See CARRIAGE-SCHEDULE.md for gameplay limitations.
