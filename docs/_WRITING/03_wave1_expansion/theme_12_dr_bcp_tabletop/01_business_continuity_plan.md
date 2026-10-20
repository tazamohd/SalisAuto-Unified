# SalisAuto Business Continuity Plan (BCP) — Master Document

## Executive Summary

This document is the master Business Continuity Plan for SalisAuto / SLIS-GMS. It is the operational artefact that the COO activates when a disruption — technical, physical, human, or external — threatens SalisAuto's ability to deliver its services to customers, meet its regulatory obligations, or protect its people. The BCP is built on the Business Impact Analysis completed in March 2026, aligns to ISO 22301:2019 clauses 8.3 (BCP) and 8.4 (procedures), and is exercised quarterly through the tabletop programme. It identifies 12 critical processes with explicit RTO/RPO targets, names primary, secondary and tertiary personnel for each of 19 key roles, sets out a five-tier communications tree covering 6,300 stakeholders, designates two alternative work locations (Riyadh Olaya and Jeddah Tahlia), specifies regulatory notification timelines for ZATCA, CITC, NDMO, SAMA and the Ministry of Commerce, and binds the company to a calendar of quarterly tabletops, annual live DR drills and an annual board review. The plan is owned by the COO with the CEO as ultimate sponsor; it is reviewed every 90 days and re-published when changed; it is signed by the CEO on the front page; it is exercised, not shelved.

## Table of Contents

1. Plan Activation
2. Critical Processes & RTO/RPO Register
3. Key Personnel Matrix (Primary / Secondary / Tertiary)
4. Communications Tree
5. Alternative Work Locations
6. Regulatory Notification Requirements
7. Operational Continuity Strategies
8. Resource & Logistics Continuity
9. Plan Maintenance Cadence
10. Annual Exercise Schedule
11. Use Cases
12. Related Topics
13. Sources
14. Audiences

---

## 1. Plan Activation

### 1.1 Activation authority

The BCP is activated by any of the following individuals acting as Incident Commander (IC):

| Activator | Role | Conditions |
|-----------|------|-----------|
| CEO | Final authority | Any time |
| COO | Plan owner | Any operational, physical or third-party disruption |
| CTO | DR authority | Any technical disruption breaching service RTO |
| CISO | Security authority | Any confirmed or suspected security incident, P1 or above |
| On-call SRE | Initial activator | When BCP-triggering signal is observed; must escalate to one of the above within 15 minutes |

Activation is a verb, not a permission slip — when in doubt, activate. The cost of an unnecessary activation is a wasted hour of executive time; the cost of a missed activation is hours of unstructured chaos.

### 1.2 Activation triggers

The BCP is activated when one or more of the following is observed:

- Loss of access to the production platform exceeding 15 minutes (the soft trigger; auto-paged)
- Confirmed compromise of any production system
- Loss of access to either Riyadh or Jeddah office (fire, flood, civil-disturbance, government order)
- Death, serious injury, sudden incapacity or sudden unavailability of any C-suite executive
- A regulator (ZATCA, CITC, NDMO, SAMA) issues a binding instruction (e.g. take-down, freeze, audit on premises)
- Multi-hour outage of a tier-1 dependency (Neon, AWS me-south-1, Stripe, Twilio, OpenAI) without recovery ETA
- A weather, geopolitical or public-health event materially affecting staff availability
- Any event the IC believes warrants activation

### 1.3 Activation procedure

```
1. Page IC + Tech Lead + Comms Lead + Scribe via PagerDuty Resilience escalation policy
2. IC opens Slack channel: #inc-YYYYMMDD-shortname (template auto-creates from PD)
3. Scribe starts the incident log (Notion template: "BCP Incident Log")
4. IC opens Zoom bridge: https://r.salisauto.com/ic (always-on)
5. IC sends initial CEO notification (template § 4.4)
6. Comms Lead drafts external holding statement (see 04_crisis_communications_plan.md)
7. Tech Lead initiates the relevant DR runbook (see 02_disaster_recovery_runbooks.md)
8. Insurance broker engaged if event is potentially insurable (see 05_insurance_coverage.md)
9. Hourly status updates until IC stands the BCP down
10. Post-incident review within 72 hours
```

### 1.4 De-activation

The BCP is stood down only by the IC, who confirms:

