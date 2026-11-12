# Fleet portal: looking a vehicle up in a national registry

Register row: **PF-1**. Port: **`VehicleRegistry`** (`server/src/gov/ports/vehicle-registry.ts`).
Stop point: `vehicleRegistry()` raises `GovAccessNotConfigured`; the route
`POST /partner/fleet/vehicles/registry-lookup` in
`server/src/partner/fleet/registry-routes.ts` turns it into a 503
`external_dependency_unavailable` with the message in both languages. The
«Look up in the national registry» button on `FleetVehicles` shows that message
and the person types the vehicle's details by hand.

**Nothing in this file has been confirmed with an authority.** No endpoint, field
name, signing scheme or error code is named here or in the code, because none has
been seen.

## What the fleet board asks for

The add-vehicle form on the design board (`FLTVehicles`) says a vehicle's
details are fetched from its chassis number. Our port asks with the plate and,
when the fleet has it, the chassis number, and states what an answer would have
to carry: the plate, the
chassis number, make and model, model year, registration expiry, and the instant
the authority answered. Every field a source does not state is null.

## What works today without it

- `decodeVin` (`@salis/contract`, offline) reads the manufacturer, country,
  model-year code and check digit from a chassis number. The form shows that as a
  hint. It is a decoding of the number itself, not a record of the vehicle, and it
  says nothing about ownership or registration.
- Registration, insurance and inspection expiry dates are typed by the fleet and
  compared with today by the portal itself (`fleetVehicleHealth`). They are the
  fleet's own statements, not verified documents.

## Open questions

1. Which authority holds a vehicle's registration record, and is it released to a
   company that is not the registered owner's agent, or only to the owner?
2. If a fleet operator may query it: under what arrangement (a government service
   agreement, a licensed intermediary, a commercial data provider), and who
   contracts it, the platform or each fleet?
3. What identifies a vehicle in a query: plate, chassis number, or both? Is a plate
   in Arabic letters, Latin letters or both?
4. What does the answer contain, and is the owner's identity part of it? If it is,
   PDPL (G-07) governs what we may store and show a fleet that is not the owner.
5. How current is the answer, and is a query logged against the organisation that
   made it (the authority may require it)?
6. Does the arrangement allow caching a record, or must every display re-query?
7. Is registration expiry in the answer the same date the inspection authority
   (G-12, periodic inspection) and the insurer would show? Which one wins when they
   disagree?

## Where it would plug in

- Register an adapter for `VehicleRegistry`, keep `vehicleRegistry()` as the only
  factory the route calls, and record the integration in `gov_integrations` as the
  other ports do.
- The route would return the record as the form's pre-fill. The person still
  confirms and saves; a looked-up value would be shown as such (the auto-filled
  field treatment) and never saved without that step.
- Nothing else changes: no table, screen or test assumes a registry answer.
