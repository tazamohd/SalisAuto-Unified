# Frequently Asked Questions

| | |
|---|---|
| **Audience** | Everyday users of SALIS AUTO and the support staff who answer them |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_getting_started_guide.md`, `02_daily_workflows_by_role.md`, `../Help Center & Support/` |

## Summary

These are the questions users ask most often, grouped by topic, with answers restated from the knowledge base. All amounts are in Saudi Riyal and VAT is 15%. Where a feature needs an integration key, is plan-gated, or currently shows preview data, the answer says so rather than promising more than the product delivers.

## Account and access

**How do I sign in?** Open the sign-in address your garage gives you, enter your Email and Password, and select Sign in. Passwords are case-sensitive; check Caps Lock if it fails.

**How do I sign out?** Use the orange Log out button at the bottom of the left sidebar. Always do this on shared computers.

**Why can't I see a menu item a colleague has?** Almost always one of two reasons: your role does not include that area (for example Analytics & BI is limited to ADMIN, MANAGER, and ACCOUNTANT; Team & HR to admins and managers), or your garage's plan does not unlock it. Ask your administrator to check either.

**I forgot my password.** Ask your garage administrator to reset it. Platform staff can reset administrator passwords.

## Plans and billing

**What plans exist?** The product uses three plan codes: STARTER, PRO, and ENTERPRISE. Commercial documents describe the same ladder as Basic, Standard, and Premium plus a bespoke Enterprise layer. Higher plans unlock more menu groups: Emerging Technologies needs PRO or above, Enterprise & Franchise needs ENTERPRISE, and AI predictions, demand forecasting, the AI repair guide, and OBD diagnostics need PRO.

**Where do I see my plan and how do I upgrade?** Under Settings the subscription page shows the current plan; ADMIN and MANAGER can change it. Changing plans affects the next billing cycle per the subscription terms.

**What uptime is promised?** 99.5% (Basic), 99.9% (Standard), 99.95% (Premium), with service credits of 5%, 10%, and 15% of the monthly fee on breach.

## Language and right-to-left

**Which languages are supported?** The fact sheet lists seven (English, Arabic, French, Spanish, German, Chinese, Hindi); the knowledge base lists further languages in rollout. Switch from the top-bar language switcher or Settings then Language.

**What happens in Arabic?** The whole interface mirrors to right-to-left. Switch back to any left-to-right language to restore the standard layout.

**Why is part of the screen still in English?** Some languages are still being rolled out. Until a translation is complete, parts of a screen may remain in English. This is expected.

## Customers and vehicles

**How do I add a customer?** Customers then Add Customer; enter name, phone (Saudi numbers use the +966 prefix), email, and preferred communication channel (WhatsApp, SMS, or in-portal chat).

**How do I add a vehicle, and what is VIN decode?** Vehicles then Add Vehicle; enter make, model, year, and plate. Entering a VIN and selecting decode fills the vehicle details from the NHTSA database.

**Does the system merge duplicate customers or vehicles?** No automatic merge is documented. Search before creating a record.

## Appointments and job cards

**How do I book an appointment?** Appointments then Calendar then New Appointment. Pick the customer, vehicle, service type, date and time; the calendar shows technician and garage availability so you avoid double-booking. An SMS confirmation is sent on creation.

**How do I create and progress a job card?** Job Cards then Create Job Card. Fill the job number, garage, vehicle, service type, and description. Use the status dropdown on the card to move it through Pending, Assigned, In Progress, Completed, or Cancelled. Start and completion times are stamped automatically the first time each status is set.

**Why is the technician list empty when assigning?** Only active technicians assigned to the selected garage appear. Check the garage filter on the job card and the technician's status in Technician Management.

**Can the customer see progress?** Yes. Generate a tracking token from the job card detail and share the public link; the customer needs no login. Update the ETA so the view stays accurate.

## Invoicing, VAT, and ZATCA

**How is VAT handled?** VAT is calculated automatically at 15% on invoice line items. The invoice dialog shows Subtotal, VAT (15%), and Total as you add items.

**Who can delete an invoice?** Only ADMIN and MANAGER. Deleting also removes the invoice's line items and payments and cannot be undone.

**What ZATCA / Fatoorah support is there?** The platform validates an invoice's required fields, generates the ZATCA QR code (Base64 TLV), and submits for Phase 2 clearance. CLEARED or REPORTED means success. VAT returns are due by the end of the month following the tax period.

**Why did my ZATCA submission return a stub or development result?** Until the administrator configures live credentials (variables named `ZATCA_CSID` and `ZATCA_API_URL`), submission returns a development stub instead of contacting the live Fatoorah service. The outcome is still recorded on the invoice. Confirm live credentials are set before relying on clearance for real filings.

**What is a gate pass?** A gate pass lets a customer collect their vehicle only after the invoice is Paid. Issuing is idempotent (an existing active pass is returned, not duplicated). Staff verify the code at the exit; expired or used codes are rejected. Verification is restricted to ADMIN, MANAGER, and ADVISOR.

## Payments

**How do I record a payment?** On Payments select Record Payment, pick an unpaid invoice, enter the amount, and choose Cash, Card, Bank Transfer, or Check. The balance updates automatically. Download a PDF receipt from the Receipt action.

**Can customers pay online by card?** Online card payment is being rolled out. In the customer portal, until it is live, Pay Now asks the customer to contact the garage. On the staff side, online collection depends on a payment gateway being enabled by an administrator; gateways confirm asynchronously through a signature-verified webhook and the payment status is polled until it settles.

**Can I bill in stages?** Yes. Payment plans with scheduled instalments attach to an invoice, each with its own due date and amount.

## Notifications

**Where do I see notifications?** The bell icon in the top bar shows recent alerts. The Notifications page holds recent alerts and preferences; the Notification Center holds the full history.

**How do I control them?** Settings then General: Notifications and Sound Effects switches.

## Mobile and technician

**Which screen should a technician use?** The desktop portal on a workshop PC or tablet, or the phone-first mobile portal on the shop floor. Both allow viewing and working jobs, clocking in and out with GPS, parts lookup, photo and video upload, service guides, and status updates.

**Why won't the Check In button work?** GPS attendance verifies you are physically at a garage. Outside range the button is disabled with the message "You must be at the garage to check in/out."

**Can a technician edit their own profile?** No. The profile is read-only; ask a manager to change level, rate, speciality, or certifications.

**Is there an offline mode?** No offline mode is documented for the current build. Do not rely on working without a connection.

## Data: backup, import, export

**How do I back up data?** Backup & Export is for ADMIN and MANAGER only. Create a backup, download it, or schedule exports. The production stack also runs a daily database dump at 02:00 UTC (about 05:00 KSA).

**Can I import my old customer list?** Data Import/Export accepts CSV uploads for customers, vehicles, and parts. Check the column template before uploading.

**How long is data kept?** Financial records 7 years, customer data 5 years after inactivity, login history 2 years, system events 1 year, per the security retention policy. Invoices are archived for 5 years for ZATCA.

## Getting more help

- Knowledge base articles for front-office and back-office how-tos and power-user tips.
- Role-based training tracks with assessments.
- support@salisauto.app for platform support; severity-based response times apply by plan.

## Open items

- Whether CSV import templates for all entities are published in-product `[to confirm]`.
- Online card payment go-live date for the customer portal `[to confirm]`.
