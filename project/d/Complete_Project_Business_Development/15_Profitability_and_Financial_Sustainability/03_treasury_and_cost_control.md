# Treasury and Cost Control

| | |
|---|---|
| **Audience** | Founder, finance, board |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_unit_economics_and_margins.md`, `02_path_to_profitability.md`, `../../03_Business_and_Financials/` |

## Summary

How cash is held, forecast, and spent on the way to break-even, and the controls that keep spending deliberate. A company can have good unit economics and still fail on cash timing, so this is treated as a separate discipline from the profitability plan.

## Cash principles

1. **Runway is the primary constraint.** Every significant decision is evaluated against the months of runway it consumes or creates.
2. **Forecast weekly, plan monthly, re-forecast quarterly.** Cash surprises are almost always timing, not magnitude, and timing shows up weekly.
3. **Collect early, pay on terms.** Annual billing improves cash timing materially over monthly at the same revenue.
4. **Separate committed from discretionary.** Committed cost is the runway calculation; discretionary is the lever.
5. **No single point of failure in banking or payments.** Concentration risk is a continuity issue, not just a commercial one.

## Cash cycle

| Inflow | Timing characteristic |
|---|---|
| Subscription, annual | Cash ahead of service delivery. The best cash line in the business |
| Subscription, monthly | Matches delivery; predictable but no timing benefit |
| Setup and implementation | Billed at milestones rather than on completion, so services cost is not carried |
| Transaction commission | Follows marketplace settlement; timing depends on the payment cycle |
| Advertising | Typically billed in arrears |

| Outflow | Timing characteristic |
|---|---|
| People | Monthly, committed, the largest line |
| Cloud and infrastructure | Monthly, variable with usage |
| Payment processing | Netted against transaction inflow |
| Sales and marketing | Discretionary, controllable at short notice |
| Professional and compliance | Periodic, predictable, non-negotiable |

Annual billing is worth incentivising with a discount, because the discount is usually cheaper than the capital it replaces.

## Cost control

| Control | Practice |
|---|---|
| Budget owner per line | Every recurring cost has a named owner who reviews it, not just an approver who signs it |
| Approval thresholds | Rising thresholds by amount, with anything recurring treated as its annual value rather than its monthly one |
| Vendor review | Annual review of every recurring vendor; unused subscriptions are the most common quiet leak |
| Cloud cost per tenant | Reviewed monthly. The metric is per tenant, not total |
| Headcount plan | Hiring tied to plan milestones, with a written justification per role |
| Committed spend | Multi-year commitments only where the discount is material and the need is certain |

## Cloud cost specifically

Cloud is the cost line most likely to grow quietly, because growth in it looks like success. The discipline is to separate the two:

- Total cloud spend rising with a growing tenant base is healthy.
- Cloud cost per tenant rising is a problem, and the cause is usually query patterns or over-provisioned headroom rather than volume.
- The 30 percent headroom target on processor, memory, and disk protects the performance commitments, but it should be revisited as usage patterns settle rather than treated as permanent.

## Tax and Zakat

The company operates under Saudi tax obligations including VAT at 15 percent and Zakat at 2.5 percent where applicable, alongside the e-invoicing requirements it also builds into the product. Compliance dates are held in the compliance calendar rather than in memory. Where the group later operates across borders, transfer pricing and inter-company arrangements need formal documentation before, not after, the first cross-border transaction.

## Banking and payment concentration

Concentration in a single bank or a single payment processor is a continuity risk. The mitigation is a documented secondary relationship, even if unused, and a tested process for switching. This connects to the business continuity planning in the corporate handbook.

## Foreign exchange

Revenue is planned in US dollars in the source material while customer economics are in Saudi Riyal. The Riyal's peg to the dollar limits exposure in practice, but Gulf expansion into other currencies introduces genuine exposure that should be quantified before the first market opens.

## Reporting

| Cadence | Output |
|---|---|
| Weekly | Cash position, thirteen-week forecast, collections |
| Monthly | Management accounts, budget variance, cost per tenant, runway |
| Quarterly | Re-forecast, board reporting, vendor and headcount review |
| Annual | Statutory accounts, tax and Zakat filings, insurance and vendor renewals |

## Open items

- Confirm current banking arrangements and whether a secondary relationship exists. `[to confirm]`
- Standardise presentation currency across the financial documents. `[to confirm]`
- Confirm whether annual billing is currently discounted and by how much. `[to confirm]`
