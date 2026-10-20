# Cybersecurity Risk Deep Dive

**Document type:** Risk category deep dive — Cybersecurity
**Audience:** Board, Audit Committee, CISO (founder, acting), Engineering leads, Security advisor, External auditors, Saudi NCA
**Status:** v1.0 — May 2026
**Owner:** Founder (acting CISO) → CISO appointment scheduled Q4 2026
**Review cadence:** Monthly internal, quarterly Audit Committee, annual independent penetration test

---

## Executive Summary

Cybersecurity is the single highest-impact risk category for SalisAuto. The company holds personally identifiable information (PII) and vehicle data for tens of thousands of customers, processes ZATCA-regulated financial data, and operates an AI integration that — if compromised — could leak customer data at scale. The current cybersecurity posture is "developing" — strong foundations (MFA, encryption, RBAC) but gaps in formal threat modelling, security operations centre (SOC) capability, and Saudi NCA Essential Cybersecurity Controls (ECC-1:2018) compliance. This document applies the STRIDE threat model to SalisAuto's architecture, inventories the attack surface across 14 entry points, ranks the top-10 cybersecurity risks combining OWASP Top 10 (2024) and Saudi NCA ECC critical controls, maps active threats to the MITRE ATT&CK framework, and defines 12 board-level security KPIs. Two risks are rated Critical (R≥20) on the residual risk scale: (1) compromise of the OpenAI integration key leading to customer-data exfiltration, and (2) ransomware encrypting the production database before backups can be invoked. FAIR-quantified Annualised Loss Expectancy across the top-10 cyber risks totals SAR 412K/year. Mitigation roadmap targets SOC2 Type II certification by Q4 2027, ISO 27001 by Q2 2028, and Saudi NCA ECC Level 3 maturity by end-2026.

---

## Table of Contents

1. Why Cyber is Risk #1
2. Attack Surface Inventory
3. STRIDE Threat Model
4. Top 10 Cybersecurity Risks (Residual)
5. MITRE ATT&CK Mapping
6. FAIR Quantification (Top 5)
7. Security Control Catalogue
8. Saudi NCA ECC Compliance Matrix
9. Security KPIs & Board Reporting
10. Incident Response Maturity
11. Security Operations Centre (SOC) Roadmap
12. Use Cases
13. Related Topics
14. Sources & References
15. Audiences

---

## 1. Why Cyber is Risk #1

Three structural facts make cybersecurity the most consequential risk category for SalisAuto:

**Fact 1 — Existential financial impact.** Under PDPL Article 35, a single data-breach incident affecting Saudi nationals can attract fines up to SAR 5M (~USD 1.33M). SalisAuto's runway capacity is approximately SAR 1.2M of absorbable single-event loss. A material breach is therefore an existential event, not a recoverable setback.

**Fact 2 — Cascading reputational damage.** The Saudi automotive aftermarket is a tight-knit professional community. A single breach reported in *Arab News* would be common knowledge across the customer base within 72 hours. Recovery curves for SaaS post-breach in the GCC are 18–24 months on customer trust metrics — SalisAuto would not survive an 18-month sales freeze.

**Fact 3 — Procurement gating.** Vision 2030-aligned dealer groups and any Saudi government tender bid require demonstrable cybersecurity controls as a procurement prerequisite. Without SOC2 or NCA ECC evidence, SalisAuto is locked out of the largest deals in its target market.

The strategic conclusion: cybersecurity is not a back-office hygiene function but a revenue-enabling capability. The CISO role is therefore deliberately reporting to the founder/CEO, not the CTO.

---

## 2. Attack Surface Inventory

The attack surface inventory enumerates every internet-facing or cross-trust-boundary entry point an attacker could exploit. As of May 2026, SalisAuto has 14 enumerated entry points.

### 2.1 Internet-facing entry points (8)

