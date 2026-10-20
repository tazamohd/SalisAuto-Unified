# Theme 12 — Disaster Recovery, Business Continuity & Tabletop Exercises: Overview

## Executive Summary

SalisAuto is not a low-stakes SaaS. It runs the operational nervous system of garages, dealerships, fleet operators and parts networks across the Kingdom of Saudi Arabia and several adjacent markets. A two-hour outage on a busy Saturday morning silently destroys hundreds of work orders, blocks ZATCA invoice clearance, hides parts from technicians' tablets, and — in the case of fleet contracts with SLAs — incurs financial penalties measured in tens of thousands of riyals per hour. A worse event — a ransomware encryption of the customer database, a multi-day cloud region outage, the death of a key engineer who held undocumented system knowledge — could end the company. This theme codifies SalisAuto's defence-in-depth approach to resilience: a Business Continuity Plan (BCP) that treats people, premises and processes; a set of Disaster Recovery (DR) runbooks that treat systems, data and infrastructure; a Tabletop Exercise programme that turns the paper plans into muscle memory; a Crisis Communications Plan that controls the narrative when something has gone wrong; and an Insurance portfolio that transfers the residual financial risk. The targets are explicit: RTO 2 hours, RPO 15 minutes for the production platform; longer windows for non-critical services; tested quarterly; certified annually against ISO 22301:2019. This overview document explains the framework — the rest of the theme operationalises it.

## Table of Contents

1. The DR vs BCP Distinction
2. The ISO 22301:2019 Framework
3. Business Impact Analysis (BIA) Methodology
4. SalisAuto's Resilience Maturity
5. Resilience Architecture at a Glance
6. RTO / RPO Targets per Service
7. The Resilience Programme Calendar
8. Roles & Responsibilities (RACI)
9. Tooling, Metrics & Reporting
10. Continuous Improvement Loop
11. Use Cases
12. Related Topics
13. Sources
14. Audiences

---

## 1. The DR vs BCP Distinction

### 1.1 Why the distinction matters

Disaster Recovery and Business Continuity are often used interchangeably; in mature programmes they are deliberately separated because they answer different questions, are owned by different people, and have different deliverables.

- **Disaster Recovery (DR)** answers *"How do we get the technology back?"* — servers, databases, networks, cloud regions, SaaS dependencies, code. DR is dominated by engineering: cross-region replication, point-in-time recovery, infrastructure-as-code, runbooks executable by a senior on-call engineer at 03:00.
- **Business Continuity (BCP)** answers *"How does the business keep functioning while the technology is down — or after it comes back differently?"* — alternate work locations, communications trees, payroll continuity, customer service capacity, vendor relationships, regulatory notifications, key-person succession. BCP is dominated by operations: who calls whom, where do staff sit, who has signing authority, what gets paid when payroll software is offline.

In SalisAuto's structure, the CTO owns DR; the COO owns BCP; the CEO owns the joint resilience programme; the CISO owns the cyber-incident slice that crosses both.

### 1.2 The continuum

Reality does not respect the boundary. A ransomware event is a security incident, a DR event (restore systems from clean backups), a BCP event (operate without those systems for hours or days), a crisis communications event (notify customers, regulators, the press), an insurance event (file the claim, engage the breach coach), and an HR event (the engineer who clicked the link needs support, not blame). The theme is therefore organised as a single programme with five operational pillars, each documented separately but designed to be invoked together.

```
                 +----------------------------+
                 |   Resilience Programme     |
                 |   (CEO sponsorship)        |
                 +-------------+--------------+
                               |
        +----------+-----------+----------+-----------+
        |          |           |          |           |
   +----v---+ +----v---+  +----v---+ +----v---+ +----v---+
   |  DR    | |  BCP   |  | Table  | | Crisis | |Insurance|
   | (CTO)  | | (COO)  |  | top    | | Comms  | | (CFO)   |
   |        | |        |  | (CISO) | | (CMO)  | |        |
   +--------+ +--------+  +--------+ +--------+ +--------+
        |          |           |          |           |
        +----------+-----------+----------+-----------+
                               |
                 +-------------v--------------+
                 |   Quarterly Tabletop +     |
                 |   Annual Live Exercise     |
                 +----------------------------+
```

