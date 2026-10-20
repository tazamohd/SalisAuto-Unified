# The ZATCA Audit Journey: A Cinematic Walkthrough

## Executive Summary

When ZATCA notifies a SalisAuto / SLIS-GMS customer that they are subject to an audit, what follows is forty-five days of escalating intensity that touches every department: accounting, legal, operations, IT, and ownership. This document walks the journey scene by scene from the moment the notice lands in the customer's email through the closing report and any follow-up enforcement. It maps customer feelings, product touchpoints, system events, and the specific support our platform provides at each stage. The goal is to make every team member — engineer, designer, support agent, CSM — feel the weight of an audit week, so that the decisions we make about data retention, log access, export formats, and reconciliation tooling are made with the customer's worst day in mind.

## Table of Contents

1. Scene 1 — The Notice Arrives
2. Scene 2 — Internal Triage and Counsel
3. Scene 3 — Document Production
4. Scene 4 — The Auditor's Questions
5. Scene 5 — Discrepancies and Reconciliation
6. Scene 6 — The Closing Meeting
7. Scene 7 — Aftermath and Lessons
8. What Our Product Must Do at Each Scene

---

## 1. Scene 1 — The Notice Arrives

It is 09:14 on a Tuesday in October. Khaled, the accountant at a 22-bay workshop in Riyadh, opens his email and finds a message from ZATCA. The Arabic subject line reads: notification of tax examination. His pulse goes up before he reads the body. The notice gives the period under examination (the prior twelve months), the scope (VAT returns and supporting e-invoice records), the lead auditor's name and direct phone number, the deadline for initial document production (15 business days), and a polite-but-firm closing requesting cooperation. He forwards the email to the workshop owner, Mr. Al-Otaibi, with three words in Arabic: "please call me."

Within the next hour, Mr. Al-Otaibi has called his external tax consultant, his cousin who is a lawyer, and our CSM. He has also asked Khaled three questions that Khaled cannot fully answer: Are all our invoices submitted to ZATCA correctly? Do we have copies of every supplier invoice we claimed VAT credit on? Is there anything in our records that looks irregular? The CSM listens, schedules a same-day support call, and opens a sev-2 internal ticket categorized as **audit-support** which routes to a dedicated compliance squad with named on-call coverage during ZATCA hours.

The customer's emotional state in Scene 1 is **anxiety dominated by uncertainty**. They do not yet know if there is a real problem. They know the cost of being wrong (penalties up to 25% of underdeclared VAT plus interest, potential loss of license categories, reputational damage). They need our product to immediately answer: how complete are your records, how clean are your submissions, and what red flags would an auditor see in the data we hold.

```
Scene 1 — System Events
───────────────────────
09:14  Customer reads notice
09:42  Internal call w/ accountant
10:05  CSM reached
10:30  Audit-support ticket opened (sev-2)
10:45  Compliance squad acknowledged, intake call scheduled
11:00  Customer invited to "Audit Readiness" dashboard
```

## 2. Scene 2 — Internal Triage and Counsel

By midday, the customer's internal team has gathered. The owner, the accountant, the external tax consultant, and a junior bookkeeper sit around a table with two laptops and the printed notice. They open SalisAuto on a screen-shared meeting room display and run the audit-readiness checklist that our CSM walked them through. The checklist is a structured workflow: confirm the scope dates, verify that all sales invoices in the period are present and submitted with positive ZATCA acceptance, verify that all purchase invoices used for VAT credit have the supplier's tax invoice attached, identify any voids/cancellations and their stated reasons, identify any cash sales above policy thresholds, and produce a reconciliation between the system's VAT calculation and the VAT returns filed.

The first scan reveals two issues. There is a five-day window in March where 18 invoices were stuck in "submitted to ZATCA — awaiting acceptance" status that nobody had noticed (because nobody had told them to look). And there are 31 supplier invoices for the period where the scanned PDF is present but the supplier's VAT number was not extracted into the structured field — meaning they cannot be searched, filtered, or proven without manual labor. Both are recoverable problems but require focused work over the next ten days.

The tax consultant takes a deep breath and says, in Arabic: this is normal. Every audit finds something. Our job is to know what they will find before they do, fix what can be fixed, document what cannot be, and never lie to the auditor. The customer's emotional state shifts from anxiety to **focused urgency**. They have a plan.

## 3. Scene 3 — Document Production

Day three to day ten is document production. The auditor has requested: all sales invoices for the period in XML format, all VAT return supporting schedules, all purchase invoices used for credit claims, the trial balance and general ledger, the bank statements for the operating account, and a written narrative of the business operations covering peak seasons, key suppliers, and any unusual transactions. Each item has a precise format requirement; ZATCA does not accept PDFs where XML is requested or Excel where CSV is requested.

The customer uses the platform's audit-export tool to generate the bundle. The tool takes 12 minutes to assemble approximately 4,800 invoice XML files, the supporting schedules, the supplier invoice PDFs (organized by supplier and date), and a manifest listing every file with a checksum. The output is a single password-protected zip with a separate document containing the password to be shared via different channel. The accountant transmits the bundle through the ZATCA portal as instructed in the notice; the tax consultant reviews the cover letter and the narrative before submission.

```
Document Production Timeline
────────────────────────────
Day 3   : Audit-export tool generates bundle
Day 4   : Tax consultant reviews
Day 5-7 : Manual cleanup of 31 supplier records
Day 8   : Re-export with corrections
Day 9   : Final review with legal
Day 10  : Submission to ZATCA portal
```

## 4. Scene 4 — The Auditor's Questions

