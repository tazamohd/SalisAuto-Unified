# Counsel Handoff Package — Sub-processor Identification and Residency Constraint

| Field          | Value                          |
|----------------|--------------------------------|
| Prepared       | 2026-11-12                     |
| Prepared by    | SALIS AUTO PMO                 |
| Status         | Draft — pending counsel review |
| Related DPA    | SA-LGL-003 (v1.2, Draft)       |
| Classification | Internal — Confidential        |

---

## 1. Purpose

DPA §4.1 has, since v1.0, listed two sub-processors by role rather than by name —
"Cloud hosting provider" and "SMS provider" — while asserting that each is located in the
Kingdom of Saudi Arabia. No supplier had been selected, so neither the identity nor the
location assertion rested on anything.

The owner has now (a) set a standing requirement that every sub-processor handling Personal
Data be authorized to operate in the Kingdom, and (b) selected the two suppliers. This
package names them in §4.1, discloses one sub-processor that §4.1 has omitted since v1.0,
and submits the result for review.

**No production environment exists and no Controller has signed this DPA.** Nothing here
changes processing that is happening today, and §4.2.2's thirty-day notification duty is
not engaged, because there is no Controller to notify. That is the reason to settle §4.1
now rather than after the first customer.

## 2. Summary of Change

| Item | Before | After |
|---|---|---|
| Infrastructure host | "Cloud hosting provider" (unnamed) | Google Cloud, Dammam region (`me-central2`), supplied through the reseller CNTXT |
| SMS provider | "SMS provider" (unnamed) | Unifonic |
| Web application delivery | **Not listed** | Vercel Inc., disclosed as outside the Kingdom under §9.2 |
| Transactional email | "Email service provider", "Compliant jurisdiction" | "Not engaged" — no provider selected or configured |
| Selection rule | None stated | §4.1.2: sub-processors must be authorized in the Kingdom |
| Nature of location claims | Asserted as fact | §4.1.1: committed configuration until contracted and deployed |

## 3. Documents Amended

| Document | Section | Change |
|---|---|---|
| `data-processing-agreement.md` (SA-LGL-003) | §4.1 | Named the host and SMS provider; added Vercel Inc.; marked email not engaged |
| `data-processing-agreement.md` (SA-LGL-003) | §4.1.1, §4.1.2 (new) | Location claims are prospective; the in-Kingdom selection rule and each supplier's licensing basis |
| `data-processing-agreement.md` (SA-LGL-003) | Header, §14 | Bumped to v1.2; revision recorded |

The Privacy Policy, Cookie Policy and EULA were **not** amended. Whether the newly named
parties must also appear in the Privacy Policy's third-party recipients list is item 4 below.

## 4. Sub-processor List — Before / After

### Before (DPA §4.1, v1.1)

| Sub-processor | Processing Activity | Data Processed | Location |
|---|---|---|---|
| Cloud hosting provider | Infrastructure hosting, data storage, backups | All tenant data (encrypted) | Kingdom of Saudi Arabia |
| ZATCA (Fatoora Platform) | E-invoice clearance and reporting | Invoice data, VAT numbers, XML | Kingdom of Saudi Arabia |
| Moyasar | Payment processing | Transaction amounts, payment tokens | Kingdom of Saudi Arabia |
| SMS provider | OTP delivery and notifications | Phone numbers, message content | Kingdom of Saudi Arabia |
| Email service provider | Transactional email delivery | Email addresses, notification content | Compliant jurisdiction |

### After (DPA §4.1, v1.2)

| Sub-processor | Processing Activity | Data Processed | Location |
|---|---|---|---|
| Google Cloud, Dammam region (`me-central2`), via CNTXT | Infrastructure hosting, data storage, backups | All tenant data (encrypted) | Kingdom of Saudi Arabia |
| ZATCA (Fatoora Platform) | E-invoice clearance and reporting | Invoice data, VAT numbers, XML | Kingdom of Saudi Arabia |
| Moyasar | Payment processing | Transaction amounts, payment tokens | Kingdom of Saudi Arabia |
| Unifonic | OTP delivery and notifications | Phone numbers, message content | Kingdom of Saudi Arabia |
| **Vercel Inc.** | Serves the web application to the browser | Visitor IP addresses, user agents, request metadata | **Outside the Kingdom** — global edge, no region pinned. Engaged under §9.2 |
| Transactional email provider | Password reset and notification email | Email addresses, notification content | **Not engaged** |

## 5. Basis and Rationale

### 5.1 The two named suppliers

- **Google Cloud, Dammam (`me-central2`).** Google's documentation states that its CST
  licence covers the Qualifying and Class A, B and C tiers, granted on an assessment by the
  National Cybersecurity Authority against its Essential Cybersecurity Controls and Cloud
  Cybersecurity Controls. Compute Engine and Cloud SQL for PostgreSQL are both available in
  the region. An account with a KSA billing address must purchase through the reseller
  **CNTXT**, so the contracting entity on the order form may be CNTXT rather than a Google
  entity — this was deliberately left unasserted and is item 2 below.