### 1.3 Where the canonical documents live

- BCP master plan: `_TOPIC_EXPANSION_FULL/theme_12_dr_bcp_tabletop/01_business_continuity_plan.md`
- DR runbooks: `02_disaster_recovery_runbooks.md`
- Tabletop scenarios: `03_tabletop_exercise_scenarios.md`
- Crisis comms: `04_crisis_communications_plan.md`
- Insurance: `05_insurance_coverage.md`

The CISO's incident-response framework (`_ORGANIZED/security_compliance/security_audit_and_hardening.md`) and the backup procedures (`_ORGANIZED/operations/backup_and_recovery.md`) feed both DR and BCP and are referenced rather than duplicated.

---

## 2. The ISO 22301:2019 Framework

ISO 22301:2019 — *Security and resilience — Business continuity management systems — Requirements* — is the international standard SalisAuto aligns to. Certification is targeted for Q3 2027; alignment is a 2026 deliverable; the resilience programme is structured around the standard from day one to avoid a future re-architecture.

### 2.1 The four-clause PDCA structure

ISO 22301 uses Plan-Do-Check-Act:

| Clause | Title | SalisAuto Deliverable |
|--------|-------|----------------------|
| 4 | Context of the organisation | Stakeholder register; scope statement; interested-parties matrix |
| 5 | Leadership | BCM Policy signed by CEO; resilience steering committee charter |
| 6 | Planning | Risk register (Theme 10); BCM objectives; SoA-equivalent |
| 7 | Support | BCM team org chart; competence matrix; awareness programme |
| 8 | Operation | BIA, risk treatment, BCP, DR runbooks, exercises |
| 9 | Performance Evaluation | Exercise results, KPIs, internal audit, management review |
| 10 | Improvement | Corrective actions, non-conformity log, programme updates |

### 2.2 Why ISO 22301 and not just ISO 27001 Annex A.17

ISO 27001 covers business continuity (Annex A.5.29 "Information security during disruption" in the 2022 update) but only the information-security slice. ISO 22301 is the dedicated standard and is what enterprise prospects — especially banks, insurers, and government tenders — ask for explicitly in their vendor questionnaires. Aligning to both simultaneously is cheap because the documents overlap; SalisAuto's strategy is to produce ISO 22301-shaped artefacts that simultaneously discharge ISO 27001 obligations.

### 2.3 Key terminology used throughout the theme

| Term | Definition |
|------|-----------|
| **MTPD** | Maximum Tolerable Period of Disruption — the wall beyond which the business may not recover |
| **RTO** | Recovery Time Objective — target time to restore a process/system |
| **RPO** | Recovery Point Objective — maximum tolerable data loss measured in time |
| **MBCO** | Minimum Business Continuity Objective — reduced level of operations the business will maintain during disruption |
| **BIA** | Business Impact Analysis — structured assessment of impact over time |
| **MAO** | Maximum Acceptable Outage — synonym for MTPD in some glossaries |
| **WRT** | Work Recovery Time — time to validate and re-enter data after technical recovery |

SalisAuto's working assumption: RTO + WRT must be less than MTPD with a 50% margin. Quoted RTOs in this theme include WRT unless explicitly separated.

---

## 3. Business Impact Analysis (BIA) Methodology

### 3.1 The BIA as the foundation document

The BIA is the analytic foundation of every other document in this theme. Without it, RTO and RPO targets are guesses; with it, they are defensible quantitative outputs that the board, the auditor and the insurer can read. SalisAuto refreshes the BIA every 12 months or after any material change (acquisition, new module, new geography, new tier-1 customer).

### 3.2 The five-step methodology

**Step 1 — Inventory business processes.** A workshop with each department head produces a list of processes the business performs. SalisAuto's current inventory has 87 processes grouped into 14 process families (Customer Onboarding, Work Order Lifecycle, Invoice & ZATCA Clearance, Payment Processing, Inventory Replenishment, Payroll, etc.).

**Step 2 — Map dependencies.** For each process, document the technical systems, the people (by role, not name), the third-party services, the physical locations and the inbound/outbound data flows. The output is a dependency graph rendered in Mermaid and stored alongside the BIA.

