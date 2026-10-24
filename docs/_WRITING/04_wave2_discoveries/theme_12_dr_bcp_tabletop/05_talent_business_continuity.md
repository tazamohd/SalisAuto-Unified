# SalisAuto Talent Business Continuity — Key-Person, Succession, Knowledge

## Executive Summary

In a 90-person SaaS company serving a strategic regional market, talent is the dominant single-point-of-failure surface. The CEO going dark, the founding architect taking a competing job, the only person who understands ZATCA integration leaving on short notice, or a sustained brain-drain to better-funded competitors are each independent business-continuity events. This document specifies SalisAuto's talent continuity programme as a continuity discipline (not solely an HR discipline): key-person identification and dependency mitigation, succession trees with named primary/secondary/tertiary, the knowledge-transfer cadence required to make those trees real, the brain-drain monitoring and response model, and the integration with disaster recovery runbook RB-003 (key-person unavailability). It aligns to ISO 22301:2019 §7.1 (resources) and §7.2 (competence), and to the corporate-governance requirements of the SalisAuto board's people-and-compensation committee. It is reviewed semi-annually and is the foundation for the broader operational risk register.

## Table of Contents

1. Why Talent Is a Continuity Surface
2. Key-Person Identification and Dependency Mapping
3. The Succession Tree
4. Knowledge Transfer Cadence and Externalisation
5. Brain-Drain Monitoring and Retention
6. Integration with HR and Compensation
7. The Acute Departure Runbook
8. Governance, Exercising, and Disclosure
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Why Talent Is a Continuity Surface

### 1.1 The framing

Most BCP literature treats talent as an HR concern bolted onto operational continuity. SalisAuto's experience and the COVID-19 lessons captured in `04_pandemic_response_playbook.md` argue otherwise: talent loss is the most frequent significant operational disruption SalisAuto encounters. We have had no AWS regional outages in 2025. We have had three regrettable senior departures. Each consumed weeks of executive attention and produced measurable customer-facing impact.

A continuity-grade talent programme treats people as continuity assets, recognises specific dependencies, mitigates them deliberately, and has runbooks for activation when needed.

### 1.2 The four named failure modes

| Mode | Examples | Time horizon |
|------|----------|--------------|
| Acute single departure | Resignation, sudden illness, death | Hours-to-weeks |
| Multiple key departures | Two seniors leave for the same competitor | Weeks-to-months |
| Quiet disengagement | High-impact contributor becomes disengaged but stays | Months |
| Sustained brain-drain | Net senior outflow over 6–12 months | Quarters |

Each mode requires different controls. The runbooks address them differently.

### 1.3 Why this matters for SalisAuto specifically

SalisAuto's market position depends on deep domain integration (ZATCA, KSA automotive market structure, Arabic UX, Saudi banking) that is not easily replicated by hiring from outside KSA. Senior people who combine technical depth with regional understanding are scarce. Losing one of them creates an acquisition timeline measured in quarters, not weeks. The continuity programme therefore needs to anticipate, not merely react.

---

## 2. Key-Person Identification and Dependency Mapping

### 2.1 The key-person matrix

Each function nominates the key persons required to keep the platform operating, the customer relationship healthy, or the company governable. The matrix is held in a confidential Notion database. As of May 2026 it includes 14 named individuals:

| Function | Role | Identifier | Replacement window |
|----------|------|------------|--------------------|
| Executive | CEO | KP-001 | 30 days (acting) |
| Executive | COO | KP-002 | 30 days (acting) |
| Executive | CTO | KP-003 | 60 days (interim) |
| Executive | CFO | KP-004 | 60 days (interim) |
| Executive | CISO | KP-005 | 90 days (interim) |
| Executive | General Counsel | KP-006 | 60 days (interim) |
| Engineering | Principal architect | KP-007 | 90 days |
| Engineering | Lead SRE | KP-008 | 60 days |
| Engineering | ZATCA integration lead | KP-009 | 120 days |
| Engineering | Marketplace platform lead | KP-010 | 90 days |
| Product | Head of Product | KP-011 | 60 days |
| Customer | Head of CS | KP-012 | 60 days |
| Sales | Head of Sales | KP-013 | 60 days |
| Ops | Manila operations director | KP-014 | 90 days |