| # | Entry point | Service | Authentication | Exposure rating |
|---|---|---|---|---|
| 1 | Web application | Next.js on AWS Amplify | Email+password+MFA optional | High |
| 2 | Mobile app (iOS) | React Native | Email+password+device binding | High |
| 3 | Mobile app (Android) | React Native | Email+password+device binding | High |
| 4 | Public API | API Gateway → Lambda | API key + JWT | High |
| 5 | Webhook endpoints | Lambda | HMAC signature | Medium |
| 6 | Marketing site | Static S3 + CloudFront | None (public) | Low |
| 7 | Status page | Statuspage.io | None (public) | Low |
| 8 | Customer support portal | Intercom | Email+OTP | Medium |

### 2.2 Vendor-mediated entry points (4)

| # | Entry point | Vendor | Trust assumption | Compromise blast radius |
|---|---|---|---|---|
| 9 | OpenAI API integration | OpenAI | API key secret | All customer transcripts |
| 10 | Stripe payments | Stripe | API key + webhook secret | Payment fraud, refund abuse |
| 11 | Twilio SMS / WhatsApp | Twilio | Account SID + auth token | SMS pumping, phishing of customers |
| 12 | AWS account | AWS | IAM + MFA | Total platform compromise |

### 2.3 Internal entry points (2)

| # | Entry point | Description | Authentication | Risk |
|---|---|---|---|---|
| 13 | Internal admin dashboard | Founder + admin only | MFA + IP allowlist | Insider threat |
| 14 | Development laptops | Engineering team | OS login + disk encryption | Source code theft |

### 2.4 Attack-surface change log discipline

Every new internet-facing endpoint must be registered in the surface inventory within 24 hours of go-live. Quarterly attack-surface review is performed by external advisor.

---

## 3. STRIDE Threat Model

STRIDE (Spoofing, Tampering, Repudiation, Information Disclosure, Denial of Service, Elevation of Privilege) is the Microsoft-originated threat-modelling taxonomy. SalisAuto applies STRIDE per architectural component.

### 3.1 STRIDE per component matrix

| Component | S | T | R | I | D | E |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| Web app frontend | H | M | L | M | M | M |
| Mobile app | H | M | L | M | L | M |
| API Gateway | M | M | M | L | H | M |
| Lambda handlers | L | H | L | H | M | H |
| Aurora Postgres DB | L | M | M | H | M | H |
| OpenAI integration | M | L | M | H | L | M |
| S3 customer documents | L | M | L | H | L | M |
| Identity provider (Cognito) | H | L | L | M | M | H |
| CI/CD pipeline | L | H | L | M | L | H |
| Internal admin dashboard | H | M | M | H | L | H |

H = High concern, M = Medium, L = Low

### 3.2 Highest-priority STRIDE threats

**Spoofing — phishing of admin credentials (S-001).** Threat actor crafts a convincing fake login page replicating SalisAuto's admin dashboard. Mitigations: hardware security keys (FIDO2) for admin accounts, IP allowlist, anomalous-login alerting.

**Tampering — supply-chain attack via NPM dependency (T-001).** Compromised NPM package introduces malicious code into production. Mitigations: dependency lockfiles, Snyk continuous scanning, signed packages, weekly dependency audit, internal mirror of critical dependencies.

**Repudiation — customer disputes AI-generated invoice (R-001).** Customer claims they never approved a service recommendation. Mitigations: full audit log with cryptographic chaining, hash-verified record of every AI recommendation+human approval pair, retention 7 years per ZATCA.

**Information Disclosure — OpenAI API key exfiltration (I-001).** Compromised secret allows attacker to send arbitrary requests including customer-data lookups. Mitigations: short-lived tokens, per-tenant scoping, anomalous usage detection, AWS Secrets Manager rotation every 90 days.

**Denial of Service — application-layer DoS on API (D-001).** Flood of expensive AI-generation requests exhausts OpenAI quota and customer-facing latency budget. Mitigations: AWS WAF rate limiting, per-customer quotas, circuit breakers, OpenAI quota alarms.

**Elevation of Privilege — vertical privilege escalation in app (E-001).** Bug allows technician to access admin endpoints. Mitigations: RBAC enforced at API Gateway level (defence in depth), automated authorization tests, monthly access review.

---

