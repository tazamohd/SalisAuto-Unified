# Phase 2 Workstreams and Timeline

| | |
|---|---|
| **Audience** | Product and engineering leads, PMO, country leads, hardware and implementation partners |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_phase2_scope_and_objectives.md`, `03_phase2_acceptance_criteria.md`, `../02_Project Management & Strategy/01_project_governance_and_methodology.md` |

## Summary

This document breaks the five Phase 2 workstreams into deliverables, sequences them against the release calendar and the country-entry windows, and records the team, capacity, and risks. Months are strategic-plan months (M12 is general availability). Two-week sprints and the four-week release train from the governance document apply throughout.

## Workstream A: native mobile

| Step | Deliverable | Duration |
|---|---|---|
| A1 Foundation | React Native with Expo project, shared authentication (JWT plus refresh, biometrics), design-system parity, Firebase Cloud Messaging push infrastructure | 4 weeks |
| A2 Technician app | Job cards, photo and video capture with damage markup, barcode and VIN scanning, time tracking, offline queue that flushes when online | 6 weeks |
| A3 Customer app | Booking, live tracking with ETA, vehicle management, invoices and payments (Stripe SDK plus PayPal; Mada, Apple Pay, STC Pay per the mobile roadmap), reviews and referrals | 6 weeks |
| A4 Manager app | KPI dashboard, approvals (estimates, time-off, refunds, safety), team management, financial reports, alerts; mandatory 2FA | 4 weeks |
| A5 Testing and launch | End-to-end tests, beta, App Store and Google Play submission, enterprise and white-label distribution for franchises | 4 weeks |

Total 24 weeks. Performance budgets from the mobile roadmap: technician PWA first contentful paint under 1.5 s and initial bundle under 80 KB gzipped; customer portal under 1.8 s and 100 KB; service advisor mobile under 2.0 s and 120 KB, verified on a mid-range Android over LTE. Device support: Android 9+, iOS 14+, 320 to 428 px widths. Analytics through Mixpanel and Sentry.

## Workstream B: multi-country

**UAE (target entry M27)**

| Phase | Window | Outcome |
|---|---|---|
| Pre-launch | M22 to M27 | Entity (branch or LLC, mainland or free zone per advisor), UAE bank account, UAE lead hired, FTA sandbox |
| Soft launch | M27 to M29 | 5 paying tenants, 1 chain pilot |
| Public launch | M29 | Press and go-to-market live |
| Scale | M30 onward | Channel partner programme; 20 tenants by end of Year 3 |

Compliance pack: FTA e-invoicing with the signer adapted from the ZATCA codebase and UBL conformance to the UAE specification; 5% VAT and TRN registration; 9% corporate tax above threshold; UAE data residency with cross-border agreements for backups; UAE labour law contracts, Wage Protection System, Emiratisation. Localisation: UAE Arabic register, AED, Saturday-Sunday weekend, Gregorian primary with Hijri where customary, Makani addressing, Emirate plate formats. Payments: regional acquirers, Visa and Mastercard, Apple Pay, UAE PASS where relevant. Go-to-market: Dubai, Sharjah, Abu Dhabi; one or two channel partners; AED-tiered pricing; Automechanika Dubai presence.

**Bahrain (target entry M30)**

| Phase | Window | Outcome |
|---|---|---|
| Pre-launch | M28 to M30 | Entity (branch or WLL), Bahraini bank, CSM hired |
| Soft launch | M30 to M32 | 3 paying tenants |
| Public launch | M32 | Local press, channel partner active |
| Scale | M33 onward | 8 tenants by end of Year 3 |

Compliance pack: 10% VAT with NBR registration; e-invoicing tracked for NBR alignment when published; Bahrain labour law, Bahrainisation quotas (LMRA), wage protection; Bahrain Personal Data Protection Law (2018). Localisation: Bahrain Arabic register, BHD with three-decimal display precision, Bahraini plates. Payments: Benefit gateway, Apple Pay, card schemes. Go-to-market: Manama, Muharraq, Riffa; one channel partner; BHD-tiered pricing; customer success shared with the UAE until volume warrants a named CSM by M33.

## Workstream C: hardware integrations

| Deliverable | Content |
|---|---|
| C1 Hardware playbook | Five domains (workstations, mobile and tablet, peripherals and POS, customer-facing, IoT and sensors); minimum, recommended, and premium tiers; named SKUs; at least two vendors per category; KSA-first sourcing; TCO model; refresh cadence; e-waste policy |
| C2 Reference architectures | Standard 40-bay dealership, 8-bay independent garage, flagship OEM dealership configurations |
| C3 Compatibility and certification matrix | Tested browsers, tablets, scanners, receipt printers (ZATCA-compliant tax invoices), cash drawers, Mada card readers, label printers, signature pads, kiosks, signage, LPR cameras |
| C4 MDM | Enrolment and policy for tablets, scanners, kiosks, and signage through the Mobile Device Management module |
| C5 POS integration | Receipt printing, drawer, and card-reader flows tied to invoices and gate passes |
| C6 IoT catalogue and calibration | Sensor catalogue over MQTT (temperature, humidity, CO2, oil mist, noise, pressure, EV charge), OBD and diagnostic equipment via OEM APIs, calibration linkage to the Equipment Calibration module |
| C7 SLA appendix | Hardware playbook attached to every SLA; updated semi-annually and versioned with the platform |

## Workstream D: route decomposition completion

1. Freeze the endpoint catalogue and regenerate counts from the repository.
2. Migrate remaining legacy endpoints domain by domain, largest first (HR, next-gen, fleet, AI insights, call centre), each with Zod validation and guards.
3. Add `isAuthenticated`, role checks, and garage scoping to every endpoint flagged as unguarded that is not intentionally public.
4. Consolidate duplicate paths so one module owns each path; remove shadowed routes.
5. Fix the client portal scoping finding so customers see only their own records.
6. Delete the legacy route file; the hybrid router becomes a plain modular router.
7. Two reviewers on every change touching billing, ZATCA, auth, or tenancy, per governance.

## Workstream E: AI Governance v2

| Deliverable | Content |
|---|---|
| E1 Framework v2 | Principles (AI only where it materially helps; no customer data in external general models; measurable outcome and kill criterion per feature; Arabic-first evaluation; PDPL governs data flows) |
| E2 ML pipeline | Warehouse mart source, PostgreSQL feature tables, tracked experiments, versioned model registry with lineage, shadow to canary to full rollout, drift and impact monitoring |
| E3 Evaluation | Hold-out sets, Arabic-specific benchmarks, fairness across regions and tenant types, A/B against control, continuous post-launch evaluation |
| E4 Controls | Internal AI use policy (no PII or secrets into external LLMs), prompt-injection and abuse defence, vendor risk review, bias and ethics review, quarterly human-rights monitoring, 5% weekly recommendation sampling |
| E5 New features under governance | Estimate suggestion from VIN and symptoms, churn and health prediction, tenant anomaly detection, Arabic speech-to-text, reply suggestions, support copilots, photo classification, multi-branch demand forecasting |

## Combined timeline

| Window | Release | Milestones across workstreams |
|---|---|---|
| M13 to M16 | 1.1 and 1.2 | A1 to A2 start; D1 to D3; E1; C1 playbook drafted; multi-branch consolidation and public API ship |
| M17 to M20 | 1.5 | A3 to A4; D4 to D5; E2 to E3; C2 to C4; parts marketplace beta |
| M21 to M24 | 2.0 | A5 launch; D6 monolith deleted; E4; C5 to C7; multi-country compliance (UAE, Bahrain) ships in release 2.0 |
| M22 to M29 | | B UAE pre-launch through public launch |
| M28 to M33 | 2.5 | B Bahrain pre-launch through public launch; E5 features under governance |

## Team and capacity

Year-2 headcount grows from about 17 to about 35, adding an engineering manager, Head of People, Compliance Officer, and account executives; Year 3 adds country leads. The 2026 business plan's roadmap adds a mobile developer in Q2 2027 and a data engineer in Q4 2027. Country presence is lightweight: a relocated AE or local hire for the UAE, a CSM and sales hybrid for Bahrain.

## Risks

| Risk | Mitigation |
|---|---|
| FTA e-invoicing timeline shifts | Track the FTA roadmap; sandbox early; phase rollout to the FTA cadence |
| PWA installability changes force earlier native work | Native shell criteria pre-agreed; Expo project bootstrapped in A1 |
| Bahrain TAM constrains growth | Treat as portability test bed; shared CSM until volume warrants |
| Regressions during decomposition | Golden-path suites run per migration batch; two-reviewer rule |
| Arabic evaluation gaps in AI | E3 mandates Arabic benchmarks before rollout |
| Hardware vendor single-sourcing | Two vendors per category policy |

## Open items

- Exact calendar dates for M13 and M33 `[to confirm]`.
- Whether the mobile analytics stack (Mixpanel, Sentry) is approved under PDPL data-flow review `[to confirm]`.
