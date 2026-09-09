# Customers, Vehicles, and CRM

| | |
|---|---|
| **Audience** | Service advisors, receptionists, customer success managers, fleet managers, marketing managers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_service_operations_job_cards_and_appointments.md`, `../5. Customer Experience/02_loyalty_feedback_and_communication.md`, `../3. Advanced Functionalities/02_multi_branch_fleet_and_franchise.md` |

## Summary

The customer and vehicle records are the master data behind every job card and invoice. This document describes how SALIS AUTO models customers and their vehicles, what the customer profile shows, how the VIN decoder and service history work, how reminders bring customers back, how fleet accounts differ from retail customers, and where the CRM touchpoints live.

## Two records, one relationship

A customer owns one or more vehicles. A vehicle belongs to one customer at a time, but the platform keeps ownership history so a used car's service record follows it. Every job card references both, and every invoice references the customer. Both records are scoped to a garage by `garageId`, so a multi-branch operator sees customers per garage unless the consolidated views in Chapter 3 are used.

## The customer profile

The Customers screen at `/customers` is a two-panel layout: a searchable list on the left and the selected customer's full profile on the right. Four summary cards along the top show Total Customers, Total Vehicles for the selected customer, Active Jobs, and Unpaid Invoices.

| Profile tab | What it holds |
|---|---|
| Overview | Contact details, preferred language and channel, loyalty tier and points |
| Vehicles | All vehicles owned, with quick add and edit |
| Job History | Every job card for this customer across their vehicles |
| Invoices and Payments | Outstanding and paid invoices, payment records, receipts |
| Notes | Free-text notes by staff, dated and attributed |
| Reminders, Reviews, Signatures | Aggregated service reminders, reviews left after service, stored e-signatures |

Search works on name, phone, email, and plate. Adding a customer needs a name and a phone number; Saudi numbers are validated in E.164 form with the +966 prefix. Communication preference (WhatsApp, SMS, email, or in-portal chat) is stored per customer and drives which channel reminders use.

## The vehicle registry

Vehicles at `/vehicles` hold the physical asset. The recommended way to add a vehicle is to type the 17-character VIN and decode it. The decoder calls the public NHTSA vPIC service and fills make, model, and year. A short or malformed VIN gives an Invalid VIN warning; a failed lookup falls back to manual entry.

| Vehicle field group | Fields |
|---|---|
| Identity | VIN, licence plate, make, model, year, colour |
| Ownership | Owner (customer), garage |
| Condition | Mileage, engine type (Gasoline, Diesel, Electric, Hybrid), transmission (Automatic, Manual) |
| Warranty | Provider, type (Manufacturer, Extended, Powertrain, Bumper-to-Bumper), end date, mileage limit |
| Notes | Free text |

Vehicle detail tabs cover service history, maintenance schedules, and reminders. Service history at `/vehicle-history` lists every job with parts and labour. An optional blockchain layer at `/blockchain-service-history` hashes each completed service with SHA-256 into a tamper-proof chain, which matters for resale value, insurance claims, and ownership transfer (see Chapter 4).

## Maintenance schedules and reminders

Reminders are how a garage earns the next visit. They exist at two levels.

| Level | Where | Trigger |
|---|---|---|
| Per vehicle | Vehicle Reminders tab | A date, a mileage threshold, or both, with a title and message |
| Per customer | Customer record | Aggregates all reminders across that customer's vehicles |

Maintenance schedules define recurring intervals, for example an oil change every 10,000 km or six months. The CRM module sends reminders automatically over SMS, email, or WhatsApp according to the customer's preference, and the customer portal shows the same reminders under Reminders and Alerts. Appointment reminders at `/appointment-reminders` handle the shorter horizon of confirming tomorrow's booking.

## Fleet accounts

Corporate customers who bring many vehicles under one contract are handled at `/fleet-management`, which has four tabs.

| Tab | Content |
|---|---|
| Fleet Accounts | Company name, primary contact, contract status (Active, Pending, Expired), vehicle count, active jobs, monthly and total spend, contracted discount percentage |
| Vehicles | Every fleet vehicle across accounts with status (Active, In Service, Scheduled, Inactive), last service, next service due, average monthly cost |
| Maintenance Schedule | Upcoming work grouped by week with service count and estimated cost |
| Analytics | Revenue by fleet account, service cost by vehicle make, monthly cost trend, account performance table |

A fleet account needs only a company name to create; contact person, email, and phone are optional. All amounts display in SAR. Fleet tracking at `/fleet-tracking` adds GPS position where telematics are connected (Chapter 4).

## CRM touchpoints

CRM in SALIS AUTO is not a separate module but a set of features attached to the customer record.

| Touchpoint | Where | Purpose |
|---|---|---|
| Loyalty | `/loyalty-program` | Automatic enrolment on first invoice; Bronze, Silver, Gold tiers (Platinum in CX documents) |
| Referrals | Customer portal | Shareable codes; both parties earn points |
| Reviews and ratings | After each completed service | 1 to 5 stars, text, optional photo |
| Feedback and sentiment | `/customer-feedback` | AI scores each submission; negatives alert the manager |
| Marketing automation | `/marketing-automation` | Campaign segments built from customer and vehicle data |
| SMS and WhatsApp campaigns | `/sms-campaigns` | Bilingual templates for promotions and reminders |
| Live chat | `/client/review-chat` and `/support-chat-dashboard` | Direct dialogue with the assigned advisor |
| Customer LTV | `/customer-ltv-analysis` | Lifetime value and churn risk per customer |

The loyalty tier count differs between sources: the strategy file defines three tiers and the customer experience surface describes four. Chapter 5 covers the programme in detail.

## Data protection notes for customer records

Customer records are personal data under PDPL. The platform stores name, mobile, email, and vehicle identifiers; national ID or passport numbers are not collected unless a specific process requires them with consent. Data subject rights (access, rectification, erasure, portability) are served through the customer portal and API. Chapter 7 covers the obligations in full. Staff should never paste customer details into external chat tools or email.

## Practical guidance

1. Decode the VIN before typing vehicle details; it prevents make and model typos that break history matching.
2. Set the communication preference at first contact so reminders reach the customer on the channel they actually read.
3. Attach notes to the customer, not the job card, when the information is about the person rather than the work.
4. Use fleet accounts for any company with more than a handful of vehicles; the contracted discount and consolidated billing only work through that path.
5. Encourage reviews at delivery, when satisfaction is highest and the sentiment pipeline can act on any problem the same day.

## Open items

- Whether ownership transfer between customers is a first-class action or handled by editing the owner field `[to confirm]`.
- Final loyalty tier count for the current release (three or four) `[to confirm]`.
