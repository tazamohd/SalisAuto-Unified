# Operational Risk Deep Dive

**Document type:** Risk category deep dive — Operational
**Audience:** Board, Audit Committee, COO (founder, acting), Engineering leads, Customer Success lead, External auditors
**Status:** v1.0 — May 2026
**Owner:** Founder (acting COO) → COO appointment scheduled 2028
**Review cadence:** Monthly internal, quarterly Audit Committee, annual board

---

## Executive Summary

Operational risk at SalisAuto is dominated by single-points-of-failure (SPOF) — both technical (single AWS region, single database cluster) and human (key-person dependency on the founder, single domain experts in critical roles). The company further carries acute vendor-concentration exposure: OpenAI is sole-source for AI capability, Stripe is sole-source for payments, Twilio is sole-source for SMS/WhatsApp, and AWS is sole-source for infrastructure — meaning a sustained outage at any one of four vendors would partially or fully disable SalisAuto's product. Integration risk arises from 14 third-party API integrations (dealer-management systems, parts catalogues, payment gateways, communication channels) where contract-level changes can break customer workflows. This document inventories all 23 identified SPOFs, ranks key-person dependencies for the 8-person team, applies vendor-tier classification to 19 third-party services, treats integration risk per integration class, and aligns to business-continuity (BC) dependencies. Critical risk OPS-001 (founder incapacitation > 14 days) carries inherent score 4×5=20 with residual 3×5=15 after mitigations — the highest-scoring operational risk. Mitigation roadmap: hire deputy/heir-apparent for founder by Q1 2027, multi-AZ active-active for Aurora by Q3 2026, warm-backup vendor selection for top-4 dependencies by end-2026, formal BC plan tested quarterly per Theme 12.

---

## Table of Contents

1. Operational Risk Framework
2. Single-Points-of-Failure Inventory
3. Key-Person Dependency Risk
4. Vendor Concentration Risk
5. Integration Risk
6. Business Continuity Dependencies
7. Process Risk
8. Capacity & Performance Risk
9. Bow-Tie Analysis — Top 3 Risks
10. Operational KPIs
11. Use Cases
12. Related Topics
13. Sources & References
14. Audiences

---

## 1. Operational Risk Framework

Operational risk is the risk of loss resulting from inadequate or failed internal processes, people, and systems, or from external events. SalisAuto adopts the Basel Committee operational-risk taxonomy adapted to a SaaS context:

| Basel category | SaaS adaptation | Examples at SalisAuto |
|---|---|---|
| Internal fraud | Treated under financial risk | (see Theme 10 #02) |
| External fraud | Treated under financial risk | (see Theme 10 #02) |
| Employment practices | People-ops risk | Wrongful termination, harassment claim |
| Clients, products & business practices | Product/service liability | AI giving unsafe advice |
| Damage to physical assets | Office, hardware | Fire, theft |
| Business disruption & system failures | Service outages | AWS region outage |
| Execution, delivery & process management | Process & integration risk | Failed deployment, integration breakage |

Operational risk is materially distinct from cybersecurity (which targets information assets) and from strategic risk (which targets business model). The boundary cases — e.g., DDoS attack causing service outage — are double-tagged in the register.

---

## 2. Single-Points-of-Failure Inventory

SalisAuto enumerates 23 known SPOFs across infrastructure, people, vendors, and processes.

### 2.1 Infrastructure SPOFs

| # | SPOF | Component | Inherent risk | Mitigation status |
|---|---|---|---|---|
| 1 | AWS region (me-south-1, Bahrain) | Sole region | 3×5=15 | Multi-region failover planned Q1 2027 |
| 2 | Aurora primary instance | Single writer | 3×4=12 | Multi-AZ deployed; multi-region planned |
| 3 | OpenAI API endpoint | Sole AI provider | 3×4=12 | Anthropic warm backup configured |
| 4 | DNS (Cloudflare) | Sole DNS provider | 2×5=10 | Route 53 secondary planned |
| 5 | CDN (CloudFront) | Sole CDN | 2×4=8 | Acceptable |
| 6 | Stripe payments | Sole gateway | 2×5=10 | Mada (HyperPay) warm backup |
| 7 | Twilio SMS | Sole SMS | 3×3=9 | Unifonic (KSA local) warm backup |
| 8 | Production deployment pipeline | Single GitHub Actions | 2×3=6 | Manual deploy break-glass documented |
| 9 | Production credentials | AWS Secrets Manager | 2×4=8 | Sealed backup in offline vault |
| 10 | Monitoring (Datadog) | Sole APM | 2×3=6 | CloudWatch native fallback |

### 2.2 People SPOFs

| # | SPOF | Role | Risk | Mitigation status |
|---|---|---|---|---|
| 11 | Founder | CEO + CISO + CFO + product visionary | 4×5=20 | Deputy hire planned Q1 2027 |
| 12 | Senior engineer (Bilal hypothetical) | Lead architect | 3×4=12 | Knowledge documentation in progress |
| 13 | Lead sales rep | Top-3 customer relationships | 3×4=12 | Founder co-owns relationships |
| 14 | Customer success lead | All implementation knowledge | 2×3=6 | Runbooks in progress |
| 15 | DevOps engineer | Production access | 3×4=12 | Cross-training in progress |
| 16 | Saudi compliance owner (founder) | All regulatory knowledge | 3×4=12 | External counsel retained |

### 2.3 Vendor SPOFs (treated in Section 4)

(Covered separately — vendor concentration.)

### 2.4 Process SPOFs

| # | SPOF | Process | Risk | Mitigation status |
|---|---|---|---|---|
| 17 | Customer onboarding script | Tribal knowledge | 2×3=6 | Codified in playbook |
| 18 | Production deployment | Founder-approved only | 2×3=6 | Approval delegation to senior eng |
| 19 | Monthly close | External CPA only | 2×3=6 | Documented procedure |
| 20 | Refund authorisation | Founder only | 2×3=6 | Delegation matrix being drafted |
| 21 | Vendor onboarding | Founder only | 2×2=4 | OK at scale |
| 22 | Saudi compliance filings | Founder + CPA | 3×3=9 | Calendar + dual-owner |
| 23 | Incident command | Founder primary IC | 3×4=12 | Deputy IC trained |

---

## 3. Key-Person Dependency Risk

The single largest operational risk is OPS-001: Founder incapacitation.

### 3.1 Founder dependency analysis

The founder currently personally owns or is critical to:
- All board / investor relationships
- All top-5 customer executive relationships
- All vendor contract negotiations
- All Saudi regulatory filings and government affairs
- Product strategy and AI prompt engineering
- Financial oversight and treasury
- Cybersecurity oversight
- Crisis communications
- Hiring of all senior roles

A 14-day founder incapacitation (illness, accident, immigration delay, family emergency) would degrade:
- Sales pipeline progression (high — pipeline reviews suspended)
- Customer-success escalations (high — no escalation path)
- Banking and treasury (medium — pre-authorised limits cover short term)
- Engineering (low — senior engineer can run for 14 days)
- Customer-facing operations (low — service auto-continues)

### 3.2 Key-person risk register

| Person | Role | Bus factor* | Mitigation priority |
|---|---|---:|---|
| Founder | CEO + many hats | 1 | Critical |
| Senior engineer #1 | Lead architect | 1 | High |
| Senior engineer #2 | Backend specialist | 2 | Medium |
| Lead sales rep | Enterprise sales | 1 | High |
| Customer success lead | All implementations | 1 | High |
| DevOps engineer | Production access | 2 | Medium |
| Saudi compliance owner | Regulatory | 1 (founder) | Critical |
| Marketing lead | Brand voice | 2 | Low |

*Bus factor = number of people whose simultaneous absence breaks the function. 1 = single SPOF.

### 3.3 Mitigation strategy

**Documentation discipline.** Every critical workflow has a runbook in Notion. Quarterly "knowledge transfer" sessions recorded. Founder writes a personal "if I'm not here" memo updated quarterly with: current top-3 customer relationship state, ongoing strategic conversations, immediate operational priorities, contact list for crises.

**Deputy hire (Q1 2027).** First operating hire below founder — title "Head of Operations" or "COO" depending on profile. Owns: customer success, operations, finance liaison, vendor management. Allows founder to focus on product + sales + strategy + capital.

**Engineering succession.** Senior engineer #1 has documented "next-in-line" authority on production access. Cross-trained with senior engineer #2 on critical paths.

**Insurance.** Key-person life insurance on founder, SAR 5M policy, naming the company as beneficiary. Premium ~SAR 18K/year. Provides bridge funding if catastrophic event.

**Board continuity.** Board includes a "shadow CEO" provision — designated board member empowered to act as interim CEO for up to 60 days while board searches for successor.

---

## 4. Vendor Concentration Risk

### 4.1 Vendor tier classification

SalisAuto classifies all 19 third-party services into tiers based on (a) revenue impact if vendor fails, (b) substitutability, (c) data sensitivity exposed to vendor.

| Tier | Definition | Vendors | Review cadence |
|---|---|---|---|
| Tier 1 — Critical | Product unusable without vendor; high switching cost; sensitive data | OpenAI, AWS, Stripe, Twilio | Monthly |
| Tier 2 — Important | Major workflow impact; medium switching cost | GitHub, Datadog, Sentry, Cloudflare, Auth0/Cognito | Quarterly |
| Tier 3 — Standard | Replaceable within days; low switching cost | Notion, Linear, Figma, Intercom, Mixpanel | Annual |
| Tier 4 — Commodity | Trivially replaceable | Calendly, Loom, etc. | None |

### 4.2 Tier-1 vendor risk profile

#### OpenAI
- **Service:** GPT-4 family for AI features
- **Annual spend:** USD 280K
- **Failure modes:** (a) global outage, (b) regional throttling, (c) account suspension, (d) pricing escalation, (e) policy change banning use case
- **Single-point-of-failure?** Yes
- **Warm backup:** Anthropic Claude (parallel integration, ~70% feature parity)
- **Cold backup:** Azure OpenAI (same models, different commercial relationship)
- **Substitution time:** 2 weeks (Anthropic), 6 weeks (Azure OpenAI), 6 months (open-source self-hosted)
- **Mitigations:** Multi-model abstraction layer in code, prompt portability tests, monthly Anthropic regression tests

#### AWS
- **Service:** All infrastructure
- **Annual spend:** USD 180K
- **Failure modes:** (a) region outage, (b) service-specific outage (e.g., DynamoDB), (c) account suspension (compliance error), (d) pricing change
- **Substitution time:** 6 months minimum for full migration
- **Mitigations:** Multi-region failover (planned Q1 2027), no AWS-proprietary services (use of generic Postgres, S3-compatible patterns where feasible), regular billing audits

#### Stripe
- **Service:** International card payments
- **Annual spend:** USD 35K (processing fees on ~USD 1.2M)
- **Failure modes:** (a) outage, (b) compliance suspension (e.g., HIFFA), (c) policy change, (d) chargeback dispute
- **Warm backup:** HyperPay (Mada and Visa/Mastercard in Saudi market)
- **Substitution time:** 1 week (warm), 3 weeks (cold)
- **Mitigations:** Multi-gateway architecture, separate Mada-specific flow via HyperPay primary

#### Twilio
- **Service:** SMS + WhatsApp Business
- **Annual spend:** USD 60K
- **Failure modes:** (a) outage, (b) Saudi delivery degradation, (c) WhatsApp policy change, (d) pricing escalation
- **Warm backup:** Unifonic (Saudi local, lower latency, KSA-domiciled data)
- **Substitution time:** 2 weeks (most of customer base), 2 days (new accounts)
- **Mitigations:** SMS provider abstraction layer, monthly delivery-quality monitoring

### 4.3 Vendor-failure scenarios

#### Scenario A — OpenAI 4-hour global outage
- Impact: AI features unavailable, manual fallback degraded UX, customer complaints elevated
- Cost: ~SAR 12K direct (credits to customers per SLA), brand impact moderate
- Response: status page update within 15 min, Anthropic warm-failover within 2 hours, customer communications within 1 hour

#### Scenario B — Stripe account suspension
- Impact: International payments blocked, KSA Mada via HyperPay continues, ~30% of payment volume affected
- Response: HyperPay primary for all flows within 24 hours, Stripe support escalation, customer notifications

#### Scenario C — AWS me-south-1 (Bahrain) region outage
- Impact: Full platform down
- Response: Until multi-region failover is live (Q1 2027), apologise + wait. After Q1 2027: automatic failover to eu-west-1 (Ireland) within 30 min.

### 4.4 Vendor concentration KPI

Target: no Tier-1 vendor > 40% of any service tier without a warm-backup configured.
Current state: OpenAI 100% with warm backup; AWS 100% without warm backup (planned Q1 2027); Stripe 70% with warm backup; Twilio 95% with warm backup.

---

## 5. Integration Risk

SalisAuto integrates with 14 third-party APIs beyond Tier-1 vendors. Each integration carries risk of: (a) breaking API change, (b) deprecation, (c) authentication change, (d) rate-limit change, (e) data-shape change.

### 5.1 Integration inventory

| Integration | Owner | Criticality | Versioned API? | Change-notification SLA |
|---|---|---|---|---|
| ZATCA e-invoicing | KSA tax | Critical | Yes | 6 months |
| MOI / Absher | KSA gov | Important | Partial | None contractual |
| Vehicle registration (Saudi Trafic) | KSA gov | Important | No | None |
| TecDoc parts catalogue | Industry | Critical | Yes | 90 days |
| NHTSA vehicle data | US gov | Important | Yes | None contractual |
| OpenAI | Vendor | Critical | Yes | 6 months (deprecation) |
| Stripe | Vendor | Critical | Yes | 12 months |
| HyperPay | Vendor | Important | Yes | 90 days |
| Twilio | Vendor | Critical | Yes | 12 months |
| Unifonic | Vendor | Important | Yes | 90 days |
| Salesforce DMS (some customers) | Customer | Important | Yes | Per-contract |
| QuickBooks (customer accounting) | Customer | Standard | Yes | 12 months |
| Google Maps | Vendor | Standard | Yes | 12 months |
| Cloudflare | Vendor | Standard | Yes | 12 months |

### 5.2 Integration risk controls

- **Version pinning** — explicit API version in all integration code
- **Contract testing** — Pact-style consumer-driven contract tests run nightly
- **Deprecation calendar** — every quarter, review vendor deprecation notices and create remediation tickets
- **Graceful degradation** — every integration designed to fail safely (cached last-known-good, user-visible warning, no silent data corruption)
- **Synthetic monitoring** — Datadog synthetic checks against each integration every 5 minutes

### 5.3 Top integration risks

| Risk ID | Title | L×I=R | Mitigation |
|---|---|---|---|
| OPS-INT-001 | ZATCA Phase-2 e-invoicing breaking change | 2×5=10 | Subscribe to ZATCA developer announcements; quarterly compliance review |
| OPS-INT-002 | TecDoc data licensing change | 1×4=4 | Long-term contract negotiated 2024 |
| OPS-INT-003 | OpenAI model deprecation forcing prompt rewrites | 3×3=9 | Prompt regression tests, model-version pinning |
| OPS-INT-004 | Saudi gov API undocumented change | 3×4=12 | Daily synthetic monitoring, MOI contact relationship |

---

## 6. Business Continuity Dependencies

### 6.1 Recovery Time Objective (RTO) and Recovery Point Objective (RPO) per service tier

| Service tier | RTO | RPO | Current capability |
|---|---|---|---|
| Customer-facing platform | 4 hours | 15 minutes | RTO met, RPO met |
| AI features | 2 hours | n/a (stateless) | RTO met (warm Anthropic) |
| Payment processing | 1 hour | 0 | RTO met (HyperPay failover) |
| ZATCA invoicing | 24 hours | 24 hours | RTO met |
| Internal admin | 8 hours | 1 hour | RTO met |
| Marketing site | 24 hours | 24 hours | RTO met |

### 6.2 BC dependency graph

```
                  Customer-facing platform
                          |
              +-----------+-----------+
              |           |           |
            AWS         OpenAI      Stripe
              |           |           |
        +-----+-----+   Anthropic  HyperPay
        |           |   (warm)     (warm)
   Aurora      Cognito
   (multi-AZ)  (regional)
```

BC plans documented per dependency in Theme 12 (DR/BCP tabletop).

---

## 7. Process Risk

### 7.1 Process maturity assessment

SalisAuto uses a CMMI-inspired 5-level scale per operational process:

| Process | Maturity | Notes |
|---|---|---|
| Customer onboarding | L3 — Defined | Playbook + checklist + 14-day cadence |
| Deployment | L3 — Defined | CI/CD + change-approval workflow |
| Incident response | L2 — Managed | Documented but not yet exercised regularly |
| Change management | L2 | Documented for prod changes |
| Vendor onboarding | L2 | Documented but inconsistent |
| Customer offboarding | L1 — Initial | Ad hoc |
| Disaster recovery | L2 | Documented, quarterly tabletop |
| Vulnerability management | L1 | Ad hoc; formal programme Q3 2026 |

### 7.2 Top process risks

| Risk ID | Title | L×I=R | Mitigation |
|---|---|---|---|
| OPS-PRO-001 | Failed deployment introducing customer-visible bug | 3×3=9 | Canary releases, feature flags, rollback drill |
| OPS-PRO-002 | Customer onboarding skipped step → data quality issue | 3×3=9 | Checklist enforcement, post-onboarding QA |
| OPS-PRO-003 | Inadequate offboarding leaving customer data exposed | 2×4=8 | Offboarding runbook Q3 2026 |
| OPS-PRO-004 | Change made without approval in production | 2×3=6 | Branch-protection rules, code-review enforcement |

---

## 8. Capacity & Performance Risk

### 8.1 Capacity headroom

| Resource | Current peak utilisation | Capacity ceiling | Headroom |
|---|---:|---:|---|
| API requests/second | 35 RPS | 150 RPS (Lambda concurrency) | 4.3× |
| Database connections | 42 active | 200 (Aurora) | 4.7× |
| OpenAI rate limit | 280 RPM | 1000 RPM (current tier) | 3.6× |
| Storage (S3) | 1.4 TB | Effectively unlimited | n/a |
| Twilio SMS daily | 8,200 | 50,000 (current tier) | 6.1× |

### 8.2 Forecast capacity

Customer growth at planned 40% YoY → 1.4× resource demand in 12 months. Current headroom comfortably absorbs forecast growth. Capacity review quarterly.

---

## 9. Bow-Tie Analysis — Top 3 Risks

### 9.1 Bow-tie OPS-001 (Founder incapacitation)

```
       THREATS              EVENT                CONSEQUENCES
   Illness > 14 days  ─┐                    ┌─ Customer-success degradation
   Accident          ─┤                    ├─ Pipeline stalls
   Family emergency  ─┼─[Founder absence]──┼─ Vendor relationship loss
   Visa / travel ban ─┤                    ├─ Investor confidence loss
   Burnout           ─┘                    └─ Strategic decisions deferred

   PREVENTIVE CONTROLS                       MITIGATIVE CONTROLS
   - Wellness programme                      - Documented runbooks
   - Sustainable schedule                    - Deputy succession plan
   - Health insurance                        - "If not here" memo (quarterly)
   - Multiple Schengen / GCC visas           - Pre-authorised banking limits
                                             - Board shadow-CEO provision
                                             - Key-person life insurance
```

### 9.2 Bow-tie OPS-002 (Aurora primary failure)

```
   THREATS                EVENT                       CONSEQUENCES
   AZ outage          ─┐                           ┌─ Customer-facing downtime
   DB corruption      ─┤                           ├─ Lost transactions
   Bad migration      ─┼─[Aurora primary down]────┼─ SLA breach
   Resource exhaust   ─┤                           ├─ Reputational impact
   DBA error          ─┘                           └─ Investor questions

   PREVENTIVE CONTROLS                            MITIGATIVE CONTROLS
   - Multi-AZ deployment                          - Auto-failover (< 2 min)
   - Pre-prod migration testing                   - Point-in-time recovery
   - Capacity alerts                              - Read-replica promotion
   - Change-management review                     - Manual restore runbook
```

### 9.3 Bow-tie OPS-003 (OpenAI sustained outage)

```
   THREATS              EVENT                       CONSEQUENCES
   Global outage    ─┐                          ┌─ AI features degraded
   Account suspend  ─┤                          ├─ Customer complaints
   Policy change    ─┼─[OpenAI unavailable]────┼─ SLA credits
   Quota hit        ─┤                          ├─ Brand impact
                                                └─ Engineering distraction
   PREVENTIVE CONTROLS                          MITIGATIVE CONTROLS
   - Multi-tier rate limiting                    - Anthropic warm failover
   - Quota monitoring                            - Cached responses
   - Compliance reviews                          - Manual fallback UX
   - Multiple OpenAI orgs                        - Status communication
```

---

## 10. Operational KPIs

| KPI | Definition | Target | May 2026 |
|---|---|---|---|
| Uptime (customer-facing) | % monthly | ≥ 99.9% | 99.94% |
| MTTR — production incidents | Median hours | < 2h | 1.8h |
| MTBF — P1 incidents | Days | > 30 | 38 |
| Change failure rate | % of changes causing incident | < 5% | 3.2% |
| Deployment frequency | Per week | > 10 | 14 |
| BC tabletop frequency | Per quarter | 1 | 1 |
| Vendor SLA breach count | Per quarter | 0 | 0 |
| Capacity headroom | All resources | > 2× | All > 3× |
| Runbook coverage | % critical processes | 100% | 78% |
| Bus factor — critical roles | Min across roles | ≥ 2 | 1 (founder) |

---

## 11. Use Cases

### Use Case 1 — Quarterly BC tabletop
Facilitator (founder or external advisor) presents a scenario ("OpenAI region outage 6 hours") → team works through response → gaps identified → runbook updates → after-action report to Audit Committee.

### Use Case 2 — Vendor tier reclassification
Annual review finds Datadog usage growing → reclassified from Tier-3 to Tier-2 → quarterly review cadence applied → contractual SLA review triggered.

### Use Case 3 — Founder out for surgery 21 days
"If I'm not here" memo activated → board chair becomes interim decision-maker for >SAR 100K commitments → senior engineer covers production approvals → customer-success lead covers founder-tagged escalations → daily 15-minute video check-ins → no material disruption.

### Use Case 4 — Twilio Saudi delivery degradation
Synthetic monitor flags 30% drop in SMS delivery → Unifonic warm-failover activated within 30 min → customers re-routed → root cause: regional carrier issue at Twilio → switchback when restored → post-incident review.

### Use Case 5 — Failed deployment recovery
Canary release shows 8% error spike → automatic rollback in 4 min → root cause analysed (race condition in webhook handler) → fix deployed → post-incident review identifies pre-prod test gap → test added.

---

## 12. Related Topics

- `_TOPIC_FULL/12_security_and_hardening.md` — security overlap
- `theme_10_risk_management/08_third_party_vendor_risk.md` — vendor deep dive
- `theme_12_dr_bcp_tabletop/*` — BC exercises
- `theme_17_founder_executive/*` — founder succession

---

## 13. Sources & References

- Basel Committee — Operational Risk Sound Practices
- AWS Well-Architected Framework — Reliability Pillar
- Google SRE Handbook
- ITIL v4 — Change & Incident Management
- ISO 22301 — Business Continuity Management

---

## 14. Audiences

| Audience | Section emphasis | Action |
|---|---|---|
| Board / Audit Committee | 3 (key-person), 4 (vendor) | Approve mitigation budgets |
| COO / Founder | All | Operate the programme |
| CTO / Engineering lead | 2 (infra SPOFs), 7 (process) | Implement reliability controls |
| Customer success lead | 5 (integration), 10 (KPIs) | Service quality |
| Vendors (Tier-1) | 4 (vendor tiering) | Strategic relationship management |
| External auditors | All | Test operational controls |

---

*End of Operational Risk Deep Dive.*
