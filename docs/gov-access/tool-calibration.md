# Tool calibration and metrology — open questions (G-08)

Opened by **GL-10** (physical tools: requests, late returns, maintenance), 2026-10-20. Nothing here has been confirmed with any authority, provider or laboratory, and **no code calls one**.

## Where our code stops

`server/src/routes/workshop-tools.ts` and `packages/contract/src/{entities/workshop-tool.ts,rules/tools.ts}`.

The register holds two separate facts about a tool, and GL-10 deliberately kept them separate:

- `calibration_due` — a date a **certificate from outside** gives. The workshop types it off the certificate it was handed. Nothing validates it, nothing fetches it, and nothing asserts what an expired certificate permits.
- `maintenance_interval_days` / `last_serviced_on` / `maintenance_due` — **work the shop does itself**, with `POST /workshop-tools/:id/service` as the only thing that moves the history.

Collapsing the two would have been the first step towards claiming an external fact we do not have. The line where our code stops is the certificate: we store the date a human read off a piece of paper, and we never say who issued it, whether it is valid, or whether the instrument is fit for a measurement that a regulator would accept.

## Open questions, for a human

1. **Which authority, and does it have an API at all?** Saudi metrology sits with SASO (the Saudi Standards, Metrology and Quality Organization) and with laboratories accredited under it. Whether any of them publishes a machine interface for "is certificate *X* on instrument *Y* still valid", and under what credential, is unknown and must not be guessed.
2. **Does any workshop activity here legally require a calibrated instrument?** A torque wrench on a safety-critical fastening and a brake tester are the obvious candidates. If some do, the question is whether SALIS AUTO may refuse the job card, warn, or must stay silent. Nothing in the code takes a position today: an overdue calibration is a count on the Tools screen and nothing else blocks on it.
3. **Is a calibration certificate a document in the `vehicle_documents` sense (G-03)?** It expires, it has a reference, and the MM-02 expiry-alert machinery (`drizzle/0103_document_expiry_alerts.sql`) already raises "fires once per threshold" alerts for exactly that shape — but its `subject_kind` CHECK admits `vehicle` and `driver` only, and its `kind` CHECK admits five document kinds, none of them a calibration certificate. Extending both CHECKs and pointing the alert at a *tool* is the obvious reuse, and GL-10 did not do it: the alert table's subject is a vehicle or a person, and widening a security-relevant table's constraints for a convenience would have been the wrong trade without someone confirming the first two questions above.
4. **Is the periodic-inspection (Fahas) relationship relevant?** A garage that performs or prepares vehicles for periodic inspection may itself be subject to equipment requirements. That is a licensing question (nearer G-05, the commercial-registry row) and not a tool-register one.

## What would be built, if access ever arrives

A port under `server/src/gov/ports/` — `CalibrationVerifier`, with one operation ("tell me the state of certificate *X*") — an adapter per provider under `server/src/gov/adapters/`, and a row in `gov_integrations` (G-02) carrying the credential and the configured/not-configured state. Unconfigured, it returns `GovAccessNotConfigured` with a localized message, as every other G row must. Until then the Tools screen shows the date the shop typed, labelled as such, and claims nothing about it.

## Who else would reuse it

- The Tools screen (`app/src/screens/admin/Tools.tsx`) and `GET /workshop-tools/summary`, which already count calibration overdue and due-soon.
- `equipment_warranties`, which is the other outside paper a tool carries (a warranty, not a certificate) and which the register links to by id rather than copying.
- Any later task that wants an expiry alert for a tool, which should read question 3 above before touching `expiry_alerts`.
