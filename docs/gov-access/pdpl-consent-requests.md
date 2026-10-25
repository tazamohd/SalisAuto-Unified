# PDPL consent register and access/correction requests — open questions

Row **G-07** in `REGISTER.md`. Built by OC-03's consent half (#156, migration
`0125_pdpl_consent_and_requests.sql`). Erasure is not here: it belongs to V5-04
and OC-03's erasure half (`erasure_requests`, `docs/gov-access/pdpl-retention.md`,
`docs/gov-access/identity-verification.md`).

No authority is called. Every question below is for counsel or the owner, not
for an API.

## What was built, and where it stops

| Part | Where | Where it stops |
|---|---|---|
| Consent register | `GET /pdpl/consent-register` in `server/src/routes/pdpl.ts` | Reads three sources and writes one. `ai_processing` comes from `ai_org_settings` (0041), `marketing` from `marketing_consent_records` (0091), and `consent_records` (0125) stores only `attendance_location`. Its CHECK refuses the other two purposes so there is never a second copy of a consent. The table is append-only: a withdrawal is a new row. |
| Data-subject requests | `data_subject_requests`; staff queue `GET/PATCH /pdpl/requests`; portal `GET/POST /customer-app/privacy-requests` and `POST /customer-app/privacy-requests/:id/withdraw` | Types are `access` and `correction` only. Status moves `received → verifying → in_progress → completed`, with `refused` and `withdrawn` from any live state. A closed request must carry an outcome note. The product records and tracks the request. It does not compile an access export or apply a correction for the handler. |
| Response period | `pdpl_request_settings.response_days`, `GET/PATCH /pdpl/settings` | Nullable, no default, 1–365. Unset means no due date (`data_subject_requests_due_on_requires_period_check`). The settings and request-list responses carry `counselConfirmationRequired: true`; a single-request response (an update, a withdrawal, a new portal request) does not. The staff screen tells the handler to confirm the period with counsel, and the portal screen shows a due date only when a period is set, presented as the workshop's own figure. |
| Screens | `app/src/screens/compliance/PrivacyRequests.tsx` (`Privacy-Requests`), `app/src/screens/portals/client/ClientPortalPrivacyRequests.tsx` (`Client-Portal-Privacy-Requests`) | Arabic and English. |

## The questions

### 1. The response period

The product deliberately ships no number. Counsel has to say what period
applies, whether it runs in calendar or working days, whether it can be
extended and how the subject must be told. Each tenant then records the answer
in `response_days`. Until a tenant does, its requests have no due date.

### 2. What counts as verifying the requester

A portal request comes from the authenticated customer, and the body cannot name
any other subject. The `verifying` step is a staff decision with no evidence
column. Erasure records how identity was checked through the `IdentityVerifier`
port (G-01, `manual` adapter). Should an access or correction request do the
same, and reuse that port and its `identity_verification_source`, before
personal data is handed over? If it should, that is a code change to
`data_subject_requests`. It does not need a new port.

### 3. What an access response must contain, and in what form

Today the handler assembles the answer outside the product and records what
was done in the outcome note. Counsel should say what must be included (data,
purposes, recipients, retention) and in what format. That also decides whether
the `DATA_CLASSES` taxonomy in `packages/contract/src/entities/retention.ts`
should drive an export, as `identity-verification.md` §5 suggests.

### 4. Consent text versions

`CONSENT_TEXT_VERSION` is a single constant (`'2026-10'`) in
`packages/contract/src/entities/pdpl.ts`, and each `consent_records` row stores
the version it was given under. There is no table of the texts themselves. Must
the exact wording shown at each version be kept as evidence, and for how long?
The same question is open for marketing consent in `marketing-consent-pdpl.md`.

### 5. Requests from staff and other subjects

Only customers can submit, through the portal. The register and request tables
carry a `subject_kind`, but nothing lets an employee or a walk-in person who
asks at the counter file a request. Whether staff may record a request on
someone's behalf, and how that person is then identified, is undecided. It ties
to the open owner decision on employee/org erasure noted on #156.

## Neighbours checked

- **G-01 (identity verification):** used by erasure today, not yet by access or
  correction requests. Question 2 asks whether those should reuse it.
- **G-06 (ZATCA):** untouched. No invoice is read or written, and an access or
  correction request cannot change a tax invoice.
- **MM-08 marketing consent** and **OC-14 AI opt-in:** read, never written. Each
  keeps its own store.
- **CC-05 attendance location:** the one purpose `consent_records` stores. Its
  own questions are in `pdpl-attendance-location.md`.
