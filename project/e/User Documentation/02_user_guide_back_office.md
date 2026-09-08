# User Guide: Back Office

| | |
|---|---|
| **Audience** | Accountants, parts and purchasing staff, HR, managers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_user_guide_front_office.md`, `../../c/User Documentation/03_back_office_how_to.md` |

## Summary

A guide to the work that happens behind the counter: money, stock, people, and the numbers that tell the owner how the business is doing. Read the section for your role; the others are context.

## Finance

### Your daily loop

Confirm yesterday's invoices cleared. Investigate any that did not, because a rejected invoice is not a filed invoice and the deadline does not pause. Record payments that arrived outside the system.

### Your weekly loop

Work the aged receivables view. Chase from the overdue list rather than from memory. Reconcile the bank while the transactions are still recognisable.

### Month end, in order

1. Confirm every completed job has been invoiced. An uninvoiced completed job is the most common leak in a garage, and it is invisible unless you look for it.
2. Confirm every invoice has cleared, or is knowingly held with a reason recorded.
3. Record all expenses for the period.
4. Reconcile the bank.
5. Post manual journals, with descriptions that will still make sense in a year.
6. Run the trial balance. Investigate anything that does not look like last month.
7. Produce the statements.
8. Export for the external accountant if you use one.

Tax is calculated per line automatically. Invoices are retained for five years, so never delete records to tidy a period.

## Parts and purchasing

### The rule that keeps stock accurate

Receive, then put away with a location, in the same session. Stock that has been received but not put away is the single largest cause of a stock figure that disagrees with the shelf.

### Counting

Count by location with the scanner. Post the variance and record why. A silent adjustment hides the problem that caused it, and the problem repeats.

### Reordering

Let forecasting propose reorder points from actual consumption, then review them. A reorder point someone typed a year ago describes a business that no longer exists.

### Buying

Raise the requirement from the job card where the part is for a specific job, so demand is traceable. Compare suppliers on price and lead time. Track the delivery from the tracking view. Receive, put away, match to the invoice.

When a supplier cannot deliver in time, send a request to the parts network and compare what other garages offer.

## People

| Task | Note |
|---|---|
| Timesheets | Built from technician clock-on and clock-off. Verify, do not re-enter |
| Leave | Requested and approved in the system, which keeps the schedule honest |
| Payroll | Run from verified timesheets. Check exceptions before posting |
| Performance | Built from real job data, which is why technicians accept it |
| Records | Contracts, social insurance, and workforce ratios maintained in the people area |

## Reporting

Build the report once, schedule it, read it. If you are running the same report by hand every week, you have not saved it yet.

The reports most garages should have arriving automatically: revenue by service type, technician utilisation, parts below reorder point, aged receivables, and jobs open longer than they should be.

When two dashboards disagree, check the date range and the branch filter before assuming a fault. Those two explain most disagreements.

## Administration

| Task | Cadence |
|---|---|
| Review who has access to what | On any change of duty, and quarterly regardless |
| Scan the audit log | Weekly, and whenever there is a dispute |
| Confirm backups | Weekly. Know how long a restore takes before you need one |
| Check integrations | Monthly, for failed messages and clearance errors |
| Apply maintenance | In the announced window, using maintenance mode |

## The mistakes that cost money

- Deleting a financial record instead of cancelling it, which removes line items and payments and leaves an audit gap.
- Adjusting stock without recording why, which hides the cause.
- Running payroll from unverified timesheets.
- Giving someone administrator access because it is quicker than choosing the right role.
- Skipping the put-away step.
- Leaving a completed job uninvoiced.

## Open items

- Confirm which export formats your external accountant expects `[to confirm]`.
- Confirm your backup schedule and tested restore time `[to confirm]`.