- All critical processes are within RTO/RPO of normal operation
- All staff are accounted for and safe
- All regulatory notifications required by triggered timelines have been completed or scheduled
- All customer communications have been issued
- A post-incident review is scheduled
- A formal stand-down message is broadcast on the Slack channel and the customer status page

---

## 2. Critical Processes & RTO/RPO Register

### 2.1 Process tier definitions

| Tier | Label | RTO | RPO | Meaning |
|------|-------|-----|-----|---------|
| T1 | Mission-critical | ≤ 2h | ≤ 15min | Business cannot operate without these |
| T2 | Operationally critical | ≤ 4h | ≤ 1h | Customer experience materially degrades |
| T3 | Business important | ≤ 8h | ≤ 4h | Recoverable workaround possible |
| T4 | Administrative | ≤ 24h | ≤ 24h | Internal-only impact |
| T5 | Non-critical | ≤ 7d | ≤ 7d | Can be deferred |

### 2.2 Critical process register (top 12 of 87)

| # | Process | Owner | Tier | RTO | RPO | MBCO | Strategy |
|---|---------|-------|------|-----|-----|------|----------|
| 1 | Work order creation/update | COO | T1 | 2h | 15min | Pen-and-paper at branch | DR runbook §2 + paper fallback kit |
| 2 | Invoice issuance & ZATCA clearance | CFO | T1 | 2h | 15min | Manual invoice + offline ZATCA queue | DR runbook §6 |
| 3 | Mada/Stripe payment capture | CFO | T1 | 2h | 0 | Card-machine fallback at branch | Vendor failover |
| 4 | Authentication (login) | CTO | T1 | 1h | 0 | Emergency master key + offline tokens | IaC re-deploy |
| 5 | Technician mobile app | COO | T1 | 2h | 15min | Offline mode + cached job sheet | App ships with 24h cache |
| 6 | Customer-facing SMS | CMO | T2 | 4h | 1h | WhatsApp manual + branch desk | Vendor failover Twilio→Unifonic |
| 7 | Inventory / parts lookup | COO | T2 | 4h | 1h | Printed daily inventory list | Daily PDF export |
| 8 | Customer mobile app | CMO | T2 | 4h | 1h | Web fallback at branch desk | Read replica |
| 9 | Reporting & BI | CFO | T3 | 8h | 4h | Manual aggregation by finance | Async restore |
| 10 | Internal email / Slack | COO | T3 | 4h | 1h | Phone tree + WhatsApp | Google Workspace BAA |
| 11 | Payroll processing | CFO | T3 | 24h | 24h | Manual bank transfer for emergencies | Vendor failover Mudad→manual |
| 12 | AI service advisor | CTO | T4 | 24h | 24h | "AI temporarily unavailable" banner | Graceful degradation |

The full 87-process register lives in `_ORGANIZED/business/bcp_process_register_2026.xlsx`.

### 2.3 Minimum Business Continuity Objectives (MBCO)

For each T1 process, the MBCO defines what "still operating" looks like during a major disruption. SalisAuto's MBCO is:

> *During any disruption, every branch must be able to (a) accept a customer's vehicle, (b) issue a paper job sheet, (c) accept a payment by card machine or cash, and (d) issue a manual invoice that will be backfilled into ZATCA within 24 hours of system recovery.*

This is achievable with a printed "paper fallback kit" stored in a sealed binder at each branch and refreshed quarterly. The kit contains: 200 numbered job-sheet templates, 200 manual-invoice templates with pre-printed VAT and CR numbers, a laminated price list, instructions for the card machine in standalone mode, instructions for re-entering data after recovery, and contact numbers for the operations director and the head office.

---

## 3. Key Personnel Matrix (Primary / Secondary / Tertiary)

### 3.1 The succession principle

No critical role has a single point of failure. Every role has a named primary, a named secondary trained to step in within 4 hours, and a named tertiary trained to step in within 24 hours. The matrix is reviewed quarterly; new hires into critical roles trigger an immediate matrix update.

### 3.2 Executive succession matrix

