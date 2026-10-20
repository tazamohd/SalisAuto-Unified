# Theme 10 — Risk Management Deep Dives: Overview

**Document type:** Theme overview / Enterprise Risk Management (ERM) charter
**Audience:** Board of Directors, Audit Committee, CEO, CFO, CISO, Chief Risk Officer (CRO designate), External Auditors
**Status:** v1.0 — May 2026
**Owner:** Founder (acting CRO) → CRO appointment scheduled Q4 2026
**Review cadence:** Quarterly (Audit Committee), Annual (full Board)

---

## Executive Summary

SalisAuto / SLIS-GMS operates at the intersection of three high-volatility domains — early-stage SaaS economics, generative-AI dependency, and Saudi regulatory transformation — each of which independently warrants a formal enterprise risk management (ERM) programme. This overview establishes the COSO ERM 2017 framework as the canonical risk taxonomy for the company, layers the Institute of Internal Auditors (IIA) Three-Lines-of-Defense model on top, and codifies a risk-appetite statement against which every operating decision, vendor selection, and product roadmap item is measured. The programme spans eight first-tier risk categories — cybersecurity, financial, operational, reputational, compliance, strategic, AI/model, and third-party — each developed in a dedicated deep-dive document within this theme. Quantification draws from FAIR (cyber), Monte Carlo (financial), and bow-tie analysis (operational). The risk register currently catalogues 87 risks across all categories, of which 11 are rated High or Critical and 6 require board-level attention each quarter. Risk appetite is "moderate" overall with a "low" tolerance for compliance breaches and customer-data exposure, and a "high" tolerance for experimental product features within a sandboxed beta cohort. The CRO function is initially absorbed by the founder with quarterly Audit Committee oversight; a dedicated CRO hire is planned for Q4 2026 once ARR exceeds SAR 8M.

---

## Table of Contents

1. Why ERM Now — Stage Appropriateness
2. COSO ERM 2017 Framework Applied to SalisAuto
3. Three-Lines-of-Defense Model
4. Risk Taxonomy (8 Categories, 87 Registered Risks)
5. Risk-Appetite Statement
6. Risk Quantification Methods
7. Risk Register Structure & Heat Map
8. Governance Cadence & Escalation
9. ERM Maturity Roadmap (2026–2028)
10. Use Cases & Worked Examples
11. Related Topics
12. Sources & References
13. Audiences

---

## 1. Why ERM Now — Stage Appropriateness

A common objection to formal ERM at a pre-Series-A startup is that the overhead of a full COSO programme exceeds the benefit at low headcount. SalisAuto rejects this for three reasons. First, the company already carries enterprise-grade risk exposures despite its size: a single misuse of customer-data via the OpenAI integration could trigger a SDAIA investigation and PDPL fines up to SAR 5M, an existential event. Second, two of the company's expected near-term commercial wins — Saudi government tenders and large dealership group framework agreements — require demonstrable risk management as a procurement prerequisite. Third, the Saudi National Cybersecurity Authority's Essential Cybersecurity Controls (ECC-1:2018) explicitly require a documented risk-management programme for any organisation handling national-critical or sensitive data — a category SalisAuto enters when it serves any Vision-2030-aligned dealer group.

The ERM programme is therefore scaled to stage but not optional. It is operated by the founder with quarterly review by a three-person Audit Committee (founder + external Saudi CPA + external CISO advisor) and reported annually to the Board. As ARR grows past SAR 8M, a full-time Chief Risk Officer is recruited and the programme matures to Level 3 on the COSO maturity scale.

### 1.1 Trigger events that escalate ERM investment

| Trigger | ERM response | Timing |
|---|---|---|
| First SAR 1M enterprise contract | Formal risk register + Audit Committee | Already done (Q2 2026) |
| First Saudi government tender bid | NCA ECC controls fully documented | Q3 2026 |
| ARR > SAR 8M | Full-time CRO hire | Q4 2026 |
| Series A close | Independent risk audit | Within 90 days post-close |
| Cross-border expansion (UAE, Egypt) | Multi-jurisdiction risk overlay | Q1 2027 |
| 50+ headcount | Internal audit function | Q2 2027 |
| Pre-IPO readiness | SOX-equivalent ICFR framework | 2028+ |