- **Unifonic.** States a CST bulk-messaging licence, in-Kingdom hosting, and ISO 27001,
  27017, 27018 and 42001, CSA STAR Level 2 and SOC 2 Type I and II.

**Verification status.** Both licensing positions above come from the suppliers' own
published material. Neither was confirmed against the CST register of cloud computing
service providers, which did not return records when checked on 2026-11-12. One Unifonic
compliance page still names the regulator by its former title, CITC. Counsel should not
treat either as independently verified.

### 5.2 The omission this package corrects

Vercel Inc. has served the web application since the project began and is recorded as
`IN USE` at SP-01 of the sub-processor register. It was never listed in §4.1. Every
signed-in user's requests pass through its edge network, which sees IP addresses, user
agents and request metadata. A DPA that omits a sub-processor already receiving Personal
Data is defective irrespective of the residency question, so the row was added rather than
held back pending a decision on whether to replace the supplier.

Adding it is a **substantive** change, not a factual correction: §4.1 is the list the
Controller authorizes, and Vercel is the one entry that the owner's in-Kingdom requirement
does not satisfy. §9.2 already contemplates sub-processors outside the Kingdom subject to
safeguards, and the row cites it. Whether that is the right outcome, or whether the web
application should move in-Kingdom, is item 3 below.

### 5.3 Parties outside §4.1 that the constraint also reaches

These process data for SALIS AUTO but are not Controller-tenant sub-processors, so they
were not added to §4.1. They are listed because the owner's requirement reaches them and
because three of them are live today.

| Register | Party | Why it is in scope | Status |
|---|---|---|---|
| SP-02 | GitHub, Inc. | Source hosting and CI; Pages visitor logs | In use, US-hosted |
| SP-03 | Hostinger | Hosts the Salisco company site | In use, no in-Kingdom region |
| SP-04 | Google LLC (Google Fonts) | Sends every visitor's IP to Google on page load, before any consent | In use |
| SP-14 | AI model provider | Shipped default is `Anthropic, PBC` / `United States`; no model call is made without an organization's recorded PDPL consent | Not engaged |

SP-04 is the one with a cheap fix: self-hosting the fonts removes both the sub-processor
and the pre-consent transfer.

## 6. Items for Counsel Review

1. **Confirm the §4.1.1 drafting.** Is describing the host and SMS locations as the
   "committed configuration" until contracted and deployed an acceptable way to state a
   prospective fact in an executable DPA, or should those rows be withheld until the
   environment exists?
2. **Confirm the contracting entity.** With CNTXT reselling, advise whether §4.1 should
   name CNTXT, the Google entity, or both, and whether CNTXT is itself a sub-processor
   requiring separate disclosure.
3. **Rule on Vercel Inc.** Either (a) approve the §9.2 basis and specify the safeguard
   required — SDAIA standard contractual clauses or an adequacy basis — or (b) direct that
   the web application move to an in-Kingdom host, in which case the row comes out and the
   deployment path changes materially.
4. **Privacy Policy consistency.** §7.1 lists third-party recipients. Advise whether
   Google Cloud, Unifonic and Vercel must be named there, given that the Moyasar correction
   set a precedent of naming the payment processor.
5. **Evidence threshold.** State what the Processor must hold before the §4.1 location
   claims may be relied on — for example a copy of the CST register entry, the supplier's
   written residency statement, or a contract clause — given that §5.1's basis is currently
   supplier-published material only.
6. **Re-approval.** Authorize v1.2 to move from Draft to Approved on sign-off, or identify
   what must change first.

## 7. Open Items (Outside Legal Docs)

- The CNTXT contract is unsigned. Until it is, §4.1's hosting row describes an intention.
- Unifonic's residency statement has not been obtained in writing.
- Transactional email (SP-12), object storage (SP-13) and the AI model provider (SP-14) have
  no supplier. Each must be in-Kingdom when selected, and SP-14's shipped default cannot
  satisfy that as it stands.
- SP-06 (Neon) and SP-07 (Replit) hold legacy personal data and their decommissioning is
  not recorded. They are outside this package but remain open on the register.
- `docs/29_OPERATIONS_DEVOPS/PRODUCTION_SETUP_CHECKLIST.md` Step 0 and OA-14 record the
  same decision from the engineering side and are consistent with this package.

## 8. Sign-off

| Role | Name | Date | Signature |
|---|---|---|---|
| Legal counsel — review  |  |  |  |
| PMO — approval          |  |  |  |
| Data Protection Officer |  |  |  |

---

**This package was drafted by the engineering side of the project, not by a lawyer.** It
states what changed and why, and identifies the questions it is not competent to answer.
It is not legal advice, and no part of the amended DPA should be sent to a Controller
before counsel has signed §8.
