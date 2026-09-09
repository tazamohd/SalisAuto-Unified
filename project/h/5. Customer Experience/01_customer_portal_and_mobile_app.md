# Customer Portal and Mobile App

| | |
|---|---|
| **Audience** | Business owners, service advisors, customer success managers, sales engineers, support staff |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_loyalty_feedback_and_communication.md`, `../2. Core Functionalities/01_service_operations_job_cards_and_appointments.md`, `../7. Security and Data Privacy/01_security_architecture_and_rbac.md`, `../10. Future Trends/02_how_the_roadmap_responds.md` |

## Summary

Customers interact with SALIS AUTO without ever seeing the staff dashboard. This document describes the five entry points a customer can use, the tabs and actions in the customer portal, how estimates are approved and jobs tracked, how invoices are paid, what the VIP client portal adds, how the mobile Progressive Web App and the planned native apps work, and the kiosk for walk-ins.

## Five entry points

| Entry point | Route or channel | Typical user |
|---|---|---|
| Desktop browser | Public site, Customer Login, `/portal/dashboard` (also `/customer-portal`) | Retail customer at home or office |
| Mobile PWA | `/customer-app`, booking at `/customer-app/booking` | Customer on a phone, often arriving from a WhatsApp link |
| VIP client portal | `/client` | High-value and business accounts |
| Public tracking link | `/track/:token`, delivered by SMS or as a QR code | Anyone with the link; no login |
| In-shop kiosk | `/kiosk` and `/kiosk-checkin` | Walk-in customer on a tablet |

The login dashboard auto-redirects single-role accounts to their portal and shows a picker for multi-role accounts. The customer portal appears in the sources under several route prefixes (`/portal`, `/client`, `/customer-portal`); the manual and briefs agree on the feature set, so this handbook treats them as one portal with a VIP variant.

## The portal at a glance

The dashboard shows My Vehicles, Upcoming Appointments, Active Jobs, Outstanding Invoices, and Loyalty Points. The brief lists seven sections: Dashboard Overview, Service History, My Vehicles, Live Service Tracking, Reminders and Alerts, Invoices and Payments, and Reviews and Chat Support.

| Tab | What the customer can do |
|---|---|
| My Vehicles | See registered vehicles; vehicles are added by the service centre, not self-registered |
| Book Service | Request an appointment with vehicle, service type, date, time slot, and notes |
| My Jobs | Follow each job with status badge, cost in SAR, description, dates, and a live progress bar when in progress |
| Estimates | Review and approve quoted work before it starts |
| Invoices and Payments | See Total Outstanding, Total Paid, Total Invoices; open each invoice; pay online |
| Service History | Timeline of every job per vehicle, newest first, colour-coded by status |
| Reminders and Alerts | Upcoming maintenance by date or mileage |
| Reviews and Chat | Rate completed services and chat with the assigned advisor at `/client/review-chat` |

## Booking and approvals

Booking is a request, not a confirmation. The customer selects a vehicle, a service type (Oil Change, Brake Service, AC Service, General Maintenance, Tire Service, Engine Diagnostic), a date from today onward, a time slot between 08:00 and 16:30, and optional notes. The request appears under Your Appointments with a Requested status and moves to Confirmed once staff accept it. Customers can reschedule or cancel with at least two hours' notice.

Estimates appear with Draft or Sent status before any work is authorised. The customer reviews the described work and amount and clicks Approve. The manual states the rule plainly: chargeable work does not start until the customer has authorised it. Digital signatures are stored against the customer record.

## Live tracking

For an active job, staff generate a tracking token and send the link by SMS or as a QR code. The tracking page needs no login and shows the job number and status, vehicle details, service description, scheduled, started, estimated completion, and completed times, and a Service Timeline of status changes, revised ETAs, and messages with timestamps. Links expire after seven days; an expired link shows an Unable to Load Tracking message and the customer asks for a fresh one. Six customer-facing statuses are described in the brief: Pending, In Progress, On Hold, Quality Check, Ready for Pickup, Delivered. The manual's tracking page shows Assigned, In Progress, and Completed; the richer set is the business vocabulary and the manual reflects the shipped labels.

## Invoices and payment

Each invoice shows number, status (Paid, Sent, Overdue, Draft), issue and due dates, total, and VAT, all in SAR. Every invoice carries the ZATCA QR code and can be downloaded as a receipt. Pay Now runs through Stripe (Visa, Mastercard, Mada, Apple Pay, Google Pay) and PayPal with saved payment methods. The manual notes that online card payment is being rolled out and that until it is live the Pay Now button asks the customer to contact the centre. Once paid, the gate pass releases the vehicle (Chapter 2).

## The VIP client portal

The `/client` workspace serves high-value and business accounts with everything above plus e-signature, richer live tracking, and full service history across all of the account's vehicles. The roles brief flags the client portal as a demonstration surface that needs production hardening, and the security brief lists vehicles, service reminders, chat, reviews, and signatures as already customer-scoped while appointments, invoices, and job cards were still pending server-side scoping. Administrators should verify the current state before exposing the VIP portal externally (Chapter 7).

## Mobile: PWA today, native planned

The customer mobile experience today is a Progressive Web App at `/customer-app` with an installable manifest, service-worker offline support, and Web Push where the browser supports it. Push tokens for web and native share one table.

The mobile brief describes a planned suite of three React Native (Expo) apps for iOS and Android: Technician, Customer, and Manager Dashboard.

| Planned customer app feature | Detail |
|---|---|
| Appointments | Browse slots, book, reschedule, reminders |
| Live tracking | Real-time progress, push notifications, ETA, technician notes |
| Vehicles | Multiple vehicles, history, reminders, walk-around photos |
| Invoices and payments | Stripe and PayPal SDKs, saved methods, receipt download |
| Reviews | Text, photos, referral code sharing |

Shared infrastructure includes JWT with refresh and biometric login, Firebase Cloud Messaging, an offline sync queue, WebSocket updates with polling fallback, SSL pinning, and encrypted local storage. The plan is a 24-week roadmap with success targets of 40% or more of appointments booked through the app and a 4.5-star rating.

## The kiosk

The kiosk at `/kiosk-checkin` is a large-button tablet screen for walk-ins. It looks up an existing appointment by plate or QR code, prints a job card reference, and notifies staff. Combined with Licence Plate Recognition at the gate, a returning customer can be checked in before reaching the desk.

## Guidance for garages

1. Send the tracking link at check-in, not at completion; it removes most status phone calls.
2. Keep the service catalogue and slot availability accurate because the portal and chatbot quote them.
3. Ask customers to approve estimates in the portal so the approval is time-stamped and signed.
4. Explain the seven-day link expiry when sending tracking links for long jobs.
5. Do not expose the VIP portal until the customer-scoped endpoints are confirmed.

## Open items

- Date online card payment goes live in the portal `[to confirm]`.
- Native app release timing and store listings `[to confirm]`.
- Final route naming for the portal (`/portal` versus `/client` versus `/customer-portal`) `[to confirm]`.
