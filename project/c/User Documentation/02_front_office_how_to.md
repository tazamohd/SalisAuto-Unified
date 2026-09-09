# Front Office How-To

| | |
|---|---|
| **Audience** | Service advisors, receptionists, counter staff, supervisors |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `03_back_office_how_to.md`, `01_user_manual_index.md`, `../../e/Help Center/Articles/` |

## Summary

The procedures a counter runs every day, in the order the day runs them. Each is written to be followed while standing at the desk with a customer waiting.

## Book an appointment

1. Open the appointments area and choose to create an appointment.
2. Search for the customer by phone number, name, or plate. Create the customer if they are new.
3. Select the vehicle, or add it. The VIN decoder fills the specification.
4. Choose the service, using a service template where one matches.
5. Pick a slot. The calendar shows bay capacity, so do not promise a slot the workshop cannot serve.
6. Save. The confirmation message goes out automatically if the rule is enabled.

## Check a vehicle in

1. Find the appointment, or create a walk-in.
2. Confirm the customer's contact details and preferred contact channel.
3. Confirm mileage.
4. Run the digital walkaround: photograph each side, the interior, and any existing damage. This is the step that prevents disputes later, so do not skip it when busy.
5. Record the customer's own description of the complaint in their words.
6. Convert to a job card.

## Open and run a job card

1. From the appointment or check-in, create the job card.
2. Apply a service template if one fits, then adjust.
3. Assign a technician and a bay, or let smart assignment propose one.
4. Set the expected completion time and tell the customer.
5. As work progresses, watch the bay dashboard rather than walking the floor.

## Raise and send an estimate

1. Open the job card and create the estimate.
2. Add labour lines and parts lines. Check parts availability from within the estimate before promising a completion time.
3. Attach evidence: photographs or a video estimate from the technician. Estimates with evidence get approved faster.
4. Send to the customer through their preferred channel.
5. Track it in the awaiting-approval view, not in your inbox.

## Handle an approval

- **Approved in the portal.** The job card updates itself. Proceed.
- **Approved verbally.** Record it immediately with who approved, when, and which lines. Do not rely on memory.
- **Partially approved.** Proceed only on the approved lines. The declined lines stay on record for the follow-up conversation.
- **No response.** The reminder rule chases. If it is still silent, call, and record the call.

Work must never proceed on an unapproved line. This is both a commercial rule and a consumer-protection one.

## Issue an invoice

1. Generate the invoice from the job card so the lines match the work performed.
2. Check the customer's details and tax registration number if they are a business.
3. Confirm the totals. VAT is applied automatically at 15 percent.
4. Run the compliance steps: validate, generate the QR code, submit for clearance.
5. Send it. The invoice is editable only while it is a draft, so check before sending.

## Take payment

1. Open the invoice and record the payment, or take it through the payment integration.
2. Confirm the invoice moves to paid.
3. If a payment fails, do not re-charge without checking whether the first attempt settled. Reconcile first.

## Correct a mistake

| Situation | Correct action |
|---|---|
| Wrong line on a draft invoice | Edit the draft |
| Wrong line on a sent invoice | Cancel and reissue, or issue a correction. Never delete |
| Wrong customer on a job card | Change it on the job card before invoicing |
| Invoice rejected at clearance | Correct the cause and resubmit. Rejection is not deletion |
| Duplicate customer record | Merge rather than delete, so history survives |

## Hand over and follow up

1. Send the ready-for-pickup message.
2. At collection, walk the customer through what was done, using the completion photographs.
3. Confirm payment.
4. The satisfaction survey, loyalty points, and next-service reminder run automatically.

## Saved views worth having

Today's arrivals, awaiting customer approval, ready for pickup, overdue estimates, unpaid invoices. Set them once and work from them rather than re-filtering each morning.

## Open items

- Exact menu labels vary slightly between builds; follow the running system. `[to confirm]`
- Confirm the correction mechanism available for a cleared invoice under the current e-invoicing configuration. `[to confirm]`
