# Document expiry alerts (MM-02) — open questions

**Status: no government access was configured, attempted or required by MM-02.**
Nothing in this task opens a socket to an authority, holds a credential, or
guesses an endpoint. This file records the questions a human needs to answer
before the boundary can move, and says exactly where our code stops.

## What MM-02 built

The expiry engine and the daily job that runs it:

- `server/src/expiry/engine.ts` — the reusable engine. It asks registered
  *providers* what expires and when, works out which lead times a document has
  reached, and raises each alert **once**. It knows nothing about vehicles or
  drivers; **GL-11** reuses it as it is, with its own provider.
- `server/src/jobs/document-expiry.ts` — the daily job. It discovers the
  tenants that are due through one narrow, named grant
  (`expiry-sweep-job`, scope `external`, reading `document_expiry_settings`
  and nothing else) and sweeps each under that tenant's own context.
- `server/src/routes/document-expiry.ts` — the routes: the alert list, the
  tenant's lead times, the sweep, and the CRUD for the vehicle's own papers.
- `server/src/db/schema.ts` — `vehicle_documents`, `expiry_alerts` and
  `document_expiry_settings` (migrations `server/drizzle/0103_document_expiry_alerts.sql`
  and `server/drizzle/0119_document_expiry_discovery.sql`).
- `packages/contract/src/entities/document-expiry.ts` — the vocabulary and the
  arithmetic.
- `server/scripts/expiry-sweep.ts` — the operations sweep, run from cron, that
  reaches the tenants whose staff never open the expiry screen. It lists org
  ids on the admin connection under the platform scope, the way
  `server/scripts/zatca-drain.ts` does, and it lives outside `src/` because
  `tests/isolation.test.ts` fences platform scope out of the request path.
- `app/src/screens/dashboard/ExpiryAlertsCard.tsx` — the dashboard list.
- `app/src/screens/registry/VehicleExpiryPanel.tsx` — the Vehicle 360 panel
  where a member of staff records the day each paper runs out.

The dates it counts down are the workshop's **own records**: the expiry dates
MM-02 records in `vehicle_documents`, and the licence and iqama dates MM-01
recorded on `drivers`. Both are what a member of staff read off a paper and
typed in.

## Where our code stops

**`server/src/expiry/engine.ts`** is the file where an authority would have to
be involved, and it does not go there. The engine's providers read two tables
and stop:

| What the engine wants | Where it reads it from | What it does **not** do |
|---|---|---|
| A vehicle's registration, insurance, periodic inspection expiry | `vehicle_documents.expires_on` (MM-02's own table, `server/src/db/schema.ts`) | It does not ask an authority whether the document is genuine, current, or even exists |
| A driver's driving licence and iqama expiry | `drivers.licence_expires_on` and `drivers.iqama_expires_on` (MM-01's table, `server/drizzle/0102_drivers.sql`) | Same — the date is what the workshop read off the card |

The port that a future task would implement is **`DocumentVerifier`**
(`server/src/gov/ports/document-verifier.ts`), the one GV-02 built for the
*authenticity* question. MM-02 deliberately does not implement it and does not
call it: **authenticity and expiry are two different questions**, and the
expiry engine only needs the date. The register row for this dependency is
**G-03**.

Two neighbouring tasks would want the same port and do not have it yet:

- **GV-02** (document verification) — asks whether a paper is genuine.
- **MM-01** (driver licence and iqama) — records the roster; it explicitly
  records the number as printed and says nothing about its authenticity.

## The questions a human has to answer

1. **Which authority issues which document, and can their expiry dates be
   obtained electronically?** The vehicle registration (Istimara) and the
   periodic inspection are the obvious candidates; the insurance policy is
   issued by an insurer rather than an authority, and the iqama is a residence
   permit. Until somebody names the authority and shows a response shape,
   there is no port to write and no adapter to register.
2. **Is an expiry date the workshop's own record, or is it something that can
   be checked?** Today it is the workshop's own record, and the screens say
   "the date on the record" rather than "the document is valid". If the
   authority can be reached, the same date could be *confirmed*, and the
   screens would have to change their wording — not their arithmetic.
3. **Who decides the lead times?** MM-02 made them the **tenant's own
   setting** (60, 30 and 7 days by default, configurable per tenant). That
   assumes the warning window is the workshop's policy. If a regulator
   specifies a schedule — "you must renew within N days" — the lead times
   stop being a free choice, and the tenant's setting would have to default
   to the regulatory value or be removed.
4. **What does an expired document actually prevent?** The engine says
   "expired" and nothing else, deliberately: no screen says a car may not
   leave, may not be worked on, or may not be insured. Whether an expired
   inspection blocks work, blocks release, or is a customer conversation is a
   policy question this codebase cannot answer.
5. **Should a gate pass be blocked by an expired inspection?** **MM-09**'s
   gate pass records that a vehicle crossed the yard and does not read expiry
   alerts. If the answer to question 4 is "it blocks release", then the gate
   pass is where that rule would live, and it would read
   `expiry_alerts` — a read MM-02's engine already makes.
6. **Should a driver's licence expiry block an assignment?** MM-01 leaves the
   driver `active` or `suspended` as the workshop's decision and does not
   connect it to the licence date. Whether an expired licence should stop a
   driver being assigned to a job card is the same kind of policy question.
7. **Is a licence number personal data held about a contractor?** The alerts
   name the driver's name, and `drivers.licence_number` holds the number as
   printed. PDPL (register row **G-07**) applies to how long that is kept and
   who sees it; MM-02 does not widen that. A driver's alert is listed only for
   staff who may change vehicle documents (`vehicles:e`), and its row in the
   shared inbox carries no name, document or date.
8. **Should the customer ever see their own vehicle's expiry?** The alerts
   are a staff view today (`requireStaff` in the route). A customer-facing
   "your registration expires on" message is a reasonable product idea and a
   separate decision, because it would put an expiry date and its consequences
   in front of the person who owns the risk.

## What was deliberately not written

- **No legal rule in any screen.** No text anywhere states what a registration
  or an inspection is *required* to be, how long it may lapse, or what follows
  an expiry. The list states a date and a number of days and stops.
- **No `verified` claim.** An alert says a date is close; it never says the
  document is genuine, current, or compliant. That is GV-02's question, under
  G-03, and MM-02 did not answer it.
- **No government endpoint, field name or signing scheme guessed.** Nothing in
  `server/src/gov/` was changed by this task.