---

## 2. COSO ERM 2017 Framework Applied to SalisAuto

COSO's 2017 framework (Enterprise Risk Management — Integrating with Strategy and Performance) organises ERM into five interrelated components subdivided into 20 principles. SalisAuto's adaptation maps each component to a specific accountable owner and a concrete artifact.

### 2.1 Component 1 — Governance & Culture

**Owner:** Board / Audit Committee
**Principles:** Board risk oversight, operating structures, defining desired culture, demonstrating commitment to core values, attracting & developing capable individuals.

**SalisAuto implementation:**
- Audit Committee charter (3 members, quarterly)
- Code of Conduct distributed to every employee at onboarding and re-acknowledged annually
- "Speak-up" anonymous channel (founder-managed mailbox + external whistleblower email)
- Risk-aware culture survey (annual, anonymous, 12 questions)
- Tone-from-the-top — founder publishes a quarterly "lessons learned" memo to all staff

### 2.2 Component 2 — Strategy & Objective-Setting

**Owner:** Founder / CEO
**Principles:** Analyzing business context, defining risk appetite, evaluating alternative strategies, formulating business objectives.

**SalisAuto implementation:**
- Annual strategy off-site produces the strategic plan + 3 alternative scenarios
- Risk-appetite statement (see Section 5) reviewed annually
- Top 5 strategic objectives each carry a "strategic risk owner" who tracks risks-to-objective monthly
- Vision 2030 scenario analysis (bull / base / bear cases for Saudi automotive aftermarket)

### 2.3 Component 3 — Performance

**Owner:** All function heads (Engineering, Sales, Customer Success, Finance)
**Principles:** Identifying risk, assessing severity, prioritizing risks, implementing risk responses, developing portfolio view.

**SalisAuto implementation:**
- Bi-monthly risk identification workshops by function
- FAIR-Lite quantification for top-10 risks (see Section 6)
- Risk heat map refreshed quarterly
- Portfolio view aggregated in Notion + summarised in the Audit Committee deck

### 2.4 Component 4 — Review & Revision

**Owner:** Audit Committee + Founder
**Principles:** Assessing substantial change, reviewing risk and performance, pursuing improvement in ERM.

**SalisAuto implementation:**
- Substantial-change register (e.g., new vendor, new market, new product line) requires risk re-assessment within 14 days
- Quarterly review of risk register completeness
- Annual ERM maturity self-assessment against COSO scale

### 2.5 Component 5 — Information, Communication & Reporting

**Owner:** Founder + CTO (data) + CFO (financial)
**Principles:** Leveraging information systems, communicating risk information, reporting on risk, culture & performance.

**SalisAuto implementation:**
- Risk register held in Notion with version history
- Quarterly risk report to Audit Committee (10-page format)
- Material risks disclosed to investors in monthly investor update
- Critical-risk alerts pushed via Slack #risk-alerts channel within 1 hour of identification

---

## 3. Three-Lines-of-Defense Model

The Institute of Internal Auditors' Three-Lines-of-Defense (3LoD) model defines who owns risk, who oversees risk, and who provides independent assurance. SalisAuto's stage-appropriate adaptation:

```
+--------------------------------------------------------------+
|              BOARD / AUDIT COMMITTEE                         |
|   (Risk oversight, strategy approval, escalations)           |
+--------------------------------------------------------------+
                          |
                          v
+--------------------------------------------------------------+
| LINE 1 — OWNERS (function heads)                             |
|   Engineering: production reliability, security              |
|   Sales: pipeline risk, customer concentration               |
|   Customer Success: NPS, churn, complaint risk               |
|   Finance: AR, FX, fraud                                     |
|   People Ops: key-person, hiring risk                        |
+--------------------------------------------------------------+
                          |
                          v
+--------------------------------------------------------------+
| LINE 2 — OVERSIGHT (Founder + Compliance lead)               |
|   Risk register custodian                                    |
|   Policy authorship & review                                 |
|   Control design review                                      |
|   Aggregated risk reporting                                  |
+--------------------------------------------------------------+
                          |
                          v
+--------------------------------------------------------------+
| LINE 3 — INDEPENDENT ASSURANCE                               |
|   External auditor (financial — annual)                      |
|   External CISO advisor (security — annual penetration test) |
|   Internal audit function (planned 2027)                     |
+--------------------------------------------------------------+
```