Replacement window is the time required (estimated) to bring a substitute up to competence in the role, assuming internal succession with appropriate handover. Where no internal succession is plausible the window assumes external hiring.

### 2.2 The dependency map

Beyond named key persons, the dependency map captures critical knowledge nodes:

- Single point of expertise on the ZATCA integration: KP-009 + one engineer who has worked on it tangentially
- Single point of expertise on KSA payment rails (Mada, PayTabs): an individual engineer who is not on the key-person matrix
- Sole authoriser on production-critical 1Password vault items: the CTO (KP-003) with emergency-access kits at the CEO and COO
- Only person with operational relationship with the largest customer's senior buyer: a specific CS owner

Each dependency is rated (red/amber/green) on a quarterly basis:

- Red: no functional backup; high impact if lost; immediate mitigation required
- Amber: backup exists but is thin; mitigation prioritised
- Green: robust backup; routine maintenance

### 2.3 The current red list

As of the Q1 2026 review:

- **ZATCA integration knowledge** — KP-009 single point; mitigation in progress (paired engineer onboarding)
- **Largest-customer relationship** — single CS owner; mitigation includes joint-account-management with Head of CS for the top-3 customers
- **CFO finance-stack knowledge** — interim cover viable; long-term documentation gap

### 2.4 Confidentiality

The key-person matrix is confidential. It is held with restricted access: CEO, COO, CISO, GC, board chair. Disclosure of its contents to a key-person is delicate (people on the matrix should know they are critical to the company; people not on the matrix should not feel devalued). The Head of People-Ops handles communications individually.

---

## 3. The Succession Tree

### 3.1 The tree principle

For every key role, the succession tree names primary (the current holder), secondary (the named successor if the primary is unavailable for hours-to-days), and tertiary (the named successor if both primary and secondary are unavailable, or if the secondary needs to be developed before stepping in). Each layer is named, briefed, and exercised.

### 3.2 The tree for executive roles

| Role | Primary | Secondary | Tertiary |
|------|---------|-----------|----------|
| CEO | (named) | COO | Board-appointed interim |
| COO | (named) | Head of Operations | CEO |
| CTO | (named) | Principal architect | Head of Engineering |
| CFO | (named) | Head of Finance | External CFO from network |
| CISO | (named) | Head of Security Engineering | External vCISO |
| GC | (named) | Senior Legal Counsel | External counsel partner |

### 3.3 The tree for engineering and operational roles

For each non-executive key role, the same three-layer structure exists. The Head of Engineering, Head of CS, Head of Sales, Head of Product, and Manila operations director hold updated trees for their own functions.

### 3.4 Board-pre-authorised continuity resolutions

For executive succession events, the board has pre-authorised resolutions:

- The COO is empowered to act as CEO for up to 30 days without board action
- The CEO is empowered to appoint a COO acting from named successor for up to 30 days
- The board chair has standing authority to call an emergency board meeting on 24h notice
- Emergency board meetings can be convened virtually

These resolutions exist so that a sudden CEO incapacity does not produce a governance vacuum.

### 3.5 The shadow programme

Secondaries are exercised through a structured shadow programme:

- Secondaries attend the primary's key meetings 1×/month (executive secondaries) or more frequently (operational secondaries)
- Secondaries receive read-only or low-stakes access to systems the role uses
- Secondaries hold a quarterly handover-readiness conversation with the primary
- Each year, the secondary takes the primary's seat for 1 week (executive) or longer (operational) while the primary is on extended leave

The shadow programme is the operational mechanism that makes the succession tree real rather than nominal.

### 3.6 The acting-role compensation

When a secondary acts in a primary's role for more than 14 days, an acting-role allowance applies (per pre-approved compensation policy). The allowance recognises the additional load without committing to permanent compensation revision.

---

## 4. Knowledge Transfer Cadence and Externalisation

### 4.1 The "tribal knowledge" problem

