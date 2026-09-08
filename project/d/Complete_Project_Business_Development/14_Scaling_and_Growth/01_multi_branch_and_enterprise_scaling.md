# Multi-Branch and Enterprise Scaling

| | |
|---|---|
| **Audience** | Founder, Head of Sales, Head of Customer Success, enterprise implementation leads, board |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_geographic_expansion.md](02_geographic_expansion.md), [03_platform_scaling_and_capacity.md](03_platform_scaling_and_capacity.md), [../12_Customer_Acquisition_and_Retention/](../12_Customer_Acquisition_and_Retention/), <../../Lettered_Project_Structure/N Scaling and Growth/> |

## Summary

This document describes how SALIS AUTO grows from its first paying garages into a compounding business. It restates the post-launch growth thesis and its five loops, then sets out the separate playbook for multi-branch chains and corporate fleets, whose head offices, finance managers, procurement teams and internal politics make them a different motion from a 15-bay independent. The post-launch plan runs from general availability at month 12 through month 30; the multi-branch playbook aims to activate every branch of a chain within 90 days.

## The growth thesis

Growth after launch is engineered so that it stops depending on the founder. Five loops compound together.

| Loop | What it does | Headline targets |
|---|---|---|
| Retention | Keeps the customers already won; logo and gross-revenue retention drive the arithmetic | Logo retention 90% Year 1, 92% Year 2, 94% Year 3; time to activation under 14 days; zero Sev-1 incidents a month; NPS 40 by Year 2 |
| Expansion | Upgrades the right accounts and adds branches and modules | NRR 100% / 110% / 115% across Years 1 to 3 |
| Referral | Owner-to-owner trust as the cheapest channel | Referral-sourced pipeline 25% by month 18 and 35% by month 24; cost per referral lead under SAR 250 |
| Content and SEO | Arabic ZATCA and operations content owns long-tail inbound | 100 long-form Arabic articles and top-3 ranking for 25 Arabic queries by month 24; 5,000 newsletter subscribers at 35%+ open rate |
| Channel | Trusted accountants and resellers extend reach without inflating sales and marketing cost | 50 certified accountants and 15 active resellers by month 24; reseller margin 15 to 20% |

Retention levers are operational: 30, 60 and 90-day check-ins for every paid customer, health-score-triggered intervention on any yellow or red account, a monthly Arabic product digest, a CSM call to any account silent for 14 days, and self-serve deflection above 30% by Year 2. Expansion signals are concrete: a tenant hitting user, branch or invoice limits, opening a beta feature such as the parts marketplace or insurance routing, adding multi-branch, calling the public API, or attending a certification webinar. Plays are tier upgrade, added branches, module add-ons, annual prepay and multi-year discounts.

Three product loops carry the brand: the customer portal is a brand impression for the next garage owner who sees it; every ZATCA question answered earns trust and feeds a public Q&A library surfaced inside the product; every accountant-friendly export earns "approved by accountants" referrals.

## Why chains and fleets need their own playbook

A 4-branch chain has a head office, a finance manager, sometimes IT, and politics between branches. A 60-vehicle corporate fleet has procurement, service-level agreements and security questionnaires. Both are handled by a dedicated playbook whose goals are to activate every branch within 90 days, avoid the rollout-slip pattern, install a steering committee at the customer that owns the rollout, and hit retention and expansion targets at 6 and 12 months.

## The six-phase rollout

| Phase | Window | Work |
|---|---|---|
| 0 Discovery and contracting | Week 0 | Stakeholder map (executive sponsor, project owner, branch managers, accountant, IT); current-state audit of tools and data quality; written success criteria signed by the sponsor; pilot choice and wave sequence; steering-committee charter; master agreement plus per-branch order forms |
| 1 Pilot branch | Weeks 1 to 3 | Pick a branch with strong management and medium complexity; provision tenant and branch; configure branding, users and roles; migrate customers, vehicles and parts; on-site Arabic training; two-week shadow period with daily on-site customer success; go-live readiness sign-off |
| 2 Wave rollout | Weeks 4 to 10 | One to two branches a week; per branch, two days data prep, one day configuration, one day training and go-live, two days shadow support; a local champion per branch; weekly steering review of wave results |
| 3 Stabilisation | Weeks 11 to 13 | All branches live; daily health monitoring per branch; weekly check-ins with the project owner; issue burn-down; quick wins reported to the sponsor |
| 4 Optimisation and business review | Months 4 to 6 | Quarterly business review; branch-level KPIs; expansion conversations on modules and branches; pricing alignment (annual prepay, multi-branch discount); renewal positioning |
| 5 Steady state | Month 7 onward | Monthly CSM check-in, quarterly QBR with the sponsor, annual strategic review, renewal motion |