## 4. Top 10 Cybersecurity Risks (Residual)

Combining the OWASP API Top 10 (2024), OWASP LLM Top 10, and Saudi NCA ECC critical controls, the top-10 cyber risks for SalisAuto:

| # | Risk ID | Title | Residual L×I=R | Status |
|---|---|---|---|---|
| 1 | CYB-001 | Customer-data exfiltration via OpenAI API key compromise | 4×5=20 | Mitigating |
| 2 | CYB-008 | Ransomware encrypting production DB before backups invoked | 4×4=16 → 5×4=20 | Mitigating |
| 3 | CYB-003 | Broken object-level authorization (BOLA) — cross-tenant data leak | 3×5=15 | Mitigating |
| 4 | CYB-007 | Insider exfiltration by departing engineer | 3×4=12 | Open |
| 5 | CYB-002 | Stripe webhook secret leaked → payment manipulation | 2×5=10 | Mitigating |
| 6 | CYB-009 | Phishing of customer credentials → account takeover | 4×3=12 | Mitigating |
| 7 | CYB-005 | Supply-chain attack via NPM dependency | 2×5=10 | Mitigating |
| 8 | CYB-004 | DDoS on API Gateway → service outage | 3×3=9 | Accepted (with mitigations) |
| 9 | CYB-006 | Misconfigured S3 bucket exposing customer documents | 2×4=8 | Mitigating |
| 10 | CYB-010 | Privileged credential theft via dev laptop compromise | 3×3=9 | Mitigating |

### 4.1 Drill-down — CYB-001 (Critical)

**Title:** Customer-data exfiltration via OpenAI API key compromise

**Description:** SalisAuto's OpenAI integration uses a single project-level API key stored in AWS Secrets Manager. A successful exfiltration of this secret would allow an attacker to: (a) replay queries from request logs to recover customer data, (b) issue lookups against historical conversation IDs, (c) potentially fine-tune a model on stolen data outside SalisAuto's tenant.

**Threats / causes:**
- Compromise of CI/CD pipeline pushes key to public repo
- Insider theft of secret
- Compromise of AWS Secrets Manager IAM role
- Side-channel leak via SSRF or container escape

**Consequences:**
- PDPL fine up to SAR 5M
- Notification of up to 30,000 customers
- Loss of OpenAI vendor trust (account suspension)
- 18-month brand recovery curve

**Inherent risk:** L=4, I=5, R=20
**Current controls:** Secrets Manager, IAM least-privilege, GitHub secret-scanning, internal code review
**Residual risk:** L=4, I=5, R=20 (controls reduce probability but key compromise still possible)
**Target residual:** L=2, I=4, R=8

**Mitigation plan:**
- Q3 2026 — Migrate to Azure OpenAI with managed identity (no static key)
- Q3 2026 — Implement per-tenant key derivation with HMAC scoping
- Q4 2026 — SIEM-based anomalous OpenAI usage detection
- Q4 2026 — Independent pentest of the integration

### 4.2 Drill-down — CYB-008 (Critical)

**Title:** Ransomware encrypting production DB before backups invoked

**Description:** Attacker gains AWS admin via stolen MFA-bypassed credentials or session token theft, encrypts Aurora and S3 buckets, demands ransom in cryptocurrency.

**Inherent risk:** L=3, I=5, R=15
**Current controls:** MFA on all AWS users, point-in-time recovery, immutable S3 backups in separate AWS account
**Residual risk:** L=2, I=5, R=10
**Target residual:** L=1, I=5, R=5

**Mitigation plan:**
- Q3 2026 — AWS Organizations with SCP preventing critical-resource deletion
- Q3 2026 — Backup vault in third AWS account with cross-account-only access
- Q4 2026 — Quarterly ransomware tabletop with backup-restore drill

---

## 5. MITRE ATT&CK Mapping

MITRE ATT&CK provides a globally standardised catalogue of adversary tactics and techniques. SalisAuto maps each top-10 risk to relevant ATT&CK techniques to inform detection engineering.

### 5.1 Tactic coverage matrix