### 3.1 Role clarifications at SalisAuto's current scale

At sub-30 headcount, several roles are necessarily compressed. The founder personally occupies Line 2 oversight while also being CEO (Line 1 senior management). This is a known control weakness and is documented as a risk in the register itself (RISK-GOV-003: "Founder concentration of control"). Mitigations include: (a) external Audit Committee members provide independent challenge; (b) all risk register changes are logged with timestamps and cannot be deleted; (c) annual independent assurance review by external auditor explicitly tests for management override.

### 3.2 Independence ratings

| Line | Activity | Independence rating | Improvement plan |
|---|---|---|---|
| L1 | Risk identification by function | Low (by design) | OK |
| L2 | Risk aggregation by founder | Medium-Low | Hire CRO Q4 2026 |
| L2 | Policy review by founder | Medium-Low | External legal counsel review annually |
| L3 | Financial audit | High | External Big-4 affiliate firm engaged 2026 |
| L3 | Security audit | Medium-High | Independent CREST-certified pentest annual |
| L3 | Internal audit | n/a | Hire 2027 |

---

## 4. Risk Taxonomy

SalisAuto categorises all enterprise risks into eight first-tier categories, each subdivided into second-tier and third-tier classes. The complete taxonomy:

| Tier 1 Category | Tier 2 sub-categories | Theme 10 document |
|---|---|---|
| **Cybersecurity** | Application security, infrastructure security, identity & access, data security, incident response | 01_cybersecurity_risk.md |
| **Financial** | FX, AR/AP, fraud, treasury, working capital, customer concentration | 02_financial_risk.md |
| **Operational** | Single-point-of-failure, key-person, vendor concentration, integration, BC dependency | 03_operational_risk.md |
| **Reputational** | Social media, crisis comms, complaint escalation, regulatory disclosure, founder personal brand | 04_reputational_risk.md |
| **Compliance** | ZATCA, PDPL, NCA, SDAIA, labour law, commercial law | 05_compliance_risk.md |
| **Strategic** | Competitor, market shift, technology disruption, business model, capital | 06_strategic_risk.md |
| **AI / Model** | Model drift, interpretability, prompt injection, data poisoning, AI liability | 07_ai_model_risk.md |
| **Third-Party / Vendor** | Supplier dependency, vendor BCP, SLA monitoring, contractual protection | 08_third_party_vendor_risk.md |

### 4.1 Risk register statistics (May 2026)

| Category | Registered risks | Critical (R≥20) | High (12≤R<20) | Medium (5≤R<12) | Low (R<5) |
|---|---:|---:|---:|---:|---:|
| Cybersecurity | 18 | 2 | 3 | 8 | 5 |
| Financial | 11 | 1 | 1 | 5 | 4 |
| Operational | 14 | 1 | 2 | 7 | 4 |
| Reputational | 9 | 0 | 1 | 4 | 4 |
| Compliance | 12 | 1 | 1 | 6 | 4 |
| Strategic | 8 | 0 | 1 | 4 | 3 |
| AI / Model | 9 | 1 | 2 | 4 | 2 |
| Third-Party | 6 | 0 | 1 | 3 | 2 |
| **Total** | **87** | **6** | **12** | **41** | **28** |

Risk Score (R) = Likelihood (1–5) × Impact (1–5). Critical ≥ 20, High 12–19, Medium 5–11, Low < 5.

---

## 5. Risk-Appetite Statement

The risk-appetite statement is the most important single artifact of the ERM programme. It translates strategic intent into per-category tolerance levels.

### 5.1 Overall risk-appetite posture

**SalisAuto adopts a "Moderate" overall risk appetite.** We pursue calculated risk to win the Saudi GMS market within the Vision 2030 window, but we will not knowingly accept risks that threaten customer trust, regulatory standing, or the long-term solvency of the company.