Every engineering organisation accumulates tribal knowledge: the engineer who knows why a particular config flag exists, why an integration was built a certain way, what the customer-specific edge cases are. Tribal knowledge is necessary (over-documentation is its own problem) but it is fragile.

SalisAuto's externalisation discipline targets the right balance: critical knowledge is documented; routine knowledge is left in heads and code.

### 4.2 The cadence

| Cadence | Activity | Owner |
|---------|----------|-------|
| Weekly | Engineering writes RFCs for material decisions | Head of Engineering |
| Monthly | Each key-person updates their domain documentation | Self + manager |
| Quarterly | Cross-functional knowledge-share session (per topic) | CTO + relevant lead |
| Quarterly | Key-person matrix red-list review | CISO + HR |
| Semi-annual | Succession tree review with each key-person + secondary | HR Director |
| Annual | Full tabletop with succession activation (one role) | COO |

### 4.3 Documentation standards

Each key-person owns a personal "what I do, what I know" document:

- The processes I run (with screenshots and references)
- The decisions I have made and why
- The people I depend on (inside and outside the company)
- The systems I have privileged access to
- The customers I have direct relationships with
- The risks I see in my domain
- What I would tell my successor on day one

The document is updated quarterly. It is held in Notion under the key-person's confidential space and accessible to the CEO/COO and the secondary.

### 4.4 Code and config externalisation

Engineering-specific externalisation:

- Architectural decision records (ADRs) for every material decision
- Inline comments for non-obvious code (why, not what)
- Operational runbooks (referenced by RB-* IDs from `02_disaster_recovery_runbooks.md`)
- Customer-specific configuration documented in customer Notion pages
- Vendor relationships documented in vendor management

### 4.5 Customer relationship externalisation

CS-specific externalisation:

- Account plans for top-50 customers updated quarterly
- Conversation history captured in HubSpot or equivalent
- Relationship maps (who-knows-who, where champion vs detractor)
- Customer expectations and commitments
- Joint-account management for the top-3 customers

---

## 5. Brain-Drain Monitoring and Retention

### 5.1 The brain-drain signal set

A single departure is not brain-drain. The signal set for brain-drain monitoring:

- Senior voluntary attrition rate > 8% rolling 12-month
- Multiple departures to the same destination (competitor, regional player)
- Decline in engagement-survey scores in specific cohorts
- Decline in internal mobility (people not applying for stretch roles)
- Increase in compensation outliers (people receiving large counteroffers)

The People Operations team produces a quarterly talent risk indicator combining these signals.

### 5.2 The retention strategy pillars

| Pillar | Description |
|--------|-------------|
| Compensation competitiveness | Benchmarked annually against regional peer set; corrections deployed without waiting for annual review where outliers identified |
| Equity participation | Stock option programme with meaningful equity for senior contributors; clear vesting and exercise terms |
| Career growth | Internal mobility programme; clear levelling framework; senior-individual-contributor track parallel to management |
| Purpose and mission | Mission-aligned communication; visible customer impact; KSA Vision 2030 connection |
| Quality of work | Engineering excellence investment; reasonable hours; well-defined product priorities |
| Belonging | Inclusive culture; reasonable accommodation; Saudisation programme genuinely supported |

### 5.3 Counter-offer policy

When a key-person receives an external offer:

- Manager is informed (where possible)
- HR Director assesses retention worth
- CEO sign-off for counter-offers exceeding standard band-adjustment limits
- Counter-offer is presented within 48 hours
- Acceptance of counter-offer triggers a 6-month review point (to assess whether the underlying dissatisfaction has been addressed)
- Rejection of counter-offer triggers the acute departure runbook (§7)

### 5.4 Compensation outliers

People who become significantly above-market are flagged for outlier review. The review considers: are they still essential, would the company pay this rate to hire them today, is the work commensurate. The outcome is one of: maintain, performance-review-driven adjustment, role redesign, planned transition.

### 5.5 Engagement surveys

Quarterly pulse surveys provide leading indicators. Specific questions:

- Likelihood to recommend SalisAuto as an employer
- Confidence in leadership direction
- Sense of personal growth in last quarter
- Felt belonging
- Perceived fairness
- Manager effectiveness

