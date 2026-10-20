# Business Resilience Capability — SalisAuto / SLIS-GMS

## Executive Summary
Resilience is the capability to absorb shocks (cyber attack, supply disruption, key-person loss, geopolitical event, pandemic, natural disaster, regulatory upheaval) and continue serving customers within acceptable degradation. SalisAuto's resilience cannot be a binder; it must be a tested, instrumented operating capability. This document defines the resilience framework: Business Impact Analysis (BIA), Recovery Time/Point Objectives (RTO/RPO) per service line, crisis management organization, the resilience exercise schedule, the relationship between IT DR and business BCP, and continuous improvement loop. Goal: every Tier-1 service can resume to minimum viable operation within its RTO; no scenario worse than 24 hours customer-facing outage for core workshops; tested quarterly.

## Table of Contents
1. Resilience Framework and Threat Taxonomy
2. Business Impact Analysis (BIA)
3. RTO/RPO and Recovery Strategies
4. Crisis Management Organization
5. Exercise and Testing Program
6. Communications During Incidents
7. Continuous Improvement and Maturity Path

## 1. Resilience Framework and Threat Taxonomy
We segment threats by category to design proportionate responses:

| Category | Examples |
|----------|----------|
| Cyber | Ransomware, data breach, DDoS, BEC |
| Operational | Workshop fire, equipment failure, key supplier failure |
| Technology | Cloud outage, system data corruption, network failure |
| People | Pandemic, mass key-person departure, labor action |
| Physical | Earthquake (low KSA), severe weather, civil disturbance |
| Geopolitical | Regional conflict spillover, sanctions, border closure |
| Regulatory | Sudden law/regulation change, license revocation |
| Financial | Bank failure, currency event, customer mass-default |

For each category we maintain a playbook with: detection signals, escalation triggers, immediate actions, communication templates, recovery sequence, post-incident review.

## 2. Business Impact Analysis (BIA)
BIA is the foundation; performed annually with critical service owners.

**Process:**
1. List all business services (~40 at SalisAuto: workshop operations per location, parts supply, customer portal, inspection app, billing/ZATCA invoicing, payroll, CRM, etc.)
2. For each, document:
   - Owner
   - Customers served (internal/external)
   - Downstream dependencies
   - Maximum Tolerable Period of Disruption (MTPD)
   - Recovery Time Objective (RTO) — system restoration target
   - Recovery Point Objective (RPO) — acceptable data loss
   - Minimum viable operation (MVO) — what subset must come back first
   - Resource requirements for recovery (people, systems, facilities)
   - Workaround availability

**RTO/RPO categories:**
- Tier-1 (mission-critical): RTO ≤ 4 hours, RPO ≤ 15 min
- Tier-2 (important): RTO ≤ 24 hours, RPO ≤ 4 hours
- Tier-3 (standard): RTO ≤ 5 business days, RPO ≤ 24 hours
- Tier-4 (deferrable): RTO ≤ 30 days

Example mapping (illustrative):

| Service | Tier | RTO | RPO | MVO |
|---------|------|-----|-----|-----|
| Workshop bay operations | 1 | 4hr | n/a | Manual ticketing + paper SLAs |
| ZATCA e-invoicing | 1 | 4hr | 15min | Backup invoicing per regulator guidance |
| Parts catalog & inventory | 1 | 8hr | 1hr | Local hub manual issue |
| Customer portal | 2 | 24hr | 4hr | Phone/email customer service |
| Inspection app | 2 | 24hr | 4hr | Paper inspection |
| Payroll | 2 | 5 days | 24hr | Prior-month replication |

## 3. RTO/RPO and Recovery Strategies
For each Tier-1/Tier-2 service, recovery strategy documented:

```
RECOVERY STRATEGY ELEMENTS
- Primary operating state
- Backup state (hot/warm/cold)
- Failover trigger
- Failback plan
- Data backup approach
- Communication path
- Owner and deputy
- Last test date
- Last test outcome
```

**IT systems:** Multi-region cloud architecture for Tier-1 (active-active or active-passive depending on service). Backups encrypted, off-region, tested monthly via restore drills. Configuration-as-code enables rapid rebuild.

**Workshop operations:** Each Tier-1 workshop has a documented "manual mode" SOP — how to operate without digital systems for 24-48 hours. Paper templates pre-printed; cash float; phone tree.

**Parts logistics:** Inventory buffer policy per country (minimum 30-60 days top-100 SKUs); alternate-supplier list pre-validated; emergency procurement protocol.

**People:** Critical roles have a deputy identified; deputies tested via planned absence rotations.

## 4. Crisis Management Organization
**Crisis Management Team (CMT):** Activated for material incidents.
- Chair: CEO or COO (CEO for severity 1)
- Members: CFO, CCO, CTO, Head of HR, Head of Comms, Country Manager (if location-specific), Head of Legal/Compliance
- Logistics: rotating CMT coordinator (HRBP or chief of staff)