| Tactic | Relevant techniques | Detection control |
|---|---|---|
| Initial Access | T1566 Phishing, T1190 Exploit Public-Facing App, T1078 Valid Accounts | Email security, WAF, anomalous-login |
| Execution | T1059 Command-line, T1204 User Execution | EDR, application sandboxing |
| Persistence | T1098 Account Manipulation, T1136 Create Account | IAM change alerts |
| Privilege Escalation | T1068 Exploitation for Privesc, T1078 Valid Accounts | Privilege monitoring |
| Defense Evasion | T1070 Indicator Removal, T1562 Impair Defenses | Immutable audit log |
| Credential Access | T1003 OS Credential Dumping, T1552 Unsecured Credentials | Secret scanning, EDR |
| Discovery | T1087 Account Discovery, T1018 Remote System Discovery | Anomalous API enumeration |
| Lateral Movement | T1021 Remote Services | VPN logging, network segmentation |
| Collection | T1005 Data from Local System, T1213 Data from Repositories | DLP, data access monitoring |
| Command and Control | T1071 Application Layer Protocol | Egress filtering, DNS monitoring |
| Exfiltration | T1041 Exfil over C2, T1567 Exfil to Cloud Storage | DLP, egress monitoring |
| Impact | T1486 Data Encrypted for Impact, T1485 Data Destruction | Immutable backups, integrity monitoring |

### 5.2 Detection-engineering priorities (current gaps)

- T1098 — Account manipulation: no real-time alert on IAM policy changes (planned Q3 2026)
- T1003 — Credential dumping on dev laptops: no EDR deployed (planned Q4 2026)
- T1041 — Anomalous OpenAI egress: no baseline established (planned Q3 2026)
- T1486 — Ransomware detection: no behavioural detection on EC2/RDS (compensated by immutable backups)

---

## 6. FAIR Quantification (Top 5)

| Risk ID | LEF (events/yr) | Primary Loss (SAR) | Secondary Loss (SAR) | ALE (SAR/yr) |
|---|---:|---:|---:|---:|
| CYB-001 | 0.02 | 800,000 | 1,500,000 | 46,000 |
| CYB-008 | 0.03 | 600,000 | 900,000 | 45,000 |
| CYB-003 | 0.05 | 200,000 | 600,000 | 40,000 |
| CYB-007 | 0.08 | 150,000 | 400,000 | 44,000 |
| CYB-009 | 0.25 | 30,000 | 80,000 | 27,500 |
| **Top 5 total** | | | | **202,500** |

Top-10 ALE: **SAR 412,000/year**. This figure anchors the security investment thesis — SalisAuto's annual security spend should not exceed ~SAR 500K/year without further risk reduction return. Current planned 2026 security spend: SAR 380K (pentest + tooling + advisory). Conclusion: spend is appropriately calibrated to risk.

---

## 7. Security Control Catalogue

Controls grouped by NIST CSF 2.0 functions.

### 7.1 GOVERN
- Risk-management programme (this document)
- Security policy reviewed annually
- CISO role defined (currently founder, formal hire Q4 2026)
- Risk appetite documented (Theme 10 Overview, Section 5)

### 7.2 IDENTIFY
- Asset inventory (AWS Config, infrastructure-as-code source of truth)
- Attack surface inventory (this document, Section 2)
- Risk register (Notion)
- Business impact analysis (refreshed annually)

### 7.3 PROTECT
- Identity: AWS Cognito + MFA optional for customers, mandatory for staff
- Privileged access: founder + 1 senior engineer with break-glass procedure
- Network: AWS WAF, VPC + security groups, no public RDS
- Data: encryption at rest (KMS) and in transit (TLS 1.3 minimum)
- Application: SAST (Snyk), dependency scanning (Dependabot), code review mandatory
- Endpoint: macOS + Windows with full-disk encryption, MDM (planned Q4 2026)
- Training: annual security awareness for all staff, quarterly phishing simulation