Trend declines in any cohort produce action plans owned by HR + the relevant function head.

---

## 6. Integration with HR and Compensation

### 6.1 The people-and-compensation committee

A board sub-committee oversees executive compensation, succession planning at the executive level, and overall talent risk. It meets quarterly. The HR Director staffs the committee. The CEO and the board chair are the standing members.

### 6.2 Annual talent review

An annual talent review aligns:

- Performance against role expectations
- Compensation against market and internal equity
- Succession readiness (primary/secondary/tertiary updates)
- Development plans for high-potential contributors
- Risk flags

The review feeds the board pack.

### 6.3 The Saudisation context

KSA's Nitaqat regime and the broader Saudisation policy environment require sustained investment in Saudi national talent. SalisAuto's commitment is genuine: targeted recruitment, internships with leading KSA universities, mentorship for early-career hires, Arabic-first onboarding paths, and visible Saudi representation in senior roles. Saudisation is part of the talent continuity story because it ensures the talent pipeline is sustainable.

### 6.4 The expatriate dependency

Where roles depend on expatriate talent (engineering specialisations not yet broadly available locally), the dependency is documented and a long-term mitigation plan exists. The plan typically combines: targeted Saudi-national development for the same skill, knowledge transfer, and pragmatic acceptance that some specialisations will remain expatriate-staffed for years to come.

### 6.5 Compensation philosophy

SalisAuto's compensation philosophy:

- Competitive base salary benchmarked to KSA technology market
- Meaningful equity for senior individual contributors
- Performance-based bonus
- Comprehensive benefits including health, family support, learning budget
- Transparency on bands within reason

The philosophy is published internally so staff understand what to expect.

---

## 7. The Acute Departure Runbook

### 7.1 Integration with RB-003

This runbook integrates with RB-003 (Key-Person Unavailability — Succession Activation) from `02_disaster_recovery_runbooks.md`. RB-003 covers the technical and access aspects (credentials, system access, vendor contact updates). This runbook adds the talent-continuity layer.

### 7.2 The 7-day acute response

| Day | Action | Owner |
|-----|--------|-------|
| D+0 | Departure notified or detected | HR + manager |
| D+0 | RB-003 access revocation initiated | CISO |
| D+1 | Secondary briefed; takeover scheduling | Manager |
| D+1 | Departing person's open commitments inventoried | Manager |
| D+2 | Customer-facing departures: customer comms drafted | CS + CMO |
| D+3 | Knowledge transfer plan agreed | Manager + secondary |
| D+5 | First weekly check-in with secondary in role | Manager |
| D+7 | Departure announcement (internal); customer comms sent | HR + CMO + CS |

### 7.3 The 30-day stabilisation

The first 30 days post-departure are managed actively:

- Weekly secondary check-in with manager and HR
- Customer feedback monitored for the affected accounts
- Knowledge gaps surfaced and addressed
- Decision: permanent succession or replacement search

### 7.4 The 90-day succession decision

By day 90, the company commits to either:

- The secondary as permanent successor (with appropriate recognition and compensation revision)
- An external search for replacement
- A redesigned role distributing the departing person's responsibilities

The decision is made by the CEO (for executive roles, with board input) or the relevant function head (for other roles).

### 7.5 The amicable-departure benefit

When the departure is amicable, every effort is made to keep the departing person engaged as a transition resource: 90-day consulting engagement, retained equity for a fair period, alumni-network invitation. This pays for itself many times over in knowledge transfer and protected customer relationships.

### 7.6 The non-amicable case

For non-amicable departures (terminations, departures with grievance, departures with suspected misconduct), the runbook tightens: legal review of separation, accelerated access revocation, customer-comms with care, board-chair notification if executive-level. Confidentiality discipline is essential.

### 7.7 ASCII summary

