# Self-Check Questions

| | |
|---|---|
| **Audience** | Learners finishing the four-week plan; trainers running knowledge checks |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_how_to_study_this_platform.md`, `02_module_by_module_study_notes.md`, `../09_Expert_Training/04_certification_assessment.md` |

## Summary

This is an open-book question bank that mirrors the knowledge checks in the training tracks and the consolidated assessment pack. Use it after reading the manual and the study notes. Score yourself against the answer key; the training programme uses 80% as the pass mark, and the same threshold is a sensible readiness bar before attempting the role certification in the Expert Training folder.

## How to use this bank

1. Answer one section at a time without looking at the notes.
2. Check the answer key and mark each answer right or wrong.
3. Re-read the manual chapter for any section scoring under 80%.
4. Run the scenario walkthrough in a sandbox garage, not on live data.
5. Complete the readiness checklist at the end.

## Section A — Platform basics (10 questions)

1. What does "garage" mean in the system, and can you see another garage's customers?
2. Put these in order: Invoice, Estimate, Appointment, Payment, Job Card.
3. Which page do you land on after login, and where do you change your password?
4. Who resets a forgotten password?
5. Name the two factors that decide which sidebar groups a user sees.
6. A menu group is missing but your role is correct. What is the most likely cause?
7. List the six application roles used in the manual.
8. Which plan level unlocks Enterprise & Franchise, and which unlocks Emerging Technologies?
9. What keyboard shortcut opens Quick Actions?
10. How many navigation groups does the sidebar have, and what principle orders them?

## Section B — Front office (8 questions)

1. Name the four channels through which an appointment can be booked.
2. What two conditions must an estimate meet before "Convert to Invoice" or "Convert to Job Card" appear?
3. List the six job-card states in order.
4. What is captured at vehicle check-in?
5. What does the VIN decoder auto-fill, and which external service does it use?
6. Where does a customer approve an estimate without phoning the garage?
7. What does "filter first, then act" mean on the Job Cards list?
8. Which portal is recommended for technicians on the shop floor, and why?

## Section C — Money (10 questions)

1. On a SAR 300 net invoice, what are the VAT amount and the total?
2. List the three ZATCA e-invoicing steps in order.
3. What must be true about an invoice before a gate pass can be issued, and what happens if you issue it twice?
4. What single rule must every journal entry satisfy before it posts?
5. Which financial statement is "as of a date" rather than "for a period"?
6. What are the AR ageing buckets?
7. What is 3-way matching and where does it apply?
8. When a payment is reversed for a refund, what happens to the invoice, and why post a journal entry as well?
9. What is the base currency, and can invoices display another currency?
10. What does a payment plan do?

## Section D — Parts, people, and insight (8 questions)

1. What does "Bulk Reorder All" create?
2. Where do per-part reorder thresholds live?
3. Which leave types does HR support under Saudi labour law?
4. How far in advance does the Iqama expiry alert fire?
5. What two calculations does payroll include for Saudi compliance?
6. Which report predicts customers at risk of leaving?
7. Can a custom report run on a schedule? Where is it exported?
8. What five factors does smart technician assignment weigh?

## Section E — Compliance, AI, and administration (8 questions)

1. What does the audit trail record for each change, and can entries be deleted?
2. What is the difference between the customer chatbot and the staff assistant?
3. How does the AI Service Advisor rank its recommendations?
4. What does a feature flag do that plan gating does not?
5. Which role can force a plan change for another garage?
6. Which guard protects backup and CSV export?
7. Which endpoint group is public by design and therefore must be rate-limited?
8. In what order do you onboard a new garage?

## Answer key

**Section A.** (1) The tenant; no, data is isolated by garage. (2) Appointment, Estimate, Job Card, Invoice, Payment. (3) Dashboard; System & Settings → Profile. (4) An admin. (5) Role and plan. (6) A plan restriction, or a feature flag. (7) PLATFORM_ADMIN, ADMIN, MANAGER, ADVISOR, TECHNICIAN, ACCOUNTANT. (8) ENTERPRISE unlocks Enterprise & Franchise; PRO unlocks Emerging Technologies. (9) Ctrl + K on Windows/Linux, Cmd + K on macOS. (10) 18, ordered by the garage workflow from Dashboard through Intake, Vehicle, Inspection, Diagnostics, Planning, Parts, Execution, Quality, Billing, Analytics, CX, HR, Compliance, Enterprise, Emerging, AI, to Settings.

**Section B.** (1) Walk-in, phone, online portal, mobile including WhatsApp. (2) Status Approved and not yet converted. (3) Draft, Pending Approval, In Progress, QC Check, Ready, Completed. (4) Identity, licence plate, walkaround photos of pre-existing damage, mileage and fuel readings, customer signature. (5) Make, model, year, body, engine, transmission, country of origin; the free NHTSA service. (6) The Customer Portal, estimates and approvals section. (7) Use garage, status, and search filters to narrow the list before acting so you never touch the wrong record. (8) The mobile portal at `/technician-mobile`, because it supports camera, GPS clock-in, and the live job timer.

**Section C.** (1) VAT SAR 45; total SAR 345. (2) Validate, generate QR, submit for clearance. (3) It must be fully paid; re-issuing returns the existing pass, never a duplicate. (4) Total debits equal total credits. (5) The Balance Sheet. (6) Current, 30, 60, 90+. (7) Matching purchase order, goods receipt, and vendor invoice in Accounts Payable. (8) It re-opens to issued or partially paid with a balance; the ledger must reflect the reversal. (9) SAR; yes, other currencies can be billed and displayed. (10) Splits an invoice into scheduled instalments with their own due dates and amounts.

**Section D.** (1) One purchase order covering every low-stock part at suggested quantities. (2) Inventory → Auto-Reorder. (3) Annual, sick, Hajj, maternity, paternity, bereavement, marriage. (4) 60 days. (5) GOSI contributions and end-of-service benefit. (6) Customer LTV Analysis. (7) Yes; PDF or Excel. (8) Skill match, current workload, historical performance, availability, bay availability, plus priority.

**Section E.** (1) Who, what, when, old and new values, IP and session; no, entries are immutable. (2) The customer chatbot is public and sees only public data; the staff assistant is authenticated and sees full garage data. (3) P1 safety-critical through P4 cosmetic, each with rationale, cost, time, and a customer script. (4) Toggles a single feature within a plan; plan gating unlocks whole groups. (5) PLATFORM_ADMIN. (6) The admin guard (authenticated plus admin role). (7) Kiosk check-in. (8) Create the garage, set VAT 15% and GOSI, add a branch, then create ADMIN, ACCOUNTANT, and TECHNICIAN users and verify what each sees.

## Scenario walkthrough — one car, end to end

Run this in a sandbox garage and tick each step.

- [ ] Create a test customer and decode a VIN into a new vehicle.
- [ ] Book an appointment for tomorrow morning.
- [ ] Raise an estimate with one labour line and one part, then approve it.
- [ ] Convert the estimate to a job card; move it to In Progress, QC Check, Ready.
- [ ] Convert to an invoice; confirm 15% VAT; record a partial then a final payment.
- [ ] Validate with ZATCA, generate the QR, submit for clearance (sandbox credentials).
- [ ] Issue a gate pass and try to issue it a second time.
- [ ] Open the General Ledger and find the revenue and VAT postings.
- [ ] Open the audit trail and find every change you made.

## Readiness checklist before certification

- [ ] Scored 80% or more in every section above.
- [ ] Completed the scenario walkthrough without help.
- [ ] Can explain role versus plan gating in one sentence each.
- [ ] Can name the ZATCA three-step sequence and the VAT rate from memory.
- [ ] Have read the role track for your intended certification in `../09_Expert_Training/`.

## Open items

- Confirm sandbox ZATCA credentials are available to trainees for the clearance step. `[to confirm]`
