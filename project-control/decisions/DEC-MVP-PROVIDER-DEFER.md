# DEC-MVP-PROVIDER-DEFER — the deferred external providers

Decision id: **DEC-MVP-PROVIDER-DEFER**
Raised: **2026-11-21**
Release commit under test: **`4018cb962f17885ddb421b1422417586f147a059`** (branch `docs/message-deliveries-rls-notes`)
Companion evidence: `project-control/decisions/PROVIDER_READINESS_LINES.md`

Status: **AWAITING_OWNER_SIGNATURE**

---

## The question

`project-control/mvp/INTEGRATION_READINESS.json` lists nine external providers.
Three providers are needed for the MVP pilot — ZATCA Fatoora, the Moyasar payment
gateway and the Unifonic SMS/OTP transport — and the credential each needs is
recorded in `PROVIDER_READINESS_LINES.md` §2.

**This record proposes that the remaining seven be out of MVP scope.** Six of
them are ledger rows 3–8; the seventh is observability, ledger row 9. The
on-premises OBD bridge is covered too, because the journey manifest names it as a
provider even though the ledger's nine do not.

## The rule applied

A provider is NEEDED-FOR-MVP only when one of the 33 steps in
`project-control/mvp/MVP_JOURNEY_MANIFEST.json` cannot complete without it. **No
step names any provider below.** For each one the manifest, the dependency audit
and the code agree: there is no adapter, so there is no call, so there is nothing
to configure and nothing a credential would change today.

This is consistent with `M0_SCOPE_AND_DECISIONS_2026-11-14.md` Part 2 §2.4, which
already records `EXT-001…003, 006` — Najm, Taqdeer, Mooroor, SASO, telephony,
telematics — as "ports that do not exist yet; the manual path is the fallback",
and with Part 3 Decision 3, which names only the payment and messaging providers
and ZATCA as the MVP's providers.

## What deferring does not change

Every surface below already refuses honestly. A deferral records the refusal as
intended rather than as an unfinished item. **No screen invents a value, and
nothing in this decision asks any screen to start.** Where an official check is
unavailable, the system says so and leaves the manual path visible.

---

## The deferral list

### 1. Insurance providers (the insurer relationship itself) — ledger row 3

**What is lost.** Claim and repair-authorization work stays entirely manual. The
insurance claim workspace holds what a human typed; nothing is read back from an
insurer, and no authorization arrives by API. The dependency audit records this
as the dependency that changes the revenue mix, so deferring it defers revenue
mix, not pilot function.

**What the user sees instead.** The claim's `report_reference` is typed from the
printed report and shape-checked only — the field is validated for form, never
for truth, and nothing claims the reference was confirmed with an insurer
(`EXTERNAL_DEPENDENCY_AUDIT.md` §B21; `server/src/routes/insurance-incidents.ts:398,405`
is where the claim states what it is waiting for). Insurance is already outside
the approved MVP under GAP-008, and the four customer-app insurance, loans,
marketplace and wallet screens are already recorded as off-journey in the
manifest's `outOfScope` entry `EX-CUSTOMERAPP-ADJACENT`.

**What re-enabling would need.** Being an approved network workshop first. The
audit is explicit that the integration is a consequence of the insurer
relationship, not a substitute for it. After that: the `AccidentReportSource` and
`DamageEstimateSource` ports written, which the audit records as not written and
blocked on G-01.

### 2. Najm — ledger row 4 (G-09)

**What is lost.** Accident reports are not retrieved from Najm. The workshop reads
the printed report the customer or the insurer brings, and types what it needs.

**What the user sees instead.** No official-lookup control exists to press — the
port has no adapter and there is no call site anywhere in this tree. Nothing on
the claim screen suggests a Najm figure was fetched.

**What re-enabling would need.** The insurer relationship first (as above), then
Najm access, then an `AccidentReportSource` adapter. No environment key is
declared for it, so one would be added with the adapter rather than in advance.

### 3. Taqdeer — ledger row 5 (G-10)

**What is lost.** Damage estimates are not retrieved from Taqdeer. An assessor's
figure enters the system by hand, and the estimate the workshop prices is its
own.

**What the user sees instead.** The same as Najm: no adapter, no call site, no
control that claims an official estimate. The estimate screens show the
workshop's own lines with no provider attribution.

**What re-enabling would need.** `DamageEstimateSource` written against a real
Taqdeer agreement, with the insurer relationship in place first.

### 4. Moroor / Absher — ledger row 6 (G-11, and G-01 for the identity half)

**What is lost.** Two things, and they should be read separately. The claim half
(Moroor) means no brokered traffic-incident data. The identity half (Absher-style
verification, G-01) means no official identity verification behind the erasure
workflow, which is the highest-sensitivity personal-data use case in the product.

**What the user sees instead.** `GET /api/v1/erasure-requests/:id` reports the
official verifier as unavailable, **so the official-verification button stays
disabled with a reason on it**, and `POST /api/v1/erasure-requests/:id/verify-identity-official`
answers 503. `identityVerifierFor('gov_api')` raises `GovAccessNotConfigured` and
**will not fall back to `manual`** — only the `manual` id is registered
(`server/src/gov/adapters/registry.ts`). Manual verification is the documented
path and the screen says which one it used.

**What re-enabling would need.** For the identity half: a commercial agreement
with Elm and a licensed relying-party arrangement, plus a consent model. The
audit calls it the longest-lead item in the catalogue and says not to build the
adapter until there is a contract. For the claim half: Moroor's port question is
still open — it may be absorbed into G-01 if brokered.

