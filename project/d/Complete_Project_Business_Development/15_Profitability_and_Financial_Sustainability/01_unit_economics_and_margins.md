# Unit Economics and Margins

| | |
|---|---|
| **Audience** | Founder, finance, board, investors |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_path_to_profitability.md`, `03_treasury_and_cost_control.md`, `../../03_Business_and_Financials/02_financial_plan_and_projections.md` |

## Summary

The economics of one customer, and what happens to margin as the base grows. The headline is that the customer's return is extraordinary while the platform's own margin depends on holding subscription gross margin above 70 percent while cloud cost per tenant falls with scale.

## The two sets of economics

Two different questions get confused in most conversations, so they are separated here.

**The customer's economics** answer "should a garage buy this". They are exceptional: about SAR 17,200 net benefit a month against SAR 3,000 of cost, with payback inside the first month.

**The platform's economics** answer "is this a good business". They are ordinary software economics: subscription gross margin above 70 percent, a services layer that is lower margin, and transaction revenue that scales without proportional cost.

## The customer's return

Reference garage: five bays, ten technicians, about 200 jobs a month.

| Cost | SAR per month |
|---|---|
| Subscription | 2,500 |
| Amortised training | 200 |
| Internal IT overhead | 300 |
| **Total** | **3,000** |

| Benefit | SAR per month | Source of the gain |
|---|---|---|
| Labour efficiency | 8,000 | 20 percent gain from scheduling, assignment, and removing paper |
| No-show reduction | 4,200 | 60 percent reduction from automated reminders |
| Parts upsell | 3,500 | 20 percent attachment lift from recommendation and estimate quality |
| Software consolidation | 1,800 | Retired point subscriptions |
| VAT compliance | 1,200 | Avoided rework and penalty exposure |
| Inventory optimisation | 1,500 | Fewer stockouts, less idle capital |
| **Total** | **20,200** | |

Net SAR 17,200 a month. Annually, SAR 30,000 of cost against SAR 242,400 of benefit gives SAR 212,400 net, about 708 percent. Over three years the model reaches roughly 2,288 percent.

The commercial consequence is that price is not the objection. The objections are switching effort and trust, which is why implementation speed and reference customers matter more than discounting.

## The platform's margins

| Stream | Margin characteristic |
|---|---|
| Subscription | Target above 70 percent gross. Cost is cloud, support, and the share of engineering attributable to running rather than building |
| Transaction | High incremental margin once the marketplace exists; the cost is payment processing and the network operations |
| Advertising | High margin, small and steady at 10 percent of the mix |
| Setup and services | Lower margin by nature. Priced to cover cost rather than to profit, because slow implementation delays the subscription that follows |

The mix moves from 70/20/10 in year one to 60/30/10 in year three. Because transaction revenue carries high incremental margin, blended margin should improve as the mix shifts, provided cloud cost per tenant falls.

## What drives margin up

| Lever | Mechanism |
|---|---|
| Cloud cost per tenant | Multi-tenancy means marginal tenants are cheap; the risk is over-provisioning headroom |
| Support cost per tenant | Falls with better onboarding, self-serve help, and internal champions at the customer |
| Implementation duration | 4 to 6 weeks for a mid-size garage. Longer implementations consume services margin and delay revenue |
| Retention | At 90 percent annual retention, acquisition cost amortises over a long life; every point below that hurts twice |
| Expansion | Additional sites and tier upgrades carry almost no acquisition cost |

## What drives margin down

- Discounting the entry tier to win volume, which compresses the base the whole model rests on.
- Bespoke work sold as configuration, which is services revenue at engineering cost.
- Support load from compressed training, which appears as a rising ticket count in week three of a deployment.
- Cloud headroom provisioned at 30 percent and never revisited as usage patterns settle.

## The sensitivities that matter

| Variable | Effect |
|---|---|
| Retention below 90 percent | Compounds through year three and undermines the mix shift, which assumes a growing transacting base |
| Transaction attach rate | The 20 to 30 percent share depends on marketplace adoption; supplier partnerships are the lever |
| Average subscription price realisation | Directly sets the base against which everything else is measured |
| Cost to serve per tenant | The one line most within our own control |

## Open items

- Customer acquisition cost by channel is not established in the source material and should be measured from the first full quarter. `[to confirm]`
- Confirm actual subscription gross margin against the 70 percent target once a full year of hosting cost is available. `[to confirm]`
- Presentation currency is mixed in the source plans: revenue in US dollars, customer economics in Saudi Riyal. Standardise before external use.
