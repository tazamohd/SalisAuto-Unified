# Workshop & vehicle external dependencies — the seven future/external screens

The open-questions doc REGISTER.md row **G-22** points at. Written 2026-11-18 by the
workshop & vehicles lane while assessing the seven screens the MVP capability matrix
classes as FUTURE or EXTERNAL_DEPENDENCY (all BLOCKED in the master registry).
An earlier version of this file was cited by G-22 (recorded 2026-11-16) but never
written; this closes that dangling reference.

None of the seven calls a provider today. Each keeps its registry blocker, and the
boundary rule is REGISTER.md's standing one: an unconfigured integration returns
`GovAccessNotConfigured` with a localized message, and no screen may print a
position, a plate read, a model verdict or a chain proof it did not receive.

## The seven, one by one

| Screen | What it would need | What exists today (verified 2026-11-18) |
|---|---|---|
| `F-025` Vehicle Tracking `/vehicle-tracking` | A live position feed per vehicle (telematics provider) | No screen file, no route, no port. Registry blocker `EXTERNAL_DEPENDENCY` |
| `F-029` Fleet Tracking `/fleet-tracking` | The same feed, aggregated per fleet customer | Screen exists (`app/src/screens/workshop/FleetTracking.tsx`). Until 2026-11-18 it drew five invented trucks with invented locations; it now renders the honest refusal state — see the register note. No route serves positions |
| `F-034` Telematics Integration `/telematics-integration` | A configured telematics connector | No screen file, no route, no port. The integration catalog (G-02) lists telematics as `not_connected` with `hasAdapter: false` |
| `F-036` License Plate Recognition `/license-plate-recognition` | An ANPR service (camera → plate text) | No screen file, no route, no port. `ScanButton`/`CameraCapture` photograph and let a human read; no OCR claim is made anywhere |
| `F-046` Computer Vision QC `/computer-vision-qc` | A model service scoring repair photos | Screen exists and is honest (`app/src/screens/workshop-ops/ComputerVisionQC.tsx`): it reads the garage's own QC gate decisions and photos (`GET /workshop/qc/results`) and says the model service is not attached |
| `F-207` Drone Inspection `/drone-inspection` | A drone feed and its flight-authority rules | No screen file, no route, no port |
| `F-211` Blockchain Service History `/blockchain-service-history` | A ledger/anchor provider for service records | No screen file, no route, no port |

## Open questions for whoever builds one of these

1. **Provider choice per screen.** Vehicle/fleet tracking needs one telematics
   provider (or the on-prem OBD bridge's successor) chosen by the operator;
   LPR, drone inspection and CV-QC each need a named vendor before a port can
   be typed. None is chosen; nothing may be guessed.
2. **Is a plate read a Moroor question?** A recognized plate number is personal
   data and the traffic authority (`G-03`, `docs/gov-access/moroor-traffic-records.md`)
   is the nearest government row. Building `F-036` must re-check that row first.
3. **Retention for positions and plate images.** Both are PDPL personal data;
   the retention class for a vehicle's location history does not exist yet
   (`G-07`, `docs/gov-access/pdpl-retention.md`).
4. **Blockchain history: what is actually being anchored?** The per-job invoice
   chain (`G-06`/ZATCA) already gives a tamper-evident record of the money half.
   A chain proof of *service* history duplicates that unless the owner says what
   a third party is meant to verify — this may be better answered by exporting
   the existing history than by a new provider.
5. **Port shape.** Each screen gets its own port under `server/src/gov/ports/`;
   none of the four existing ports (`identity-verifier`, `document-verifier`,
   `commercial-registry`, `online-payment`) fits any of these.

## What was checked and not touched

`server/src/gov/`, `server/src/integrations/obd.ts` (the on-prem bridge that is
itself unconfigured), `server/src/integrations/config.ts`, and the integration
center catalog. No provider is named in code, config or env example for any of
the seven, and no endpoint, field name or signing scheme was guessed.
