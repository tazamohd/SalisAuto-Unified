# Commercial registry and licence verification — open questions

Register row: **G-05**. Port name reserved: `CommercialRegistryVerifier`.
Task that opened this file: **GV-04** (garage onboarding: commercial registration / licence verification hook), checklist item **N41**.

**Status: nothing here has been confirmed with an authority, and no code implements it.** GV-04 stopped before writing the port, the columns and the screen, because the three things it was told to build on are not in the repo yet — see *Why no code exists yet* at the bottom, and the GV-04 paragraph in `REGISTER.md`. This file is the record of what the work needs, so that whoever applies for access asks for the right thing and whoever builds the port does not have to guess.

## What we are trying to establish

When a garage asks to join the platform, two separate facts decide whether it is a real business that may trade:

1. **It is registered.** A commercial registration (CR) number identifies the legal entity. The platform already stores one: `organizations.cr_number` (`server/src/db/schema.ts`), and the dormant onboarding table `garage_applications.cr_number` (`server/drizzle/0000_init.sql`). Their validation differs, and the difference matters:
   - The **organization** path is already format-validated. `packages/contract/src/primitives.ts` defines `crNumber` as `z.string().regex(/^\d{10}$/, 'not a CR number')`, and `app/src/screens/admin/OrganizationProfile.tsx` submits through it, so a value that is not exactly ten digits is already refused by the API contract.
   - The **onboarding** path has no validation, because it has no read or write path at all: `garage_applications.cr_number` is a column nothing populates.
   - **Neither is verified.** Format validation says the number is shaped like a CR; it says nothing about whether that CR exists, names this applicant, or is still trading. That gap is what this document is about, and nothing in the repository closes it.
2. **It is licensed to run a workshop.** A CR says a company exists; it does not say that this company may operate a vehicle-repair business at this address. That is a separate licence from a separate authority.

These are two questions, two authorities and probably two credentials. A single "verified" flag that conflates them would be the first thing to mislead a reader, so the port keeps them apart.

## The data we hold and would send

All of it is already in the onboarding record or the organization row. Nothing new is collected from the applicant for the check itself:

| What | Where it lives today | Notes |
|---|---|---|
| Commercial registration number | `garage_applications.cr_number`, `organizations.cr_number` | Ten digits, already enforced for the organization path by the contract's `crNumber` primitive. GV-04's brief scoped it to **format validation only** on the onboarding record — which means reusing that existing primitive rather than writing a second rule, and never a claim about whether the number is real. |
| Legal name of the entity | `garage_applications.legal_name` | For matching the name the registry returns against the name the applicant typed. The two disagreeing is a finding, not an error. |
| VAT number | `garage_applications.vat_number`, `organizations.vat_number` | Already validated and used by ZATCA (`server/src/zatca/`). Possibly a second way to identify the same entity; whether the registry accepts it is an open question. |
| Municipal / workshop licence number | **does not exist yet** | GV-04 was to add it to the onboarding record. Format unknown — see the open questions. |
| City | `garage_applications.city` | A licence is tied to a location; the registry may need it, or may return it for us to compare. |
| Our own request id and timestamp | would be generated | So a reply can be matched to a request in the audit trail. |

Deliberately **not** sent: the contact person's name, phone or email (`garage_applications.contact_name`, `phone`, `email`). They are our commercial contact details, not part of a registry's question, and PDPL (register row G-07) makes sending a person's details to an authority that did not ask for them a decision for counsel, not for an adapter.

## What we need back

Expressed in our own terms, the way `DocumentVerifier` (GV-02, `server/src/gov/ports/document-verifier.ts`) already does it. The port must be able to build an outcome with:

- **A conclusion, with no third state.** `verified` or `failed`. "Nobody could tell us" is not an outcome — it is `GovAccessNotConfigured`, which is why the port throws rather than returning a status. Copying GV-02's rule exactly: a check that concluded nothing has not happened.
- **Which fact was established.** Registration, or licence, or both — as separate outcomes, for the reason given above.
- **The entity the authority says the number belongs to**: its legal name, and its status (trading, suspended, cancelled, expired). A CR that exists but is cancelled must read as `failed`, not as `verified`.
- **Expiry or next-renewal date**, where the authority publishes one. A licence that expires next month is a different answer from one that expires in three years, and `vehicle_driver_documents.expires_on` shows the shape such a column takes.
- **The activity or trade the registration covers**, if the authority returns it, so that a CR for a restaurant cannot verify a garage.
- **The authority's own reference for the reply** — GV-02's `providerReference`. A verification we cannot ask the authority to re-explain is not auditable.
- **A time**, from the server's clock, and the source id that produced it.

## Open questions for the official source

None of these can be answered from inside this repository. Each one blocks the adapter, not the port.

**The registration check**

1. Which authority, and which channel? The commercial register is the Ministry of Commerce's, but whether a private platform may query it at all — directly, through a government integration platform, or only via a licensed third-party data provider — is unknown. Our own target architecture (`docs/14_SOLUTION_ARCHITECTURE/SALIS_PLATFORM_TARGET_ARCHITECTURE.md`, §6.5) already names the intended channel — "the Ministry of Commerce commercial-register inquiry service (search by establishment name or unified national number), through an approved government/API integration channel where available" — and that is a product intention written by us, **not** a confirmation from the authority: nobody has established that the service accepts us, on what terms, or under what identifier. **Do not assume an endpoint exists.**
2. Is the applicant's consent needed, or is the register public for a given CR number? If consent is needed, the onboarding flow needs a consent step and a record of it, which is work nobody has scoped.
3. What identifies the entity in a request: the CR number alone, the unified national number, the VAT number, or a combination?
4. What exactly comes back for a cancelled, suspended or expired registration — a status value, an error, or nothing? Our mapping to `failed` depends on the answer.
5. Is there a per-day or per-entity query limit, and is a repeat query of the same CR charged?
6. How long may we cache a reply before it has to be re-checked? Our `verified_at` is only meaningful next to that answer.

**The licence check**

7. Which authority issues the licence a vehicle-repair workshop needs, and is it national or per-municipality? If per-municipality, one adapter cannot serve every applicant, and the port needs a region.
8. What is the licence number's format? The CR's format is already expressed once, in the contract's `crNumber` primitive; the licence has no equivalent because nobody has told us what a valid one looks like. Its column must stay unvalidated free text until this is answered — a guessed regex would refuse real licences.
9. Does the licence identify the same entity as the CR, or its branch? A garage with three branches may hold three licences against one CR, and our onboarding record holds one row.
10. Does the licence reply name the permitted activity, so that "licensed" can be narrowed to "licensed for this"?

**Both**

11. Credentials: what is applied for, by whom, how long does approval take, and does it expire? Needed before anyone can build the `gov_integrations` row GV-01 was to create.
12. Is there a sandbox or test environment, and are there test identifiers that return each outcome? Without them the adapter cannot be tested against anything but a fake, and a fake belongs inside a test file (AGENTS.md) — not in the adapter.
13. What may we show the applicant, and what may we only show a platform admin? A registry reply about a third party is not automatically ours to display.
14. Retention: how long may a reply be kept, and does PDPL (G-07) treat a registry reply about a company as personal data when the company is a sole proprietor? A question for counsel, not for an adapter.

## What the manual path must keep doing

Whatever the answers, the manual path is the product, not a stopgap: a platform admin reads the paper CR and the paper licence and records what they saw, with a reason. GV-02 established that shape and it is the one to copy — `server/src/gov/adapters/manual-document-verifier.ts` refuses a decision with no note, because an unexplained "verified" is the row nobody can defend later. An official check, when it exists, is a second adapter beside it, never a replacement for it.

A disabled "Verify with registry" button should follow the rule GV-02 establishes: one localized wording, defined once, so an API refusal and a button's tooltip cannot drift. Be precise about what exists, because a later task will copy it:

- **What exists is server-side only.** `GOV_ACCESS_NOT_CONFIGURED_MESSAGE` (`packages/contract/src/entities/document-verification.ts`) carries the wording in both languages; `POST /vehicle-driver-documents/:id/verify-official` (`server/src/routes/document-verification.ts`) answers 503 with it rather than failing silently; and `unavailableDocumentVerifiers()` (`server/src/gov/adapters/registry.ts`) feeds the `officialVerification` availability block on the list response. That is a contract an interface *could* honour.
- **No interface honours it yet.** Searching `app/src` for `officialVerification`, `verify-official`, `Verify with registry` and `GOV_ACCESS_NOT_CONFIGURED_MESSAGE` returns nothing. There is no disabled button anywhere in the product today, so `unavailableDocumentVerifiers()` does not "keep a button disabled" — it only tells a client that it should.

GV-04's equivalent therefore needs both halves built, and a new localized message of its own: the GV-02 wording says "workshop" and "document", which is the wrong sentence for a platform admin looking at a garage's registration.

## Why no code exists yet

GV-04's brief makes it depend on OC-13 (the garage onboarding record), GV-01 (the `gov_integrations` table and the 'not configured' pattern) and V5-03 (the Integration Center tables), with a stop rule if one of them is absent. Two are absent outright and the third is a table nobody reads:

- **OC-13** — `garage_applications` exists in `server/src/db/schema.ts` and `server/drizzle/0000_init.sql`, and nothing else in the repository touches it: no route, no contract entity, no screen, no permission, no test. The only onboarding screen, `app/src/screens/auth/Onboarding.tsx`, says in its own header comment that nothing it collects is saved and that no organization/branch/profile-creation endpoint exists. There is therefore no onboarding record to hang a verification status on, and no queue for a platform admin to work through.
- **GV-01** — absent. There is no identity-verifier port and no `gov_integrations` table anywhere in `server/`; register rows G-01 and G-02 both still read *Not started*. The 'not configured' pattern GV-04 was told to copy does exist, but it came from GV-02, not GV-01.
- **V5-03** — absent. No table, module or screen records whether a government integration is configured. The `integrations` table (`server/src/db/schema.ts`) is a tenant-scoped display list — name, category, status, detail — and the H.5 tables in `server/drizzle/0065_integrations_h5.sql` are payment, messaging, email and SSO adapters. Neither holds a credential, an approval state, or anything a `CommercialRegistryVerifier` could read.

Building the port on top of that would have meant inventing the onboarding read/write path and an integration-status table first — both other tasks' work — so the stop rule was honoured instead.

## Who else is waiting on this

The target architecture (`docs/14_SOLUTION_ARCHITECTURE/SALIS_PLATFORM_TARGET_ARCHITECTURE.md`) does not treat this as one screen's field check, and whoever builds the port should read it first:

- **§6.6 Organization Verification & Trust** makes verification a platform capability rather than a form field, owning commercial-registration verification, the unified national number, tax and legal-name verification, business-activity verification, sector licences, representative verification, verification status, re-verification, verification history, suspension state and trust indicators. A `CommercialRegistryVerifier` is one input to that capability, not the whole of it.
- **§6.7 Periodic re-verification** requires a verified business to be re-checked against government data and reviewed or restricted when its details changed. That makes the cache question (open question 6) a product requirement, not an optimisation, and means the port needs to be callable by a scheduled job and not only by a screen.
- **§6.8 / discovery** put verified-business status on the public profile and weigh it in search. A wrong "verified" would therefore be published to customers, which is the strongest argument for the no-fabricated-verification rule this port exists to enforce.
- **§6.5** also states that some sectors — insurance, financing, regulated inspection, regulated transport — need verification *beyond* the commercial registration, and that the selected business type should be validated against officially registered activities. That is independent confirmation of the two-authorities finding above: a garage's registered activity being *vehicle repair / maintenance* is a separate question from its CR existing.