**Step 3 — Score impact over time.** For each process, score the impact at 1 hour, 4 hours, 24 hours, 72 hours and 7 days across five impact categories: Financial, Customer, Regulatory, Operational, Reputational. The scoring scale is 0 (none) to 5 (existential). The peak score across categories at each time horizon is the process's impact curve.

**Step 4 — Derive RTO and RPO.** The RTO for each process is the time horizon at which the impact curve first crosses an organisationally-agreed pain threshold (SalisAuto uses Score 3 — "significant impact requiring executive attention"). The RPO is derived from the regulatory and operational data-tolerance analysis (ZATCA requires invoices within 24h of issuance, so RPO must be less than 24h; customer expectation for vehicle status is sub-hourly during business hours, so RPO must be less than 1h during business hours).

**Step 5 — Validate and publish.** The output is reviewed by the CFO (for financial impact assumptions), CISO (for regulatory and reputational), COO (for operational), CMO (for customer) and CEO (final sign-off). The published BIA drives BCP priorities, DR architecture investment, insurance limits and exercise scenarios.

### 3.3 SalisAuto BIA — top-10 critical processes (excerpt)

| Rank | Process | Impact @ 4h | RTO | RPO | Critical Dependencies |
|------|---------|------------|-----|-----|----------------------|
| 1 | Work order creation & update | 5 (existential at 24h) | 2h | 15min | Neon DB, app servers, auth |
| 2 | Invoice issuance + ZATCA clearance | 5 | 2h | 15min | Neon DB, ZATCA API, signing certs |
| 3 | Payment capture (Mada/Stripe) | 5 | 2h | 15min | Stripe/Mada, Neon DB |
| 4 | Customer SMS notifications | 3 | 4h | 1h | Twilio, app servers |
| 5 | Technician mobile app | 4 | 2h | 15min | API, auth, mobile gateway |
| 6 | AI service advisor | 1 | 24h | 24h | OpenAI, embeddings DB |
| 7 | Reporting & dashboards | 2 | 8h | 4h | Analytics DB, BI layer |
| 8 | Parts replenishment | 3 | 8h | 4h | ERP, supplier APIs |
| 9 | Payroll | 4 (at month-end) | 24h | 24h | HR DB, payroll vendor |
| 10 | Internal email/chat | 3 | 4h | 1h | Google Workspace, Slack |

The full BIA covers 87 processes and lives in `_ORGANIZED/business/bia_2026.xlsx` (the canonical XLSX is the system of record; the narrative is here).

---

## 4. SalisAuto's Resilience Maturity

### 4.1 The five-level maturity model

| Level | Name | Description | SalisAuto Status |
|-------|------|-------------|------------------|
| 1 | Reactive | No plan; recovery improvised during incidents | Past — pre-2024 |
| 2 | Documented | BCP/DR documents exist but not exercised | Past — 2024 |
| 3 | Tested | Annual exercise; runbooks proven once | **Current — 2025–26** |
| 4 | Embedded | Quarterly exercises; metrics tracked; ISO 22301 aligned | **Target — end-2026** |
| 5 | Optimised | Continuous chaos engineering; certified; insurer-discount level | Target — 2028 |

### 4.2 Gap to Level 4

To move from Level 3 (Tested) to Level 4 (Embedded), the deliverables in flight are:

- Quarterly tabletop exercises (now scheduled — see `03_tabletop_exercise_scenarios.md`)
- Live DR drill annually with full region cutover (next: October 2026)
- BIA refresh on a 12-month cycle (next: March 2026)
- BCM steering committee minuted monthly (started January 2026)
- Exercise findings tracked in a remediation register with named owners and SLA

### 4.3 What Level 5 looks like

Level 5 is chaos-engineering driven: production traffic is routed through fault-injection layers; resilience is continuously, not periodically, tested; insurers offer discounted premiums because the loss-experience is measurably lower. This is a 2028 target tied to SalisAuto crossing 1,000 paying tenants.

---

## 5. Resilience Architecture at a Glance

### 5.1 The four-tier stack