**Severity levels:**
- **Severity 1:** Existential / Board-level. Examples: major cyber breach, fatality, regulator action affecting license. CEO leads; Board notified immediately.
- **Severity 2:** Significant business disruption. Country-level CMT; CEO informed.
- **Severity 3:** Operational disruption containable at function/location. Function head leads.
- **Severity 4:** Minor, recorded but no CMT activation.

**Activation protocol:** Any of CEO, COO, CTO, CCO, Head of Security can declare. Activation triggers war-room (physical or virtual), incident commander assignment, communication cascade.

**War room:** Documented location (Riyadh HQ Room A; Dammam backup; virtual fallback). Tooling: pre-built incident channel in Slack/Teams; pre-built status page; pre-loaded contact lists.

## 5. Exercise and Testing Program
Resilience plans untested are theatre. Quarterly testing schedule:

| Quarter | Test type |
|---------|-----------|
| Q1 | IT DR failover drill (Tier-1 system) |
| Q2 | Tabletop scenario (cyber breach) |
| Q3 | Workshop manual-mode live drill (one location) |
| Q4 | Full-scale crisis simulation (Severity 2 scenario) |

Each test produces a written report: scenario, participants, what worked, what failed, action items, owners, due dates.

**Test design principles:**
- Realistic timing (no 9am-5pm assumptions; some tests at 3am or weekend)
- Real participants in real roles
- Inject realistic uncertainty (information missing, contradictory)
- Outside observer for post-test debrief

**Annual external review:** Independent consultant reviews resilience program every 18-24 months.

## 6. Communications During Incidents
Comms during crisis is where reputations are made or destroyed. Three audiences, three plans:

**Customers:**
- Status page updated within 30 minutes of severity 1/2 incident detection
- Email/SMS to affected customers within 2 hours (severity 1) / 4 hours (severity 2)
- Tone: factual, action-oriented, with clear next-update commitment
- Bilingual (Arabic + English) baseline; French for Morocco; local language always

**Employees:**
- Internal slack/teams channel updated continuously
- All-hands within 4 hours for severity 1
- Manager cascade with talking points
- Anti-rumor: leadership visibility, factual clarity

**Regulators and Board:**
- Severity 1: regulator notification per regulatory timeline (PDPL: 72 hours for breach; sector-specific others)
- Board notification: immediate for severity 1, within 24 hours for severity 2
- Documentation: full timeline preserved for after-action

Pre-built templates reduce decision overhead during the crisis itself.

## 7. Continuous Improvement and Maturity Path
**After-Action Review (AAR):** Within 14 days of every Sev-1/Sev-2 incident. Structured: timeline, what worked, what failed, root cause(s), action items. AARs published internally for learning.

**Maturity model (5 levels):**
1. Reactive: plans exist, untested
2. Documented: plans tested annually
3. Integrated: BCP/DR aligned with operations; quarterly testing
4. Measured: metrics-driven; recovery achieved at RTO targets in tests
5. Adaptive: anticipatory; scenarios continuously updated

SalisAuto target: Level 3 by Year 1, Level 4 by Year 3.

**Annual resilience report** to Board: maturity assessment, BIA refresh outcomes, exercise outcomes, incident history, top-5 residual risks.

## Three Use Cases
1. **Khurais workshop fire (operational).** Severity 2. CMT activated within 90 minutes. Customer notifications within 4 hours; existing vehicles redirected to alternate locations. Operations restored to MVO at alternate hub within 8 hours; full restoration to Khurais within 22 days (insurance + rebuild). Customer churn from event: <2%; AAR identified facility separation improvements.
2. **Cloud provider regional outage.** Severity 2. Tier-1 customer portal failed over to secondary region within 8 minutes (automated). Inspection app had 22 minutes degraded service before failover (manual; AAR action item: automate). Total customer impact ~30 minutes; no SLA breach. Post-incident credit from cloud provider received.
3. **PDPL data breach simulation (Q2 tabletop).** Simulated exfiltration of 4,000 customer records. CMT activated; 72-hour notification process exercised; customer comms drafted; regulator contact tested. AAR found gap in SDAIA contact escalation; action: pre-cleared contact paths established. Six months later, real incident handled smoothly.

## Related Topics
- `12_third_party_risk_management.md` — vendor failure scenarios
- `theme_12/...` — DR / BCP tabletop family
- `theme_16/05_cybersecurity_incident_journey.md` — cyber-specific journey
- `theme_17/02_kpi_okr_design.md` — resilience as a board KPI

## Sources
- ISO 22301 (Business Continuity Management)
- NIST SP 800-34 (Contingency Planning Guide)
- Internal BIA outputs FY25
- Tabletop exercise reports FY24-FY25

## Audiences
Primary: CTO, COO, Head of Security, CMT members, Board Risk Committee.
Secondary: Service owners, Country Managers, IT operations, Communications.
