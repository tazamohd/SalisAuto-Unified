# Garage Core Features

| | |
|---|---|
| **Audience** | Sales engineers, customer success, trainers, product |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_service_bay_and_technician_features.md`, `04_customer_facing_features.md`, `../../User Documentation/02_front_office_how_to.md` |

## Summary

The daily spine of a garage running on SALIS AUTO: how a vehicle arrives, becomes a job, gets priced and approved, and turns into a compliant invoice and a payment. Everything else in the platform hangs off this chain.

## Appointments and arrival

| Feature | What it gives the garage |
|---|---|
| Appointment list and calendar | One shared diary instead of a paper book and three people's memories |
| Workshop calendar | Bay-level view so capacity is visible before a booking is promised |
| Online booking | Customers book themselves through the portal, which removes phone traffic |
| Reminders | Automatic arrival reminders, the single biggest lever on no-shows |
| Kiosk check-in | Walk-ins register themselves at reception |
| Smart scheduling | Fills the diary against real bay capacity, technician skill, and expected duration |

The measurable claim in the reference model is a 60 percent reduction in no-shows, which on a 200-job month is worth about SAR 4,200.

## Customer and vehicle capture

Customers and vehicles are captured once and reused. A vehicle carries its own history, so the second visit starts with everything the shop learned on the first. VIN decoding fills specification automatically, licence plate recognition identifies a returning vehicle on arrival, and the digital walkaround captures timestamped photographs at intake, which ends most damage disputes before they start.

## Job cards

The job card is the unit of work. It carries the customer, the vehicle, the requested work, the diagnosis, the assigned technician, the bay, the parts, the labour, and the status. Service templates pre-fill the standard lines for recurring jobs, which is where most of the typing disappears.

| Capability | Effect |
|---|---|
| Service templates | Consistent pricing and duration between advisors |
| Status workflow | Everyone sees the same state, so nobody asks "where is it" |
| Live service tracking | Status visible to the counter and, where enabled, to the customer |
| Attachments and notes | Photographs, diagnostic output, and customer instructions in one place |
| Audit trail | Who changed what, when, which settles internal disputes |

## Estimates and approval

Work is priced before it is done and approved before it is billed. An estimate carries labour and parts lines; a video estimate carries the technician's own footage of the fault, which converts noticeably better than text. The customer approves in the portal, at the counter, or by recorded verbal confirmation, and work proceeds only on approved lines.

The approval loop is where revenue leaks in most shops. The platform closes it with an awaiting-approval view, automatic reminders, and an escalation rule for estimates that have been waiting too long.

## Invoicing and payment

| Step | Detail |
|---|---|
| Generate | Invoice created from the job card so lines match the work performed |
| Tax | VAT applied automatically at 15 percent per line |
| Compliance | ZATCA Phase 2 validation, QR generation, and clearance submission built into the flow |
| Status | Draft, sent, paid, overdue, cancelled, with only valid transitions permitted |
| Payment | Captured through the payment integration or recorded at the counter, with refunds following the same trail |
| Retention | Invoices archived for five years to meet tax record obligations |

Editing is possible only while an invoice is a draft. After that the shop corrects rather than overwrites, and cancels rather than deletes, which keeps the audit trail intact.

## Follow-up

After collection the platform runs the tail of the relationship: satisfaction survey, loyalty points, next-service reminder based on mileage and history, and reactivation for customers who have not returned. This is the part most shops never do manually, and it is the cheapest revenue in the building.

## What a garage stops doing

- Keeping a paper job card clipped to a windscreen.
- Running a WhatsApp group as the scheduling system.
- Maintaining a separate spreadsheet for parts.
- Retyping invoice lines into a different application for the accountant.
- Reconciling three systems at month end.

## Open items

- Confirm which capabilities are gated by subscription tier before promising them at Basic.
- Video estimate conversion improvement is an observed pattern in the source material rather than a measured figure. `[to confirm]`