```
Tier 1 — Prevention      | Patching, hardening, MFA, network segmentation,
                         | least-privilege, secure coding, training
                         |
Tier 2 — Detection       | SIEM, anomaly alerts, audit logs, fraud rules,
                         | uptime monitoring, customer reports
                         |
Tier 3 — Containment     | Runbooks, IR team, isolated network, kill switches,
                         | feature flags, region pinning
                         |
Tier 4 — Recovery        | Backups, cross-region replicas, infrastructure-
                         | as-code, BCP activation, alternate work locations
```

### 5.2 Geographic and cloud-region posture

The production platform is hosted on AWS with primary region `me-south-1` (Bahrain — the KSA-adjacent region for data-residency compliance) and warm-standby in `eu-central-1` (Frankfurt). The Neon Postgres tier replicates continuously; the application tier deploys via Pulumi IaC to either region within 40 minutes. Static assets and customer-uploaded files are stored in S3 with cross-region replication enabled. The DR runbook for full region failover is in `02_disaster_recovery_runbooks.md` §2.

### 5.3 Data protection posture

- Continuous PITR on Neon (15-minute granularity, 30-day window)
- Daily incremental snapshot to S3 in `eu-central-1`
- Weekly full pg_dump to S3 in `eu-central-1` and encrypted offline copy
- Monthly archival snapshot retained 7 years (regulatory)
- All backups encrypted with KMS keys held in a separate AWS account
- Backup restoration tested quarterly per `_ORGANIZED/operations/backup_and_recovery.md`

### 5.4 People posture

- All on-call engineers carry company-paid phones with PagerDuty
- Each critical role has a documented primary, secondary and tertiary holder
- Succession plans for the C-suite (board-reviewed annually)
- A "follow-the-sun" rotation pulls in two contracted engineers in Manila for the KSA night shift, reducing mean time to acknowledge to under 7 minutes

---

## 6. RTO / RPO Targets per Service

The platform is decomposed into 22 logical services, each with explicit targets. These are derived from the BIA and form the engineering contract that the DR runbooks must deliver against.

### 6.1 Platform-wide headline targets

- **RTO: 2 hours** for the production platform (work orders, invoicing, payments)
- **RPO: 15 minutes** for the same scope
- **MTPD: 8 hours** before customer SLA penalties and ZATCA escalation begin

### 6.2 Service-level targets

| Service Group | RTO | RPO | MTPD | Notes |
|---------------|-----|-----|------|-------|
| Core platform (work orders, invoicing) | 2h | 15min | 8h | Headline contract |
| Authentication | 1h | 0 | 4h | Stateless, recover from IaC |
| ZATCA clearance pipeline | 2h | 15min | 24h | ZATCA grace = 24h |
| Payment processing | 2h | 0 | 4h | Stripe/Mada are external |
| Customer mobile app API | 4h | 1h | 24h | Read-mostly during outage |
| Technician mobile app API | 2h | 15min | 8h | Offline mode designed in |
| AI service advisor | 24h | 24h | N/A | Graceful degradation |
| SMS notifications | 4h | 1h | 24h | Twilio is external |
| Reporting / BI | 8h | 4h | 7d | Non-realtime |
| Internal admin tools | 8h | 4h | 7d | Staff-only |
| Marketing site | 12h | 24h | 14d | Cached, static |
| Documentation portal | 24h | 24h | 14d | Cached, static |

### 6.3 Where these come from

Each target traces back to a BIA process row. The targets are not negotiated downward by engineering; they are derived from business impact and the engineering investment follows. When engineering cannot meet a target within budget, the gap is escalated to the resilience steering committee for risk acceptance or budget increase.

---

## 7. The Resilience Programme Calendar

### 7.1 Annual cadence

```
JAN | BIA refresh planning            JUL | Mid-year programme review
FEB | BIA workshops (depts)            AUG | Tabletop #3 — Insider threat
MAR | BIA publish; Tabletop #1 — Cyber SEP | Backup restoration test
APR | Insurance renewal prep           OCT | Live DR drill (region failover)
MAY | Tabletop #2 — Region outage     NOV | Tabletop #4 — Key-person loss
JUN | Internal audit of BCM           DEC | Annual board report on resilience
```

### 7.2 Weekly cadence

- Monday: on-call handover; incident review
- Wednesday: backup verification report
- Friday: dependency-health report (third-party SaaS status)

### 7.3 Monthly cadence

