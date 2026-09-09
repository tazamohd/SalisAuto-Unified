# Lessons from Deployments

| | |
|---|---|
| **Audience** | Implementation partners, Customer Success managers, sales engineers, product managers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_saudi_aftermarket_industry_knowledge.md](./01_saudi_aftermarket_industry_knowledge.md), [03_workshop_domain_glossary.md](./03_workshop_domain_glossary.md), `../13_Project Closure & Lessons Learned/02_lessons_learned_register.md`, `../10_Customer Experience & Support/01_customer_journey_map.md` |

## Summary

This document collects what SALIS AUTO learned in the field: from onboarding real garages in Riyadh, Jeddah, and Dammam, from the user-journey library (first 30 days, a day in the life of each role, Ramadan and Eid operations, a ZATCA audit, a crisis in the bay, opening a second branch), and from the hardware and lifecycle themes. Where the engineering register records what went wrong in the code, this document records what went wrong, and right, in the workshop.

## Onboarding lessons

| Lesson | What happened | What we do now |
|---|---|---|
| The first 14 days decide the year | Tenants that did not invite a second user or issue a real invoice by week 2 rarely activated | Day-1 call creates the first job card and sandbox invoice; daily WhatsApp pulse; day-21 concierge escalation |
| Owners buy, staff adopt | Owners signed but advisors kept using paper because nobody trained them | Role tracks per person, not per garage; Quick Start on day 1 for every advisor |
| Arabic first is not optional | Staff switched language to Arabic immediately and stalled on any English-only screen | Arabic drafts first; untranslated fragments logged from the field |
| Migration is the hidden project | Spreadsheets of customers, vehicles, and parts took longer to import than expected | Migration assistance kickoff macro; import templates; Trusted Accountant Pro partners for finance data |
| The activation definition must be concrete | "Using the system" meant different things to different CSMs | Four measurable criteria: 5 job cards, 1 ZATCA invoice, a second active user, a portal view |

## Hardware and site lessons

| Lesson | Evidence | Practice |
|---|---|---|
| Browser-first is not preparation-free | Cheapest advisor PC took far too long to load the work-order screen; blamed on the software | Workstation specifications in the hardware playbook; site survey before go-live |
| Bay WiFi decides technician adoption | Photo uploads failed mid-bay; technicians reverted to paper | Network design domain in the playbook; coverage test in every bay |
| Receipt printers and card readers are part of the product | Jammed printer at delivery time; non-certified terminal | Mada-certified POS list; supported printer and scanner models; spares on site |
| Every device needs management | Tablets shared, unlocked, and lost | Mobile device management for tablets, scanners, kiosks, and signage |
| Refresh cycles must be planned at purchase | Equipment aged out unnoticed | Lifecycle and e-waste guidance attached to every SLA |

## Operating-season lessons

| Season | What we learned | Practice |
|---|---|---|
| Ramadan | Demand shifts to evenings; staff hours drop to 36 a week; support requests cluster after Iftar | Ramadan operating journey; shifted support hours; reduced-hours banner |
| Eid | Surge in the week before; staff leave requests collide | Eid operating journey; freeze non-essential releases; leave approvals two weeks ahead |
| Summer peak | Battery, AC, and cooling failures flood the queue | Summer peak-demand journey; pre-stock the summer SKU list; capacity view for managers |
| National Day | Promotions traffic and campaign tooling stress | Campaign tooling check the week before |
| Year-end | ZATCA and VAT crunch for accountants | Extra Tier 2 coverage; certificate renewals sent early |

## Compliance-in-the-field lessons

| Lesson | Evidence | Practice |
|---|---|---|
| Certificates expire quietly | Tenants discovered an expired CSID when invoices failed | Alerts at 30, 7, and 1 days; weekly triage |
| Stub responses look like success | Sandbox or unconfigured credentials recorded "outcomes" that never reached Fatoora | On-screen warning for stub results; live credential check in onboarding |
| Auditors want the August invoices, not the policy | ZATCA audit journey: the inspector asks how QR codes were generated for a specific month | Evidence pack with sample-invoice harness; five-day audit-prep sprint |
| Disputed charges hinge on the walkaround | Disputed-charge journey: no photos, no defence | Mandatory check-in photos; estimate approval captured in the portal |
| Counterfeit parts are a customer-trust event | Counterfeit-parts journey | Supplier onboarding checks; blockchain-anchored service history for provenance |

## Customer-relationship lessons

| Lesson | Evidence | Practice |
|---|---|---|
| Reluctant users convert slowly and then completely | Reluctant-user journey: a senior advisor resisted for weeks, then became the power user | Pair reluctant users with a power user; do not force; show the tracking link win |
| Long-term customers expect to be remembered | Five-year relationship journey | Loyalty tiers, service history, reminders by mileage and time |
| Female customers value transparency and control | Female-customer journey | Portal self-service, tracking link, e-signature approval, clear cancellation rule |
| A crisis in the bay is a communications event | Car-fire crisis journey | Crisis communications playbook; status broadcast macros; incident roles |
| Expansion to a second branch is a new onboarding | Expansion journey | Multi-branch rollout playbook; Chain tier CSM; branch-scoped roles |
| Support responsiveness beats features | CSAT 4.6 of 5 with responsiveness as top driver | SLA timers; WhatsApp under 1 hour in business hours |

## Partner and ecosystem lessons

| Lesson | Practice |
|---|---|
| Resellers need a certification, not a slide deck | Reseller Certified track with demo, onboarding, hardware, and ZATCA modules |
| Implementation partners need an engagement model | Implementation-partner engagement journey; statement of work includes the hardware checklist |
| Integrators need a stable public API | Public REST API beta; developer relations function |
| Supplier onboarding is a compliance step | Supplier onboarding journey; counterfeit checks |
| Enterprise renewals start at T-90 | Enterprise renewal journey; renewal alerts at T-90, T-60, T-30, T-7 |

## Deployment checklist distilled from the lessons

1. Site survey: workstations, bay WiFi, printers, card readers, tablets enrolled in device management.
2. Data migration plan with import templates and an owner.
3. Day-1 call: branding, users and roles, first three customers and vehicles, first job card, sandbox invoice, first appointment.
4. Quick Start for every advisor and technician in week 1; Arabic interface set by default.
5. Live ZATCA credentials verified; certificate expiry date recorded.
6. Communication channels configured and tested (WhatsApp, SMS, email).
7. Daily WhatsApp pulse for 14 days; second user invited; real invoice in week 2.
8. Day-30 activation review against the four criteria.

## Open items

- Add lessons from any deployments completed after the journey library was written.
- Confirm which journeys have been adapted into sales and onboarding kits.
- Confirm the current migration template set `[to confirm]`.
