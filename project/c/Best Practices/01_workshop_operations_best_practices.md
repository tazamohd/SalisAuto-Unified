# Workshop Operations Best Practices

| | |
|---|---|
| **Audience** | Garage owners, workshop managers, service advisors; customer-success staff coaching tenants |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_platform_usage_best_practices.md](02_platform_usage_best_practices.md) · [03_data_hygiene_best_practices.md](03_data_hygiene_best_practices.md) · [../User Documentation/02_front_office_how_to.md](../User%20Documentation/02_front_office_how_to.md) |

## Summary
This document collects the operating habits that make a garage run well on SALIS AUTO, drawn from the front-office and back-office how-to articles, the power-user tips and the process-excellence theme. It is written as practices a manager can adopt this week, each tied to the screen or workflow in the product that supports it.

## The daily flow

The front-office articles describe a service day as: sign in, find the customer, book the work, quote it, run the job, bill it, follow up. Structure the shop's day around that sequence and around the dashboard's job pipeline (Check-In → In Repair → QC → Done → Delivered), which refreshes itself.

| Time | Practice | Where |
|---|---|---|
| Opening | Read the dashboard: today's appointments, jobs by status, low-stock alerts, cash position | Dashboard |
| Opening | Confirm bay availability before committing work | Service bays with sessions |
| Through the day | Check in arrivals against the Calendar; mark no-shows so slots free up | Appointments |
| Through the day | Move job status as soon as the state changes so the customer tracking link stays honest | Job Cards, Technician portal |
| Before handover | Complete the QC checklist; manager signs off | Quality control |
| Closing | Record every payment; issue gate passes only on paid invoices; send review requests | Payments, Gate pass |

## Search first, then act

- Search before creating: the global search finds customers, vehicles and parts, and the system does not merge duplicates automatically.
- Filter first: job cards, invoices, estimates, appointments and payments all have garage, status and priority filters. Narrow the list before clicking so you never act on the wrong record.
- Use Quick Actions (Ctrl/Cmd+K) to start new job cards, appointments and invoices; use search to find existing records.

## Quoting and converting

1. Create the estimate with parts and labour lines; VAT 15% is calculated automatically.
2. Send it to the customer and record approval.
3. Convert an approved, unconverted estimate straight to a job card or straight to an invoice with one click; never re-type line items.
4. Keep the quote and the job in sync; a change in scope gets a revised estimate, not a silent invoice increase.

Managers approve or send back estimates from the Estimates screen; verify parts availability and margin before approving.

## Running the job

- Assign technicians per garage; the assignable list follows the garage filter.
- Record parts against the job card as they are consumed so inventory stays accurate and the invoice is complete.
- Technicians update status, attach photos and notes, request parts and follow service guides from the mobile portal on the shop floor.
- Set and update the ETA; the customer sees it on the tracking link (valid for seven days).
- Quality control is a checklist per service type attached permanently to the job card; a manager or above records the final result.

## Getting paid

- Raise the invoice from the completed job card; edit only while Draft.
- Follow the invoice workflow: Draft → Sent or Cancelled; Sent → Paid, Overdue or Cancelled; Overdue → Paid or Cancelled; Paid and Cancelled are final.
- Record payments as cash, card, bank transfer or cheque; the balance updates automatically and a PDF receipt is available on every row.
- Use payment plans with instalments for larger repairs.
- Issue the gate pass only after the invoice is Paid; staff verify the code at the exit (ADMIN, MANAGER or ADVISOR).
- Submit the invoice for ZATCA clearance and confirm CLEARED or REPORTED before treating the sale as compliant.

## Parts and stock discipline

- Read the low-stock and out-of-stock cards daily; the Auto-Reorder tab lists exact items, suggested quantities and cost.
- Acknowledge alerts you have acted on so the outstanding list stays meaningful; acknowledging does not restock.
- Compare supplier prices and check on-time rate, lead time and quality score before raising a purchase order.
- Follow the purchase-order life cycle (Draft → Sent → Confirmed → Partially Received → Fully Received); cancel rather than delete.
- Receive deliveries against the PO so inventory replenishes automatically.

## Customer follow-up

- Send service reminders by mileage or interval; enable WhatsApp, SMS or email once the integration is configured.
- Request a review after delivery; reviews accept stars, text and photos.
- Enrol regular customers in the loyalty programme (Bronze, Silver, Gold; Platinum where enabled).
- Respect the customer's preferred channel (WhatsApp, SMS or in-portal chat) and the two-hour cancellation notice policy.

## Process-excellence habits

From the process-excellence theme, four practices give the best return for an independent garage:

| Practice | What it means in the shop |
|---|---|
| Daily management system | A ten-minute huddle at the board each morning: yesterday's misses, today's plan, blockers |
| First-time-fix rate | Track comebacks per technician and per service type; treat every comeback as a learning event |
| Standard work | One documented method per common service, kept in Service Guides and the Knowledge Base |
| A3 problem solving | One page per recurring problem: background, current state, target, root cause, countermeasure, follow-up |

## KPIs a manager should watch weekly

| KPI | Screen |
|---|---|
| Revenue this month versus last | Reports → Revenue |
| Jobs completed and average cycle time | Reports, Business Intelligence |
| Bay utilisation and peak hours | Business Intelligence, Heat Maps |
| Technician throughput and comebacks | Technician performance |
| Low-stock count and stock-outs | Inventory overview |
| Outstanding receivables by age | AR aging |
| Review rating and NPS | Marketing → Reviews, Customer feedback |

## Open items
- Confirm whether the QC checklist templates ship with defaults per service type or must be authored by each garage.
- Confirm which reminder channels are live in the tenant before promising customers automated reminders.
