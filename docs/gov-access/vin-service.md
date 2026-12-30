# The external VIN service (NHTSA vPIC) — open questions

Register row: **G-35**. Written with the VIN service change, 2026-11-30.

vPIC is a public API run by the U.S. National Highway Traffic Safety
Administration. It needs no key, no account and no agreement. It is a
government endpoint all the same, and unlike the other rows in the register
this one has a **live adapter in the tree**.

## Where our code stops

| What | File | Behaviour |
|---|---|---|
| Port | `server/src/integrations/vin-service.ts` (`VinService`) | `unconfigured`, `mock` and `nhtsa` transports |
| Live call | `liveNhtsaVinService` in the same file | `GET {NHTSA_VPIC_API_BASE}/vehicles/DecodeVinValues/{vin}?format=json`, 8-second timeout. Only the VIN is sent |
| Selection | `server/src/integrations/config.ts` | `VIN_SERVICE_TRANSPORT` defaults to `unconfigured`; `NHTSA_VPIC_API_BASE` has no default. Both must be set before any VIN leaves the server |
| Refusal rules | `vpicAnswer` | a non-object reply, no result, a reply for another VIN or naming none, or one that does not say whether the decode was clean, is refused. Nothing is filled in |
| Route | `server/src/routes/vin.ts` | `POST /vin/decode` returns `service` beside `decode`. A failed lookup is `unavailable`; the offline decode is still returned and logged |

The reply shape was checked against the real endpoint on 2026-11-30 (one clean
decode, one flagged decode). It was not guessed.

## Open questions

1. **Is a live call to a foreign government API acceptable under AGENTS.md?**
   The rule there is that government integrations stop at an unconfigured
   boundary and live under `server/src/gov/`. This adapter is opt-in but real.
   The owner asked for the VIN decoder integration and chose vPIC; the automated
   review of the PR flagged it as a violation.
   **Decided 2026-11-30: the owner keeps the live adapter.** It is an
   owner-approved exception to that rule for this one public, key-less API. It
   stays off until a deployment sets both `VIN_SERVICE_TRANSPORT=nhtsa` and
   `NHTSA_VPIC_API_BASE`. The exception covers vPIC only; it is not a precedent
   for any other government endpoint.
2. **If it stays, should it move under `server/src/gov/`** and refuse with
   `GovAccessNotConfigured`? Today it follows G-29 (OBD) and G-32 (TecDoc) in
   `server/src/integrations/` and reports `{ state: 'unconfigured' }`, because
   the decode must still succeed without it.
3. **Is sending customer VINs to a U.S. service acceptable under PDPL** for a
   given deployment? A VIN identifies a vehicle, not a person, but it is linked
   to a customer in our records. Nothing else is sent.
4. **Coverage.** vPIC holds what manufacturers file for vehicles sold in the
   United States. Gulf-spec VINs usually come back partial and flagged. A
   regional or commercial VIN data source would need its own row.
5. **Rate limits.** vPIC throttles by caller address and every tenant shares
   the API host's address. There is no cache and no per-tenant limit on lookups.
6. **Storage.** The answer is shown and not stored. Saving model and engine
   onto the vehicle would need a decision on trusting flagged answers.
