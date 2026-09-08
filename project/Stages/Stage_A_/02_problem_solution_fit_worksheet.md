# Problem-Solution Fit Worksheet

| | |
|---|---|
| **Audience** | Founders, product managers, UX researchers validating an idea before build |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_idea_canvas_template.md`, `../Stage_B_Templates/02_customer_interview_guide.md`, `/c/docs/_WRITING/_PROJECT_PLANS/23_ux_research_persona_library.md` |

## Summary
This worksheet turns the riskiest assumption from the idea canvas into a set of testable statements, records the evidence gathered, and produces a fit verdict. It sits between ideation and market research: the canvas says what we believe, the worksheet says how we will find out, and the Stage B interview guide gathers the evidence. The SALIS AUTO example works through the independent-garage segment.

## Purpose and when to use
Use this worksheet after a canvas scores well enough to proceed and before any engineering budget is committed. Reuse it whenever a new segment is added (for example fleet operators or insurance repair networks), because a problem that is painful for a 10-bay independent may be irrelevant to a 200-vehicle fleet workshop.

## Fill-in structure

### Part 1: Problem hypotheses
| # | Hypothesis | Who feels it | How often | Cost of the problem today | Evidence needed |
|---|---|---|---|---|---|
| P1 | | | | | |
| P2 | | | | | |
| P3 | | | | | |

Write hypotheses as falsifiable statements: "Service advisors lose more than 15 hours a week to status calls" rather than "communication is bad".

### Part 2: Current alternatives
| Alternative | Why they use it | What it costs | What it fails at |
|---|---|---|---|

### Part 3: Solution hypotheses
| # | Solution element | Problem it addresses | Minimum test | Success signal |
|---|---|---|---|---|

### Part 4: Evidence log
| Date | Source (interview, survey, field visit, data) | Persona | Finding | Supports or weakens |
|---|---|---|---|---|

### Part 5: Fit verdict
- Problem confirmed (yes / partial / no) and why.
- Solution resonates (yes / partial / no) and why.
- Willingness to pay signal (price mentioned, budget owner identified).
- Decision: proceed to Stage B sizing, pivot the segment, or stop.

## SALIS AUTO worked example

### Part 1: Problem hypotheses
| # | Hypothesis | Who feels it | How often | Cost today | Evidence needed |
|---|---|---|---|---|---|
| P1 | Independent garage owners cannot produce ZATCA Phase 2 compliant invoices without manual work and fear penalties | Owner-operator ("Abu Khalid" persona), external accountant ("Othman") | Every invoice; peaks at month end | Accountants report 50+ hours a month of data entry; penalty risk on non-compliant invoices | Interviews with 10 owners and 5 accountants; sample of current invoices |
| P2 | Service advisors lose most of their day to "is my car ready" calls | Service advisor ("Reem"), front desk ("Lina") | Daily | Advisors lose 20+ hours a week to phone calls per the pain-point catalogue | Shadowing at 3 garages; call logs |
| P3 | Parts shrinkage and stockouts are unmanaged because purchasing runs on paper ledgers | Parts agent ("Saud"), owner | Weekly | Parts managers lose 15 hours a week to ordering; inventory optimisation worth USD 60 to 80K a year in freed capital | Stock count comparison; supplier ledger review |

### Part 2: Current alternatives
| Alternative | Why they use it | What it costs | What it fails at |
|---|---|---|---|
| Paper job cards plus WhatsApp | Free, familiar, phone-native | Lost notes, no audit trail, ZATCA risk | Compliance, history, reporting |
| Excel plus a standalone invoicing app | Cheap, in Arabic | Manual reconciliation, no workflow | Job tracking, parts, HR |
| Imported DMS (Tekmetric, Shopmonkey, Mitchell1) | Mature features | USD pricing, English-only, no ZATCA | Arabic, compliance, local payments |
| Generic ERP (Odoo, Zoho One) | Cheap, multi-purpose, ZATCA modules exist | Consultant configuration | Garage-specific workflow depth |

### Part 3: Solution hypotheses
| # | Solution element | Addresses | Minimum test | Success signal |
|---|---|---|---|---|
| S1 | ZATCA Phase 2 invoice generated from the job card with TLV QR and cryptographic stamp | P1 | Issue one cleared B2B invoice in production with a design partner | Accountant accepts the export without rework |
| S2 | Customer portal and WhatsApp status notifications | P2 | Enable status messages for one branch for two weeks | Inbound status calls fall measurably; the ROI model targets a 60% no-show reduction |
| S3 | Parts inventory with reorder points and supplier purchase orders | P3 | Load one garage's stock and run one month of purchasing | Logged stockouts fall; parts agent stops the paper ledger |

### Part 4: Evidence log (excerpt)
| Date | Source | Persona | Finding | Effect |
|---|---|---|---|---|
| `[to confirm]` | Design-partner interviews, Riyadh | Owner-operator | ZATCA is the trigger to buy; features come second | Supports P1 |
| `[to confirm]` | Field shadowing | Service advisor | Most calls are status checks, not new bookings | Supports P2 |

### Part 5: Fit verdict (as recorded for the core product)
- Problem confirmed: yes. ZATCA enforcement plus admin overhead is a forcing function, not a nice-to-have.
- Solution resonates: yes for owners and accountants; partial for technicians until the mobile app was phone-first.
- Willingness to pay: owners compare against the cost of one technician; the reference mid-size garage pays SAR 2,500 a month subscription against SAR 20,200 a month of measured benefit.
- Decision: proceed to Stage B sizing and competitor matrix.

## Common failure modes
- Interviewing only friendly garages. Include at least two that rejected software before.
- Counting "that sounds nice" as willingness to pay. Only a named budget owner and a price reaction count.
- Testing the solution before the problem. Parts 1 and 2 must be filled before Part 3.

## Open items
- Populate the evidence log with dated design-partner interviews `[to confirm]`.
- Agree the minimum number of interviews per persona before a verdict (suggested: 5).
