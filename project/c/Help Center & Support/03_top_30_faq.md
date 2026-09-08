# Top 30 FAQ

| | |
|---|---|
| **Audience** | Support agents, trainers, garage staff; seed content for the in-app knowledge base |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_help_center_information_architecture.md](01_help_center_information_architecture.md) · [02_support_tiers_and_sla.md](02_support_tiers_and_sla.md) · [../User Documentation/02_front_office_how_to.md](../User%20Documentation/02_front_office_how_to.md) |

## Summary
Thirty questions that account for most first-line support contact, each with a direct answer grounded in the user manual and the knowledge-base FAQ. Where the product currently shows sample data, needs an integration key, or is still rolling out a feature, the answer says so. Use these as macros and as the first articles in the help centre.

## Account and access

**1. How do I sign in?** Open the address your garage gave you, enter your email and password, select Sign in. Passwords are case-sensitive; check Caps Lock.

**2. I cannot sign in. What now?** Re-check the email for typos or spaces and Caps Lock. If it still fails, ask your garage administrator to confirm the account is active and to reset your password. Staff password reset is administrator-managed, not self-serve.

**3. How do I sign out?** Use the orange Log out button at the bottom of the sidebar. Always do this on shared shop-floor computers.

**4. What are the roles?** PLATFORM_ADMIN (runs the whole platform), ADMIN (garage owner), MANAGER (operations, finance, analytics, HR, subscription, backup), ADVISOR (front desk), TECHNICIAN (their jobs and vehicles), ACCOUNTANT (finance and reports). Extra codes exist for purchase agents, HR managers and customers.

**5. Why can a colleague see a menu I cannot?** Either your role excludes it (Analytics is ADMIN, MANAGER, ACCOUNTANT; Team & HR is ADMIN, MANAGER) or your plan does not unlock it. Ask your administrator.

## Plans and billing

**6. What plans exist?** In the app: STARTER, PRO, ENTERPRISE. Emerging Technologies, AI predictions and demand forecasting need PRO; Enterprise & Franchise, AI repair guide, OBD diagnostics and smart contracts need ENTERPRISE. STARTER is the entry tier a cancelled plan reverts to.

**7. Where do I see or change my plan?** The tier pill sits next to your role badge. ADMIN and MANAGER change plans on the Subscription page; refresh after upgrading if new menus do not appear.

**8. Does changing plan affect billing?** Yes. Confirm with the garage owner first. Cancelling schedules a downgrade to STARTER at period end and can be resumed before then.

## Language and display

**9. Which languages are supported?** English, Arabic and several others from the top-bar switcher or Settings → Language. Some languages are still rolling out, so parts of a screen may remain in English.

**10. What happens in Arabic?** The whole layout mirrors to right-to-left. Switch back to a left-to-right language to restore the standard layout.

**11. Can I make the screen darker or denser?** Yes: theme toggle in the top bar, and font size and Compact Mode under Settings → Appearance.

## Customers and vehicles

**12. How do I add a customer?** Customers → Add Customer. Search first by name, email or phone; there is no automatic duplicate merge.

**13. What is VIN decode?** On Vehicles, type the 17-character VIN and choose Decode VIN to fill make, model and year. "Invalid VIN" means the wrong length; "VIN Decode Failed" means the lookup failed, so enter details manually.

**14. Can customers add their own vehicles?** No. Vehicles are registered by the service centre.

## Appointments and jobs

**15. How do I book an appointment?** New Appointment opens the Calendar, which shows slot conflicts. Appointments run Scheduled → Confirmed → In Progress → Completed with Cancel and No-Show branches.

**16. How do I create a job card?** Job Cards → Create Job Card with job number, garage, and vehicle make, model, year and plate (VIN optional). Technicians move jobs Assigned → In Progress → Completed; Completed and Cancelled are final.

**17. Why is the technician list empty when assigning?** The list is scoped to the selected garage. Choose the garage first.

**18. How does the customer track their car?** Generate a tracking link or QR from the job card and send it. Links expire after seven days; "Unable to Load Tracking" means expired or invalid.

## Invoicing, VAT and ZATCA

**19. How is VAT handled?** Calculated automatically at 15% on invoice lines; subtotal, VAT and total update live.

**20. Who can delete an invoice?** ADMIN and MANAGER only. Deletion removes line items and payments and cannot be undone; prefer the status workflow.

**21. Why can I not edit an invoice?** Editing is allowed only in Draft. Transitions: Draft → Sent or Cancelled; Sent → Paid, Overdue or Cancelled; Overdue → Paid or Cancelled; Paid and Cancelled are final.

**22. What is the ZATCA support?** Validate required fields, generate the ZATCA QR code, submit for Phase 2 clearance; CLEARED or REPORTED means success. VAT returns are due by the end of the month after the tax period.

**23. Why did ZATCA return a "stub" result?** Live credentials (`ZATCA_CSID`, `ZATCA_API_URL`) are not configured, so the submission did not reach Fatoorah. The outcome is still recorded on the invoice. Confirm live credentials before real filings.

**24. What is a gate pass?** A code that lets a customer collect the vehicle only after the invoice is Paid. Issuing is idempotent; ADMIN, MANAGER and ADVISOR verify at the exit; expired or used codes are rejected.

## Payments

**25. How do I record a payment?** Payments → Record Payment, pick the unpaid invoice, enter the amount, choose Cash, Card, Bank Transfer or Cheque. The balance updates and a PDF receipt is available.

**26. Can customers pay online?** Online card payment is being rolled out. In the portal, Pay Now currently shows a message to contact the garage. Staff-side online collection needs an administrator to enable a gateway; otherwise record payments manually.

**27. Can I bill in stages?** Yes. Payment plans with scheduled instalments attach to an invoice.

## Technicians, data and integrations

**28. Why will the Check In button not work?** GPS attendance requires you to be at the garage; outside range the button is disabled. Technician profiles are read-only; ask a manager for changes. There is no documented offline mode.

**29. How do I back up or import data?** Backup & Export (ADMIN, MANAGER) creates and downloads backups; store them away from the shop computer. Data Import/Export (all roles) uses a template with preview; keep the source file and coordinate large imports with the administrator.

**30. Do SMS, WhatsApp, email and AI features need set-up?** Yes. Each needs its integration configured by an administrator; the app never displays keys. SMS campaigns save but do not deliver until a gateway is connected; WhatsApp needs API key, phone number, business account ID and verify token plus Test Connection; the AI chatbot returns "not configured" without its integration. Some marketing and analytics screens show sample data until connected.

## Open items
- Confirm the current list of fully translated languages for question 9.
- Confirm whether online card payment has gone live since the FAQ was written (questions 26).
