# Back Office How-To

| | |
|---|---|
| **Audience** | Accountants, parts and purchasing staff, HR, managers, administrators |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_front_office_how_to.md`, `../Management_Functionalities/`, `../Admin & Maintenance/` |

## Summary

The procedures that run behind the counter: finance and month end, stock and purchasing, people and payroll, reporting, and the administration tasks that keep the tenant healthy.

## Accounting and month end

**Daily.** Confirm that yesterday's invoices cleared, investigate any rejection, and record payments received outside the platform.

**Weekly.** Review aged receivables, chase overdue invoices from the overdue view, and reconcile the bank feed.

**Month end, in order:**

1. Confirm every completed job has been invoiced. An uninvoiced completed job is the most common leak.
2. Confirm every invoice has cleared, or is knowingly held with a reason.
3. Record all expenses for the period.
4. Reconcile the bank.
5. Post any manual journals, with a description that will still make sense in a year.
6. Run the trial balance and investigate anything that does not look like last month.
7. Produce the financial statements.
8. Export for the external accountant if one is used.

VAT sits at 15 percent and is calculated per line. Zakat at 2.5 percent is handled in the accounting module where applicable. Invoices are retained for five years, so do not delete records to tidy a period.

## Inventory

| Task | Procedure |
|---|---|
| Receive stock | Receive against the purchase order, then put away with a location. Received-but-not-put-away is the most common cause of a wrong stock figure |
| Stock count | Count by location using the scanner, post the variance, and record the reason. Do not adjust silently |
| Set reorder points | Let forecasting propose them from actual consumption, then review rather than invent |
| Investigate a discrepancy | Check receipts, job card consumption, and returns before adjusting |

## Purchasing

1. Raise the requirement from the job card where the part is needed for a specific job, so the demand is traceable.
2. Compare suppliers on price and lead time using the purchase agent workspace.
3. Raise the purchase order.
4. Track delivery. Chase from the tracking view rather than from memory.
5. Receive, put away, and match to the invoice.

Where a part is not available from a supplier in time, send a request to the parts network, compare quotations, and order from a member garage.

## People and payroll

| Task | Notes |
|---|---|
| Timesheets | Built from technician clock-on and clock-off, so verify rather than re-enter |
| Leave | Requested and approved in the platform, which keeps the schedule honest |
| Payroll | Run from the verified timesheets; check exceptions before posting |
| Performance | Utilisation and job data feed the review, which makes it credible to technicians |
| Records | Contracts, GOSI, and Saudization ratios maintained in the HR module |

## Reporting

Build a report once, schedule it, and read it. The reports most shops should have running weekly are revenue by service type, technician utilisation, parts below reorder point, aged receivables, and jobs open beyond target age.

When two dashboards disagree, check the date range and the branch filter before assuming a defect. Those two account for most reported discrepancies.

## Administration

| Task | Cadence |
|---|---|
| Review user access | On any change of duty, and quarterly regardless |
| Check the audit log | Weekly scan, and whenever a dispute arises |
| Confirm backups | Weekly; know how long a restore takes before needing one |
| Review integrations | Monthly, checking for failed messages or clearance errors |
| Apply maintenance | In the announced window, using maintenance mode |

## Things that cost money if done wrong

- Deleting a financial record instead of cancelling it. Deletion removes line items and payments and leaves an audit gap.
- Adjusting stock without recording the reason, which hides the underlying problem.
- Running payroll from unverified timesheets.
- Granting administrator access broadly because it is quicker than assigning the right role.
- Skipping the put-away step when receiving stock.

## Open items

- Confirm which accounting export formats the external accountant expects and whether a direct integration exists. `[to confirm]`
- Confirm the backup schedule and tested restore time for this tenant's hosting option. `[to confirm]`
