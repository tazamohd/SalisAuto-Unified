# Service Operations: Job Cards and Appointments

| | |
|---|---|
| **Audience** | Garage managers, service managers, service advisors, receptionists, technicians, QC inspectors |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_customers_vehicles_and_crm.md`, `03_inventory_parts_and_purchasing.md`, `04_invoicing_payments_and_accounting.md`, `../5. Customer Experience/01_customer_portal_and_mobile_app.md` |

## Summary

Service operations is the spine of SALIS AUTO. Every other module either feeds a job card or consumes one. This document explains the top-level customer journey, the four ways an appointment arrives, what happens at check-in, how a job card moves from creation to delivery, how AI assigns technicians, and how estimates, bays, and quality control fit around the job.

## The customer journey in four stages

The platform organises operations as INTAKE, SERVICE, QUALITY, and DELIVERY. Each stage has a primary owner and a primary screen.

| Stage | What happens | Main roles | Main screens |
|---|---|---|---|
| Intake | Appointment booked, vehicle checked in, estimate agreed | Receptionist, Service Advisor | `/appointments`, `/kiosk-checkin`, `/estimates` |
| Service | Job card created, technician assigned, parts reserved, work done | Service Manager, Technician, Parts Manager | `/job-cards`, `/technician-portal`, `/spare-parts` |
| Quality | Inspection checklist completed, photos attached, pass or fail | QC Inspector, Lead Technician | `/quality-control`, `/computer-vision-qc` |
| Delivery | Customer notified, invoice issued, payment taken, gate pass verified | Service Advisor, Accountant | `/invoices`, `/stripe-payment-processing` |

The sidebar groups follow this order, so a new user can read the navigation from top to bottom and see the workflow.

## Appointments: four channels into one calendar

Appointments arrive through four channels and land in the same schedule.

| Channel | Who enters it | Path |
|---|---|---|
| Walk-in | Receptionist at the desk, or the customer at the kiosk | Direct entry or `/kiosk-checkin` |
| Phone | Call centre agent | `/call-center` then `/appointments` |
| Online | Customer in the portal | Customer Portal Book Service tab |
| Mobile | Customer in the PWA, often prompted by WhatsApp | `/customer-app/booking` |

The booking flow is the same regardless of channel: customer request, check available slots, assign bay and technician, create the appointment, send SMS confirmation. Google Calendar sync keeps technician and manager calendars aligned. The Appointments screen shows Total, Today, Confirmed, and Scheduled tiles, search by customer name, phone, or appointment number, a status filter, and a conflict check that flags overlapping bay or technician bookings.

AI slot optimisation weighs historical duration, vehicle type, job complexity, bay availability, technician schedules, and parts availability. In practice it favours quick services in the morning, complex repairs in the afternoon, and parts-dependent jobs for the next day.

Customer-side booking in the portal offers Oil Change, Brake Service, AC Service, General Maintenance, Tire Service, and Engine Diagnostic, with time slots between 08:00 and 16:30. A booking is a request until staff confirm it. Customers must give at least two hours' notice to cancel.

## Check-in: from the car park to the job card

Check-in captures the state of the vehicle before anyone touches it.

1. Vehicle arrives. Licence Plate Recognition at `/license-plate` identifies the customer if the plate is known.
2. Digital walk-around at `/digital-vehicle-walkaround` records photos and video of each panel.
3. AI damage assessment at `/smart-damage-assessment` marks pre-existing scratches, dents, cracks, and corrosion with severity and location.
4. Mileage, fuel level, and customer signature are recorded.
5. A check-in record is created and linked to the appointment, ready to become a job card.

This record protects both parties. The customer has proof of the vehicle's condition, and the garage has proof it did not cause existing damage.

## The job card lifecycle

The job card is the unit of work. Sources describe two views of its states. The user manual, which reflects the shipped screen at `/job-cards`, uses five statuses: pending, assigned, in_progress, completed, and cancelled. The operations brief describes a richer six-state business flow: Draft, Pending Approval, In Progress, QC Check, Ready, and Completed. The handbook uses the manual's five statuses as the system truth and treats the six-state flow as the business process layered on top.

| Business step | System status | Trigger |
|---|---|---|
| Estimate created | pending | Advisor creates the card from an appointment or estimate |
| Customer approves | assigned | Technician chosen manually or by Smart Assignment |
| Technician working | in_progress | Technician starts the job; started-at timestamp recorded once |
| QC and ready for pickup | in_progress with QC checklist attached | Inspector completes the checklist |
| Delivered and invoiced | completed | Completed-at timestamp recorded once; invoice auto-generated |
| Abandoned | cancelled | Advisor or manager cancels; no further changes allowed |

A job card carries a job number such as JC-2025-001, a garage, vehicle make, model, year, and plate, a service type (Maintenance, Repair, Diagnostic, Inspection, or Bodywork), a priority (low, medium, high, urgent), estimated hours, a scheduled date, and notes. Parts and tasks attach to the card on the server. Assignment history is kept per card.

Two customer-facing features hang off the job card. A public tracking token produces a no-login link at `/track/:token` that shows progress and ETA. The ETA can be updated at any time so the customer's view stays honest.

## Smart technician assignment

Assignment can be manual, choosing from technicians scoped to the selected garage, or automatic through Smart Assignment at `/smart-assignment`. The AI path analyses the skills the job needs, checks calendar availability, and ranks technicians on skill match and certifications, current workload, historical performance on similar jobs, bay availability, and priority. The brief reports 94% assignment accuracy with a response under one second.

| Job type | Typical routing |
|---|---|
| Routine maintenance | Junior technician |
| Complex engine work | Senior specialist |
| Electrical fault | Certified electrician |
| Rush job | Most available qualified technician |

## Estimates and approvals

Estimates at `/estimates` are built from line items for labour and parts, then sent to the customer by email, SMS, WhatsApp, or the portal. The customer approves or rejects in the portal's Estimates tab. An approved estimate converts to a job card with one action, and a completed job or approved estimate converts to an invoice. Video estimates at `/video-estimates` let an advisor show the customer the fault before asking for approval.

## Bays, scheduling, and the workshop calendar

Service bays are resources with capacity. The Service Bay Monitor at `/service-bay-dashboard` shows occupancy in real time over WebSocket. The Workshop Calendar at `/workshop-calendar` supports drag-and-drop rescheduling, and the schedule optimiser rebalances bays and technicians for a day. Availability checks run before any booking is confirmed.

## Quality control

Quality control uses inspection checklists keyed to service type. The inspector or technician marks each item pass or fail, uploads photos, and signs off. The completed checklist attaches permanently to the job card for audit. Computer Vision QC at `/computer-vision-qc` automates supported checks such as tyre tread depth, brake pad wear, fluid levels, damage, and corrosion, with 91% reported accuracy in under three seconds.

## A typical day

1. Receptionist reviews today's appointments and kiosk check-ins.
2. Advisor converts check-ins to job cards and sends estimates.
3. Service manager runs Smart Assignment and balances bays.
4. Technicians move cards to in_progress from the technician portal, log parts and time.
5. QC inspector completes checklists as jobs finish.
6. Advisor notifies customers, generates invoices, and records payments.
7. Gate pass is verified at the exit for paid invoices.

## Open items

- Whether the six-state business flow will be surfaced as explicit system statuses in a future release `[to confirm]`.
- Cancellation notice policy for staff-created appointments, as distinct from the two-hour customer rule `[to confirm]`.
