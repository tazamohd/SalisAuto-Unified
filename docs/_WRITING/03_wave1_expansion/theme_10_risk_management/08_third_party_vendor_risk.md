# Third-Party Vendor Risk Deep Dive

**Document type:** Risk category deep dive — Third-Party / Vendor
**Audience:** Board, Audit Committee, CEO/Founder, Procurement Lead (founder, acting), CTO, External legal counsel, Insurance underwriters
**Status:** v1.0 — May 2026
**Owner:** Founder (acting Procurement Lead) → Procurement function established 2027
**Review cadence:** Monthly vendor SLA review, quarterly tier review, annual vendor risk audit

---

## Executive Summary

Third-party / vendor risk for SalisAuto is the risk arising from reliance on external service providers — and at present SalisAuto carries acute concentration in Tier-1 vendors (OpenAI, AWS, Stripe, Twilio) without all having warm backups, plus growing dependency surface as the company adds integrations. This document establishes a four-tier vendor classification, maps the 19 active vendors against the tier framework, defines business-continuity plans per Tier-1 and Tier-2 vendor, codifies contractual protections (DPA, SLA, audit rights, change-of-control), prescribes ongoing SLA monitoring, and lays out warm-backup vendor relationships. The Vendor Risk Index — a composite metric across SLA performance, concentration exposure, contract recency, and substitutability — currently sits at 71/100, with the largest deduction from AWS substitutability (single region, no current multi-region failover). The headline vendor risk is TPV-001 (OpenAI sustained outage > 4 hours during business day) at residual L=2, I=4, R=8 — held to acceptable by warm Anthropic backup. The vendor-risk roadmap targets: full Tier-1 warm-backup coverage by Q4 2026, formal vendor risk assessment for all Tier-1 and Tier-2 by Q1 2027, multi-region AWS failover by Q1 2027, contract-renewal-with-improvement programme for top 5 contracts by Q3 2026, and procurement function with dedicated owner by Q2 2027.

---

## Table of Contents

1. Vendor Risk Framework
2. Vendor Tier Classification
3. Vendor Risk Register
4. Per-Vendor Business Continuity Plans
5. SLA Monitoring
6. Contractual Protections
7. Warm-Backup Vendor Programme
8. Vendor Onboarding & Assessment
9. Vendor Risk Index
10. Concentration Risk Management
11. Use Cases
12. Related Topics
13. Sources & References
14. Audiences

---

## 1. Vendor Risk Framework

Third-party risk management (TPRM) is the discipline of identifying, assessing, and managing risks introduced by external vendors. SalisAuto's TPRM framework follows the NIST SP 800-161 supply chain risk management approach adapted to a SaaS context, with five lifecycle stages:

```
Selection → Onboarding → Operation → Renewal → Termination
   ↑                                              ↓
   └─────── Continuous monitoring ────────────────┘
```

Each stage has prescribed controls, documentation, and decision criteria.

### 1.1 Stage-appropriate scale

At 8 headcount and ~19 active vendors, SalisAuto does not need full enterprise TPRM tooling (e.g., OneTrust, Whistic). Current implementation uses:
- Notion database as vendor register
- Manual quarterly tier reviews
- Standard vendor assessment template (security questionnaire-lite)
- Contract repository in shared drive with metadata
- Founder + external counsel for contract review

Tooling investment threshold: 50+ vendors or 25+ Tier-1/Tier-2 vendors triggers TPRM platform adoption.

---

## 2. Vendor Tier Classification

