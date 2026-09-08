# Phase 2 Acceptance Criteria

| | |
|---|---|
| **Audience** | QA leads, product owners, compliance officers, executive sponsor signing off each workstream |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_phase2_scope_and_objectives.md`, `02_phase2_workstreams_and_timeline.md`, `../07_Testing & Quality Assurance/` |

## Summary

Each Phase 2 workstream is accepted only when its criteria below are demonstrated in the intended environment with evidence attached. The criteria are written to be testable: a number, a pass or fail, or an artefact that exists. Cross-cutting criteria apply to every workstream, and the golden-path journeys from the execution plan are release blockers. Sign-off follows the process at the end.

## Cross-cutting criteria (apply to every workstream)

- [ ] Definition of Done met for every story: reviewed (two reviewers on billing, ZATCA, auth, tenancy), unit and integration tests passing, lint and type check clean, Arabic copy reviewed, telemetry firing in staging, documentation updated.
- [ ] Arabic completeness: an owner can complete every new workflow without seeing an English word; RTL screenshot attached.
- [ ] Performance: initial load under 3 s, API average under 200 ms, SLA 95th percentile under 500 ms; mobile budgets per surface.
- [ ] Security: no new endpoint without an auth guard unless listed as intentionally public; tenant scoping test passes for every new table and route.
- [ ] Compliance: no conflict with ZATCA, VAT, Zakat, or PDPL; regulator-specific criteria below for new countries.
- [ ] Counts (screens, endpoints, tables) regenerated from the repository and dated, not hand-copied.
- [ ] Zero TypeScript errors.

## Workstream A: native mobile

| # | Criterion | Evidence |
|---|---|---|
| A-1 | Technician, Customer, and Manager apps build for iOS and Android from one Expo project | CI build artefacts |
| A-2 | Biometric login (Face ID, Touch ID, fingerprint) and JWT refresh work; manager login enforces 2FA | Test recording |
| A-3 | Technician can open assigned jobs, change status, capture and annotate photos, scan a barcode and a VIN, and clock in and out, all offline, with the queue flushing in order when online | Offline test script with airplane-mode steps |
| A-4 | Customer can book (five-step wizard), track live status with ETA, view and pay an invoice, and leave a review with a photo | E2E run |
| A-5 | Push notifications delivered per role category (job status, new assignment, approval request, critical alert) on both platforms | Delivery logs |
| A-6 | Performance budgets met on a mid-range Android over LTE: technician FCP under 1.5 s, LCP under 2.5 s, initial bundle under 80 KB gzipped; customer FCP under 1.8 s, bundle under 100 KB | Lighthouse and real-device reports |
| A-7 | Photos have EXIF stripped and are resized on device before upload | Upload inspection |
| A-8 | Touch targets at least 44 by 44 px; VoiceOver and TalkBack pass; reduced motion respected | Accessibility checklist |
| A-9 | Store submissions accepted; enterprise and white-label distribution documented | Store listings |
| A-10 | Post-launch: 80%+ technician adoption, 40%+ app bookings, 90%+ manager DAU, 4.5+ rating measured at 90 days | Analytics dashboard |

## Workstream B: multi-country

**UAE**

| # | Criterion | Evidence |
|---|---|---|
| B-1 | Legal entity registered, UAE bank account open, UAE lead hired | Documents on file |
| B-2 | FTA e-invoicing signer passes sandbox conformance; first production invoice accepted | FTA responses |
| B-3 | 5% VAT, TRN, and AED currency applied correctly on invoices, statements, and reports | Test invoices |
| B-4 | UAE customer data hosted in region with documented cross-border controls for backups | Hosting record |
| B-5 | UAE Arabic register, weekend, Makani addressing, and plate formats correct in the UI | Localisation review |
| B-6 | Card, Apple Pay, and regional acquirer payments settle end to end | Payment logs |
| B-7 | 8 paying tenants and 1 chain by M30; zero FTA compliance issues; local CS lead retained one year | KPI report |

**Bahrain**

| # | Criterion | Evidence |
|---|---|---|
| B-8 | Entity, Bahraini bank, and CSM in place | Documents on file |
| B-9 | 10% VAT with NBR registration applied; BHD displayed to three decimals | Test invoices |
| B-10 | Bahrain PDPL (2018) data-processing addenda and Bahrain-law contracts in use | Legal review |
| B-11 | Benefit gateway payments settle end to end | Payment logs |
| B-12 | 5 paying tenants by M33; Starter sales cycle under 21 days; logo retention 90%+ in the first year | KPI report |

## Workstream C: hardware integrations

| # | Criterion | Evidence |
|---|---|---|
| C-1 | Hardware playbook published with three tiers, named SKUs, at least two vendors per category, TCO model, refresh cadence, and e-waste policy | Document |
| C-2 | Reference architectures for 8-bay, 40-bay, and flagship OEM configurations published | Document |
| C-3 | Compatibility matrix lists every certified tablet, scanner, receipt printer, card reader, label printer, signature pad, kiosk, signage display, and LPR camera with test dates | Matrix |
| C-4 | A ZATCA-compliant tax invoice prints on each certified receipt printer with a scannable QR | Print samples |
| C-5 | Mada card reader payment posts to the invoice and triggers a gate pass | Test transaction |
| C-6 | Every tablet and kiosk in the reference deployment is enrolled in MDM with policy applied | MDM console |
| C-7 | IoT sensors from the catalogue publish over MQTT and appear on the IoT dashboard with threshold alerts | Dashboard screenshot and alert log |
| C-8 | Hardware appendix attached to the SLA template | SLA document |

## Workstream D: route decomposition completion

| # | Criterion | Evidence |
|---|---|---|
| D-1 | Legacy route file deleted; the router loads modular files only | Repository diff |
| D-2 | Every endpoint carries `isAuthenticated` and appropriate role and garage guards, or appears on the approved public list | Generated endpoint catalogue |
| D-3 | No two modules register the same method and path | Router audit script |
| D-4 | Client portal endpoints return only the authenticated customer's records | Scoping tests |
| D-5 | HR routes enforce `garageId` scoping | Scoping tests |
| D-6 | Endpoint count regenerated and published with a date | Catalogue header |
| D-7 | Golden-path suites pass after each migration batch and at completion | CI results |

## Workstream E: AI Governance v2

| # | Criterion | Evidence |
|---|---|---|
| E-1 | Framework v2 published and approved by the governance owner and compliance | Document with approvals |
| E-2 | Every AI feature (13 existing plus Phase 2 additions) has a registered outcome metric and kill criterion | Feature register |
| E-3 | Every model has a hold-out evaluation and an Arabic-specific evaluation before rollout | Evaluation reports |
| E-4 | Model registry records version, lineage, and evaluation for every deployed model | Registry export |
| E-5 | Rollouts follow shadow, canary, full with drift monitoring live | Deployment log |
| E-6 | Internal AI use policy acknowledged by all staff; prompt-injection defences tested | Training records, test report |
| E-7 | "Suggestions Only" labelling and mandatory human approval present on every AI recommendation surface | UI review |
| E-8 | 5% weekly recommendation sampling and quarterly human-rights monitoring running | Review logs |
| E-9 | SDAIA AI ethics alignment statement refreshed for v2 | Statement |

## Golden-path suites (release blockers)

The execution plan names golden-path journeys as the release-blocking suite. For Phase 2 the minimum set is:

1. Walk-in customer to ZATCA-cleared invoice to paid to gate pass, on desktop and on the technician and customer apps.
2. Online booking through the customer app to completed job with live tracking.
3. UAE tenant: job to FTA-cleared invoice in AED.
4. Bahrain tenant: job to NBR-aligned invoice in BHD.
5. Parts out of stock to multi-supplier quote to purchase order to goods receipt to job.
6. Payroll month-end with GOSI and leave deductions.
7. Franchise owner cross-branch consolidated report.
8. AI recommendation shown, labelled, approved by a human, and audited.

Financial and inventory integrity suites (VAT totals, ledger balance, stock never negative) run alongside.

## Sign-off process

1. Workstream owner assembles the evidence pack against the tables above.
2. QA lead verifies each criterion and marks pass, fail, or waived with reason.
3. Compliance officer signs the compliance and country criteria; security lead signs D and the security cross-cutting items; AI governance owner signs E.
4. Executive sponsor signs the workstream as accepted; the acceptance is logged with the commit or immutable snapshot it was verified against.
5. Waivers expire at the next release and must be re-justified.

## Open items

- Target thresholds for A-10 and B-7 are drawn from the plans; the sponsor should confirm they remain the contractual acceptance numbers.
- Whether golden-path suites 3 and 4 can be run against regulator sandboxes in CI or only manually `[to confirm]`.
