# Quick Reference Cards

| | |
|---|---|
| **Audience** | Front-line staff at the counter, bay and back office; support agents |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_user_manual_overview.md](01_user_manual_overview.md) · [02_role_based_training_tracks.md](02_role_based_training_tracks.md) · `/c/DOCWRITR/manual/` |

## Summary

These one-screen cards condense the most frequent tasks per role into menu paths and short procedures. They are meant to be printed or pinned beside a workstation. Each card uses the manual's `Sidebar group → Item` notation and quotes the route in backticks. Details, edge cases and role gating live in the manual chapters.

## Card 1: Everyone

| Task | Path or action |
|---|---|
| Log in | Open the app URL, enter email and password; complete OTP or TOTP if enabled |
| Find anything | Global search box: name, phone, plate, VIN, job number |
| Switch language | Header language menu; Arabic switches the layout to RTL |
| See my role and plan | Role badge and plan label in the header or profile |
| Get help | Help menu → knowledge base, FAQ, or `support@salisauto.app` |
| Log out | Profile menu → Logout |

## Card 2: Service Advisor

Daily chain: **Appointment → Estimate → Job Card → Invoice → Payment**.

| Task | Path |
|---|---|
| Today's bookings | Overview → Dashboard (`/`) then Operations → Appointments (`/appointments`) |
| New customer | Customers and Vehicles → Customers (`/customers`) → Add Customer |
| New vehicle | Customer profile → Vehicles tab → Add Vehicle → type 17-character VIN → Decode VIN → complete plate, colour, mileage |
| New estimate | Operations → Estimates (`/estimates`) → New → add lines → send for approval |
| Open job card | Operations → Job Cards (`/job-cards`) → New from approved estimate |
| Customer notes | Customer profile → Notes tab → Add Note (subject, content, type) |
| Payment reminder | Customer profile → Invoices and Payments → Send Reminder (needs phone on file) |
| Service reminder | Vehicle detail → Service reminders → trigger by date or mileage |

## Card 3: Technician

| Task | Path |
|---|---|
| Clock in / out | Technician portal → Time Clock or Attendance |
| My jobs | Technician portal → My Jobs → open job → update status |
| Document work | Job → add photos, notes, progress, digital walk-around |
| Request a part | Job → Parts → lookup → request |
| Service guide | Technician portal → Guides / Docs |
| Quality check | Job → Quality Check → complete checklist → submit |
| My points and badges | Technician portal → Profile → leaderboard |

Mobile: bottom tab bar with the same five areas; works as a PWA on the phone.

## Card 4: Manager

| Task | Path |
|---|---|
| Daily oversight | Overview → Dashboard: bays, jobs in progress, approvals pending |
| Assign technicians | Operations → Scheduling → drag job to technician or bay |
| Approve estimate or PO | Approvals inbox → review → approve, counter or decline |
| Stock check | Inventory → Spare Parts → filter low stock → reorder |
| Purchase order | Inventory → Purchase Orders → New → supplier → lines → submit for approval |
| Team | Team and HR → Staff directory, schedules, leave |
| Reports | Analytics → dashboards; export bilingual PDF or Excel |
| Campaign | Marketing → Campaigns → email, SMS or WhatsApp (integration key required) |

## Card 5: Accountant

| Task | Path |
|---|---|
| Create invoice with lines | Finance → Invoices → New (creates invoice and line items together) |
| ZATCA steps | Invoice → Validate → Generate QR → Submit for clearance |
| VAT check | SAR 300 net at 15% = SAR 45 VAT, SAR 345 total |
| Record payment | Invoice → Record Payment → method, reference, amount |
| Gate pass | Only after invoice fully paid; verify allowed for ADMIN, MANAGER, ADVISOR |
| Journal entry | Accounting → Journals → New → debits must equal credits |
| Statements | Accounting → Reports → Balance Sheet (as of a date), Income Statement and Cash Flow (for a period) |
| VAT summary | Accounting → VAT → period summary |
| Refund | Reverse payment (invoice re-opens) and post the matching journal entry |

## Card 6: Admin and Platform Admin

| Task | Path |
|---|---|
| New garage / tenant | Platform Admin → Garages → New → branches |
| Add user | System → Users → New → assign role and branch |
| Change permissions | System → Roles and Permissions → edit matrix |
| Subscription | System → Subscription and Billing → plan, invoices |
| Integrations | System → Integrations → SMS, WhatsApp, email, OpenAI, ZATCA, payment gateway keys (names only; store values in the secure settings) |
| Backup / export | System → Data → Export; import via the vehicle and customer templates |
| Audit trail | System → Audit Log → filter by user, entity, date |
| System health | Platform Admin → Health → uptime, queue, database status |

## Card 7: Customer Portal (for support agents helping customers)

| Customer task | Where |
|---|---|
| Book a service | Portal → Appointments → New booking |
| See vehicles | Portal → Vehicles |
| Approve an estimate | Notification link or Portal → Estimates → Approve (SMS + OTP e-signature) |
| Track a job live | Portal → Live Track |
| Pay an invoice | Portal → Invoices → Pay (card payment requires gateway to be enabled) |
| Leave a review | Portal → Reviews |

## Card 8: Saudi formats cheat sheet

| Item | Format |
|---|---|
| Mobile number | `+9665XXXXXXXX` (country code 966, then 9 digits starting with 5) |
| Licence plate | Three Arabic or Latin letters plus up to four digits; enter as shown on the plate, the system stores both scripts |
| VIN | Exactly 17 characters, no I, O or Q |
| Dates | Gregorian by default; Hijri shown alongside where enabled |
| Currency | SAR with two decimals on screen; stored as integer halalas |
| VAT | 15% on taxable lines; ZATCA QR on every invoice |

## Open items

- Confirm exact sidebar labels for Scheduling, Approvals and Health once the Design System v14 navigation is frozen.
- Produce Arabic versions of Cards 2, 3 and 7 for printing.