### 7.4 DETECT
- CloudTrail for all AWS API calls
- CloudWatch alarms on critical resources
- GitHub secret scanning + push protection
- Sentry for application errors (security-relevant subset routed to founder)
- Anomaly detection (planned Q3 2026 — Datadog Cloud SIEM)

### 7.5 RESPOND
- Incident response plan documented
- On-call rotation (currently founder + senior engineer)
- War-room protocol via Slack #incident
- Forensic readiness — CloudTrail retained 7 years, application logs 90 days hot + 7 years cold

### 7.6 RECOVER
- Aurora point-in-time recovery (35 days)
- S3 cross-region replication
- Immutable backup vault in separate AWS account
- DR runbook tested quarterly (Theme 12)

---

## 8. Saudi NCA ECC Compliance Matrix

The Saudi National Cybersecurity Authority Essential Cybersecurity Controls (ECC-1:2018) define 114 sub-controls across 5 domains. SalisAuto's current compliance posture:

| Domain | Sub-controls | Implemented | Partially | Gap | Maturity |
|---|---:|---:|---:|---:|---|
| 1 — Cybersecurity Governance | 19 | 12 | 5 | 2 | Level 2 |
| 2 — Cybersecurity Defense | 38 | 22 | 11 | 5 | Level 2 |
| 3 — Cybersecurity Resilience | 12 | 7 | 3 | 2 | Level 2 |
| 4 — Third-Party Cybersecurity | 16 | 8 | 4 | 4 | Level 1 |
| 5 — Industrial Control Systems | 29 | n/a | n/a | n/a | N/A (no ICS) |
| **Total applicable** | **85** | **49** | **23** | **13** | **Level 2** |

Top 5 ECC gaps (priority fix list):
1. ECC-2-7-1 — Formal vulnerability management programme (planned Q3 2026)
2. ECC-2-12-2 — Cybersecurity event management / SIEM (planned Q3 2026)
3. ECC-4-1-3 — Third-party cybersecurity assessment standard (planned Q4 2026)
4. ECC-3-1-2 — Formal cyber resilience plan (in draft, complete Q3 2026)
5. ECC-1-7-1 — Cybersecurity in HR (planned Q3 2026 with first dedicated security hire)

Target: NCA ECC Level 3 maturity by end-2026.

---

## 9. Security KPIs & Board Reporting

### 9.1 Board-level security KPIs (12 metrics)

| KPI | Definition | Target | Current (May 2026) |
|---|---|---|---|
| Mean Time to Detect (MTTD) | Time from compromise to alert | < 1 hour | 4 hours (estimated) |
| Mean Time to Respond (MTTR) | Time from alert to containment | < 4 hours | 6 hours |
| Patch latency — critical CVEs | Days to patch CVSS≥9 | < 7 days | 5 days |
| Patch latency — high CVEs | Days to patch CVSS 7–8.9 | < 30 days | 22 days |
| Phishing simulation click rate | % of staff clicking sim emails | < 5% | 8% |
| Security training completion | % staff completed annual | 100% | 92% |
| MFA enforcement | % staff accounts with MFA | 100% | 100% |
| MFA enforcement — customer | % customer accounts with MFA | > 40% | 23% |
| Critical vulns open > 30 days | Count | 0 | 0 |
| Secrets in code | Count of secrets detected in repo | 0 | 0 |
| Backup restore test success | Quarterly drill outcome | Pass | Pass (Q1 2026) |
| Pentest findings open | Critical/High open from last test | 0 | 1 High (in remediation) |

### 9.2 Quarterly board cyber report template

1. Executive summary (1 page)
2. KPI dashboard
3. Incidents in quarter (count, severity, resolution)
4. Top 5 risk movements
5. Control programme progress (SOC2, ECC, ISO 27001)
6. Emerging threats
7. Budget vs plan
8. Asks of the Board

---

## 10. Incident Response Maturity

NIST IR framework (Preparation, Detection & Analysis, Containment, Eradication & Recovery, Post-Incident).