### 5.2 Per-category appetite

| Category | Appetite | Tolerance (max acceptable annual loss / impact) | Trigger for board escalation |
|---|---|---|---|
| Cybersecurity | **Low** | < SAR 500K direct financial loss; zero data-breach incidents affecting > 100 customers | Any successful data exfiltration; any ransomware |
| Financial | **Moderate** | < 15% revenue concentration in any single customer; < 10% gross margin compression vs plan | Customer concentration > 25%; runway < 9 months |
| Operational | **Moderate** | < 4 hours unplanned downtime per quarter; < 2 SEV-1 incidents per quarter | > 8 hours downtime per quarter |
| Reputational | **Low** | No sustained negative press cycle > 7 days; CSAT > 4.0/5.0 | Founder personal-brand crisis; viral negative thread |
| Compliance | **Very Low** | Zero PDPL or ZATCA findings rated High; zero NCA ECC non-conformances | Any regulator-initiated investigation |
| Strategic | **High** (calculated) | Up to 30% of R&D budget on experimental features | Pivot of core product thesis |
| AI / Model | **Moderate** | < 2% AI recommendation error rate on safety-critical outputs | Any AI-driven customer-safety incident |
| Third-Party | **Moderate** | No vendor > 40% of any service tier without warm-backup | Sole-source dependency on Tier-1 vendor |

### 5.3 Appetite vs Tolerance vs Capacity

- **Appetite** = the level of risk we *want* to take to achieve objectives (strategic choice)
- **Tolerance** = the level of variation from appetite we *accept* (operational range)
- **Capacity** = the level of risk we *can* absorb before existential damage (financial limit)

SalisAuto's risk capacity is currently anchored to runway: at 18 months cash runway, the absolute capacity ceiling is loss of 6 months runway (~SAR 1.2M direct) in any single risk event without triggering a forced fundraise.

---

## 6. Risk Quantification Methods

Different risk categories warrant different quantification approaches. SalisAuto applies four primary methods:

### 6.1 FAIR (Factor Analysis of Information Risk) — for cybersecurity

FAIR decomposes risk into Loss Event Frequency (LEF) and Loss Magnitude (LM). For each top-10 cyber risk, we estimate:
- Threat Event Frequency × Vulnerability = LEF
- Primary Loss + Secondary Loss = LM
- Risk = LEF × LM

Worked example for "Customer-data exfiltration via compromised OpenAI key":
- LEF = 0.05/year (industry benchmark for SaaS API-key compromise) × 0.4 vulnerability = 0.02 events/year
- Primary Loss = SAR 800K (incident response, forensics, customer notification)
- Secondary Loss = SAR 1.5M (regulatory fines, customer churn, legal)
- Annualised Loss Expectancy = 0.02 × 2.3M = SAR 46K/year

### 6.2 Monte Carlo simulation — for financial risk

For multi-variable financial risks (FX, AR aging, customer concentration), we run 10,000-iteration Monte Carlo simulations with input distributions (e.g., SAR/USD rate as a normal distribution with mean 3.75 and SD 0.02 reflecting peg stability tail risk).

### 6.3 Bow-tie analysis — for operational risk

A bow-tie diagram places the risk event in the centre, threats and preventive controls on the left, consequences and mitigating controls on the right. SalisAuto uses bow-ties for every Critical-rated operational risk.

### 6.4 Qualitative 5×5 matrix — for reputational and strategic risk

Where quantification is impractical, we use a structured 5×5 likelihood × impact matrix with documented anchoring statements (e.g., "Impact 4 = sustained negative press cycle of 3–7 days affecting acquisition pipeline").

### 6.5 Quantification maturity rubric

| Maturity level | Description | Current state |
|---|---|---|
| 0 — Ad hoc | Risk not formally tracked | 18% of register |
| 1 — Qualitative | 5×5 matrix only | 52% of register |
| 2 — Semi-quant | Range estimates (low / med / high SAR impact) | 21% of register |
| 3 — Quant | FAIR or Monte Carlo with documented assumptions | 9% of register |
| 4 — Stochastic | Probabilistic modelling with scenario sensitivity | 0% (planned 2027) |

