# Theme 12 — Additional DR/BCP/Resilience Opportunities

## Executive Summary

While drafting the core Theme 12 documents (overview, BCP, DR runbooks, tabletop scenarios, crisis communications, insurance), a number of adjacent resilience topics surfaced that did not fit cleanly into the five core deliverables but would each warrant a standalone full treatment in a future expansion. This document catalogues those topics, sized in the same way the parent `TOPIC_EXPANSION_OPPORTUNITIES.md` catalogues themes: each entry has a working title, a rationale for why it matters specifically to SalisAuto in KSA, a sketch of sub-topics it would contain, the source material in `_ORGANIZED/` that already supports it, the audience, and a recommended priority. The catalogue is structured around five resilience macro-themes: climate and environmental, supply-chain and dependency, geopolitical and regulatory, public-health and people, and talent / knowledge continuity. Eighteen opportunities are catalogued in total. None of these need to be written tomorrow; all should be on the roadmap so that SalisAuto's resilience programme matures over time from a baseline (the five core documents) to a comprehensive enterprise-grade resilience library.

## Table of Contents

1. How to Read This Document
2. Climate & Environmental Resilience
3. Supply-Chain & Dependency Resilience
4. Geopolitical & Regulatory Resilience
5. Public-Health & People Resilience
6. Talent & Knowledge Continuity
7. Cross-Cutting Programme Opportunities
8. Prioritisation Summary
9. Related Topics
10. Sources
11. Audiences

---

## 1. How to Read This Document

Each entry below is structured identically:

- **Working title**
- **Why it matters** — the audience demand or strategic value
- **Sub-topics** — what a full treatment would cover
- **Source material** — what's already in `_ORGANIZED/`
- **Audience**
- **Priority** — High / Medium / Low

The intent is to enable a future writer to pick an entry, scope it in 30 minutes, and produce a Theme-12-format full document in a day or two of focused work.

---

## 2. Climate & Environmental Resilience

### 2.1 Climate Risk & Heat-Stress BCP

**Why it matters:** KSA summer extremes (Riyadh > 50°C) materially affect office continuity, branch operations, technician productivity, equipment failure rates, and ZATCA infrastructure (which has experienced regional outages in summer). Climate-related operational risk will only grow.

**Sub-topics:**
- Heat-stress operational thresholds and shift adjustments
- Office cooling-system redundancy
- IT-equipment thermal limits in branch environments
- Service-bay heat protocols (technician safety, equipment derating)
- Power grid stability and UPS sizing for summer load
- Climate change scenario planning (mid-century outlooks for Riyadh, Jeddah)
- Insurance implications

**Source material:** `_ORGANIZED/operations/`, branch operational guides, KSA-localisation files.

**Audience:** COO, Facilities, branch directors, HR.

**Priority:** **Medium-High** — operationally relevant year-round in KSA.

### 2.2 Water-Scarcity & Utility-Outage Continuity

**Why it matters:** Water and power outages, while uncommon, do happen. Branch operations (vehicle washing, parts cleaning) and office continuity depend on these.

**Sub-topics:**
- Water storage and rationing protocols
- Generator capacity, fuel storage, refuelling logistics
- Power-utility interruption response
- Bulk-water delivery contracts
- Branch-level checklist for utility loss

**Source material:** Facilities documentation.

**Audience:** Facilities, COO, branch managers.

**Priority:** **Medium**.

### 2.3 Sandstorm & Air-Quality Response

**Why it matters:** Sandstorms periodically affect Riyadh and Jeddah operations. Air-quality events affect staff health and outdoor service-bay operations.

**Sub-topics:**
- Air-quality thresholds triggering operational changes
- Equipment protection (sensitive electronics, paint booths)
- Branch service-bay door procedures
- Staff health protocols
- IT/network resilience to dust ingress

**Audience:** Facilities, branch managers, HR.

**Priority:** **Medium**.