- BCM steering committee (CEO, CTO, COO, CISO, CFO, CMO)
- Patch compliance review
- Vendor risk update from procurement

---

## 8. Roles & Responsibilities (RACI)

### 8.1 Programme-level RACI

| Activity | CEO | COO | CTO | CISO | CFO | CMO | Steering |
|----------|-----|-----|-----|------|-----|-----|----------|
| BCM Policy | A | C | C | C | C | C | R |
| BIA refresh | I | A | R | R | C | C | C |
| BCP authoring | I | A | C | C | I | C | R |
| DR runbook authoring | I | C | A | R | I | I | C |
| Tabletop facilitation | I | C | C | A/R | I | C | C |
| Crisis comms | C | C | I | C | I | A/R | C |
| Insurance | A | C | I | C | R | I | C |
| Annual board report | A | C | C | C | C | C | R |

(R = Responsible, A = Accountable, C = Consulted, I = Informed)

### 8.2 Incident-level roles

| Role | Title | Primary | Secondary |
|------|-------|---------|-----------|
| Incident Commander (IC) | Senior leader running the incident | CTO | COO |
| Technical Lead | Drives system recovery | VP Eng | Principal Eng |
| Comms Lead | Customer + media + regulator | CMO | Head of CS |
| Legal Lead | Regulatory + contractual | GC | External counsel |
| Scribe | Maintains incident log | On-call SRE | Engineering manager |
| Executive Liaison | Updates CEO/board | COO | CFO |

---

## 9. Tooling, Metrics & Reporting

### 9.1 Tooling

- **PagerDuty** — alerting and on-call schedule
- **StatusPage** — public customer-facing status
- **Linear** — incident ticket and remediation tracking
- **Slack** — incident war-room (channel `#inc-<date>-<short-name>`)
- **Zoom** — voice bridge for incidents (persistent `r.salisauto.com/ic` link)
- **Notion** — runbook home (mirrored to git for version control)
- **AWS Backup + S3 cross-region** — backup substrate
- **Pulumi** — IaC for infrastructure recovery
- **Vanta** — control evidence collection

### 9.2 Programme metrics

| KPI | Definition | Target | Current (Q1 2026) |
|-----|------------|--------|-------------------|
| RTO achievement | % of incidents meeting service RTO | 95% | 92% |
| RPO achievement | % of incidents within service RPO | 99% | 99.7% |
| MTTA | Mean time to acknowledge | < 7 min | 6.2 min |
| MTTR | Mean time to recover | < 90 min | 78 min |
| Backup success rate | % nightly backups verified | 100% | 99.8% |
| Tabletop completion | Quarterly exercises run | 4/yr | 1/yr (gap) |
| Plan currency | Days since last BCP/DR update | < 90 | 47 |
| Training currency | % staff with current BCM training | 100% | 89% |

### 9.3 Board reporting

The CEO presents a one-page resilience dashboard to the board quarterly. The dashboard contains: the eight KPIs above, the count of major incidents (P0/P1) in the quarter, status of the most recent exercise, status of the next exercise, top three resilience risks open, top three resilience investments proposed.

---

## 10. Continuous Improvement Loop

### 10.1 The remediation register

Every incident post-mortem, every exercise debrief, every internal audit finding produces remediation items. These are tracked in a single Linear project (`RESILIENCE-IMPROVE`) with:

- Owner (named individual, not role)
- Due date (max 90 days from creation)
- Severity (P0 = block next exercise; P1 = block next quarter; P2 = within 6 months)
- Status (Open / In Progress / Verified / Closed)
- Verification evidence (link)

The CISO reviews the register weekly; the steering committee reviews monthly; the board sees the open-item count quarterly.

### 10.2 The feedback flywheel

```
   Incident / Exercise
          |
          v
   Post-mortem (24-72h)
          |
          v
   Remediation items
          |
          v
   Implementation
          |
          v
   Verification (next exercise)
          |
          +-----> if effective: close
          |
          +-----> if not: re-open with new approach
```

### 10.3 What never gets closed without verification

A remediation item is never closed because the implementer says it is done. It is closed when the next exercise tests it, or when an artefact (passing test, runbook update with sign-off, completed training record) proves it. This rule keeps the register honest.

---

## 11. Use Cases