Target maturity by end-2027: 60% of register at Level 2+, top-15 risks at Level 3.

---

## 7. Risk Register Structure & Heat Map

### 7.1 Register fields

Every registered risk carries the following fields:

| Field | Description | Example |
|---|---|---|
| Risk ID | Unique identifier | RISK-CYB-001 |
| Title | Short descriptive name | "Customer data exfiltration via API compromise" |
| Category | One of 8 Tier-1 categories | Cybersecurity |
| Sub-category | Tier-2 class | Application security |
| Owner | Accountable individual (named, not role) | Founder (acting CISO) |
| Description | Free-text risk description | (full paragraph) |
| Threats / causes | Bullet list of upstream causes | Phished credentials, leaked secret, insider |
| Consequences | Bullet list of downstream impacts | Data breach, fines, churn |
| Inherent risk score | Pre-control L × I | 4 × 5 = 20 |
| Current controls | List of in-place controls | MFA, secret rotation, SIEM |
| Residual risk score | Post-control L × I | 2 × 4 = 8 |
| Target residual | Desired post-mitigation state | 1 × 4 = 4 |
| Mitigation actions | Planned controls with owner + date | HSM rotation by Q3 2026 |
| Last reviewed | Date of last formal review | 2026-05-15 |
| Status | Open / Mitigating / Closed / Accepted | Mitigating |

### 7.2 Heat map (residual risk, May 2026)

```
                              IMPACT
                  1         2         3         4         5
              +---------+---------+---------+---------+---------+
    5         |         |         |         |    1    |    2    |   Critical
              |         |         |         |  CYB-08 |  CYB-01 |
LIKELIHOOD  4 |         |         |    3    |    4    |    1    |
              |         |         | OPS,FIN |  AI-03  |  COM-01 |
            3 |    2    |    5    |    8    |    6    |    1    |
              |         |         |         |  multi  |  COM-02 |
            2 |    4    |    8    |   12    |    5    |    0    |
              |         |         |         |         |         |
            1 |    6    |    9    |    7    |    2    |    0    |
              +---------+---------+---------+---------+---------+
                  Low      Low      Med       High     Critical
```

Numbers in cells = count of risks at that L × I position. Top-right is the danger zone.

---

## 8. Governance Cadence & Escalation

### 8.1 Standing cadence

| Forum | Frequency | Attendees | Outputs |
|---|---|---|---|
| Risk huddle (per function) | Bi-weekly | Function head + reports | Updates to register |
| ERM operating meeting | Monthly | Founder + function heads | Top-10 risk review |
| Audit Committee | Quarterly | Founder + 2 externals | Risk report, ICFR review |
| Board risk review | Annual | Full Board | Strategy + risk-appetite refresh |
| Investor risk disclosure | Quarterly | CEO → investors | Material-risk update in board pack |

### 8.2 Escalation matrix

```
RISK SEVERITY      ESCALATION             TIMELINE
---------------    --------------------   ----------------
Low (R<5)          Function head log      Bi-weekly review
Medium (5-11)      ERM monthly review     Within 30 days
High (12-19)       Audit Committee        Within 14 days
Critical (>=20)    Board chair            Within 24 hours
Existential        Full Board + investors Immediate
```

### 8.3 Existential trigger criteria

A risk event is classified as "existential" if any of:
- Direct financial loss > SAR 2M (single event)
- Loss of any Tier-1 customer
- Founder incapacitation > 14 days
- Regulator-ordered shutdown or product suspension
- Loss of critical vendor (OpenAI, Stripe, Twilio, AWS) without warm backup ready
- Data breach affecting > 5,000 customer records

---

## 9. ERM Maturity Roadmap

| Year | Maturity target | Key milestones |
|---|---|---|
| 2026 | Level 1 — Initial | Risk register established, Audit Committee operating, top-10 risks quantified |
| 2027 | Level 2 — Developing | CRO hired, internal audit function, SOC2 Type II, quantification at Level 2+ |
| 2028 | Level 3 — Defined | Risk-adjusted decision making embedded in OKRs, scenario modelling, Board risk committee |
| 2029 | Level 4 — Managed | Predictive risk indicators, real-time risk telemetry, sector benchmarking |
| 2030 | Level 5 — Optimised | ERM-as-competitive-advantage, full integration with strategy |

