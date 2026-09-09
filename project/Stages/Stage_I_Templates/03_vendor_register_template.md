# Vendor Register Template

| | |
|---|---|
| **Audience** | Operations lead (acting procurement), finance, tech lead, security reviewer, board risk committee |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_sop_template.md`, `../Stage_E_Templates/02_compliance_register_template.md`, `/c/docs/_WRITING/_PROJECT_PLANS/08_operations_plan.md`, `/c/docs/_WRITING/03_wave1_expansion/theme_10_risk_management/08_third_party_vendor_risk.md` |

## Summary
The vendor register lists every external provider the company depends on, classifies each by tier, records spend, contract terms, compliance certificates, and warm backups, and rolls up into a vendor risk index. The operations plan calls for a single vendor master list; the vendor risk deep dive supplies the tiering and backup discipline. The worked example is the SALIS AUTO register as documented in May 2026.

## Purpose and when to use
Create it in Stage I before the first annual vendor review. Update on every new contract, renewal, or incident. Review monthly for SLA performance, quarterly for tier changes, annually for the full vendor risk audit and cost review.

## Fill-in structure

| Field | Meaning |
|---|---|
| Vendor | Name |
| Service | What they provide |
| Tier | 1 critical (outage stops the product), 2 important (degrades operations), 3 supporting (internal tools), 4 minor |
| Annual spend (SAR) | Contracted or run-rate |
| Contract term and end date | |
| Warm backup | Named alternative and whether it is active, cold, or none |
| Certificates | PDPL clauses, DPA, ISO, SOC reports |
| SLA and monitoring | Committed SLA and how it is measured |
| Owner | Named role |
| Last review | Date |

Approval thresholds: procurement over SAR 50K needs Founder sign-off; over SAR 250K needs board notice once a board exists.

## SALIS AUTO worked example (register as of May 2026)

### Tier 1: critical
| Vendor | Service | Annual spend (SAR) | Warm backup | Contract |
|---|---|---|---|---|
| OpenAI | LLM API (GPT-4o / GPT-5 features) | 1,050,000 | Anthropic (active) | Annual auto-renew |
| AWS | Cloud infrastructure | 675,000 | None (multi-region planned) | 3-year EDP |
| Stripe | International payments | 131,250 | HyperPay (active) | Standard terms |
| Twilio | SMS and WhatsApp | 225,000 | Unifonic (active) | 12 months, auto-renew |

Tier 1 spend: SAR 2,081,250 a year, about 38% of total operating spend. Four Tier 1 vendors is flagged as over-concentration.

### Tier 2: important
| Vendor | Service | Annual spend (SAR) | Warm backup |
|---|---|---|---|
| GitHub | Source control, CI/CD | 18,000 | GitLab (cold) |
| Datadog | Observability | 65,000 | CloudWatch (built-in) |
| Sentry | Error tracking | 9,000 | Datadog (overlap) |
| Cloudflare | DNS, CDN, WAF | 12,000 | Route 53 (planned) |
| Auth0 / Cognito | Identity | 22,000 | Own implementation possible |
| HyperPay | Mada payments | 95,000 | Stripe (fallback) |
| Unifonic | KSA SMS | 35,000 | Twilio (fallback) |

### Tier 3 and 4: supporting
Notion, Linear, Figma, Intercom, Mixpanel, Slack, Google Workspace (Tier 3; each has a named alternative); Calendly (Tier 4). Tier 1 plus Tier 2 spend: SAR 2,463,250 a year across 19 active vendors.

Discrepancy note: the operations runbooks brief lists the deployment surface as Replit primary with Docker, Render, Railway, and Neon supported, and the fact sheet lists a Docker Compose production stack. The vendor register above follows the risk deep dive; confirm the live hosting vendor before the next review `[to confirm]`.

### Vendor risk register (headline)
| ID | Risk | Likelihood | Impact | Residual | Control |
|---|---|---|---|---|---|
| TPV-001 | OpenAI sustained outage over 4 hours in a business day | 2 | 4 | 8 (acceptable) | Warm Anthropic backup behind the multi-provider abstraction layer |
| TPV-00x | AWS single-region failure | `[to confirm]` | High | Largest deduction in the index | Multi-region failover targeted Q1 2027 |

Vendor risk index: 71 / 100 (composite of SLA performance, concentration exposure, contract recency, substitutability).

### Contractual protections checklist (Tier 1 and 2)
- Data processing agreement with PDPL clauses.
- SLA with service credits and measurement method.
- Audit rights or third-party assurance report.
- Change-of-control and termination assistance clauses.
- Data export and deletion commitments.

### Roadmap
| Target | Date |
|---|---|
| Full Tier 1 warm-backup coverage | Q4 2026 |
| Contract renewal with improvement for the top 5 contracts | Q3 2026 |
| Formal vendor risk assessment for all Tier 1 and 2 | Q1 2027 |
| Multi-region AWS failover | Q1 2027 |
| Procurement function with dedicated owner | Q2 2027 |

## Review cadence
Monthly SLA review (Operations); quarterly tier review and vendor performance review; annual vendor review in April covering cost, performance, and alternatives; certificates checked at renewal.

## Open items
- Confirm the live hosting and database vendors against the deployment brief `[to confirm]`.
- Record the AWS risk row's likelihood and impact from the risk register `[to confirm]`.
