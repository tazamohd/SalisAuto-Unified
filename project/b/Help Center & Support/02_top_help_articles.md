# Top Help Articles

| | |
|---|---|
| **Audience** | Support agents, new staff, knowledge-base editors |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_help_center_structure.md](./01_help_center_structure.md), [03_troubleshooting_guide.md](./03_troubleshooting_guide.md), `../11_Training & Development/02_role_tracks_summary.md` |

## Summary

These are the help articles most often needed by SALIS AUTO users, restated in the standard article shape. They are drawn from the front-office and back-office how-to sets and the FAQ. Each entry gives the task, when it is done, the steps using on-screen labels, and a note where a plan gate or integration applies. Menu paths reflect the current manual; verify against the release you are supporting.

## Account and access

### How to sign in
_When:_ start of every shift.
1. Open the sign-in address your garage provides.
2. Enter Email and Password (case-sensitive; check Caps Lock).
3. Select Sign in; you land on your Dashboard.
**See also:** Orientation, Lesson 1.2.

### How to fix a sign-in problem
_When:_ password forgotten or account inactive.
1. Re-check the email for typos or spaces.
2. Use the reset link if available; otherwise ask your administrator to confirm the account is active and reset the password.
3. If 2FA is enabled, use the authenticator code; administrators can reset 2FA.

### Why a menu item is missing
_When:_ a colleague sees a page you do not.
1. Your role may not include the area (Analytics is ADMIN, MANAGER, ACCOUNTANT; Team and HR is ADMIN and MANAGER).
2. Your garage's plan may not unlock it (Emerging Technologies needs PRO or above; Enterprise and Franchise needs ENTERPRISE).
3. Ask an admin to check role or plan; refresh after a plan change.

### How to switch language and use Arabic
_When:_ any time.
1. Open your profile or the language switcher in the sidebar.
2. Choose Arabic; the layout mirrors to right-to-left and directional icons flip.
3. Untranslated fragments stay in English until translation completes.

## Front office

### How to add a customer
1. Customers, Add Customer.
2. Name, email, phone in `+966` format.
3. Save; open the profile to add vehicles and notes.

### How to add a vehicle with VIN decode
1. From the customer profile, Vehicles tab, Add Vehicle.
2. Enter the 17-character VIN and select Decode; make, model, and year fill in.
3. If decode fails, enter make, model, and year manually; add the plate.

### How to book, confirm, reschedule, or cancel an appointment
1. Appointments, New; choose customer, vehicle, service type, date and time.
2. Confirm from the appointment card; reschedule by editing date and time.
3. Cancel or mark no-show from the same card; customers must give 2 hours' notice.

### How to create an estimate and convert it
1. Estimates, New; add parts and labour lines; VAT 15% is applied automatically.
2. Send to the customer by WhatsApp, SMS, or email; approval can be captured in the portal.
3. Convert the approved estimate to a job card, or directly to an invoice.

### How to create a job card and assign a technician
1. Job Cards, New (or convert from an appointment or estimate).
2. Add tasks and parts; select the garage first so the technician list is correctly scoped.
3. Assign the technician; status starts at Pending.

### How to share a live tracking link
1. Open the job card; select Share tracking link or show the QR.
2. The link is sent by SMS; no login is needed.
3. Links expire after 7 days; issue a new one if the customer reports "Unable to load tracking".

### How to raise an invoice and record a payment
1. From the completed job card, Create invoice; line items carry over with 15% VAT.
2. Send the invoice; the customer can pay in the portal if a gateway is enabled.
3. Record Payment; choose Cash, Card, Bank Transfer, or Check for manual payments.
4. Editing is allowed only while status is Draft; follow the status workflow afterwards.

### How to issue a gate pass
1. The invoice must be fully paid.
2. Open the invoice; select Issue gate pass.
3. Only one active pass per invoice; ADMIN, MANAGER, and ADVISOR may verify it at the exit.

### How to send a service reminder and request a review
1. Customers or Vehicles, choose the record, Send reminder; pick channel and template.
2. After delivery, Request review; the customer rates 1 to 5 with optional photo.
3. Negative reviews route to the manager queue automatically.

## Back office

### How to submit an invoice to ZATCA
1. Open the invoice; select Validate; fix any missing seller name, VAT number, timestamp, totals, or VAT amount.
2. Generate QR.
3. Submit for clearance; the outcome is recorded on the invoice and the Saudi Compliance Dashboard.
**Note:** if the result reads as a stub or development response, live ZATCA credentials are not configured; an admin must set them.

### How to read the VAT summary
1. Finance, VAT summary; choose the period.
2. Output VAT, input VAT, and net VAT payable are shown.
3. Export for the accountant's return.

### How to check low stock and reorder
1. Inventory, Low stock; acknowledge alerts.
2. Reorder a single item fast, or set an auto-reorder rule with threshold and supplier.
3. Receive the delivery against the purchase order to update stock.

### How to run payroll
1. HR, Payroll; confirm attendance and approved leave for the period.
2. Review GOSI contributions and any end-of-service accruals.
3. Run and export; only ADMIN and MANAGER roles can run payroll.

### How to build and export a custom report
1. Reports, Custom Reports; choose fields, filters, and period.
2. Save as a reusable KPI report if needed.
3. Export PDF or Excel. Advanced Reports export is not yet available; use Custom Reports.

## Technician mobile

### How to clock in with GPS and Face ID
1. Open the Technician Portal on your phone.
2. Select Clock in; allow location; you must be at the garage or the button is disabled.
3. Confirm with Face ID or fingerprint where enabled.

### How to update a job and document work
1. My Jobs, open the job; Start, Pause, or Complete.
2. Attach photos or video; add walkaround notes.
3. Request parts from the job; the parts agent receives the request.

## Admin and settings

### How to add a user and assign a role
1. Settings, Users, Add user.
2. Choose the role and branch; enable 2FA for admins and managers.
3. The user receives the sign-in invitation.

### How to enable an integration
1. Settings, Integrations; choose SMS, WhatsApp, email, AI, or a payment gateway.
2. Enter the provider's details in the settings form; select Test connection.
3. Until configured, campaigns and reminders save but do not send.

### How to back up and export data
1. Settings, Backup; run a backup (ADMIN).
2. Export CSV from the Export and import screen.
3. Store exports securely; they may contain personal data.

## Open items

- Verify menu labels against the current release before publishing.
- Confirm which reports still display sample figures.
- Confirm whether online card payment in the customer portal is live.