## Data migration and integration

Mandatory migration covers customers, vehicles, the parts master and suppliers. Historical job cards and invoices are optional and imported read-only. ZATCA clearance applies to future invoices only; historical archives stay at source. Tooling is CSV and Excel import templates, a connector for Zoho Books and Excel exports, and custom ETL where a customer needs it.

Chain head offices commonly ask for single sign-on over SAML or OIDC, Active Directory groups mapped to platform roles, accounting export to Odoo, Zoho or SAP, file-storage integration, and custom reports. The enterprise variant adds stricter procurement, a security questionnaire answered from a pre-filled library, tender or RFP responses, insurance-integration coordination, SLA specifics and custom pricing per vehicle, per job or per period.

## Change management and governance

- An internal champion at each branch, "day in the life" demos per role, and a WhatsApp or Slack channel for daily questions during rollout.
- Visible support from the owner or executive sponsor is non-negotiable; a branch leaderboard for activation milestones keeps momentum.
- Governance runs through the steering committee, a rollout-specific risk register, an issue log, weekly status to the project owner and monthly status to the sponsor, and change requests decided by the committee.

Failure modes have scripted responses: a resisting branch manager is escalated to the project owner and sponsor; branch IT delay is met with on-site presence and dated commitments; a broken migration triggers the rollback path and a clean-room re-import; inter-branch politics go to the steering committee; sponsor turnover triggers immediate re-engagement of the replacement.

## Targets

| Multi-branch KPI | Target |
|---|---|
| Pilot branch activation | Under 21 days |
| All branches activated (4-branch chain) | Under 90 days |
| Go-live to first ZATCA-cleared invoice | Under 5 days |
| QBR delivered on time | 100% |
| Multi-branch NRR | At least 105% in Year 1 |
| Chain and enterprise logo retention | At least 95% in Year 1 |
| Sponsor continuity | At least 90% in Year 1 |
| Chains willing to be a published reference | At least 50% |

| Consolidated post-launch KPI | Year 1 | Year 2 | Year 3 |
|---|---|---|---|
| Paying tenants | 75 | 400 | 1,260 plus 60 chains |
| ARR (SAR) | 540K | 3.6M | 15M |
| Referral share of pipeline | 15% | 25% | 35% |
| Organic search share of pipeline | 20% | 30% | 40% |
| Channel share of pipeline | 5% | 15% | 25% |
| Cloud unit cost per tenant per month | Under SAR 10 | Under SAR 8 | Under SAR 6 |

The SAR ARR path above comes from the post-launch plan; the fact sheet's USD revenue plan ($1.1M, $2.25M, $4.5M) is the investor-facing figure, and the two are not reconciled in the sources.

## The quarterly growth ritual

Each quarter the leads run a 90-minute session: re-score the top ten growth experiments, kill underperformers inside their kill criteria, add three new experiments, refresh the retention dashboard, re-baseline the NPS deep dive, update the channel scoreboard, and add one new referral mechanic. Packaging evolves on a schedule: public annual-prepay discount at month 15, module add-ons at month 18, reseller-only SKUs at month 21, tier-limit review at month 24, and country-specific pricing at month 27.

## Open items

- The post-launch plan names tiers Starter, Growth, Pro, Chain and Enterprise; the fact sheet uses Basic, Standard and Premium plus Enterprise. Confirm the current public naming `[to confirm]`.
- Reconcile the SAR ARR trajectory with the USD revenue plan on one page.
- Confirm which chains have signed the reference-customer agreement.