```
Acute departure trigger
        |
        v
+----------------+    +-----------------+
| RB-003 access  |    | Knowledge       |
| revocation     |    | transfer plan   |
+--------+-------+    +--------+--------+
         |                     |
         v                     v
+----------------+    +-----------------+
| Secondary in   |    | Customer comms  |
| role briefed   |    | drafted/sent    |
+--------+-------+    +--------+--------+
         |                     |
         +---------+-----------+
                   |
                   v
         +---------+---------+
         | 30-day            |
         | stabilisation     |
         +---------+---------+
                   |
                   v
         +---------+---------+
         | 90-day succession |
         | decision          |
         +-------------------+
```

---

## 8. Governance, Exercising, and Disclosure

### 8.1 Governance

The COO is the programme owner. The HR Director is the operational lead. The CEO is the decision-maker for executive succession. The board people-and-compensation committee reviews quarterly. The CISO integrates with the access-control and security review.

### 8.2 Exercising

| Exercise | Cadence | Lead |
|----------|---------|------|
| Executive succession tabletop | Annual | COO |
| Operational succession activation drill (one role) | Annual | HR Director |
| Key-person matrix red-list review | Quarterly | CISO + HR |
| Talent risk indicator review | Quarterly | HR Director |
| Compensation outlier review | Semi-annual | HR + CFO |

### 8.3 Disclosure

Executive departures from a regulated entity may have disclosure obligations depending on the company's financing structure. The GC and CFO maintain the disclosure-decision tree.

### 8.4 The annual talent continuity report

An annual talent continuity report goes to the board:

- Key-person matrix changes
- Succession-tree changes
- Brain-drain indicators and trends
- Compensation health
- Saudisation progress
- Risks and mitigations

### 8.5 Insurance

SalisAuto holds key-person life and disability insurance for the CEO, COO, CTO, CFO. The policy is sized to cover the cost of replacement search, interim coverage, and disruption mitigation. Cyber and E&O cover incidents that may occur during succession events. Directors-and-officers cover supports executive transitions.

---

## 9. Use Cases

**Use case 1 — Principal architect (KP-007) receives an offer to join a competitor.** Manager learns informally; HR Director assesses retention worth; CEO authorises a counter-offer; offer accepted with a 6-month review; the engagement-survey signals that drove the departure consideration are addressed (project scope, team structure); retention sustained.

**Use case 2 — CEO suffers serious medical emergency requiring 8-week recovery.** Board-pre-authorised resolution activated; COO acts as CEO from day 1; board chair holds twice-weekly check-ins; executive team operates in cohesive rhythm; CEO returns to work part-time at week 8, full-time at week 12; no operational disruption; talent continuity programme cited as critical to smoothness.

**Use case 3 — ZATCA integration lead (KP-009, current red on dependency map) departs amicably.** Paired engineer onboarding accelerated; departing person retained on 90-day consulting; documentation gaps inventoried and closed; permanent successor confirmed at day 75; ZATCA integration uptime and reliability unaffected through transition; red-flag removed from the dependency map at next quarterly review.

---

## 10. Related Topics

- `00_theme_overview.md`
- `01_business_continuity_plan.md`
- `02_disaster_recovery_runbooks.md` — RB-003 access-revocation aspects
- `04_pandemic_response_playbook.md` — pandemic intersection with talent
- `_ORGANIZED/people/compensation_and_benefits.md`
- `_ORGANIZED/people/saudisation.md`

## 11. Sources

- ISO 22301:2019 §§7.1, 7.2
- ISO 30414:2018 — Human capital reporting
- Saudi Labour Law and Nitaqat regulations
- BCI Talent Management for Business Continuity guidance
- Internal: SalisAuto Key-Person Matrix (confidential)
- Internal: SalisAuto Succession Tree (confidential)
- Internal: 2025 annual talent continuity report

## 12. Audiences

- **CEO** — owns executive succession decisions
- **COO** — programme owner
- **HR Director** — operational lead
- **CISO** — access-revocation and red-list integration
- **CFO** — compensation oversight and insurance
- **GC** — separation legal review
- **Board people-and-compensation committee** — quarterly oversight
- **Function heads** — own their own role's succession trees
- **All key-persons** — beneficiaries of (and contributors to) the programme
- **Auditors** — evidence for ISO 22301 §7.1, §7.2