### 5. Elm Ertah — ledger row 7

**What is lost.** Nothing measurable, and that is the honest answer. This name is
the one provider in the ledger whose identity this repository cannot resolve.

**What the user sees instead.** It exists only as a provider enum value
(`packages/contract/src/entities/insurance.ts:112`, `server/src/db/schema.ts:5565`,
`server/scripts/seed.ts:1047`) — a value a human can select on a claim, with no
adapter behind it and therefore no lookup to perform. There is no screen that
shows data attributed to it.

**What re-enabling would need.** First, an answer to the open question in
`docs/gov-access/tam-unidentified-service.md`: which service this is, and whether
it is the same service the V5-22 brief called "TAM". Until the owner answers
that, there is no provider to apply to. Writing a port around a guess is what the
government-access rules in `AGENTS.md` forbid, and a wrong guess here would be
copied forward by every later task that read the register.

### 6. Mojaz — ledger row 8 (G-03, G-12)

**What is lost.** Vehicle and driver documents are not checked for authenticity
against the issuing authority. Periodic-inspection status, registration and
insurance documents are believed as recorded.

**What the user sees instead.** `POST /api/v1/vehicle-driver-documents/:id/verify-official`
refuses — `documentVerifierFor('gov_api')` raises, and only `manual` is
registered. The verification panel
(`app/src/screens/registry/DocumentVerificationPanel.tsx`) shows the manual
state, and the expiry engine counts down hand-recorded dates and asks no
authority about authenticity. Nothing is presented as authority-confirmed.

**What re-enabling would need.** Applying for Mojaz access, plus access to
whichever authority issues registration and insurance documents, then a
`DocumentVerifier` adapter. One constraint for whoever writes it:
`reference_number` is sealed at rest and opened at the port boundary, so an
adapter receives plaintext and must not log it.

### 7. Sentry / metrics / alerts / RUM / synthetic monitoring — ledger row 9

**What is lost.** Production errors are not collected centrally, there is no
metrics time series, no alert fires on its own, no real-user monitoring and no
synthetic check. During the pilot, a failure is noticed by a person — from the
screen, from a report, or from the server log — not by a monitor.

**What the user sees instead.** Nothing: this is an operator-facing gap, not a
screen. The staging API answers `GET /health` 200 and `GET /ready` 200 `ready`,
which is a liveness answer and not observability. There is no SDK to mislead
anyone: a search for `sentry`/`SENTRY` across `server/src` and `app/src` at this
commit returns no file, and `server/src/env.ts` declares no `SENTRY_*`, `OTEL_*`
or `METRICS_*` key.

**What re-enabling would need.** A choice of provider, which this repository has
not made, then the SDK, the environment keys, and a decision about what is
allowed to leave the deployment — error payloads carry customer data unless they
are scrubbed, which puts this under the PDPL sub-processor obligations in G-07.
**This is the one item on the deferral list the owner may want to reconsider
before a real pilot**, because it is the only one that affects the owner's ability
to find out that something went wrong.

### 8. On-premises OBD bridge — named by the journey manifest, absent from the ledger's nine

**What is lost.** No automated diagnostic read. `MVP-16-OPEN-WORK.md §5.1`
records the implementation as the work MVP-01 lists as lost, and the surviving
test for it fails at import.

**What the user sees instead.** With `OBD_BRIDGE_URL` unset the bridge is
unavailable and **no reading is invented** — the manifest's own boundary text.
Step 12 `CYC-04` completes through the manifest's stated alternative: manual
diagnostic entry in the job card, with `GET /api/v1/kb/dtc` still available for
the code lookup.

**What re-enabling would need.** The bridge service itself rebuilt and deployed
in the bay, then `OBD_TRANSPORT=live` with both `OBD_BRIDGE_URL` and
`OBD_BRIDGE_TOKEN` set. This is a deployment item the workshop owns, not an
authority to apply to, so it needs no external agreement.

---

## What accepting this record means

1. The seven ledger providers above — rows 3 to 9 — and the OBD bridge are
   **out of MVP scope**. The pilot does not wait on any of them.
2. Their current refusals are **the intended behaviour for the pilot**, not
   defects. A screen that says a check is unavailable is correct.
3. The MVP's provider work narrows to the three in
   `PROVIDER_READINESS_LINES.md` §2: ZATCA Fatoora, Moyasar, Unifonic.
4. Nothing above is cancelled. Each stays in the register with the open question
   or application it needs, and three are worth starting early for reasons that
   are not the pilot's critical path: the insurer relationship (revenue mix), Elm
   for identity (longest lead), and an observability provider (so a pilot failure
   is detectable).

## What accepting this record does not mean

- It does not certify any provider. **No provider in this repository is verified
  as KSA-authorized.** The one verified call recorded anywhere in this pair of
  documents is the ZATCA sandbox run, and its caveat is stated in
  `PROVIDER_READINESS_LINES.md`.
- It does not set a pilot date.
- It does not decide Decision 3 in `M0_SCOPE_AND_DECISIONS_2026-11-14.md`. That
  decision — accepting Moyasar and Unifonic as the MVP providers — is still
  separately unaccepted, and this record assumes nothing about its outcome beyond
  the journey evidence.

---

## Owner action

**SIGN / REJECT:** ______________________  (name) ______________  (date)

Signing accepts the eight deferrals in this record as out of MVP scope.
Rejecting returns the rejected providers to the MVP provider list, which adds the
adapter work named under "What re-enabling would need" to MVP scope.

*Unsigned. No owner has agreed to this record, and no date of agreement exists.*