### 2.4 Seismic Resilience

**Why it matters:** KSA has low but non-zero seismic risk in some regions. Multi-country expansion into Turkey, Iran, or Southeast Asia raises this materially.

**Sub-topics:**
- Building-code compliance
- Server-room rack anchoring
- Data-centre seismic ratings
- Emergency-response drills
- Insurance and recovery posture

**Audience:** Facilities, CTO, COO.

**Priority:** **Low for KSA-only; Medium-High for multi-country expansion.**

---

## 3. Supply-Chain & Dependency Resilience

### 3.1 Tier-N Dependency Mapping

**Why it matters:** The cyber and continuity exposure SalisAuto has via its vendors extends beyond tier-1 (Neon, AWS, Stripe, Twilio, OpenAI) into tier-2 and tier-3 dependencies (e.g. the data centre supporting Neon's region, the underlying CDN supporting Stripe). A full dependency map would catalogue these.

**Sub-topics:**
- Tier-1 dependency catalogue with continuity attestations
- Tier-2 mapping (who do my tier-1s depend on)
- Tier-3 awareness
- Concentration risk (e.g. multiple tier-1s on AWS me-south-1)
- Substitution playbook per dependency

**Source material:** `10_integrations.md`, vendor contracts in `_ORGANIZED/`.

**Audience:** CTO, CISO, procurement.

**Priority:** **High** — increasingly asked about in enterprise vendor questionnaires.

### 3.2 Hardware Supply-Chain Resilience

**Why it matters:** Branch operations depend on POS hardware, technician tablets, network gear, diagnostic equipment, all subject to global supply-chain disruption.

**Sub-topics:**
- Dual-sourcing strategy per equipment type
- Minimum holdings at branches
- Lead-time monitoring
- Substitution playbook
- Customs and import-clearance resilience

**Source material:** Procurement documents.

**Audience:** Procurement, COO, branch directors.

**Priority:** **Medium**.

### 3.3 Software Supply-Chain Security & Continuity

**Why it matters:** Open-source dependencies, npm packages, container base images — each is a supply-chain risk vector (Log4Shell, npm compromised packages). Continuity slice: if a critical package is yanked or compromised, how does SalisAuto continue?

**Sub-topics:**
- SBOM maintenance
- Dependency mirroring (Artifactory / private registry)
- Vendored copies for critical dependencies
- Yank-response runbook
- Compromise-response runbook
- License-risk continuity

**Source material:** `_TOPIC_FULL/12_security_and_hardening.md`, engineering practices.

**Audience:** CTO, CISO, engineering.

**Priority:** **High** — recent industry incidents make this table stakes.

### 3.4 Parts & Inventory Supply-Chain BCP

**Why it matters:** SalisAuto serves the auto industry; its customers' parts supply chains are operational data they push through the platform. A platform-level view of parts-supply-chain disruption would let SalisAuto offer customers BCP support.

**Sub-topics:**
- Supplier-status dashboards
- Alternate-supplier recommendations
- Customer-facing inventory-risk reporting
- Cross-border parts movement contingency

**Audience:** Product, customer success.

**Priority:** **Medium-High** — product opportunity.

---

## 4. Geopolitical & Regulatory Resilience

### 4.1 Geopolitical Disruption Playbook

**Why it matters:** Regional events (Yemen conflict spillover, Iran-related disruption, broader Middle East tensions) can affect operations, staff travel, supply chains and infrastructure. A documented playbook beats improvising.

**Sub-topics:**
- Travel-disruption response
- Staff evacuation protocols (for international staff)
- Communications protocols during regional disruption
- Cross-border data-residency contingency
- Customer reassurance posture

**Audience:** CEO, COO, GC, HR.

**Priority:** **Medium** — region-relevant but tail risk.

### 4.2 Sanctions Compliance & Resilience

**Why it matters:** Sanctions exposure can suddenly affect counter-parties, banks, vendors, or staff. The cyber-extortion sanctions exposure (paying a sanctioned ransomware group) is the most pressing slice.

**Sub-topics:**
- Sanctions screening of customers, vendors, beneficial owners
- OFAC / EU / UK sanctions monitoring
- Cyber-extortion sanctions protocol (tied to insurance and decision)
- Banking-relationship resilience to sanctions events

**Source material:** Compliance and legal files.

**Audience:** GC, CFO, CISO.

**Priority:** **Medium-High**.

### 4.3 Regulatory-Change Resilience

**Why it matters:** KSA regulatory environment is fast-evolving (ZATCA Phase 3+ rumoured; PDPL secondary regulations; NCA-ECC updates; SDAIA AI rules). Programme to monitor, assess, implement.

**Sub-topics:**
- Regulatory-horizon scanning function
- Impact assessment methodology
- Implementation-runway management
- Customer comms about regulatory change

**Source material:** `_TOPIC_EXPANSION_FULL/theme_01_saudi_regulatory/`, `_TOPIC_EXPANSION_FULL/theme_11_audit_compliance_playbooks/`.

**Audience:** GC, CISO, CFO, product.

**Priority:** **High** — distinguishes the platform in KSA.

### 4.4 Cross-Border Regulatory Continuity

**Why it matters:** Multi-country tenants subject SalisAuto to regulators in multiple jurisdictions; data-residency conflicts could force operational changes.

**Sub-topics:**
- Data-residency matrix per country
- Conflict-resolution protocol
- Standard contractual clauses and adequacy decisions
- Transfer-impact assessments

**Source material:** `_TOPIC_EXPANSION_FULL/theme_08_multi_country/`.

**Audience:** GC, CISO.

**Priority:** **Medium**.

---

## 5. Public-Health & People Resilience

### 5.1 Pandemic Continuity Plan

**Why it matters:** COVID-19 exposed many companies' planning gaps. SalisAuto's BCP includes some pandemic resilience but a dedicated plan would cover surge planning, work-from-home posture, sick-leave protocol, customer-facing branch protocols, parts/supply continuity, and the long-tail impact.

**Sub-topics:**
- Activation triggers (WHO levels; KSA Ministry of Health alerts)
- Phased response (advisory, advisory+precautions, full WFH, lockdown)
- Branch operations under public-health restrictions
- Staff sick-leave thresholds and triage
- Customer-comms posture
- Long-tail (mental health, returning to office)

**Source material:** HR pandemic protocols (post-COVID artefacts).

**Audience:** COO, HR, CEO.

**Priority:** **Medium-High** — recent enough to remember; far enough away to forget.

### 5.2 Mental Health & Crisis Welfare

**Why it matters:** Major incidents (ransomware, executive death, regulatory enforcement) take a toll on the responding team. Burnout reduces resilience; supporting staff is both ethical and pragmatic.

**Sub-topics:**
- Post-incident welfare check protocol
- Employee assistance programme integration
- Decompression rotation for IR team
- Bereavement support (when incidents are personal)
- Long-running incident mental-health protocols

**Audience:** HR, COO, all managers.

**Priority:** **Medium**.

### 5.3 Travel & Mobility Resilience

**Why it matters:** Executive and customer-facing travel is core to business. Disruption protocols (visa issues, airline strikes, regional events) matter.

**Sub-topics:**
- Pre-trip risk assessment
- In-trip support
- Disruption response
- Insurance integration (K&R, travel)
- Family liaison

**Audience:** HR, executive assistants, CFO.

**Priority:** **Low-Medium**.

### 5.4 Bereavement & Personal-Crisis Support

**Why it matters:** Beyond key-person succession, the personal-crisis dimension (illness, family loss, divorce, financial hardship) affects continuity at the individual contributor level.

**Sub-topics:**
- Compassionate leave policy
- Financial-hardship support
- Phased return-to-work
- Manager training for personal-crisis conversations

**Audience:** HR.

**Priority:** **Medium**.

---

## 6. Talent & Knowledge Continuity

### 6.1 Tribal Knowledge Externalisation Programme

**Why it matters:** Beyond the per-role tribal-knowledge documents referenced in the BCP, a programme that systematically converts undocumented knowledge into durable artefacts protects against many small key-person events.

**Sub-topics:**
- Architecture decision records (ADR) as standard practice
- "Learn out loud" practices (regular brown bags, recorded)
- Pair-programming and shadowing rotations
- Documentation as part of definition-of-done
- Quarterly knowledge audits

**Audience:** CTO, engineering managers.

**Priority:** **High** — compounding return.

### 6.2 Specialist Single-Point-of-Failure Catalogue

**Why it matters:** Beyond the top-20 named roles in the BCP, there are dozens of specialised skills (specific ZATCA pipeline expertise, specific Saudi-compliance knowledge, specific customer-relationship history) held by single individuals. Cataloguing these enables targeted mitigation.

**Sub-topics:**
- Catalogue methodology
- Mitigation strategies per category (succession, documentation, contractor backup, automation)
- Risk-acceptance criteria for known SPOFs

**Audience:** COO, CTO, HR.

**Priority:** **Medium-High**.

### 6.3 Contractor / Fractional-Talent Continuity

**Why it matters:** Some roles are fractional (external GC, vCISO during transition, external CPA). Their continuity is its own concern.

**Sub-topics:**
- Service-level expectations
- Continuity attestations
- Backup contractor relationships
- Knowledge-handover protocols

**Audience:** COO, CFO.

**Priority:** **Medium**.

### 6.4 Diversity-of-Thought as Resilience

**Why it matters:** Homogeneous teams have shared blind spots. Diversity (background, discipline, geography, gender, age) is itself a resilience asset because it widens the range of considered scenarios.

**Sub-topics:**
- Team-composition review for IR / BCM team
- Including diverse perspectives in tabletops
- External viewpoints (advisory board, external observers)

**Audience:** CEO, HR, CISO.

**Priority:** **Medium**.

### 6.5 Burnout & Sustainability of On-Call

**Why it matters:** Resilience programmes that burn out the people running them are not resilient. On-call sustainability is a hidden resilience risk.

**Sub-topics:**
- On-call rotation depth and rest requirements
- Follow-the-sun rotations
- Compensation for on-call burden
- Post-incident recovery time
- Manager monitoring for burnout signals

**Audience:** CTO, engineering managers, HR.

**Priority:** **High** — the foundation under everything else.

---

## 7. Cross-Cutting Programme Opportunities

### 7.1 Resilience Programme Maturity Audit

**Why it matters:** The maturity model in the overview is conceptual. A full programme that converts the model into a quarterly audit with a numeric score and gap analysis would professionalise the programme further.

**Sub-topics:**
- Audit methodology
- Scoring rubric per dimension
- Maturity-progression roadmap
- Reporting templates for board

**Priority:** **Medium-High**.

### 7.2 Customer Resilience Co-Operation

**Why it matters:** Enterprise customers increasingly want joint resilience exercises with their critical vendors. A programme that participates structured-ly would differentiate SalisAuto.

**Sub-topics:**
- Joint tabletop framework
- Customer dependency disclosure
- Coordinated post-incident comms
- Shared maturity scoring

**Priority:** **Medium-High** — enterprise differentiation.

### 7.3 Vendor Resilience Programme

**Why it matters:** SalisAuto is the vendor in some relationships, the customer in others. A programme for assessing vendors' resilience (especially tier-1) would close the loop.

**Sub-topics:**
- Resilience questionnaires
- Attestation requirements
- Joint exercise opportunities
- Termination triggers tied to resilience failure

**Source material:** Procurement and vendor management.

**Audience:** Procurement, CISO, CTO.

**Priority:** **High** — closes a gap in many enterprise programmes.

### 7.4 Chaos Engineering as Continuous Resilience

**Why it matters:** The Level 5 maturity target requires continuous resilience testing in production. A chaos-engineering programme would be a major maturity step.

**Sub-topics:**
- Programme design (game days, automated fault injection)
- Tooling (Gremlin, Chaos Mesh, in-house)
- Blast-radius controls
- Findings flow back into runbooks

**Priority:** **Low** for current maturity; **High** for the 2028 target.

### 7.5 Resilience-Driven Procurement

**Why it matters:** Procurement decisions are resilience decisions (single supplier vs multi; cheap-and-fragile vs expensive-and-robust). Embedding resilience into procurement decision-making is a multiplier.

**Sub-topics:**
- Procurement-decision framework with resilience criteria
- TCO including resilience cost
- Annual procurement review

**Audience:** Procurement, COO, CFO.

**Priority:** **Medium**.

---

## 8. Prioritisation Summary

### 8.1 High-priority opportunities (next 12 months)

| Topic | Owner | Effort |
|-------|-------|--------|
| Tier-N Dependency Mapping (3.1) | CTO + CISO | 4 weeks |
| Software Supply-Chain Security & Continuity (3.3) | CTO + CISO | 6 weeks |
| Regulatory-Change Resilience (4.3) | GC + CISO | 4 weeks |
| Tribal Knowledge Externalisation Programme (6.1) | CTO | Ongoing |
| Burnout & Sustainability of On-Call (6.5) | CTO + HR | 3 weeks |
| Vendor Resilience Programme (7.3) | Procurement + CISO | 6 weeks |

### 8.2 Medium-Priority opportunities (12-24 months)

Climate Risk (2.1), Hardware Supply-Chain (3.2), Parts Supply-Chain BCP (3.4), Sanctions Compliance (4.2), Pandemic Continuity (5.1), Specialist SPOF Catalogue (6.2), Resilience Maturity Audit (7.1), Customer Resilience Co-Operation (7.2).

### 8.3 Low-Priority / horizon opportunities (24+ months)

Water/Utility (2.2), Sandstorm (2.3), Seismic (2.4), Geopolitical Playbook (4.1), Mental Health (5.2), Travel (5.3), Bereavement (5.4), Contractor Continuity (6.3), Diversity (6.4), Chaos Engineering (7.4), Resilience Procurement (7.5).

### 8.4 Suggested writing cadence

A reasonable cadence — given the size of the documents in this theme — is to add 2-3 of these as full documents per quarter, bringing the theme to comprehensive coverage within 18-24 months. Each new document refreshes the overview's tooling and cross-references.

---

## 9. Related Topics

- The five core Theme 12 documents (00 through 05)
- `_TOPIC_EXPANSION_FULL/theme_10_risk_management/` — risk register feeding most of these
- `_TOPIC_EXPANSION_FULL/theme_11_audit_compliance_playbooks/` — regulatory dimension
- `_TOPIC_EXPANSION_FULL/theme_08_multi_country/` — cross-border slice
- `TOPIC_EXPANSION_OPPORTUNITIES.md` — parent catalogue

## 10. Sources

- ISO 22301:2019, ISO 22313:2020, ISO 22301 family
- ISO 31000:2018 — Risk management
- NIST CSF 2.0 — including governance and resilience
- DORA (EU) — Digital Operational Resilience Act lessons
- ENISA Threat Landscape reports
- World Economic Forum Global Risks Report (annual)
- KSA Ministry of Health pandemic protocols (post-COVID)

## 11. Audiences

- **CEO, COO, CTO, CISO, CFO, CMO, GC** — collective owners of the resilience programme
- **Programme manager / BCM lead** — would scope and assign these
- **Internal audit** — verifies coverage over time
- **Board** — sees the catalogue as part of annual programme update
- **External auditors (ISO 22301)** — evidence that the programme acknowledges its own roadmap