| Role | Primary | Secondary | Tertiary |
|------|---------|-----------|----------|
| CEO | M. Al-Salis | COO (acting) | Board Chair |
| COO | F. Al-Otaibi | VP Operations | Director, KSA |
| CTO | A. Bin Khalid | VP Engineering | Principal Engineer, EU |
| CISO | R. Hadi | Head of Security Engineering | External vCISO (under retainer) |
| CFO | L. Tanaka | Director of Finance | External CPA (under retainer) |
| CMO | S. Park | Head of Brand | Head of Customer Marketing |
| GC | (vacant — external) | External counsel firm (Baker Hadi) | Board Audit Chair |

### 3.3 Engineering succession matrix

| Role | Primary | Secondary | Tertiary |
|------|---------|-----------|----------|
| Head of Platform | Y. Suzuki | Staff SRE (KSA) | Staff SRE (EU) |
| Head of Data | P. Ravi | Senior Data Engineer | Analytics Lead |
| Head of Security Eng. | T. Mendez | Senior AppSec | External pen-test firm |
| Release Manager | C. Park | Engineering Manager | VP Engineering |
| Database SME | J. Ohno | Senior Backend Engineer | Neon TAM |
| ZATCA Pipeline SME | K. Yusuf | Senior Integration Engineer | External ZATCA consultant |

### 3.4 Operations succession matrix

| Role | Primary | Secondary | Tertiary |
|------|---------|-----------|----------|
| Director, Riyadh Office | N. Al-Mutairi | Branch Manager #1 | Branch Manager #2 |
| Director, Jeddah Office | H. Al-Ghamdi | Branch Manager #4 | Branch Manager #5 |
| Head of Customer Success | E. Diaz | Senior CSM | CSM-2 |
| Head of HR | M. Lin | HR Business Partner | External HR consultancy |
| Head of Procurement | R. Stanley | Procurement Lead | CFO |
| Head of Facilities | A. Castro | Facilities Officer | External property manager |
| Payroll SME | F. Yusop | Director of Finance | External payroll firm (Mudad partner) |

### 3.5 Externalised tribal knowledge

For each role, the primary maintains a "tribal knowledge" document covering:

- Vendor relationships and contact names
- Undocumented system quirks and historical context
- Stakeholder relationships ("CFO calls X at the bank, never Y")
- Open negotiations and their states
- Credentials and access details (in 1Password vault, not the document)
- Decisions in flight

The document is reviewed by the secondary monthly and updated by the primary at least quarterly. The CISO audits document currency in the BCM internal audit each June.

### 3.6 Key-person death/serious-incapacity protocol

The runbook for a key-person loss event is in `02_disaster_recovery_runbooks.md` §4. The HR-led human dimension — bereavement support, family liaison, internal announcement — is documented in `_ORGANIZED/business/people/bereavement_protocol.md` and referenced from there.

---

## 4. Communications Tree

### 4.1 Five-tier tree

```
                                    +-----------+
                                    |    CEO    |
                                    +-----+-----+
                                          |
            +----------+----------+-------+-------+----------+----------+
            |          |          |               |          |          |
        +---v---+  +---v---+  +---v---+      +----v----+ +---v---+ +---v---+
        |  COO  |  |  CTO  |  | CISO  |      |   CFO   | |  CMO  | |  GC   |
        +---+---+  +---+---+  +---+---+      +----+----+ +---+---+ +---+---+
            |          |          |               |          |          |
   +--------+-----+    +--+       +-+             +-----+    +---+      +
   |   Branch    |       |         |                    |        |
   |   Directors |    Engineering  Security             Finance  Mktg
   |   (12)      |    leads (8)    leads (4)            leads(3) leads(4)
   +-----+-------+
         |
   Branch staff
   (350)
```

### 4.2 Activation channels

| Channel | Use | Primary | Fallback |
|---------|-----|---------|----------|
| PagerDuty | Activate IC + Tech Lead + Scribe | Always | Direct phone |
| Phone (voice) | Executive-to-executive | Always | WhatsApp |
| Slack #inc-* | War-room coordination | Always | Zoom voice |
| Zoom bridge | Voice coordination | r.salisauto.com/ic | Phone bridge +966 11 xxx |
| Email | External authoritative comms | Mimecast | Tertiary G-Workspace tenant |
| WhatsApp Business broadcast | Branch staff (mass) | Always | SMS broadcast via Unifonic |
| SMS broadcast | All-staff (mass, last resort) | Unifonic | Twilio |
| Customer email | Customer comms | SendGrid | Backup SendGrid sub-account |
| Customer SMS | Customer comms | Twilio | Unifonic |
| Status page | Public status | status.salisauto.com | Twitter/X backup |
| Twitter/X | Public, when SP down | @SalisAuto | LinkedIn page |

