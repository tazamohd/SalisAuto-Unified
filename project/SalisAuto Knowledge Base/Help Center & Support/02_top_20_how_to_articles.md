# Top 20 How-To Articles

| | |
|---|---|
| **Audience** | Service advisors, receptionists, technicians, accountants, managers, administrators |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_getting_help.md`, `03_troubleshooting_common_issues.md`, `../01_Introduction & Overview/02_platform_tour.md`, `../03_Business & Financial Documentation/02_billing_invoicing_and_payments_for_tenants.md` |

## Summary

These are the twenty tasks users ask about most, in the order you meet them during a service day: sign in, find or create the customer and vehicle, book and quote the work, run the job, bill it, collect payment, release the vehicle, and keep the back office in order. Each article is one task with a menu path and numbered steps. Amounts are in SAR and VAT is 15%.

## Access and navigation

**1. Sign in and sign out.** Open the address your administrator gave you, enter your email and password (case-sensitive), select Sign in; you land on the Dashboard. Sign out with the orange Log out button at the bottom of the sidebar. If you were given a temporary password, change it under System & Settings → Profile → Change Password.

**2. Switch language and Arabic RTL.** Use the top-bar language switcher or the Arabic toggle, or open Settings → Language. Arabic mirrors the whole layout right-to-left. Untranslated fragments in a rolling-out language stay in English.

**3. Find anything fast.** Type a name, plate, or part detail in the top-bar search box and pick the result. To start a task, press Ctrl+K (Cmd+K on Mac) for Quick Actions: New Job Card, New Appointment, New Invoice, Check Inventory.

## Customers and vehicles

**4. Add a customer.** Customers & Vehicles → Customers → Add Customer. Search by name, email, or phone first to avoid duplicates; no automatic merge exists. If a garage is selected in the filter, the customer is pre-assigned to it.

**5. Add a vehicle with VIN decode.** Vehicles → Add Vehicle. Type the 17-character VIN and select Decode VIN to fill make, model, and year. Complete owner, garage, plate, colour, mileage, engine, transmission, then Save Vehicle. If you see Invalid VIN or VIN Decode Failed, enter the details manually.

**6. View a customer's history.** Open the customer and use the tabs: Vehicles, Job History, Invoices & Payments, Notes. Alert badges flag active jobs and unpaid invoices with the outstanding total.

## Appointments and estimates

**7. Book, confirm, or reschedule an appointment.** Operations → Appointments → New Appointment opens the Calendar; set customer, vehicle, service type, date and time, duration; save as Scheduled. Use the row menu to Confirm, Cancel, Mark No-Show, or Reschedule a cancelled or no-show row. Use Check-in when the customer arrives.

**8. Create and send an estimate.** Operations → Estimates → Create Estimate. Enter title, garage, customer (pick the customer first so the vehicle list filters), Valid Until (default 30 days), and at least one Service, Part, or Labor line. Review Subtotal, VAT (15%), Total; save as Draft. Then Mark as Sent, and record Approved or Rejected when the customer replies.

**9. Convert an approved estimate.** Open an Approved, not-yet-converted estimate and choose Convert to Job Card or Convert to Invoice. An estimate can become one or the other; after conversion the buttons disappear.

## Job cards

**10. Create a job card.** Operations → Job Cards → Create Job Card. Required: job number, garage, and vehicle make, model, year, plate (VIN optional). Add service type, description, priority, and optionally Assign To, estimated hours, scheduled date. The server sets the initial status.

**11. Assign a technician and update status.** Choose the garage first; the technician list is scoped to it. Assign via Assign To or the assignment view. Move status with the dropdown next to Details: Pending, Assigned, In Progress (stamps start time), Completed (stamps completion once), Cancelled. Status is locked once Completed or Cancelled.

**12. Share a live tracking link.** On the job card, generate a tracking token and share the public link or its QR with the customer. Progress events appear on their view. Links expire after 7 days; issue a fresh one if the customer reports Unable to Load Tracking.

## Billing and collection

**13. Create an invoice from a job card.** Use the Create invoice action on the completed job (pre-filled from services and parts) or Finance → Invoices → Create Invoice. Select garage and customer, set due date (default 30 days), add lines with quantity and unit price in SAR, confirm Subtotal, VAT (15%), Total. It saves as Draft; edit only while Draft, then move to Sent.

**14. Record a payment and print a receipt.** Finance → Payments → Record Payment. Pick the unpaid invoice, enter the amount, choose Cash, Card, Bank Transfer, or Check, add a reference. The balance updates automatically. Download a PDF receipt from the Receipt action. For big repairs, attach a payment plan with scheduled installments.

**15. Issue a gate pass.** Only after the invoice is fully Paid. Issue the pass from the invoice; issuing is idempotent so an existing active pass is returned rather than duplicated. Staff verify the code at the exit (Admin, Manager, Advisor). Expired or used codes are rejected.

**16. Submit an invoice to ZATCA.** Open the invoice or compliance view. Validate first and fix any missing seller name, VAT number, timestamp, totals, or VAT amount. Generate the QR, then Submit to ZATCA; CLEARED or REPORTED means success and the result is saved on the invoice. Until the administrator sets `ZATCA_CSID` and `ZATCA_API_URL`, you get a development stub result.

## Back office

**17. Check low stock and reorder.** Inventory & Supply Chain → Overview shows Low Stock (orange) and Out of Stock (red). The Auto-Reorder tab lists exact items with suggested quantity and cost; click Create PO on one row or Bulk Reorder All. Purchase orders follow Draft → Sent → Confirmed → Partially Received → Fully Received; receiving replenishes stock automatically.

**18. Add a user and assign a role.** As Admin, create the user from user management, then set the role in Roles & Permissions (`/role-management`). Toggle individual permissions or a whole group (for example all Finance). Enforce 2FA for administrators from Security → 2FA and store the backup codes securely.

**19. Back up and export data.** Backup & Export (`/data-backup`) is Admin and Manager only: create a backup, then download the completed copy and keep one away from the main computer. Data Import/Export (`/data-import-export`) is open to all roles: download the template, preview, then import; keep the original file.

## Technician mobile

**20. Clock in and work a job on the phone.** Open the mobile portal (`/technician-mobile`). Check In uses GPS and is disabled outside the garage location with the message "You must be at the garage to check in/out." On the Jobs tab, start the work timer (pause and resume available), update status, take before, during, and after photos, request parts, and follow the repair procedure. The technician profile is read-only; ask a manager to change level, rate, speciality, or certifications.

## Power-user shortcuts that speed up every task above

| Shortcut or tip | What it does |
|---|---|
| Ctrl+K (Cmd+K on Mac) | Opens Quick Actions from anywhere: New Job Card, New Appointment, New Invoice, Check Inventory |
| Ctrl+S, Ctrl+P, Esc | Save a form, print, close a dialog; turn the full set on under Settings → Shortcuts |
| Filter first, then act | Job Cards, Invoices, Estimates, Appointments, and Payments all have Garage and Status filters plus search; narrow the list before clicking |
| Bookmark routes | Every page is reachable by URL even if not in your sidebar (for example `/custom-reports`) |
| Compact Mode and font size | Settings → Appearance fits more rows on small shop monitors |
| Bulk import | System & Settings → Data Import/Export: download the template, fill it, preview, import |
| Dashboard auto-refresh | KPIs, the job pipeline, and the activity feed update without reloading |

## Open items

- Confirm the exact user-creation path in the current release (user management page versus invite flow) `[to confirm]`.
- Purchase order tax in the back-office guide is shown at 10% while invoices apply 15% VAT; confirm the PO tax setting `[to confirm]`.
