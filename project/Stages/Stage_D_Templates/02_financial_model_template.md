# Financial Model Template

| | |
|---|---|
| **Audience** | Founder, finance lead, board, investors during diligence |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_business_plan_template.md`, `03_pricing_sheet_template.md`, `../Stage_G_Templates/03_data_room_checklist.md`, `/c/docs/_WRITING/_PROJECT_PLANS/09_financial_plan.md`, `/c/docs/_WRITING/_PROJECT_PLANS/71_unit_economics_deep_dive.md` |

## Summary
This template defines the tabs and line items of the operating financial model so that every version is built the same way and can be audited. It covers the revenue build, cost of revenue, operating expenses, P&L, cash plan, unit economics, and scenarios. The worked example reproduces the indicative SALIS AUTO figures from the financial plan; the live spreadsheet is the source of truth and this document describes its structure.

## Purpose and when to use
Build the model in Stage D and update it monthly at close. Use the base case to run the company, and keep downside and upside cases current. Every investor deck number must trace to a cell in this model.

## Planning principles (from the financial plan)
1. Plan in SAR; do not assume exchange-rate stability.
2. Build base, downside, and upside cases; run the company off the base case.
3. Hold 12 months of operating cash at all times after the first round.
4. Unit economics (CAC, payback, LTV) outrank top-line ARR.
5. Pricing power matters more than headcount growth.

## Fill-in structure (tabs)

| Tab | Contents | Key formula |
|---|---|---|
| Assumptions | Tier prices, tier mix by year, churn, CAC, hiring plan, cloud unit cost | Inputs only, colour-coded |
| Revenue build | Tenants by tier by month, MRR, ARR, transaction and advertising streams | ARR = sum of active tenants × MRR per tier × 12 |
| Cost of revenue | Cloud and hosting, third-party (SMS, email, payments), customer success and support, ZATCA fees | Gross margin = (revenue − COGS) / revenue |
| OpEx | Engineering and product, sales, marketing, G&A | By function, by month |
| P&L | Revenue, COGS, gross profit, OpEx, EBITDA | Annual and monthly |
| Cash | Opening cash, burn, rounds, closing cash, runway months | Runway = closing cash / average monthly burn |
| Unit economics | CAC, LTV, LTV/CAC, payback, GRR, NRR | LTV = ARPA × gross margin / churn |
| Scenarios | Base, downside, upside deltas on tenants, price, churn, cloud cost | Switch cell drives all tabs |

## SALIS AUTO worked example (indicative plan figures)

### Revenue build
| Tier | Y1 mix | Y2 mix | Y3 mix |
|---|---|---|---|
| Starter (SAR 299) | 35% | 25% | 20% |
| Growth (SAR 599) | 50% | 50% | 45% |
| Pro (SAR 1,199) | 13% | 20% | 25% |
| Chain | 2% | 4% | 8% |
| Enterprise | 0% | 1% | 2% |

| Year | Tenants | Blended MRR per tenant | ARR (SAR) |
|---|---|---|---|
| Y1 | 75 | about 600 | about 540K |
| Y2 | 400 | about 750 | about 3.6M |
| Y3 | 1,260 | about 1,000 | about 15M |

Discrepancy note: the tier names above are from the financial plan. The current price card uses Basic / Standard / Premium plus Enterprise; the product fact sheet states revenue of USD 1.1M (Y1) to USD 4.5M (Y3) with a 70/20/10 subscription/transaction/advertising mix in Y1 moving to 60/30/10 by Y3. Keep both framings in the assumptions tab and label which one an external document quotes.

### Cost of revenue
| Line | Y1 | Y2 | Y3 |
|---|---|---|---|
| Cloud and hosting | about SAR 180K | about SAR 600K | about SAR 1.5M |
| Third-party (SMS, email, payments) | about SAR 60K | about SAR 250K | about SAR 800K |
| Customer success and support | about SAR 200K | about SAR 800K | about SAR 2.5M |
| ZATCA portal and certificate fees | about SAR 30K | about SAR 90K | about SAR 250K |
| Total COGS | about SAR 470K | about SAR 1.74M | about SAR 5.05M |
| Gross margin | about 13% | about 52% | about 66% |

Y1 margin is intentionally low because pilots are under-priced; the Y3 target is 75%.

### Operating expenses
| Bucket | Y1 | Y2 | Y3 |
|---|---|---|---|
| Engineering and product | SAR 2.4M | SAR 4.5M | SAR 7.5M |
| Sales | SAR 0.6M | SAR 1.8M | SAR 3.5M |
| Marketing | SAR 0.8M | SAR 1.5M | SAR 2.4M |
| G&A | SAR 0.7M | SAR 1.2M | SAR 1.9M |
| Total OpEx | SAR 4.5M | SAR 9.0M | SAR 15.3M |

### P&L summary
| Line | Y1 | Y2 | Y3 |
|---|---|---|---|
| Revenue | 0.54M | 3.6M | 15.0M |
| COGS | 0.47M | 1.74M | 5.05M |
| Gross profit | 0.07M | 1.86M | 9.95M |
| OpEx | 4.5M | 9.0M | 15.3M |
| EBITDA | (4.43M) | (7.14M) | (5.35M) |

EBITDA-positive target: mid Y4, assuming Y4 ARR above SAR 30M. The fact sheet's break-even of 18 to 24 months applies to the all-streams revenue framing; note which definition of break-even is being quoted.

### Cash plan
Pre-seed SAR 1.5 to 2.0M for M0 to M6; seed SAR 12 to 18M closed by M9 to M12 for about 24 months of runway; Series A SAR 60 to 90M by M27 to M30; 12-month cash buffer maintained after seed.

### Unit economics targets
| Metric | Y1 | Y2 | Y3 |
|---|---|---|---|
| CAC (blended) | under SAR 1,500 | under SAR 2,500 | under SAR 3,500 |
| LTV (blended) | over SAR 9,000 | over SAR 18,000 | over SAR 35,000 |
| LTV / CAC | over 6 | over 7 | over 10 |
| Payback (months) | under 9 | under 10 | under 12 |
| Gross revenue retention | over 90% | over 92% | over 94% |
| Net revenue retention | over 100% | over 110% | over 115% |

### Per-customer ROI reference (sales model)
Mid-size garage, 5 bays, 10 technicians, 200 jobs a month: cost SAR 3,000 a month (SAR 2,500 subscription plus training and IT), benefit SAR 20,200 a month, net SAR 17,200 a month, payback under one month, 708% annual ROI, 2,288% over three years.

## Governance
- Public pricing reviewed annually; contract discounts above 10% need Founder sign-off, above 20% need Founder plus Board acknowledgement.
- Sales and marketing investment permitted while LTV/CAC stays above 4.
- Hire at most one role ahead of immediate need.
- Cash held in interest-bearing accounts at Saudi-licensed banks; no speculative FX positions.

## Open items
- Confirm which tier price list the live model uses `[to confirm]`.
- Add the downside and upside case deltas from the scenario planning library `[to confirm]`.