### 4.3 Internal communications cadence during an incident

- **T+0** — IC paged
- **T+15min** — IC sends "BCP activated" message to executive tier
- **T+30min** — Executive tier sends "incident in progress, no action required yet" to direct reports
- **T+60min** — First hourly executive update from IC
- **Every 60min thereafter** — IC hourly update until stand-down or daily transition
- **Daily transition (if multi-day)** — IC sends end-of-day summary + next-day plan
- **Stand-down** — IC sends formal stand-down to all tiers

### 4.4 Customer communication policy

- **Status page update** — within 15 minutes of P1/P0 acknowledgement
- **Customer email** — within 1 hour for any incident affecting >5% of tenants
- **Personalised tenant outreach** — within 4 hours for any tenant materially affected
- **SLA-credit notification** — within 5 business days of resolution
- **Post-mortem (public summary)** — within 14 days for any P0

Templates are in `04_crisis_communications_plan.md`.

### 4.5 Regulator communication policy

See §6 for timelines. The GC (or external counsel acting for the role) authorises every regulator communication; the CEO co-signs anything in writing.

### 4.6 Press communication policy

The CMO is the single press spokesperson. All press enquiries are routed to `press@salisauto.com`. No engineering, support or branch staff speak to press; staff are trained quarterly on this policy. Pre-approved holding statements are in `04_crisis_communications_plan.md`.

---

## 5. Alternative Work Locations

### 5.1 Primary, secondary, tertiary sites

| Site | Address | Role | Capacity | Activation Time |
|------|---------|------|----------|-----------------|
| HQ Riyadh — Olaya Tower | Olaya St, Riyadh | Primary | 140 desks | n/a |
| HQ Jeddah — Tahlia Office | Tahlia St, Jeddah | Secondary | 60 desks | 4 hours |
| Manila — Makati office (contractor) | Makati, Philippines | Tertiary (eng only) | 20 desks | 24 hours |
| Work-from-home | Distributed | Universal fallback | All staff | Immediate |
| Co-working contingency — IWG / Regus | Riyadh KAFD + Jeddah Corniche | Surge capacity | 60 desks total | 48 hours |

### 5.2 Loss-of-HQ scenario

If Riyadh HQ becomes unusable (fire, flood, civil disturbance, building closure):

1. IC declares HQ-loss; activates Jeddah as command site
2. Riyadh-based staff are notified via WhatsApp broadcast to work from home for the next 72 hours
3. Critical executives travel to Jeddah within 24h (pre-booked corporate hotel block on retainer)
4. The IWG/Regus pre-arranged surge contract is activated for 30 desks in Riyadh KAFD within 48 hours for staff who cannot work from home
5. Branch operations continue uninterrupted (branches are independent of HQ for daily ops)
6. Within 7 days, an interim HQ lease is signed (a list of three pre-screened buildings is maintained by Facilities)

### 5.3 Loss-of-both-sites scenario

If both HQ sites are unusable simultaneously (national emergency, multi-city event):

1. Universal work-from-home declared
2. Executive coordination via Zoom from any location
3. Manila contractor office serves as engineering command (UTC+8 overlap with KSA is 5 hours)
4. Branch operations continue independently
5. If no recovery possible within 14 days, board convenes to consider relocation

### 5.4 Branch operations independence

Each branch holds a 7-day operational kit:

- 200 paper job sheets and manual invoices
- Card terminal in standalone mode
- Branch-specific cash float
- Manual workshop calendar (paper)
- Manual stock-take sheets
- Contact list for head office, regional director, key suppliers
- Branch keys (held by branch manager, deputy manager and director)

Branches are explicitly designed to be operable without head-office connectivity for up to 7 days. This is exercised every 6 months at a randomly chosen branch.

### 5.5 Remote-work readiness

All knowledge-worker staff have:

- Company-provided laptop with full disk encryption
- VPN/Zero-Trust access to internal systems
- 4G/5G dongle or hotspot allowance for connectivity loss
- Quarterly remote-work day to validate setup
- Documented "go-bag" checklist (laptop, charger, dongle, phone, backup phone, 1Password emergency kit)

