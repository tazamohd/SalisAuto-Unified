# POC Proposal Template — 30-Day Paid Pilot of SALIS AUTO

| | |
|---|---|
| **Audience** | Account executives, founder-led sales, solutions engineers; shared with the prospect's owner or operations manager |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_pilot_agreement_outline.md`, `03_poc_success_criteria_and_scorecard.md`, `04_commercial_offer_and_pricing_sheet.md`, `../2/sales-playbook.md` |

## Summary

This is the fill-in template for a proof-of-concept (POC) proposal sent after a qualified discovery call and demo. It packages the prospect's own pain points, a bounded 30-day pilot scope, the roles on both sides, the pilot price, and the decision that will be made on Day 30. Replace every `{{placeholder}}`; delete guidance lines in italics before sending. The proposal is intentionally short (4 to 6 pages when rendered) because the KSA garage trade buys after a demonstrable result, not after a long document.

## 1. Cover and executive summary

```
SALIS AUTO — Proof of Concept Proposal
Prepared for: {{Prospect legal name}} ({{city}}), attention {{decision-maker name, role}}
Prepared by: {{AE name}}, SALIS AUTO — {{date}}
Valid until: {{date + 14 days}}
```

*Executive summary (5 to 7 sentences). Use the prospect's numbers from discovery, not ours.*

> {{Prospect}} runs {{N}} bays with {{N}} technicians and completes roughly {{N}} jobs per month. During discovery on {{date}} you told us the three things that hurt most: {{pain 1, e.g. ZATCA invoices are issued by an outside accountant days late}}, {{pain 2, e.g. no-shows and idle bays}}, and {{pain 3, e.g. parts are ordered twice because nobody sees stock}}. This proposal describes a 30-day paid pilot of SALIS AUTO, the cloud garage management system built for Saudi Arabia (Arabic-first, ZATCA Phase 2 compliant, Hijri calendar, WhatsApp as the primary customer channel). At Day 30 we will sit together, score the pilot against the criteria in Section 5, and decide to renew, upgrade, or part ways.

## 2. Current state and pain points (from discovery)

*Use the BANT-light plus domain discovery frame from the sales plan: Bays, Books, Bottlenecks, Buyer.*

| Area | What we heard | Evidence captured |
|---|---|---|
| Bays and utilisation | {{bays, technicians, typical utilisation}} | {{photo of whiteboard, current schedule}} |
| Books and ZATCA | {{how invoices are issued today, who handles ZATCA, delay in days}} | {{sample invoice}} |
| Bottlenecks | {{what breaks first when busy}} | {{quote from owner}} |
| Buyer | {{who decides, who pays, who could block}} | {{names and roles}} |

## 3. Proposed solution

*Map each pain to the workflow that will be exercised in the pilot. Keep to the modules the pilot will actually touch; the platform has 156+ modules but the pilot should exercise five or six.*

| Pain | SALIS AUTO workflow exercised in pilot | Role that uses it |
|---|---|---|
| Late or manual ZATCA invoicing | Job card → invoice with 15% VAT → ZATCA validate → QR → clearance | Accountant / advisor |
| No-shows and idle bays | Appointments with availability check, WhatsApp and SMS reminders, AI scheduling | Service advisor / manager |
| Duplicate parts orders | Parts lookup, job-card parts, low-stock alerts, purchase orders | Technician / parts agent |
| Customers calling for status | Public tracking link (no login) and Customer Portal | Advisor / customer |
| No visibility for the owner | Dashboard KPIs, revenue and technician utilisation reports | Owner / manager |

Positioning reminders for the cover letter: built for automotive, not a generic ERP; replaces 10 to 15 disconnected tools; faster and easier to implement; cloud-native with PDPL-aware security.

## 4. Pilot scope, timeline, and roles

**Scope.** One branch, up to {{N}} named users across the roles above, the prospect's real customers and vehicles (migrated from {{spreadsheet / legacy system}}), and live invoices from Day 8 onward. Out of scope: multi-branch franchise features, custom integrations, and white-label theming (available on Premium and Enterprise after conversion).

**Timeline (30 days).**