(Tier definitions established in Theme 10 #03 Operational Risk, Section 4.1; here detailed per vendor.)

### 2.1 Complete vendor inventory by tier

| Tier | Vendor | Service | Annual spend (SAR) | Warm backup? | Contract term |
|---|---|---|---:|---|---|
| 1 | OpenAI | LLM API | 1,050,000 | Anthropic (active) | Annual auto-renew |
| 1 | AWS | Cloud infrastructure | 675,000 | None (planned) | EDP 3-year |
| 1 | Stripe | International payments | 131,250 | HyperPay (active) | Standard ToS |
| 1 | Twilio | SMS / WhatsApp | 225,000 | Unifonic (active) | 12-mo, auto-renew |
| 2 | GitHub | Source control, CI/CD | 18,000 | GitLab (cold) | Annual |
| 2 | Datadog | Observability | 65,000 | CloudWatch (built-in) | Annual |
| 2 | Sentry | Error tracking | 9,000 | Datadog (overlap) | Annual |
| 2 | Cloudflare | DNS, CDN, WAF | 12,000 | Route 53 (planned) | Annual |
| 2 | Auth0 / Cognito | Identity | 22,000 | Own implementation possible | Annual |
| 2 | HyperPay | Mada payments | 95,000 | Stripe (primary fallback) | Annual |
| 2 | Unifonic | KSA SMS | 35,000 | Twilio (primary fallback) | Annual |
| 3 | Notion | Knowledge base | 8,000 | Confluence / Coda | Monthly |
| 3 | Linear | Issue tracking | 6,000 | Jira / GitHub | Monthly |
| 3 | Figma | Design | 7,000 | Sketch / Penpot | Monthly |
| 3 | Intercom | Customer support | 28,000 | Zendesk / Crisp | Annual |
| 3 | Mixpanel | Product analytics | 11,000 | Amplitude / PostHog | Annual |
| 3 | Slack | Team comms | 9,000 | Teams / Discord | Annual |
| 3 | Google Workspace | Email, docs | 14,000 | Microsoft 365 | Annual |
| 4 | Calendly | Scheduling | 1,000 | Many | Monthly |

**Tier-1 spend:** SAR 2,081,250 / year (38% of total opex)
**Tier-1+2 spend:** SAR 2,463,250 / year
**Tier-1 vendor count:** 4 (over-concentration: see Section 10)

---

## 3. Vendor Risk Register

| Risk ID | Title | L | I | R | Status |
|---|---|---|---|---|---|
| TPV-001 | OpenAI sustained outage > 4 hours business day | 3 | 4 | 12 | Mitigating (Anthropic) |
| TPV-002 | AWS me-south-1 region outage > 2 hours | 2 | 5 | 10 | Mitigating (multi-region Q1 2027) |
| TPV-003 | Stripe account suspension | 1 | 5 | 5 | Mitigating (HyperPay) |
| TPV-004 | Twilio Saudi delivery degradation | 3 | 3 | 9 | Mitigating (Unifonic) |
| TPV-005 | Vendor data breach affecting SalisAuto customer data | 2 | 4 | 8 | Mitigating (DPAs in place) |
| TPV-006 | Vendor pricing increase > 50% at renewal | 2 | 3 | 6 | Mitigating (contract terms) |
| TPV-007 | Vendor sale / change of control disrupting service | 2 | 3 | 6 | Open (contract clauses in renewals) |
| TPV-008 | Vendor SLA breach without compensation | 3 | 2 | 6 | Mitigating (SLA tracking) |
| TPV-009 | Vendor compliance status lapses (PDPL, NCA) | 2 | 4 | 8 | Mitigating (annual review) |
| TPV-010 | Vendor abruptly deprecates feature SalisAuto depends on | 3 | 3 | 9 | Mitigating (deprecation watch) |

---

## 4. Per-Vendor Business Continuity Plans

### 4.1 BCP — OpenAI

**Service:** Foundation model API for AI features.
**Failure scenarios:** (a) global outage, (b) Saudi-region degradation, (c) account suspension for policy violation, (d) sudden pricing increase, (e) data sovereignty escalation forcing exit, (f) sanctions affecting US-vendor Saudi operations.

**Warm backup:** Anthropic Claude integration tested monthly. Failover triggered by:
- OpenAI status page reports incident affecting > 30 min
- SalisAuto internal monitoring detects > 50% error rate for 5 min
- Manual trigger by on-call

**Failover procedure:**
1. Engineering toggles feature flag `AI_PROVIDER=anthropic` (< 1 min)
2. CloudWatch alarm confirms switchover (within 5 min)
3. Customer-success notified to track quality
4. Status page updated to inform customers of degraded service mode (some features may have minor quality differences)
5. Post-incident review when OpenAI restored

**Customer impact during failover:** ~70% feature parity, mostly transparent. Higher-quality use cases (complex multi-turn reasoning) experience modest degradation. CS notified to assist customers with critical workflows.

**Cold backup:** Azure OpenAI (same models, different commercial relationship). Failover takes 1–2 weeks.

### 4.2 BCP — AWS

**Service:** All infrastructure (compute, database, storage, networking, identity).
**Failure scenarios:** (a) me-south-1 region outage, (b) service-specific outage (e.g., RDS, DynamoDB), (c) account suspension, (d) pricing increase.

**Warm backup:** None currently. Planned multi-region failover to eu-west-1 by Q1 2027.

**Interim mitigation:**
- All data backed up to S3 in eu-west-1 nightly
- Infrastructure-as-code allows region-rebuild in ~6 hours
- Status page acknowledges single-region dependency
- Customer SLA reflects this dependency

**Failover procedure (post-Q1 2027):**
1. Route 53 health check detects region failure
2. Automatic failover to eu-west-1 hot standby (Aurora Global Database, S3 cross-region)
3. Customer impact: < 5 min downtime, automatic recovery
4. Engineering investigates root cause + manual fallback if automation fails

### 4.3 BCP — Stripe

**Service:** International card payments.
**Failure scenarios:** (a) outage, (b) account suspension (compliance, fraud-rate threshold), (c) policy change banning use case, (d) sudden pricing increase.

**Warm backup:** HyperPay (Mada + Visa/Mastercard for KSA market).

**Failover procedure:**
1. Frontend payment selector defaults to HyperPay
2. Customers with saved Stripe payment methods see "use alternative payment" prompt
3. Engineering monitors success rate; if > 24h outage, all flows route to HyperPay
4. Customer comms via in-app + email

**Customer impact during failover:** ~30% of payments affected (international Visa/Mastercard via Stripe; Mada continues via HyperPay primary). Some friction for international cards.

### 4.4 BCP — Twilio

**Service:** SMS, WhatsApp Business notifications.
**Failure scenarios:** (a) outage, (b) Saudi delivery degradation, (c) WhatsApp policy change, (d) pricing increase.

**Warm backup:** Unifonic (KSA-native SMS).

**Failover procedure:**
1. Monitoring detects > 30% delivery degradation
2. Provider-abstraction layer switches default to Unifonic via flag
3. WhatsApp specifically degrades to SMS during WhatsApp-specific issues
4. CS team notified to assist customers expecting WhatsApp who receive SMS

**Customer impact during failover:** Minimal. Unifonic Saudi delivery typically equal or better than Twilio.

---

## 5. SLA Monitoring

### 5.1 Tier-1 vendor SLAs

| Vendor | Vendor-stated SLA | SalisAuto measured (rolling 12 mo) | Variance |
|---|---|---|---|
| OpenAI | 99.9% monthly | 99.92% | +0.02% |
| AWS (compute) | 99.99% multi-AZ | 99.97% | -0.02% |
| AWS (S3) | 99.9% standard | 99.99% | +0.09% |
| Stripe | 99.999% | 99.97% | -0.03% (within tolerance) |
| Twilio | 99.95% | 99.91% | -0.04% (one major incident) |

### 5.2 SLA breach response

1. Independent measurement of breach (own monitoring)
2. Calculation of breach window and customer impact
3. SLA credit claim filed within statutory window per contract
4. If breach significantly impacts customers, SalisAuto absorbs and credits to customers
5. Pattern recognised across multiple breaches triggers vendor escalation

### 5.3 SLA tracking dashboard

Monthly dashboard maintained showing:
- SLA met / breached per vendor
- Customer-impact from any vendor incidents
- Total SLA credits claimed YTD vs claimable
- Renewal-leverage notes for upcoming renewals

---

## 6. Contractual Protections

### 6.1 Standard contract requirements

SalisAuto requires the following provisions in every Tier-1 and Tier-2 contract:

| Provision | Why | Tier-1 | Tier-2 |
|---|---|---|---|
| Data Processing Agreement (DPA) | PDPL compliance | Required | Required if PII |
| SLA with credits | Operational reliability | Required | Required |
| Data security obligations | Cyber compliance | Required | Required |
| Subprocessor disclosure | Compliance | Required | Required |
| Data residency commitments | PDPL | Required | If applicable |
| Audit rights | Verification | Required (annual) | Required (on cause) |
| Breach notification (< 24h) | Compliance | Required | Required |
| Data return/deletion at termination | Compliance | Required | Required |
| Change of control notice | Stability | Required (60 days) | Required (30 days) |
| Limitation of liability cap | Risk balance | Negotiated | Negotiated |
| Termination for convenience | Optionality | Negotiated | Standard |
| Pricing protection | Cost stability | Negotiated | Standard |
| IP indemnification | IP safety | Required | Required |
| Governing law (Saudi or familiar) | Enforceability | Negotiated | Negotiated |

### 6.2 Contract review SLAs

- New vendor contract: external counsel review within 5 business days
- Renewal: founder + external counsel review 60 days before renewal date
- Material amendments: external counsel review within 7 days

### 6.3 Standard SalisAuto MSA template

Maintained internally with default favourable positions. Used in vendor-side contracts only when SalisAuto holds negotiation power (rare at this stage with Tier-1 vendors who set their own paper).

---

## 7. Warm-Backup Vendor Programme

### 7.1 Why warm backups matter

A "cold" alternative vendor (one identified but not integrated) takes 6+ weeks to operationalise. A "warm" backup (parallel integration, periodically tested) takes < 24 hours. The risk reduction from warm backup is approximately 80% on outage-impact metrics.

### 7.2 Warm-backup investment per Tier-1

| Vendor | Warm-backup cost | Annual maintenance | Outage-impact reduction |
|---|---|---|---|
| OpenAI → Anthropic | 4 engineer-weeks (one-time) | 1 day / month | ~75% |
| Stripe → HyperPay | 6 engineer-weeks | 2 days / month | ~70% (regional split helps) |
| Twilio → Unifonic | 3 engineer-weeks | 1 day / month | ~85% (Unifonic primary for KSA SMS already) |
| AWS → multi-region | 12 engineer-weeks | 4 days / month | ~90% |

### 7.3 Warm-backup health monitoring

Each warm backup tested at least monthly:
- Anthropic regression suite run weekly
- HyperPay test transactions weekly
- Unifonic delivery tests daily (primary for KSA already)
- AWS multi-region failover drill quarterly (post-Q1 2027)

---

## 8. Vendor Onboarding & Assessment

### 8.1 Tier-based assessment depth

| Tier | Onboarding assessment | Annual reassessment |
|---|---|---|
| 1 | Full questionnaire (~150 questions), DPA review, SOC2 review, security architecture review, references | Annual full reassessment |
| 2 | Standard questionnaire (~60 questions), DPA review, SOC2 review | Annual standard reassessment |
| 3 | Lightweight questionnaire (~20 questions), DPA if PII | Biennial review |
| 4 | None beyond Terms of Service | None |

### 8.2 Standard questionnaire categories

- Company background & financial stability
- Security controls (ISO 27001 / SOC 2)
- Privacy & data handling (PDPL, GDPR)
- Operational reliability (SLA history, incident response)
- Subprocessor disclosure
- Insurance coverage
- Saudi presence / compliance
- Contract terms

### 8.3 Onboarding workflow

```
Identify need → Shortlist (3 vendors) → Send questionnaire → Review responses
   → Reference checks → Architectural review (Tier 1/2) → Contract negotiation
      → Procurement approval (founder) → Onboarding → Quarterly review entry
```

---

## 9. Vendor Risk Index

### 9.1 Composite metric (quarterly)

| Sub-metric | Weight | Q1 2026 | Q2 2026 target |
|---|---:|---:|---:|
| SLA performance vs target | 20% | 92% → 92 score | 95 |
| Tier-1 warm-backup coverage | 25% | 75% → 75 score | 100 |
| Concentration exposure | 20% | 60 score | 70 |
| Contract recency (% < 24 mo old) | 10% | 82% → 82 score | 90 |
| Compliance status (DPA, SOC2 current) | 15% | 95% → 95 score | 95 |
| Vendor reassessment current | 10% | 70% → 70 score | 90 |
| **Composite Vendor Risk Index** | 100% | **71/100** | **84/100** |

### 9.2 Index threshold actions

| Index | Status | Action |
|---|---|---|
| 90–100 | Excellent | Maintain |
| 80–89 | Strong | Maintain + small improvements |
| 70–79 | Adequate | Focus on weakest sub-metric |
| < 70 | Concerning | Audit Committee escalation |

---

## 10. Concentration Risk Management

### 10.1 Current Tier-1 concentration

SalisAuto carries acute Tier-1 vendor concentration:
- OpenAI = 100% of AI capability (Anthropic warm but at quality cost)
- AWS = 100% of infrastructure (no multi-cloud)
- Stripe + HyperPay = effective duopoly in payments
- Twilio + Unifonic = effective duopoly in SMS

Multi-cloud is the largest gap. Multi-cloud is expensive (~3× infrastructure spend, large engineering investment) and is not warranted at current scale. The Tier-1 risk appetite explicitly accepts AWS single-cloud dependency with the mitigation that data and infrastructure-as-code allow eu-west-1 region rebuild in ~6 hours.

### 10.2 Concentration roadmap

| Quarter | Action |
|---|---|
| Q3 2026 | OpenAI quota across multiple OpenAI orgs (mitigates account-suspension risk) |
| Q3 2026 | HyperPay primary for Mada flows (concentration reduction within Tier-1 payments) |
| Q4 2026 | Multi-region AWS active-passive (eu-west-1 standby) |
| Q1 2027 | Multi-region AWS active-active for critical services |
| Q3 2027 | Re-evaluate multi-cloud as company scales |

---

## 11. Use Cases

### Use Case 1 — New vendor selection (analytics platform replacement)
Current Mixpanel renewal due → identify need (cost reduction) → shortlist Amplitude + PostHog → Standard questionnaire to both → Amplitude scores higher on enterprise readiness → contract negotiated → Tier-3 onboarding → migration planned over 6 weeks → Mixpanel terminated at renewal.

### Use Case 2 — Tier-1 SLA breach (real Twilio incident Q1 2026)
4-hour Saudi delivery degradation detected by synthetic monitoring → Unifonic failover within 30 min → customer-impact small (< 200 messages delayed) → SLA credit claim filed with Twilio → root cause from Twilio: regional carrier issue → tracked in vendor incident log → discussed at quarterly Tier-1 review.

### Use Case 3 — OpenAI policy change
OpenAI announces deprecation of GPT-4 (12-month notice) → engineering reviews impact → migration to GPT-4o tested → quality benchmarked → migration deployed → no customer impact.

### Use Case 4 — Quarterly Tier-1 vendor review
Founder + senior engineer review each Tier-1: SLA performance, incident log, pricing trends, alternative landscape → identify Twilio quota growth → renegotiate annual commitment → quarterly action items captured.

### Use Case 5 — Vendor change-of-control event
Hypothetical: Stripe acquired → 60-day notice triggers SalisAuto review → assess: new owner stability, policy continuity, contract preservation, alternative readiness → decision: continue while monitoring; reinforce HyperPay capability; add additional warm backup option (Ayden, Checkout.com).

---

## 12. Related Topics

- `_TOPIC_FULL/12_security_and_hardening.md` — vendor cyber overlap
- `theme_10_risk_management/01_cybersecurity_risk.md` — vendor cyber risk
- `theme_10_risk_management/03_operational_risk.md` — vendor concentration overlap
- `theme_10_risk_management/05_compliance_risk.md` — vendor compliance
- `theme_12_dr_bcp_tabletop/*` — vendor failure exercises

---

## 13. Sources & References

- NIST SP 800-161 — Cybersecurity Supply Chain Risk Management
- Shared Assessments — Standardized Information Gathering (SIG) questionnaire
- Cloud Security Alliance — CAIQ
- Saudi NCA — Third-Party Cybersecurity Controls (component of ECC)
- Saudi PDPL — Subprocessor requirements

---

## 14. Audiences

| Audience | Section emphasis | Action |
|---|---|---|
| Board / Audit Committee | 3 (register), 9 (Index), 10 (concentration) | Approve vendor risk posture |
| Procurement Lead (when hired) | All | Operate the programme |
| Founder (acting Procurement) | All | Operate the programme |
| CTO | 4 (BCP), 7 (warm backups) | Technical implementation |
| External legal counsel | 6 (contractual) | Contract review |
| Tier-1 vendor account managers | 4 (BCP), 5 (SLAs) | Vendor relationship |
| External auditors | 6, 9 | Control testing |
| Insurance underwriters | 4, 9 | Risk profile |
| Customers (enterprise) | 4 (BCP), 6 (contractual) | Procurement assurance |

---

*End of Third-Party Vendor Risk Deep Dive.*