---

## 6. Regulatory Notification Requirements

### 6.1 KSA regulator notification matrix

| Regulator | Trigger | Deadline | Method | Owner |
|-----------|---------|----------|--------|-------|
| **NDMO** (PDPL) | Personal-data breach affecting any individual | 72 hours from detection | Letter via NDMO portal + email | CISO + GC |
| **NDMO** (PDPL) | High-risk personal-data breach | Notify data subjects "without undue delay" | Email to affected individuals | CISO + GC |
| **CITC** | Material cybersecurity incident affecting service availability | 24 hours | CITC incident-reporting portal | CISO |
| **ZATCA** | Inability to issue cleared e-invoices for > 24 hours | Within the 24-hour grace window | ZATCA hotline + portal | CFO |
| **SAMA** (if applicable — financial-services tenants) | Any disruption to payments or financial data | 1 hour acknowledgement, 24 hours formal report | SAMA Cyber Reporting platform | CISO + CFO |
| **MoCI** | Inability to perform commercial activity > 48 hours | "Promptly" | MoCI portal + letter | GC |
| **MoMRAH** (Municipality) | Loss of physical premises | Within 30 days | Municipality e-services | Facilities |
| **GAZT (Tax)** | Inability to file by deadline | Before the deadline | Tax portal | CFO |

### 6.2 Notification decision tree

```
                Incident detected
                       |
                       v
            Is there confirmed or likely
            unauthorised access to personal data?
                       |
        +--------------+--------------+
        | YES                         | NO
        v                             v
   NDMO 72-hour clock starts     Is service availability
   Notify data subjects if           materially affected?
   high-risk                              |
                                          v
                                Is the affected service
                                regulated (payments, telecom)?
                                          |
                              +-----------+-----------+
                              | YES                   | NO
                              v                       v
                       CITC 24-hour clock        Internal logging only
                       SAMA if financial
                       ZATCA if invoicing
```

### 6.3 EU/international notifications

For multi-country tenants under GDPR scope:

| Regulator | Trigger | Deadline | Owner |
|-----------|---------|----------|-------|
| Lead supervisory authority (under GDPR) | Personal-data breach | 72 hours | CISO + GC |
| Data subjects (if high-risk) | Personal-data breach | Without undue delay | CISO + GC |

### 6.4 Notification templates

Pre-approved notification letter templates for each regulator are in `04_crisis_communications_plan.md`. The CISO drafts; the GC reviews; the CEO co-signs. The 72-hour clock is the hardest deadline; the comms templates are pre-staged so drafting is editing, not authoring.

### 6.5 Notification log

Every notification — sent, received-acknowledgement, follow-up — is logged in the incident log and copied to the GC's regulatory file. This file is the evidence pack for any subsequent regulator audit.

---

## 7. Operational Continuity Strategies

### 7.1 Work-around hierarchy

For every T1 process, three layers of work-around are documented:

1. **Primary work-around** — alternate technical path (e.g. read-only replica, alternate vendor)
2. **Secondary work-around** — manual/paper process at branch level
3. **Tertiary work-around** — defer / queue / suspend with customer notification

### 7.2 Vendor-failover playbook

For each tier-1 third-party, a documented failover plan exists:

| Service | Primary | Secondary | Failover Time |
|---------|---------|-----------|---------------|
| Database | Neon (me-south-1) | Neon (eu-central-1 read replica) | 30 min |
| App hosting | AWS me-south-1 | AWS eu-central-1 | 90 min |
| Object storage | S3 me-south-1 | S3 eu-central-1 (cross-region replicated) | < 5 min |
| Payment | Stripe | Mada direct integration | 24 hours |
| SMS | Twilio | Unifonic | 4 hours |
| Email | SendGrid | Mailgun | 4 hours |
| LLM | OpenAI | Anthropic Claude (parity-tested) | < 1 hour |
| Embeddings | OpenAI text-embedding-3 | Cohere multilingual-v3 | 24 hours |
| Auth | Internal | Auth0 emergency tenant (cold) | 24 hours |
| DNS | Cloudflare | Route 53 (secondary zone synced) | < 30 min |

### 7.3 Sub-processor continuity