---

## 10. Use Cases

### Use Case 1 — Onboarding a new vendor (Twilio replacement candidate Unifonic)
Process: vendor risk assessment template completed by procurement → Line 2 risk aggregation → if Tier-1 (>SAR 100K/year or >40% of service), goes to Audit Committee → approved or rejected → entered in register with quarterly review.

### Use Case 2 — Launching a new product line (predictive maintenance AI module)
Process: product manager initiates "substantial change" assessment → reviews all 8 risk categories → identifies AI/model risk and customer-safety risk → bow-tie analysis → mitigations baked into product spec → Audit Committee informed.

### Use Case 3 — Quarterly Audit Committee meeting
Agenda: (1) prior-quarter incidents review, (2) top-10 risk movements, (3) emerging risks, (4) control effectiveness, (5) policy updates, (6) external audit findings, (7) approval of risk-appetite changes.

### Use Case 4 — Customer-data breach (hypothetical)
Process: incident detected → CISO triggers IR plan → within 24h, founder escalates to Board chair → within 72h, SDAIA notification per PDPL Article 20 → within 7 days, customer notification → post-incident review feeds register update + control improvement.

### Use Case 5 — Annual risk-appetite refresh
Process: founder drafts refresh based on prior-year experience and strategic plan → presented to Audit Committee for review → approved by Board → cascaded to function heads via OKR-setting cycle.

---

## 11. Related Topics

- `_TOPIC_FULL/25_project_history_and_governance.md` — governance origins
- `_TOPIC_FULL/12_security_and_hardening.md` — security foundation
- `_ORGANIZED/business/impact_and_governance.md` — original SALISAUTO governance docs
- `theme_10_risk_management/01_cybersecurity_risk.md` through `08_third_party_vendor_risk.md` — per-category deep dives
- `theme_11_audit_compliance_playbooks/*` — audit response playbooks
- `theme_12_dr_bcp_tabletop/*` — disaster recovery and BCP tabletop exercises
- `theme_17_founder_executive/*` — founder-as-CRO transition planning

---

## 12. Sources & References

- COSO (2017). *Enterprise Risk Management — Integrating with Strategy and Performance*
- Institute of Internal Auditors (2020). *The IIA's Three Lines Model: An Update of the Three Lines of Defense*
- ISO 31000:2018 *Risk management — Guidelines*
- NIST Cybersecurity Framework v2.0 (2024)
- FAIR Institute — *Open FAIR Body of Knowledge*
- Saudi NCA — Essential Cybersecurity Controls (ECC-1:2018)
- Saudi SDAIA — AI Ethics Principles v2.0
- Saudi Personal Data Protection Law (PDPL) — Royal Decree M/19 of 1443H, implementing regulations 2024

---

## 13. Audiences

| Audience | Section emphasis | Action on read |
|---|---|---|
| Board / Audit Committee | All sections; especially 5 (appetite), 8 (escalation) | Approve appetite annually |
| CEO / Founder | All sections | Operate the programme |
| CFO | 2 (COSO), 4 (taxonomy), 6 (quant) | Own financial risk |
| CISO / acting CISO | 4, 5, 7 (register), 8 (escalation) | Own cyber risk |
| Investors | 1 (rationale), 5 (appetite), 8 (escalation) | Pattern-match to portfolio standards |
| External auditors | 2, 3 (3LoD), 7 (register) | Assess control environment |
| Function heads (Eng, Sales, CS, Finance, People) | 4 (taxonomy), 7 (register), 8 (escalation) | Own Line-1 risks |
| Regulators (PDPL, NCA, SDAIA) | 2, 5, 7 | Evidence of risk programme |

---

*End of Theme 10 Overview. Sub-topics 01–08 follow with category-specific deep dives. Sub-topic 99 catalogues additional risk opportunities for future expansion.*
