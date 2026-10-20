# Acquired Company Customer Onboarding Journey

## Executive Summary

When SalisAuto acquires a smaller chain or workshop group, the acquired company's customers become SalisAuto customers — often without their consent or much warning. Mishandled, this triggers churn (15-40% in worst-case acquisition integrations), brand damage, and PDPL violations. This document maps the customer-side acquisition onboarding journey: pre-close communications, Day-1 brand and access transition, vehicle history migration, loyalty program merge, pricing reconciliation, and a 12-month retention cohort tracking program. Used in the 2024 acquisition of the Najd Service Group (8 branches, 28,000 active customers), the methodology held churn to 9% (vs prior acquisitions at 22%) and converted 41% of acquired customers to SalisAuto loyalty within 6 months.

## Table of Contents

1. Pre-Close Communications Plan
2. Day-1 Brand Transition
3. Vehicle History and Data Migration
4. Loyalty and Pricing Reconciliation
5. Frontline Staff Briefing
6. 12-Month Retention Cohort
7. Use Cases
8. Related Topics, Sources, Audiences

## 1. Pre-Close Communications Plan

Pre-close communications are constrained — until the deal closes, you cannot legally contact the target's customers. Plan to be ready to publish on Day-1:

| Channel | Timing | Content |
|---------|--------|---------|
| Press release | T+0 (close) | Joint, factual, customer reassurance |
| Customer email | T+1 | "What this means for you" |
| SMS | T+1 | Short notice with link |
| Social posts | T+0 | Coordinated cross-brand |
| Branch posters | T+0 | Window cling kit |
| Website FAQ | T+0 | 20-question FAQ live |

PDPL note: customer data transfers under business asset purchase rules, but ongoing processing requires updated consent or re-justification on legitimate interest. Compliance reviews each communication.

## 2. Day-1 Brand Transition

Decisions to make BEFORE Day-1:

```
Brand transition path:
  Option A: Acquired brand sunset immediately
  Option B: Co-brand for 6-12 months, then sunset
  Option C: Maintain as sub-brand long-term
```

For Najd Service Group, Option B chosen: 9-month co-brand then full transition to SalisAuto. Choice depends on brand equity of acquired company and customer-base loyalty data.

Day-1 store/branch experience:
- Joint signage (Najd + SalisAuto) at entrance and reception
- Familiar staff in familiar uniforms (transition over 90 days)
- Acquired loyalty cards honoured
- Pricing held flat for 60 days minimum
- "Welcome to the family" point-of-sale leaflet

## 3. Vehicle History and Data Migration

```
Source data audit
        |
        v
Data quality clean-up (dedupe, format, validate)
        |
        v
Mapping to SLIS-GMS schema
        |
        v
PDPL classification + legal basis re-confirmation
        |
        v
Sandbox migration + reconciliation
        |
        v
Production cutover with parallel running
        |
        v
Source system archive (retention policy)
```

The vehicle history dataset is the most valuable asset — keep it. The customer master is secondary but PDPL-sensitive. Loyalty data should be granular (transactions, not just points).

Typical timelines:
- Audit + clean-up: 4-6 weeks
- Mapping + sandbox: 4 weeks
- Cutover: 2 weekends
- Parallel run: 4 weeks
- Source archive: 8 weeks

## 4. Loyalty and Pricing Reconciliation

Loyalty:

- Acquired loyalty points converted at 1:1 to SalisAuto if comparable; conversion ratio communicated in advance
- Existing redemption rules honoured for 6 months
- Expiry dates extended by 6 months as goodwill
- Tier mapping: Gold->Gold, Silver->Silver, etc., or one-time tier preservation

Pricing:

- Hold acquired prices for 60 days minimum (build trust)
- Communicate any future pricing change ≥ 30 days ahead
- Surface SalisAuto-only services as "new" offers rather than removing acquired services
- Run service-mix analysis: kill low-margin SKUs only after Day-180 with grace

## 5. Frontline Staff Briefing

Frontline staff at acquired branches are the customer's primary trust anchor. Brief them deeply:

| Topic | Detail |
|-------|--------|
| What customers will be told | Exact talking points |
| What changed for them | Comp, benefits, tools |
| What didn't change | Day-to-day work |
| Where to escalate | Acquisition hotline |
| What NOT to say | Confidential terms, head-count plans |

Staff also receive a brand-transition kit (uniforms, badges, scripts). HR runs Day-1 town hall with Q&A; written FAQ posted internally.

## 6. 12-Month Retention Cohort

```
Cohort tagged in CRM as "Acquired-Najd-2024"
        |
        v
Monthly engagement tracked vs non-acquired control
        |
        v
Targeted communications by cohort behavior
   - Returning regular: thank-you + upgrade offer
   - Lapsing: win-back + service reminder
   - Lost: feedback survey + best-offer recovery
        |
        v
Quarterly board update: retention %, lifetime value, NPS
        |
        v
12-month assimilation review
```

Retention KPI target: ≥ 75% of acquired customers active in 12 months. Lapse < 15% considered success.

## Use Cases

**UC-1 — Najd Service Group Onboarding.** 28,000 customers across 8 branches. 9% churn at 12 months vs 22% prior baseline. 41% converted to SalisAuto loyalty within 6 months. Used as template in Saudi M&A advisory references.

**UC-2 — Loyalty Conversion Surprise.** 12% of acquired Gold-tier customers downgraded after conversion because reissued tier dropped one level. Fixed at Day-90 with retro-upgrade. Lesson: always test the conversion math through customer's eyes.

**UC-3 — PDPL Late Catch.** Initial Day-1 SMS draft included acquired company's prior consent text; legal flagged. Pivoted to bridge consent message with explicit opt-out. No fines; reinforced doc review gate.

## Related Topics

- `theme_16_specific_user_journeys/25_enterprise_renewal_journey.md`
- `theme_07_partner_channel/post_merger_integration.md`
- `theme_11_audit_compliance_playbooks/16_pdpl_evidence_pack.md`

## Sources

- KSA Personal Data Protection Law (PDPL) Articles 9-12
- ICAEW M&A Integration Guidance
- Bain Customer Retention Playbooks
- SLIS-GMS M&A Integration Standard SLIS-GMS-CORP-024

## Audiences

CEO, M&A Integration Lead, CMO, Head of Loyalty, Head of CX, CHRO, General Counsel, IT (data migration), Frontline Branch Managers, Brand.