The sub-processor list (currently 23 sub-processors) is reviewed quarterly; each is scored on a continuity scorecard (uptime SLA, breach history, geographic concentration, criticality to SalisAuto). Sub-processors scoring "high-risk" are required to provide their own BCP attestation annually.

### 7.4 Supply-chain continuity

Hardware, peripherals and physical supplies for branches are dual-sourced — no branch depends on a single supplier for receipt paper, printer toner, card terminals or wi-fi routers. The minimum holding at each branch is 30 days of consumables.

---

## 8. Resource & Logistics Continuity

### 8.1 Finance continuity

- Emergency cash reserve: SAR 4M held in dedicated account, signatories: CEO, CFO, Board Chair (any two)
- Emergency credit line: SAR 10M committed facility (NCB / SAB syndicate)
- Petty-cash floats at each branch: SAR 5K (operational); SAR 20K (emergency, in safe)
- Payroll backup: manual SWIFT instructions templated and tested with bank; 90-day cash payroll feasible

### 8.2 IT logistics

- Spare laptops: 20 held at each HQ, pre-imaged
- Spare phones: 10 held at each HQ
- Replacement laptops shippable within 24 hours via DHL within KSA, 72 hours internationally
- Backup network gear (firewalls, switches) cold-spare at each HQ

### 8.3 People logistics

- Travel-and-stay corporate-rate agreement with two hotels in each major city
- Pre-booked block at four hotels for surge accommodation if Riyadh evacuated
- Visa/iqama files held in cloud (encrypted) and physical (Bahrain safety deposit box)
- Family emergency contact list maintained by HR, accessible to COO during incident

### 8.4 Insurance continuity

The insurance broker is on retainer and contactable within 1 hour. The cyber-insurance policy mandates contact within 24 hours of incident discovery. See `05_insurance_coverage.md` for the call-tree, the policy summary and the claim process.

---

## 9. Plan Maintenance Cadence

### 9.1 Review cycle

| Item | Frequency | Owner | Reviewer |
|------|-----------|-------|----------|
| Critical-process register | Quarterly | COO | CEO |
| Key-personnel matrix | Quarterly | COO | CEO |
| Communications tree | Quarterly | COO | CMO |
| Vendor failover plans | Quarterly | CTO | COO |
| Regulator notification matrix | Quarterly | GC | CISO |
| Alternative-locations list | Semi-annually | Facilities | COO |
| BIA | Annually | COO | CEO |
| Master plan (this document) | Semi-annually | COO | CEO + Board |

### 9.2 Triggers for off-cycle update

The plan is updated immediately on any of:

- New executive hire or departure
- New office or site closure
- Material change to product (new module entering T1)
- New regulator obligation (e.g. new SAMA framework)
- New tier-1 dependency
- Findings from any exercise or audit
- Findings from any real incident

### 9.3 Version control

The plan lives in git (`/docs/bcp/master_plan.md`) and is mirrored to Notion for read access. Every change is pull-requested, reviewed and signed off by the COO. The Notion mirror is regenerated automatically on merge. The current-version PDF is the artefact handed to auditors and enterprise prospects on request.

### 9.4 Distribution list

A copy of the master plan is held by:

- Every C-suite executive (laptop + offline encrypted USB)
- Branch directors (offline encrypted USB)
- Audit Chair (offline encrypted USB)
- External legal counsel (PDF in their secure file room)
- Insurance broker (PDF, redacted of personal data)

The offline copies are refreshed at every semi-annual review.

---

## 10. Annual Exercise Schedule

### 10.1 Cadence

```
Q1 — Tabletop #1: Cyber attack (ransomware)         March
Q2 — Tabletop #2: Region outage (AWS me-south-1)    May
Q2 — Live DR drill: backup restore                  June
Q3 — Tabletop #3: Insider threat / data exfil       August
Q3 — Live DR drill: full region failover            October
Q4 — Tabletop #4: Key-person loss (CEO)             November
Annual — Internal audit of BCM                      June
Annual — Board review of resilience programme       December
```

### 10.2 Exercise types

| Type | Description | Duration | Participants |
|------|-------------|----------|--------------|
| Tabletop (discussion) | Scenario-driven discussion of response | 3 hours | Executive + IR + Comms |
| Walkthrough | Step-by-step verification of runbook | 2 hours | Engineering on-call |
| Functional drill | Live execution of a specific runbook | 4 hours | Engineering + Ops |
| Full-scale exercise | Live failover of production-equivalent | 8 hours | All teams |

