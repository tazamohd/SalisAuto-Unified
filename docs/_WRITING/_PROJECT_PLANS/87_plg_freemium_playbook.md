# 87 — PLG / Freemium Playbook

## 1. Premise

We default to paid pilots (plan 07). This plan documents the conditions under which we would enable a PLG / freemium motion, how it would work, and the risks we would need to control. Optionality, not commitment.

## 2. Why this isn't our day-one motion

- Saudi garage market values relationship + trust > self-serve UX
- ZATCA compliance is non-trivial to onboard alone
- Owner-pricing is already accessible (SAR 299 Starter)
- Paid pilots convert 5x better than free trials in our segment

## 3. Conditions under which PLG/freemium becomes interesting

- After 1,000+ paying tenants (Y3) — economies of scale support free-tier costs
- Adjacent verticals (tire shops, body shops) where SMB-tier dominance is needed
- Geographic markets without trusted local distributors
- When parts-marketplace or insurance volume creates secondary monetization

## 4. PLG product tiers (if/when we enable)

### 4.1 Free Tier
- 1 user
- 1 bay
- 25 ZATCA invoices/month
- 5 customers
- 30 days of history
- SalisAuto branding on customer-facing surfaces
- No multi-branch
- No API
- No customer portal customization

### 4.2 Bridge to Starter
- Hit any limit → upgrade prompt
- Annual lock-in offer with 1-month free
- Migration is in-place (no re-onboarding)

## 5. Onboarding flow (self-serve)

- Sign-up: email + Saudi mobile + WhatsApp opt-in
- Tenant provisioning < 60 seconds
- Guided setup wizard (Arabic-first, 5 steps)
- Sample data optional ("see how it works first")
- First invoice tutorial
- Welcome WhatsApp from CS within 1 hour (still humans, even on free)

## 6. Activation funnel

- Sign-up
- First job card
- First invoice (ZATCA-cleared)
- First customer-portal view
- First user-2 invitation
- First branch-2 attempt (gated → upgrade)

## 7. Conversion mechanics

- Soft prompts at limits ("you're approaching 25 invoices — upgrade to keep going")
- Hard wall at limit
- Concierge call offered at high-engagement signals
- Annual prepay incentive for upgrades
- Trusted-Accountant referral discount

## 8. Free-tier abuse mitigations

- Phone-verified Saudi mobile required
- ZATCA cert validation (no anonymous tenants)
- Volume-based throttling
- VPN / proxy detection
- Suspicious-pattern audit (multi-account from same IP, etc.)
- Tier-down on misuse

## 9. Economics

- Cost-of-revenue per free tenant: ~SAR 5/month at scale
- Conversion target: 8–15% to paid within 90 days
- Free-tier LTV (from indirect monetization later): tracked separately
- Free-tier free-tier-of-free: net-positive only with conversion + secondary revenue

## 10. Vertical-specific PLG sub-playbooks

### 10.1 Tire shops (Y6+ vertical)
- Tighter free tier
- Tire-data integrations as upsell

### 10.2 Body shops (Y6+ vertical)
- Insurance-claim limits drive conversion
- Photo-storage limits drive upgrade

## 11. Communications

- "Free" prominently visible only post-launch decision
- Honest "what's included vs paid" page
- No dark patterns in upgrade prompts
- Sunset notice never abrupt

## 12. Customer-success model for free

- Tier-1 support only (response < 24 h)
- KB self-serve heavily
- Community forum (volunteer + paid customer help)
- Weekly office hour (joinable by anyone)

## 13. Risks

- Cannibalize Starter conversion (paid pilots → free downgrade)
- Brand quality dilution if free tenants ship sloppy invoices
- Support load explodes
- ZATCA failures from poorly-set-up free tenants
- Reseller / accountant channel resistance (they prefer paid customers)

## 14. Decision criteria to launch

We launch PLG/freemium only when ALL are true:
- ARR > SAR 12M (Y3 milestone)
- Channel saturation hit
- Free-tier infra cost < SAR 5/tenant/month at planned scale
- Reseller channel preserved (margin floor on paid tiers)
- Brand quality enforceable via templated UX

## 15. Anti-patterns

- Launching free to "grow" without a conversion thesis
- Letting free tenants ship low-quality invoices on our infrastructure
- Free-trial fatigue (we offer free, then ask for cc, then ask for cc)
- Confusing "free" with "self-serve" — paid customers can self-serve too

## 16. Success criteria (post-launch)

- 8–15% conversion within 90 days
- Free-tenant NPS >= 30
- Paid-tier NRR unchanged or improved
- Channel-partner satisfaction maintained
- Support load < 2x increase per 100 free tenants

## 17. Annual review

Each year while PLG runs:
- Cost-to-serve
- Conversion economics
- Cannibalization analysis
- Reseller / channel impact
- Brand quality audit
- Decision: continue / tighten / sunset

## 18. KPIs

| KPI | Target if enabled |
|---|---|
| Free signup velocity | >= 200/mo |
| Free → paid conversion (90 day) | >= 10% |
| Free-tenant LTV (with secondary monetization) | > cost-to-serve |
| Brand-quality incidents | < 5/quarter |
| Channel partner satisfaction | unchanged |
| Paid-tier NRR | unchanged or improved |
| Free-tenant churn (delete) | < 30%/year |
