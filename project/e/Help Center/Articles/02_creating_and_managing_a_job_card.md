# Creating and Managing a Job Card

| | |
|---|---|
| **Audience** | Service advisors, managers, technicians |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_getting_started_with_salis_auto.md](01_getting_started_with_salis_auto.md) · [03_issuing_a_zatca_compliant_invoice.md](03_issuing_a_zatca_compliant_invoice.md) · [06_technician_mobile_app_basics.md](06_technician_mobile_app_basics.md) |

## Summary

A job card is the record of one repair or service on one vehicle. This article shows how to open a job card, assign a technician, move it through its statuses, attach parts and tasks, share a live tracking link with the customer, and keep the ETA honest. Job cards live under **Operations → Job Cards** (`/job-cards`). The chain around them is Appointment → Estimate → Job Card → Invoice → Payment.

## What you see on the Job Cards screen

`[Screenshot: Job Cards grid — filters for Garage, Status, Priority at the top; cards showing job number, vehicle, technician, status and priority badges]`

- Filters: **Garage**, **Status**, **Priority**.
- Each card shows job number, vehicle (make, model, year, plate), garage, service type, assigned technician, scheduled date, and a short description.
- Statuses: `pending`, `assigned`, `in_progress`, `completed`, `cancelled`.
- Priorities: `low`, `medium`, `high`, `urgent`.

## Create a job card

1. Select **Create Job Card** (top-right, or in the empty state).
2. Fill the required fields marked `*`:
   - **Job Number**, for example `JC-2025-001`.
   - **Garage** from the list.
3. Under **Vehicle Information** enter **Make**, **Model**, **Year**, and **License Plate**. **VIN** is optional.
4. Under **Service Details**:
   - **Service Type**: Maintenance, Repair, Diagnostic, Inspection, or Bodywork.
   - **Description** of the work required.
   - **Priority** (defaults to Medium).
   - **Assign To** a technician now, if known.
   - **Estimated Hours**, **Scheduled Date**, and **Notes** as needed.
5. Select **Create Job Card**. A success message confirms and the card appears in the grid. The server sets the initial status.

`[Screenshot: Create New Job Card dialog with required fields highlighted]`

**Tip:** If the work started as a quote, convert the estimate to a job card instead so the description and line items carry across.

## Assign a technician

1. Choose the **Garage** first. The technician list is scoped to the selected garage.
2. Pick the technician in **Assign To** when creating the card, or use the assignment view later.
3. Assigning a technician moves the job toward **Assigned**.

If the technician list is empty or wrong, the garage filter is the usual cause.

## Update the status

1. On a card that is not already Completed or Cancelled, open the **status dropdown** next to **Details**.
2. Choose Pending, Assigned, In Progress, Completed, or Cancelled. The change saves immediately.

Timestamps are recorded automatically: moving to **In Progress** stamps the start time and moving to **Completed** stamps the completion time (first time only). Technicians typically drive Assigned → In Progress → Completed from their portal; advisors and managers set Pending or Cancelled.

## View details, parts, and tasks

1. Select **Details** on a card to see status and priority, vehicle and plate, service type, estimated hours, and the full description.
2. Parts and task assignments are attached through the job card's detail workflow rather than inline in the grid. Add each part the job consumes and each task a technician must complete; update tasks as work progresses.
3. Assignment history is kept per job card, so you can see who did what.

`[Screenshot: job card Details dialog]`

## Share a live tracking link with the customer

1. Open the job card and **generate a tracking token**.
2. Share the public tracking link (or its QR code) with the customer by SMS or WhatsApp.
3. As the job progresses, tracking events are recorded and shown to the customer with no login required.

Tracking links expire after 7 days. If a customer reports "Unable to Load Tracking", generate a fresh link.

## Update the ETA

When the completion time shifts, update the job card's ETA. The customer's tracking page refreshes with the new estimate. Keeping the ETA accurate is the single best way to cut "is my car ready?" calls.

## Close the loop

1. Technician marks the job **Completed** (desktop portal or mobile **Done**).
2. Quality control is signed off where your garage uses it (manager or above approves QC results).
3. Raise the invoice from the job card so services and parts pre-fill the line items. See [Issuing a ZATCA-compliant invoice](03_issuing_a_zatca_compliant_invoice.md).
4. After payment, issue a gate pass so the customer can collect the vehicle.

## Tips

- Set **Priority** honestly; urgent jobs carry a red badge on the technician's phone.
- Use **Ctrl + K** Quick Actions to jump to job-card creation.
- Photos and videos from the technician portal attach to the job and stay with the vehicle history.

## Troubleshooting

| Problem | Likely cause | Fix |
|---|---|---|
| Cannot change status | Job is already Completed or Cancelled | Terminal statuses cannot move; open a new job card if more work is needed |
| Technician list empty | Garage not selected | Select the garage first |
| Customer's tracking link stopped working | Link expired after 7 days | Generate a new tracking token |
| Parts not visible on the card | Grid does not show parts inline | Open the detail workflow |

## Related articles

- [Getting started with SALIS AUTO](01_getting_started_with_salis_auto.md)
- [Issuing a ZATCA-compliant invoice](03_issuing_a_zatca_compliant_invoice.md)
- [Technician mobile app basics](06_technician_mobile_app_basics.md)

## Open items

- Confirm whether the sales demo status chain (Open → In Progress → Quality Check → Completed → Invoiced) or the product status set (pending, assigned, in_progress, completed, cancelled) should be shown to customers; this article follows the product.