### 10.3 Annual board review

Every December, the COO presents to the board:

- The year's incident record (P0/P1 counts, RTO/RPO achievement)
- The year's exercise programme (completion, findings, remediation closure rate)
- Insurance utilisation
- Next year's risk forecast and proposed investments
- Any material changes to the plan

The board's resolution either approves the plan for the next year or directs material change.

---

## 11. Use Cases

**Use case 1 — A major water leak floods the Riyadh HQ overnight.** The Director, Riyadh activates the loss-of-HQ scenario at 06:00. WhatsApp broadcast sends staff home; critical executives travel to Jeddah on the 09:00 flight; IWG surge contract is activated by 14:00; branches operate unaffected. CEO notifies board by phone; CMO drafts customer "no service impact" reassurance.

**Use case 2 — A customer escalates a ZATCA filing failure during clearance outage.** The CFO confirms the 24-hour grace window has begun; the offline ZATCA queue is staged; communications go to the affected tenant within 1 hour with the workaround; the GC drafts the ZATCA notification template; once recovered, the queued invoices are submitted and a post-mortem files within 14 days.

**Use case 3 — A senior engineer with deep ZATCA pipeline knowledge resigns suddenly to join a competitor.** The CTO activates the role-succession protocol: the secondary owner is briefed within 4 hours; the externalised tribal-knowledge document is reviewed for completeness; a 6-week transition plan is published; the BCP matrix is updated; the next tabletop scenario is revised to test the new succession.

**Use case 4 — A confirmed ransomware infection encrypts an analytics warehouse and reaches a backup catalog.** The CISO activates the cyber-incident BCP slice: insurance broker is paged within 30 minutes; NDMO clock starts; CITC clock starts; pre-approved holding statement is published; customers are notified within 4 hours; the in-flight tabletop exercise findings (which had identified this exact backup-catalog risk three months prior and prioritised the immutable-backup rollout) are reviewed.

**Use case 5 — A new enterprise customer in financial services (under SAMA scope) asks to see the BCP.** The compliance officer issues the PDF version of this plan, the BIA summary, the last two tabletop exercise reports, the most recent backup-restoration test record, and the cyber-insurance certificate. The customer's vendor risk review closes within 10 business days.

---

## 12. Related Topics

- `00_theme_overview.md` — the resilience programme overview
- `02_disaster_recovery_runbooks.md` — technical runbooks
- `03_tabletop_exercise_scenarios.md` — quarterly exercise material
- `04_crisis_communications_plan.md` — templates referenced here
- `05_insurance_coverage.md` — financial risk transfer
- `_ORGANIZED/operations/backup_and_recovery.md` — backup substrate
- `_TOPIC_EXPANSION_FULL/theme_10_risk_management/` — risk register feeding the BIA
- `_TOPIC_EXPANSION_FULL/theme_11_audit_compliance_playbooks/` — audit linkage

## 13. Sources

- ISO 22301:2019 — Business Continuity Management Systems — Requirements
- ISO 22313:2020 — Business Continuity Management Systems — Guidance
- ISO/TS 22317:2021 — Guidelines for business impact analysis
- ISO 22398:2013 — Guidelines for exercises
- NIST SP 800-34 Rev. 1 — Contingency Planning Guide
- NCA-ECC Domain 5 — Cybersecurity Resilience (KSA)
- SAMA Cyber Security Framework, Section 3.3.13
- PDPL (KSA) Article 20 — Breach notification
- ZATCA Phase 2 grace and extension policy notes

## 14. Audiences

- **COO** — daily owner of this document
- **CEO** — signer and ultimate sponsor
- **CTO** — invokes for technical disruptions
- **CISO** — invokes for cyber events; co-author of regulator notifications
- **CFO** — invokes for finance and insurance-bearing events
- **CMO** — invokes for crisis communications
- **GC** — drafts and authorises regulator notifications
- **Branch directors** — operate under MBCO during disruption
- **Board** — annual approver
- **Enterprise customers' vendor-risk teams** — receive PDF on request
- **Auditors** — evidence link for ISO 22301 clauses 8.3 and 8.4