| Phase | Maturity | Gap |
|---|---|---|
| Preparation | Level 2 | Need IR retainer with external firm |
| Detection & Analysis | Level 2 | SIEM not yet deployed |
| Containment | Level 3 | Documented playbooks for top-5 scenarios |
| Eradication & Recovery | Level 2 | Backup-restore tested but full-rebuild from clean state not tested |
| Post-Incident | Level 3 | Lessons-learned culture established |

---

## 11. Security Operations Centre (SOC) Roadmap

SalisAuto currently operates a "virtual SOC" pattern — alert routing to founder + senior engineer with on-call rotation. Path to mature SOC:

| Maturity | Description | Target date |
|---|---|---|
| L1 | Founder alerting only | Current |
| L2 | Datadog Cloud SIEM + on-call rotation | Q3 2026 |
| L3 | MSSP partnership (24/7 monitoring outsourced) | Q4 2026 |
| L4 | Dedicated security engineer hire | Q2 2027 |
| L5 | Internal SOC team (3+ analysts, 24/7) | 2028+ |

---

## 12. Use Cases

### Use Case 1 — Penetration test commissioning (annual)
Founder issues RFP to 3 CREST-certified firms → scope agreed (web, mobile, API, AWS, OpenAI integration) → 2-week engagement → findings ranked → remediation plan → re-test → external attestation letter for procurement.

### Use Case 2 — Phishing incident (real)
Staff member receives spear-phishing email impersonating founder → reports via Slack #security → blocked at email gateway → indicator of compromise (IOC) added to detection rules → all staff notified within 1 hour with the template used.

### Use Case 3 — Suspected OpenAI key compromise
Anomalous usage alert (10× baseline) → founder paged → key rotated within 15 minutes → audit of usage during exposure window → if customer data accessed, IR plan triggered with 24h PDPL notification clock.

### Use Case 4 — Quarterly board cyber report
CISO assembles KPI dashboard + incident log + risk register movements → 30-minute Audit Committee presentation → decisions captured (budget approvals, escalations).

### Use Case 5 — Customer-driven security questionnaire (large dealer group prospect)
Prospect issues 250-question security questionnaire → SalisAuto responds within 5 business days using maintained SIG-Lite + custom answers → questionnaire becomes Annex to MSA → demonstrates procurement readiness.

---

## 13. Related Topics

- `_TOPIC_FULL/12_security_and_hardening.md` — security foundation
- `_ORGANIZED/security_compliance/security_audit_and_hardening.md` — audit history
- `theme_10_risk_management/07_ai_model_risk.md` — AI-specific cyber risks
- `theme_10_risk_management/08_third_party_vendor_risk.md` — vendor cyber risk
- `theme_11_audit_compliance_playbooks/*` — audit response
- `theme_12_dr_bcp_tabletop/*` — DR/IR exercises

---

## 14. Sources & References

- OWASP Top 10:2021 + OWASP API Security Top 10:2023 + OWASP LLM Top 10:2024
- MITRE ATT&CK Enterprise Matrix v15.1
- NIST Cybersecurity Framework v2.0 (2024)
- NIST SP 800-61 Rev 2 — Computer Security Incident Handling Guide
- Saudi NCA Essential Cybersecurity Controls (ECC-1:2018)
- Saudi NCA Cloud Cybersecurity Controls (CCC-1:2020)
- Open FAIR Body of Knowledge v3.0
- Microsoft STRIDE Threat Modelling

---

## 15. Audiences

| Audience | Section emphasis | Action |
|---|---|---|
| Board / Audit Committee | 1, 4, 6, 9 | Approve security investment |
| CISO / acting CISO | All | Operate the programme |
| Engineering leads | 2, 3, 7 (PROTECT) | Implement controls |
| External auditors | 4, 7, 8 | Test control design |
| Saudi NCA | 8 (ECC matrix) | Compliance evidence |
| Customers (enterprise prospects) | 7 (controls), 9 (KPIs) | Procurement assurance |
| Investors | 1, 6, 9 | Risk-adjusted valuation |
| Insurance underwriters | 6 (FAIR), 9 (KPIs), 10 (IR) | Cyber insurance pricing |

---

*End of Cybersecurity Risk Deep Dive.*
