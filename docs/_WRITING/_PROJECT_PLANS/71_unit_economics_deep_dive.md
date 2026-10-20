# 71 — Unit Economics Deep Dive & Financial Model Narrative

## 1. Purpose

The mathematical spine beneath plan 09. Investors evaluate vertical SaaS by unit economics — CAC, payback, LTV, gross margin, NRR. This document defines how we calculate each metric, the assumptions behind them, and the inflection points we are managing.

## 2. The unit

Our unit is a paying tenant (garage or chain branch). All unit economics are computed per tenant unless otherwise noted.

## 3. Revenue per unit

### 3.1 ARR per tenant by tier (current)
| Tier | Monthly | Annual | Notes |
|---|---|---|---|
| Starter | SAR 299 | SAR 3,588 | Single bay, basic |
| Growth | SAR 599 | SAR 7,188 | 5-15 bay, parts inventory |
| Pro | SAR 1,199 | SAR 14,388 | 16-40 bay, API access |
| Chain | Custom | ~SAR 25,000 avg | Per-branch + HQ premium |
| Enterprise | Custom | ~SAR 60,000 avg | Fleet / multi-region |

### 3.2 Blended ARPU trajectory
| Year | Blended ARR/tenant | Tenant mix shift |
|---|---|---|
| Y1 | SAR 7,200 | Mostly Starter + Growth |
| Y2 | SAR 9,000 | Pro share climbing |
| Y3 | SAR 12,000 | Chains adding |
| Y5 | SAR 18,000 | Financial-services attach |
| Y10 | SAR 30,000+ | Full marketplace + fin-svcs |

### 3.3 Secondary revenue (Y2+)
- Parts marketplace commission: ~3% of facilitated transaction value
- Insurance lead share: ~SAR 50–150 per converted lead
- Payment processing rebate: ~0.05% of processed volume
- Training fees: SAR 99–999 per certification
- Y5+: working-capital + parts-financing fee share

## 4. Cost to acquire (CAC)

### 4.1 Components
- Sales: rep salary + commission + tooling allocated
- Marketing: campaign + content + events + paid + tooling allocated
- Channel: reseller margin + partner referral fees

### 4.2 Channel-level CAC (target Y3)
| Channel | CAC (SAR) | Volume share target |
|---|---|---|
| Owner referral | 250 | 25% |
| Organic search | 800 | 20% |
| Content + nurture | 1,200 | 15% |
| Paid social / search | 2,500 | 10% |
| SDR outbound | 3,500 | 15% |
| Channel reseller | 4,000 | 10% |
| Trusted accountant | 1,500 | 5% |
| **Blended** | **~1,800** | **100%** |

### 4.3 CAC trajectory
- Y1: SAR 1,500 (Founder-led, low volume, high per-deal effort)
- Y2: SAR 2,200 (sales hires, paid acquisition tested)
- Y3: SAR 1,800 (referral + organic compound)
- Y5: SAR 1,200 (brand maturity)

## 5. Payback period

### 5.1 Formula
Payback (months) = CAC / (ARPU × Gross Margin)

### 5.2 Targets
| Year | CAC | ARPU | GM | Payback |
|---|---|---|---|---|
| Y1 | 1,500 | 600/mo | 13% | ~19 months (acceptable while sub-scale) |
| Y2 | 2,200 | 750/mo | 52% | ~5.7 months |
| Y3 | 1,800 | 1,000/mo | 66% | ~2.7 months |
| Y5 | 1,200 | 1,500/mo | 75% | ~1.1 months |

Sub-12-month payback by Y2 — well within best-in-class vertical SaaS.

## 6. Gross margin

### 6.1 Cost stack per tenant per month (Y3 target)
| Line | SAR / tenant / mo |
|---|---|
| Hosting + infra | 8 |
| Third-party (SMS, payments, email) | 4 |
| ZATCA cert + portal | 2 |
| Customer success allocation | 25 |
| Tier-1 support allocation | 12 |
| Data licensing (OEM / VIN) | 3 |
| **Total COGS** | **~54** |
| ARPU (blended) | 1,000 |
| **Gross margin** | **~94.6% per active tenant** |

(Plan 9 shows 66% Y3 — that includes scaling COGS overhead, customer success above the per-tenant allocation, and the ZATCA/regulatory overhead. Per-tenant marginal contribution is much higher.)

### 6.2 Gross margin trajectory
- Y1: 13% (under-priced pilots + heavy CS investment)
- Y2: 52% (volume kicks in)
- Y3: 66% (scaling discipline)
- Y5: 75% (SaaS-best-in-class)