| Day | Milestone | Owner |
|---|---|---|
| 0 | Pilot agreement signed; sandbox and then production tenant provisioned | SALIS AUTO |
| ≤ 2 | Joint kickoff call (within 48 hours of sign-up) | Both |
| 1 to 5 | Setup: garage profile, VAT and TRN, users and roles, service catalogue, parts import | SALIS AUTO CS + prospect admin |
| 5 to 10 | Data migration: customers, vehicles, open jobs; role training (advisor, technician, accountant) | Both |
| 8 | First live invoice issued and cleared with ZATCA | Prospect accountant |
| 10, 17, 24 | Weekly check-in with Customer Success; scorecard updated | Both |
| 30 | Day-30 readout: scorecard reviewed, decision recorded | Both |

*The 4 to 6 week mid-size implementation pattern (1 week setup, 1 to 2 weeks migration, 1 to 2 weeks training, 1 week monitored go-live) is compressed here; say so explicitly if the prospect has more than about 10 technicians.*

**Roles.**

| Side | Role | Named person | Commitment |
|---|---|---|---|
| Prospect | Executive sponsor (owner / GM) | {{name}} | Attends kickoff and Day-30 readout |
| Prospect | Pilot lead (manager or head advisor) | {{name}} | 2 to 3 hours per week |
| Prospect | Accountant | {{name}} | Issues live invoices from Day 8 |
| SALIS AUTO | Account executive | {{name}} | Owns the commercial relationship |
| SALIS AUTO | Customer Success manager | {{name}} | Kickoff, weekly check-ins, training |
| SALIS AUTO | Support | support@salisauto.app | Per pilot SLA (see agreement) |

## 5. Success criteria (summary)

*Pull the agreed criteria from `03_poc_success_criteria_and_scorecard.md`; list no more than six. Each must have a baseline, a target, and a measurement source inside SALIS AUTO.*

| # | Criterion | Baseline (today) | Day-30 target | Measured by |
|---|---|---|---|---|
| 1 | Share of invoices cleared with ZATCA on the day of issue | {{%}} | ≥ 95% | Saudi compliance dashboard |
| 2 | Appointment no-show rate | {{%}} | {{−40% or better}} | Appointments report |
| 3 | Jobs with a customer tracking link sent | 0% | ≥ 80% | Job-card tracking events |
| 4 | Time from job complete to invoice issued | {{hours / days}} | Same day | Invoice timestamps |
| 5 | Active named users logging in weekly | 0 | 100% of pilot users | Admin user activity |
| 6 | Pilot lead satisfaction at readout | n/a | ≥ 4 of 5 | Readout survey |

## 6. Commercial terms

- **Pilot fee.** SAR {{amount}} per month for the 30-day pilot, credited against the first annual invoice if the prospect signs an annual subscription at the readout. The sales plan sets the reference pilot price at SAR 199 per month for a discounted entry tier; confirm the current figure with the pricing exception matrix before quoting.
- **Post-pilot pricing.** Basic, Standard, or Premium per the pricing sheet (`04_commercial_offer_and_pricing_sheet.md`). The reference mid-size subscription is SAR 2,500 per month.
- **Included.** Setup and configuration, data migration of customers and vehicles, role training, weekly check-ins, and standard support.
- **Not included.** Custom integrations, hardware (tablets, kiosk, printers), on-site training beyond {{N}} sessions, and SMS or WhatsApp message costs above the pilot allowance of {{N}} messages.
- **Data.** The prospect owns its data. If the pilot ends without conversion, SALIS AUTO exports all data in CSV or JSON within 10 business days and deletes the tenant per the pilot agreement.

## 7. Decision at Day 30 and next steps

1. Review the scorecard together; each criterion is scored Met / Partly met / Not met.
2. Record one of three outcomes: **Renew** on the pilot tier, **Upgrade** to Standard or Premium on an annual term, or **Part ways** with a clean data export.
3. If renew or upgrade: order form issued the same day, Customer Success handoff within 7 days, activation checklist started.

To proceed: sign the pilot agreement (`02_pilot_agreement_outline.md` describes its terms), nominate the pilot lead and accountant, and send us the customer and vehicle export by {{date}}.

## Open items

- Pilot price to quote for this prospect and whether it is credited on conversion `[to confirm with pricing exception matrix]`.
- Message allowance (SMS and WhatsApp) included in the pilot `[to confirm]`.
- Whether the pilot runs on a production tenant from Day 0 or moves from sandbox to production at Day 5 `[to confirm with Customer Success]`.
