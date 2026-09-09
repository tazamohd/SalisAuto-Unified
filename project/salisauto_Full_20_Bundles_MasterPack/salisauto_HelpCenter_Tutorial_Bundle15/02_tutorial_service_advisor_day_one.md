# Tutorial — Service Advisor Day One: Walk-in to Paid

| | |
|---|---|
| **Audience** | New service advisors and front-desk staff (role ADVISOR; also ADMIN or MANAGER working the counter) |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_tutorial_index.md`, `04_tutorial_accounting_month_end.md`, `../../salisauto_Training_Academy_Bundle16/02_curriculum_map.md` |

## Summary

The service advisor drives the chain **Appointment → Estimate → Job Card → Invoice → Payment**. This tutorial takes one customer through that whole chain in a single sitting, using the exact menu paths of SALIS AUTO, so that by the end of day one you can run a walk-in from greeting to a paid invoice and a scheduled next reminder. It condenses Training Track 01 (Service Advisor) and manual chapters 01 and 02.

## 1. Before you start (10 minutes)

- Your role badge shows ADVISOR (or ADMIN / MANAGER). You should see the sidebar groups **Operations**, **Customers & Vehicles**, and **Customer Experience & Growth**. **Finance → Invoices / Payments** appears only if your garage gives advisors the finance role; otherwise you hand off to accounting at step 7.
- Open **Overview → Dashboard** (`/`) and scan today's bookings and in-progress job cards. Keep three pages handy in tabs: **Operations → Appointments**, **Operations → Job Cards**, **Customers & Vehicles → Customers**.
- Work search-first: the global search box finds names, phone numbers, plates, and VINs; inside **Customers** (`/customers`) and **Vehicles** (`/vehicles`) use the list filters. Do not scroll.

## 2. Step 1 — Create the customer (5 minutes)

1. Open **Customers & Vehicles → Customers** and select **New Customer**.
2. Enter name and contact details. Ask the customer's preferred channel; WhatsApp is the primary channel in Saudi Arabia.
3. Save, then add a note on the profile, for example "prefers WhatsApp, morning drop-off".

From the customer profile you can see their vehicles, job cards, and invoices in one place. Check: reopen the record and confirm the note is saved.

## 3. Step 2 — Add the vehicle with VIN decode (5 minutes)

1. From the customer profile (or **Customers & Vehicles → Vehicles**) choose **Add Vehicle**.
2. Enter the 17-character **VIN** and run **Decode**. Make, model, year, engine, and transmission fill automatically from the public VIN service. If there is no VIN, pick make, model, year, and colour from the catalogues.
3. Always confirm plate and mileage by hand, then save.
4. Before advising, open the vehicle's **Service History** and any due **Service Reminders** or maintenance schedules to spot safety or upsell items.

## 4. Step 3 — Book and check in the appointment (5 minutes)

1. Open **Operations → Appointments** (`/appointments`) and select **New Appointment**.
2. Pick the customer and vehicle, choose the service, then a **time slot**. The system shows technician and bay availability so you cannot double-book.
3. Save; the booking appears on the calendar and the Dashboard.
4. When the customer arrives, **check in** the appointment. This signals that work can begin. To move a booking, edit it or change its status rather than deleting it.

## 5. Step 4 — Build, send, and convert the estimate (10 minutes)

1. Open **Operations → Estimates** (`/estimates`) and select **New Estimate**.
2. Add line items: one labour line and one part. VAT comes from the garage tax configuration.
3. Worked example: labour SAR 200 plus part SAR 100 gives VAT (15%) SAR 45 and a total of SAR 345. If you see a different total, stop and ask the admin to check the VAT setting.
4. Save (the estimate starts as pending), send it to the customer, and track its status: pending → approved or rejected.
5. Once **approved**, convert it to a **Job Card**. The approved parts and labour carry over.

Advisor metric to watch: the estimate funnel statistics show how many quotes convert.

## 6. Step 5 — Run the job card (10 minutes)

1. Open **Operations → Job Cards** (`/job-cards`). Your converted estimate is there; otherwise select **New Job Card**.
2. Confirm customer, vehicle, and work items. Add **parts** and create **task assignments** for the technician. Save; the job appears in that technician's queue.
3. Follow progress from the job card's details view (tasks, parts, current status). Advance the status as work moves, for example in-progress → awaiting parts → completed.
4. Whenever timing changes, update the **ETA** so the customer's view stays accurate.

Demo-flow statuses you will hear in sales conversations: Open → In Progress → Quality Check → Completed → Invoiced. A manager signs off Quality Control before the vehicle leaves.

## 7. Step 6 — Share the tracking link (3 minutes)

1. On the job card, **generate a tracking token**. This creates a public link the customer opens without logging in.
2. Send it by WhatsApp, SMS, or email. As you add tracking events the customer's view updates.
3. Test it yourself: open the link in a private browser window and confirm the status shows without a login. The customer can also see status in the **Customer Portal** (`/customer-portal`).

## 8. Step 7 — Invoice and take payment (10 minutes)

If your garage routes billing through accounting, hand off here; otherwise:

1. Open **Finance → Invoices** (`/invoices`) and select **New Invoice**. Choose the customer and the linked **job card**. Line items and VAT carry over; the invoice and its items are created in one step.
2. The invoice moves *draft → issued → paid*. Confirm the totals match the job (SAR 345 in the worked example).
3. Record the payment from the invoice (**Record Payment**) or from **Finance → Payments**. Enter amount, method, and date. Partial payments show as *partially paid*; a full payment sets *paid*.
4. Card or online payment: the garage can initiate a gateway payment; confirmation returns through a secure webhook, so do not mark it paid by hand.

Once paid, the accountant can issue a **gate pass**; front-desk staff (ADMIN, MANAGER, ADVISOR) **verify** the pass at the gate, which marks it used. Only paid invoices qualify, and the pass cannot be reused.

## 9. Step 8 — Close the loop (5 minutes)

1. **Customer Experience & Growth → Service Reminders** (`/service-reminders`): confirm a reminder exists for the next service, by date or by mileage. Check the customer's contact preference before sending.
2. Request a **review** after the completed job; reviews appear on the customer's profile.
3. Reward repeat business through **Customer Experience & Growth → Customer Loyalty** (`/customer-loyalty`); tiers are Bronze, Silver, and Gold.

## 10. Day-one checklist

- [ ] Created a customer and added a note.
- [ ] Added a vehicle by VIN decode and confirmed the auto-filled details.
- [ ] Read a vehicle's service history and found due work.
- [ ] Booked an appointment against real availability and checked the customer in.
- [ ] Built an estimate with the correct 15% VAT and sent it.
- [ ] Moved the estimate to approved and converted it to a job card.
- [ ] Assigned a technician and added parts.
- [ ] Updated status and ETA; generated and opened a tracking link.
- [ ] Raised an invoice from the completed job and recorded a payment to *paid* (or handed off to accounting).
- [ ] Confirmed the next reminder and knew where reviews and loyalty live.

Trainer sign-off follows the Track 01 final assessment; the full track takes 3.5 to 4.5 hours including practice.

## 11. Common day-one mistakes

| Mistake | What happens | Fix |
|---|---|---|
| Practising on a live customer | Real reminders and invoices go out | Use the test garage or test customers only |
| Skipping VIN decode | Wrong model and parts later | Decode first, then confirm plate and mileage |
| Booking without checking the slot | Double-booked bay | Always pick from the offered time slots |
| Converting an unapproved estimate | Work starts without customer consent | Status must be approved first |
| Marking a card payment paid by hand | Ledger and gateway disagree | Let the webhook confirm; record cash only |
| Deleting an appointment to reschedule | History lost | Edit or change status instead |

## Open items

- Confirm whether advisors in most tenants hold the finance role or hand off to accounting by default `[to confirm]`.
- Confirm the current wording of the WhatsApp tracking-link template `[to confirm]`.