**Use case 1 — A new enterprise prospect's vendor risk team sends a 240-question questionnaire.** The compliance officer answers questions in the BCM section by pointing at this theme's documents: BCP date and version, BIA scope, RTO/RPO targets per service, exercise schedule and most recent results, ISO 22301 alignment plan. Response time falls from two weeks to two days.

**Use case 2 — A junior on-call engineer receives a 03:00 page that the primary region is unreachable.** They open the AWS-region-outage runbook in `02_disaster_recovery_runbooks.md` §2, execute the documented steps from `pulumi up --stack eu-central-1` onwards, and bring the platform up in the standby region within the 2-hour RTO. The named incident commander is paged in parallel.

**Use case 3 — The board asks "what would happen if our CTO were hit by a bus tomorrow?"** The COO references the key-person succession matrix in §1 of the BCP and the dedicated runbook in `02_disaster_recovery_runbooks.md` §4. Successors are named, scoped authorities documented, the externalised "tribal knowledge" inventory (architecture decisions, vendor relationships, undocumented credentials) is shown.

**Use case 4 — A customer's parts database is accidentally truncated by a misconfigured migration.** The on-call engineer follows the database-corruption runbook in `02_disaster_recovery_runbooks.md` §3, uses Neon PITR to restore to a branch 30 minutes prior to the truncation, extracts the affected rows and merges them back into production, then files a post-mortem and a remediation item to prevent recurrence.

**Use case 5 — A ransomware crew encrypts the analytics-warehouse server before the on-call engineer can isolate it.** The CISO activates the ransomware runbook in `02_disaster_recovery_runbooks.md` §5, the crisis comms plan in `04_crisis_communications_plan.md` is triggered, the insurance broker is engaged within the contractual one-hour window per `05_insurance_coverage.md`, regulators (CITC, NDMO) are notified per the 72-hour PDPL clock, and customer-facing comms are pre-drafted.

---

## 12. Related Topics

- `_ORGANIZED/operations/backup_and_recovery.md` — substrate for §3.3 of every DR runbook
- `_ORGANIZED/security_compliance/security_audit_and_hardening.md` — incident response 5-phase framework
- `_TOPIC_FULL/12_security_and_hardening.md` — security controls baseline
- `_TOPIC_FULL/23_operations_runbooks.md` — operational runbook style reference
- `_TOPIC_EXPANSION_FULL/theme_10_risk_management/` — the risk register that feeds resilience
- `_TOPIC_EXPANSION_FULL/theme_11_audit_compliance_playbooks/02_iso_27001_audit_prep.md` — A.5.29 evidence linkage

## 13. Sources

- ISO 22301:2019 — *Security and resilience — Business continuity management systems — Requirements*
- ISO/TS 22317:2021 — *Guidelines for business impact analysis*
- ISO 22313:2020 — *Security and resilience — Business continuity management systems — Guidance*
- ISO/IEC 27031:2011 — *ICT readiness for business continuity*
- NIST SP 800-34 Rev. 1 — *Contingency Planning Guide for Federal Information Systems*
- NIST SP 800-84 — *Test, Training, and Exercise Programs*
- NCA-ECC Domain 5 — *Cybersecurity Resilience* (KSA)
- SAMA Cyber Security Framework, Section 3.3.13 (Business Continuity Management)
- `_ORGANIZED/operations/backup_and_recovery.md`
- `_TOPIC_FULL/12_security_and_hardening.md`
- `_TOPIC_FULL/23_operations_runbooks.md`

## 14. Audiences

- **CEO** — governance, board reporting, programme sponsorship
- **COO** — BCP ownership, BIA leadership, operational continuity
- **CTO** — DR ownership, RTO/RPO engineering accountability
- **CISO** — cyber-incident response, tabletop facilitation
- **CFO** — insurance, financial impact modelling
- **CMO** — crisis communications, customer and press management
- **Board** — quarterly resilience dashboard, annual programme approval
- **Enterprise customers' vendor-risk teams** — BCM evidence pack
- **Auditors (ISO 22301, ISO 27001, SOC 2)** — control evidence linkage
- **On-call engineers** — runbook executability
- **HR** — key-person succession, alternative-location logistics
- **Insurers** — risk-rating and premium discussions
