# ROI Calculator Guide

| | |
|---|---|
| **Audience** | Garage owners, finance staff, sales engineers, customer-success managers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_pricing_plans_explained.md`, `02_billing_invoicing_and_payments_for_tenants.md`, `../04_Investor & Shareholder Documentation/02_kpi_and_metrics_glossary.md`, `../../2/sales-playbook.md` |

## Summary

This guide explains the reference return-on-investment model SALIS AUTO uses for a mid-size garage, shows where every number comes from, and gives you a template to run the same calculation on your own shop's figures. The reference case is a five-bay garage with ten technicians completing 200 jobs a month. Use the model to decide whether the platform pays for itself and to set expectations with your team.

## The reference case in one table

| | Monthly (SAR) | Annual (SAR) |
|---|---|---|
| Total cost | 3,000 | 30,000 |
| Total measurable benefit | 20,200 | 242,400 |
| Net return | 17,200 | 212,400 |
| Annual ROI | | 708% |
| Payback period | Under 1 month | |
| Three-year cumulative ROI | | 2,288% |

## Cost side

| Cost line | Monthly (SAR) | Notes |
|---|---|---|
| Subscription | 2,500 | Reference tier for a mid-size garage |
| Training, amortised | 200 | One-off training spread over the first year |
| IT setup, amortised | 300 | Configuration and migration spread over the first year |
| **Total** | **3,000** | |

If you are on a different tier, replace the subscription line with your quoted fee. Keep the amortised lines unless SALIS AUTO waives setup and training for your contract.

## Benefit side

| Benefit line | Monthly (SAR) | Assumption behind it |
|---|---|---|
| Labour efficiency | 8,000 | 20% gain in productive technician time from digital job cards, smart assignment, and fewer interruptions |
| No-show reduction | 4,200 | 60% fewer missed appointments from automated reminders (SMS, WhatsApp, email) |
| Parts upsell | 3,500 | 20% lift from AI parts recommendations and estimate approvals |
| Software consolidation | 1,800 | Retiring 10 to 15 separate tools (job management, billing, accounting, CRM, scheduling, compliance) |
| VAT compliance savings | 1,200 | Automated 15% VAT, ZATCA clearance, and period summaries instead of manual preparation |
| Inventory optimisation | 1,500 | Reorder points and forecasting reduce dead stock and emergency purchases |
| **Total** | **20,200** | |

The wider business plan quotes the same effects at programme level: 20 to 30% admin overhead reduction, 40% fewer scheduling conflicts, 15% higher bay utilisation, and 60% fewer no-shows in early-adopter deployments, plus SAR 15,000 to 40,000 a year in licensing savings from consolidation.

## Run the calculation on your own numbers

Work through the steps with last quarter's figures.

1. **Baseline your throughput.** Record bays, technicians, jobs per month, average invoice value, and current no-show rate.
2. **Labour efficiency.** Multiply monthly technician wage cost by the efficiency gain you believe is realistic (the reference uses 20%). Be conservative in month one.
3. **No-shows.** Multiply monthly no-shows by average invoice value, then by the reduction you expect (the reference uses 60%). Only count appointments you would otherwise have lost.
4. **Parts upsell.** Multiply monthly parts revenue by the expected lift (the reference uses 20%) and then by your parts gross margin, not by revenue, if you want a profit-based figure.
5. **Software consolidation.** Add up the annual licence fees of the tools you will switch off and divide by twelve.
6. **VAT compliance.** Estimate the hours your accountant spends each month on VAT preparation and ZATCA submission, multiplied by their hourly cost.
7. **Inventory.** Estimate reduced write-offs and emergency purchase premiums per month.
8. **Costs.** Enter your quoted subscription plus amortised training and setup.
9. **Compute.** Net monthly return equals benefits minus costs. Payback in months equals one-off costs divided by net monthly return. Annual ROI equals annual net return divided by annual cost.

### Blank template

| Line | Your figure (SAR/month) | Source |
|---|---|---|
| Subscription | | Quote |
| Training (amortised) | | Quote ÷ 12 |
| Setup (amortised) | | Quote ÷ 12 |
| Labour efficiency | | Wage cost × gain % |
| No-show reduction | | No-shows × avg invoice × reduction % |
| Parts upsell | | Parts revenue × lift % (× margin) |
| Software consolidation | | Retired licences ÷ 12 |
| VAT compliance | | Hours saved × hourly cost |
| Inventory optimisation | | Write-offs and premiums avoided |
| **Net monthly return** | | Benefits − costs |

## Sensitivity: what if the benefits are smaller?

| Scenario | Benefits achieved | Net monthly return (SAR) | Payback |
|---|---|---|---|
| Reference | 100% | 17,200 | Under 1 month |
| Half of reference | 50% | 7,100 | Under 1 month |
| Quarter of reference | 25% | 2,050 | About 3 months on SAR 6,000 one-off cost |
| Subscription only recovers | 15% | 30 | Break-even |

Even at a quarter of the modelled benefit the platform still covers its cost, which is why the sales conversation focuses on adoption rather than on the licence price. The largest single lever is labour efficiency, which depends on technicians actually using the mobile portal; see the training lesson in `../Learning & Certification/01_learning_paths.md`.

## Where the model does not apply

- Single-bay operators with under 50 jobs a month will see smaller absolute benefits; run the template rather than quoting the reference case.
- Franchise networks should model at network level and add the coordination benefits (brand compliance, consolidated reporting) that this single-site model omits.
- The model counts measurable operational gains only. Customer-retention effects, review and referral growth, and loyalty programme uplift are excluded.

## Open items

- The reference subscription of SAR 2,500 per month predates the current tier naming; confirm which tier it corresponds to on the live price card `[to confirm]`.
- Confirm the source deployments behind the 20% labour efficiency and 60% no-show figures so that customers can be pointed to references `[to confirm]`.
