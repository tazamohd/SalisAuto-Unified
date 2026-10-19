# 85 — Pricing & Packaging Laboratory

## 1. Purpose

The experimentation methodology behind pricing changes. Plan 09 sets pricing strategy; this plan defines how we test, learn, and ship changes without breaking customer trust or destroying retention.

## 2. Principles

1. Honor existing customer pricing (legacy grandfathering).
2. Test on new customers; never A/B existing ones on price.
3. Document every pricing experiment.
4. Bigger changes need more evidence.
5. Pricing isn't a metric — pricing power is.

## 3. Pricing-experiment types

| Type | Risk | Examples |
|---|---|---|
| Tier-list copy | Low | Reorder features, rename tiers |
| Annual prepay incentive | Low | 1 mo free → 2 mo free |
| Discount discipline | Low | Maximum discount % per tier |
| New tier launch | Medium | Add a tier between Growth and Pro |
| List-price increase | High | +10% to Starter |
| Module unbundling | High | Move feature X from Pro to Growth |
| New-customer-only price test | Medium | Higher list for new sign-ups |
| Geographic test | Medium | UAE list 20% above KSA |
| Cohort A/B | Low | New-signups: random A/B during a window |

## 4. Methodology by type

### 4.1 Cohort A/B (low-risk)
- Sign-up window: 30 days
- Random assignment via PostHog feature flag
- Primary metric: conversion + early-month retention
- Sample-size pre-computed for 95% confidence on 5% relative lift
- Stopping rules pre-set
- Post-experiment: legacy honored if losers

### 4.2 Geographic / time-window quasi-experiment
- City-by-city or month-by-month rollout
- Compare matched cohorts (e.g., Riyadh vs Jeddah pre-launch)
- Confounders documented
- Multiple-pricing-runs over time for triangulation

### 4.3 Willingness-to-pay study (Van Westendorp / Gabor-Granger)
- Survey instrument administered to 200+ prospects
- 4-questions (too cheap / cheap / expensive / too expensive)
- Optimal-price range derived
- Validated against actual conversion data

### 4.4 Behavioral signals
- Trial-to-paid drop-off vs price
- Discount-request frequency vs price
- Annual-vs-monthly mix vs incentive
- Multi-branch attach rate vs tier limits

## 5. Honoring existing customers

- Legacy pricing always grandfathered (default)
- Opt-in upgrade with discount where they would benefit
- Communicated as benefit, not as policy
- Sunset legacy plans only after years (not months), with > 12-month notice

## 6. New-tier introduction playbook

- Internal discovery: 6+ customer interviews
- Pre-test: WTP on 100+ prospects
- Soft launch: 30-day cohort A/B
- 90-day learning window
- Public launch only after evidence supports

## 7. Annual pricing review

- Review market positioning vs competitors (per `_COMPETITOR_INTELLIGENCE.md`)
- Review unit-economics implications (plan 71)
- Review customer feedback themes
- Decision: hold / soft tweak / material change
- Communicate to investors via plan 50 update

## 8. Discount governance

Per plan 09 §8 + plan 07 §13:
- < 10% off list: AE authority
- 10–20%: Founder approval
- 20%+: Founder + Finance + Board notice (post-board formation)
- All exceptions logged + audited

## 9. Bundling experiments

- Module-in / module-out tests (e.g., parts marketplace included vs add-on)
- Effect on attach + ARPU monitored
- Multi-year bundle tests (3-year commitment for discount)
- Customer feedback collected per change

## 10. Currency / market tests

- AED tier (plan 41) priced independently
- BHD tier (plan 42) priced independently
- Not direct conversion — market-WTP-adjusted

## 11. Implementation discipline

- Pricing changes ship as feature flags (plan 65)
- Tenant pricing immutable post-signup unless renegotiated
- Audit log of every pricing assignment
- Self-serve upgrade flow for legacy tenants
- Billing system handles multiple price-points cleanly

## 12. Communication

- New customer pricing visible publicly
- Existing customers informed before any change affects them
- Renewal-time conversations honest and clear
- Sales reps trained on positioning every change

## 13. Ethical floors

- No price discrimination on protected categories
- No "anchor and discount" trickery
- No surprise fees post-signup
- No predatory introductory pricing
- No hidden auto-upgrades

## 14. Common mistakes to avoid

- A/B testing existing customers on price
- Sunset legacy pricing without long notice
- Underpricing the value because we're early
- Reducing discount discipline to chase a quarter
- Letting reseller margins eat all upside
- Confusing price-elasticity with willingness-to-pay

## 15. Cadence

- Quarterly: pricing-laboratory review (what experiments shipped, what we learned)
- Annually: full pricing audit per plan 09 §8
- Pre-fundraise: refresh pricing-power story

## 16. Tooling

- PostHog feature flags for A/B
- Billing system that supports multi-tier history
- CRM custom fields for cohort tagging
- Survey tool (Van Westendorp / Gabor-Granger)
- Discount-exception tracker
- Pricing dashboard (cohort-wise ARPU, conversion, retention)

## 17. KPIs

| KPI | Target |
|---|---|
| Pricing experiments per year | 4–8 |
| Experiments that ship vs revert | 50–70% ship rate |
| Legacy-honor breaches | 0 |
| Discount-exception >10% incidence | < 20% of deals |
| Average ARPU lift YoY | > 10% |
| Customer NPS impact from pricing change | within +/- 5 pts |
| Pricing-related churn | < 2% |