## 7. Lifetime value (LTV)

### 7.1 Formula
LTV = Average revenue per tenant per year × Gross margin × Customer-tenure-in-years

### 7.2 Tenure assumptions
- Median tenure (Y3): 4.5 years (driven by ZATCA-archive switching cost)
- Y5: 6 years
- Y10: 8+ years

### 7.3 LTV trajectory
| Year | ARR/tenant | GM | Tenure (yrs) | LTV |
|---|---|---|---|---|
| Y1 | 7,200 | 13% | 3.0 | ~SAR 2,800 |
| Y2 | 9,000 | 52% | 3.5 | ~SAR 16,400 |
| Y3 | 12,000 | 66% | 4.5 | ~SAR 35,600 |
| Y5 | 18,000 | 75% | 6.0 | ~SAR 81,000 |

### 7.4 LTV / CAC
- Y1: 1.9 (sub-scale, expected)
- Y2: 7.5
- Y3: 19.8
- Y5: 67.5

## 8. Net revenue retention (NRR)

### 8.1 Components
- Renewals (gross retention)
- Tier upgrades
- Branch additions
- Module add-ons (marketplace, insurance)
- Financial-services attach (Y3+)

### 8.2 Targets
- Y1: 100% (small base, no marketplace yet)
- Y2: 110% (Growth → Pro upgrades)
- Y3: 115% (chains + financial services start)
- Y5: 125%+ (financial services + fleet)

NRR > 110% is the threshold for "best-in-class" vertical SaaS expansion math.

## 9. Cohort analysis

### 9.1 What we track
- Sign-up month
- Activation by day 14 / 30
- Retention by month 3 / 6 / 12 / 24
- ARR expansion by month 6 / 12 / 24
- Loss reason distribution

### 9.2 Cohort hypothesis
Each successive cohort retains better than the previous, because (a) product matures, (b) activation playbook improves, (c) brand pre-sells the relationship.

We will validate this within 18 months.

## 10. Sensitivity analysis

The model is sensitive to:
- ARPU (any 10% miss = ~15% LTV miss)
- Tenure (any 1-year miss = ~25% LTV miss)
- CAC (any 25% blowout = payback doubles)
- Gross margin (any 10pt miss = 15% LTV miss)

We monitor each weekly.

## 11. Cash sensitivity

Cash flow lags ARR because we collect annually for many tenants. Cash forecast (plan 9 + 32) accounts for:
- Monthly billing for Starter; annual for Growth+
- Payment processing settlement timing
- Renewal seasonality
- Annual prepay discount uptake

## 12. Pricing power

We believe pricing power is real and grows with:
- ZATCA Phase-3 enforcement
- Multi-branch consolidation (we save customer time)
- Financial-services attach (we are now a working-capital lender too)
- Brand pull (customers wait for us)

Pricing changes will be tested per plan 66 (experimentation framework).

## 13. Capital efficiency

### 13.1 Burn multiple (net new ARR vs net cash burn)
- Y1: ~0.4× ARR per burn-SAR (acceptable for vertical SaaS)
- Y2: ~0.8× (improving)
- Y3: ~1.3× (strong)
- Y5: ~2.0× (institutional benchmark)

### 13.2 Rule of 40
Growth rate + EBITDA margin >= 40
- Y3: growth ~300% + EBITDA ~-35% = 265 (growth dominant)
- Y5: growth ~80% + EBITDA ~5% = 85
- Y7: growth ~40% + EBITDA ~15% = 55

## 14. The math behind the moat

Capital allocated to moat investments (plan 70) is paid back via ARR-with-low-churn. Each SAR of brand spend that compounds into 3 referrals at 15% MQL→close at SAR 9,000 ARR returns SAR 4,050 of ARR per SAR spent — assuming the brand investment is decay-discounted at 50%. The math allows aggressive brand investment that pure performance marketers cannot match.

## 15. Investor narrative around unit economics

When asked "why is this a fund-returner?" the unit-economics narrative answers:

- Vertical SaaS with regulatory tailwind
- LTV/CAC > 7 by Y2, > 20 by Y3
- Payback < 6 months by Y2, < 3 by Y3
- NRR > 110% by Y2, > 115% by Y3
- Rule of 40 hit by Y4
- Optional financial-services layer adds 20-30 percentage points of revenue-per-tenant by Y5

These numbers, defended by the moat composition, are what makes the company fund-returner-shaped.