A week after submission, the auditor sends a list of 23 follow-up questions. Some are simple ("explain the invoice cancellation on 14 May for SAR 8,200"). Some are pointed ("provide evidence that the parts sold on invoice #4471 were in inventory at the date of sale"). Some are systemic ("describe the controls preventing back-dated invoice creation"). Each requires the customer to retrieve specific records, often crossing multiple data sources: the invoice, the parts movement history, the user-action audit log, and sometimes the WhatsApp confirmation thread with the customer.

Our product earns its keep at this scene. The platform's **point-in-time inventory reconstruction** lets the accountant verify what was in stock on any historical date and answer the "evidence the parts were in inventory" question in 90 seconds rather than half a day. The **user audit log** shows every action taken on every invoice with timestamp and user — answering "back-dated invoice creation" with a screenshot. The **invoice timeline view** shows the lifecycle of any single invoice from creation through submission, acceptance, optional cancellation, and replacement.

The customer's emotional state in Scene 4 is **measured intensity**. They are still under pressure, but they have the data they need to answer truthfully and precisely. Each question they answer well is a small win.

## 5. Scene 5 — Discrepancies and Reconciliation

Around day 25, the auditor flags two material discrepancies. The first is a SAR 47,000 difference between the platform's VAT-output total for Q2 and the VAT return filed for the same period — caused by a return-and-replacement invoice pair that was filed incorrectly. The second is a category of supplier invoices where the customer claimed VAT credit but the supplier was not VAT-registered at the time of the transaction. The first is correctable through an amended return; the second is not — the credit must be reversed and the customer will owe the back-tax plus interest.

The reconciliation tool walks the accountant through both. For the first, the tool produces the supporting reconciliation showing exactly how the difference arose, the corrected calculation, and the amended return PDF in ZATCA-acceptable format. For the second, the tool lists every affected invoice, calculates the reversal amount, and produces the journal entries needed to clean up the accounting. The auditor accepts both within three business days.

The customer's emotional state at this scene is **the relief of having a clear answer**. The exposure is real — SAR 47,000 in penalties is significant — but it is bounded, documented, and resolvable. The worst-case scenarios (criminal referral, license action) are off the table because cooperation has been visible and complete.

## 6. Scene 6 — The Closing Meeting

The closing meeting happens in the auditor's office. The owner, the accountant, and the tax consultant attend. The auditor reviews the findings, accepts the customer's explanations, confirms the corrections, and outlines the settlement. A formal closing letter follows within two weeks: total adjustment SAR 47,000, penalty at the standard rate, interest from the original due date, and a payment schedule. The customer pays. The matter closes.

Before leaving, the auditor offers one piece of unsolicited feedback: the company's records were unusually clean for an SMB. The narrative was clear. The supporting evidence was retrievable. The cooperation was timely. This — the auditor notes — is the difference between a routine audit and a problem audit. The customer thanks the auditor, walks out, and exhales for the first time in six weeks.

## 7. Scene 7 — Aftermath and Lessons

Two weeks after closing, the customer reaches out to our CSM with two requests. First, an internal "post-audit review" — a structured retrospective with our compliance squad to identify what we would do differently next time, both from the customer's process side and from the product's tooling side. Second, an introduction to a peer customer who has been through a ZATCA audit; the owner wants to compare notes off the record.

The internal review yields seven improvements. Three are product changes (better surfacing of stuck-in-pending invoices, automated nightly reconciliation between system VAT and filed returns, supplier VAT-registration verification at invoice-capture time). Two are customer-process changes (monthly internal audit-readiness checklist, quarterly supplier-record cleanup). Two are documentation changes (a new playbook for the moment a notice arrives, and a public KB article walking through the audit journey in plain language). All seven enter the product roadmap or the CS playbook within a sprint.

## 8. What Our Product Must Do at Each Scene

| Scene | Product Capability Required |
|---|---|
| 1 — Notice | Audit-readiness dashboard, 1-click CSM ping |
| 2 — Triage | Submission-status sweep, gap detection |
| 3 — Production | Audit-export bundle, format compliance |
| 4 — Questions | Point-in-time reconstruction, audit log |
| 5 — Reconciliation | VAT reconciliation tool, journal generator |
| 6 — Closing | Settlement-tracking workspace |
| 7 — Aftermath | Post-audit review playbook, peer intro |

```
Audit Journey Timeline
──────────────────────
Day 0   : Notice arrives
Day 1   : Internal triage
Day 3-10: Document production
Day 15  : Auditor questions
Day 25  : Discrepancies surfaced
Day 35  : Reconciliation complete
Day 42  : Closing meeting
Day 60  : Post-audit review
```

### Use Cases

**Use Case 1 — First-time audit for a 5-year-old workshop.** The audit-readiness dashboard becomes the central artifact. Customer leans heavily on CSM for guidance through every scene. Outcome: clean close with minor adjustment.

**Use Case 2 — Repeat audit for a serial-acquirer dealership group.** Customer has internal tax counsel and runs the journey themselves. Platform provides the export pipeline and the audit log; customer interacts with CSM only for one technical question about XML schema. Outcome: routine close.

**Use Case 3 — Audit triggered by a competitor complaint to ZATCA.** Customer has nothing to hide but the scope is broader than usual. Compliance squad provides a dedicated point-of-contact for the duration. Outcome: clean close, customer becomes a reference for ZATCA audit-readiness messaging.

## Related Topics

- 02 Day in Life of Accountant
- 05 Cybersecurity Incident Journey
- 08 Disputed Charge Journey
- 10 CSM 90-Day Journey

## Sources

- ZATCA Examination Procedures public guidance
- Internal compliance squad post-audit reviews
- Customer interviews (n=8, all post-audit)
- External tax consultant interviews (n=3)

## Audiences

- Customer Success Managers and Compliance Squad
- Product Managers (Invoicing, Reporting)
- Engineering (Audit Log, Export Pipeline)
- Support Leadership
