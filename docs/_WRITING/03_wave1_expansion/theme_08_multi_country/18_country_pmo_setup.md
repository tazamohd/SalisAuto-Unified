# Country PMO Setup — Coordination Across Functions During Expansion Phase

> **Theme 8 sub-topic.** Country expansion is one of the most cross-functional initiatives a SaaS company undertakes. A new-country launch touches legal entity formation, banking and treasury, product localisation, marketing translation, customer-success staffing, partner channel build, regulatory compliance, IT infrastructure, security posture, payroll and HR onboarding, finance system configuration, and brand positioning — typically simultaneously, under time pressure, with decisions made in multiple time zones and language regimes. Without a dedicated Country PMO (Programme Management Office), these workstreams fall out of sync, dependencies are missed, the country launch slips, and avoidable defects (wrong tax code, missing entity registration, untranslated UI strings) appear in customer-facing systems. This document codifies SalisAuto's Country PMO setup: scope, structure, RACI, cadence, tooling, decision authority, gate reviews, handover to steady-state, and the specific patterns that have emerged from multi-country expansion practice.

---

## Executive Summary

The Country PMO is a temporary cross-functional governance structure that exists from the moment a country launch is committed until the moment the country reaches operating steady-state — typically 9-18 months from kick-off. The PMO is staffed by a dedicated Country Programme Manager (CPM) supported by named workstream leads from each affected function and reports into the international expansion governance committee chaired by the COO or international MD. The PMO operates a published roadmap with named workstreams (entity formation, banking, product, marketing, partner, customer-success, IT, security, finance, HR, legal), runs a weekly cross-functional standup, holds biweekly leadership reviews, and conducts formal gate reviews at Entity Live, Product Live, Pilot Live, GA Launch, and Steady-State. The PMO has explicit decision authority on dependencies and timeline trade-offs and explicit escalation paths to the international expansion committee for scope, capital, or risk decisions exceeding its authority. The PMO closes when the steady-state operating cadence (Country Manager + functional managers + monthly country business review) has been operating successfully for three months without PMO support. This document codifies the framework.

---

## Table of Contents

1. Why a Dedicated Country PMO
2. PMO Scope, Structure, and Roles
3. Workstream Architecture and RACI
4. Cadence — Standups, Reviews, and Gate Reviews
5. Decision Authority and Escalation
6. Tooling, Documentation, and Knowledge Capture
7. Use Cases — Country PMO in Practice
8. Related Topics and Adjacent Documents
9. Sources
10. Audiences

---

## 1. Why a Dedicated Country PMO

The default failure mode in country expansion is workstream desynchronisation: legal completes entity registration but banking is still six weeks away from opening accounts; product completes Turkish localisation but marketing has not produced Turkish website content; the partner channel is signed but the implementation-consultant hiring has not started. Each individual workstream is on track, but the country launch slips because the workstreams do not converge.

A dedicated Country PMO addresses this by:

- Establishing a single roadmap visible to all workstreams
- Owning the dependency map and surfacing hidden cross-workstream dependencies early
- Creating a cadence that forces workstream leads to confront each other's status weekly
- Holding decision authority on timeline-versus-scope trade-offs that would otherwise paralyse cross-functional decisions
- Providing an executive escalation path that does not require the CEO to adjudicate operational issues
- Capturing the knowledge (what worked, what failed, decisions made and why) for the next country's PMO

Without a PMO, the country launch leadership burden falls on either the Country Manager (who often is being recruited or onboarded in parallel) or the international MD (who is typically running multiple countries simultaneously). Both options structurally produce worse outcomes than a dedicated PMO.

```
THE COUNTRY EXPANSION COORDINATION CHALLENGE

  ┌────────────────────────────────────────────────────┐
  │  ~12 functional workstreams                        │
  │  × dependencies between each pair                  │
  │  × multiple time zones and languages               │
  │  × regulatory/political/macro variability          │
  │  × 9-18 month duration                             │
  │  =                                                 │
  │  ~50-80 critical dependencies to track             │
  │  ~120-180 named deliverables                       │
  │  ~200-300 decisions to be made                     │
  └────────────────────────────────────────────────────┘

  No individual function leader has the bandwidth to
  see and coordinate this graph. The PMO does.
```

## 2. PMO Scope, Structure, and Roles

**Scope.** The PMO scope covers everything required to take the country from launch commitment to steady-state operating. Out of scope: pre-commitment business case (owned by strategy), post-steady-state growth plans (owned by Country Manager and regional MD).

**Structure.**

```
COUNTRY PMO STRUCTURE

  ┌──────────────────────────────────────────────────────┐
  │  International Expansion Committee (Steering)         │
  │  • COO (chair) • CFO • CPO • CRO • Country Manager   │
  │  Meets monthly; reviews PMO progress; approves        │
  │  capital, scope, and timing decisions                 │
  └──────────────┬───────────────────────────────────────┘
                 │ reports to
                 ▼
  ┌──────────────────────────────────────────────────────┐
  │  Country Programme Manager (CPM)                      │
  │  • Dedicated FTE for the duration                     │
  │  • Reports to international MD                        │
  │  • Authority over dependencies and timing             │
  └──────────────┬───────────────────────────────────────┘
                 │ coordinates
  ┌──────────────┼───────────────────────────────────────┐
  ▼              ▼                                       ▼
  Legal /        Product /       Marketing /            ... more
  Entity         Localisation    Brand
  (workstream)   (workstream)    (workstream)
```

**Country Programme Manager (CPM).** Senior program management professional, dedicated full-time to the country launch for its duration. Reports to international MD. The CPM's specific skills: cross-functional facilitation, dependency management, executive communication, risk surfacing, decision making under ambiguity. Typically a 6-15 year program management career with multinational expansion experience.

**Workstream leads.** Each affected function nominates a named workstream lead — typically a manager-level resource who carries the country workstream alongside their day job, with explicit time allocation (typically 30-50% during peak phases). Workstream leads attend the standup, own the deliverables, and escalate to function heads on resource conflicts.

**Embedded country resources.** As country-specific hires begin (Country Manager, local sales, local implementation), they progressively join the PMO as workstream leads for their domain. The handover from functional remote leads to embedded local leads is a structured process — see §4 on gate reviews.

## 3. Workstream Architecture and RACI

The standard workstream architecture for a country launch:

| Workstream | Lead function | Major deliverables |
|---|---|---|
| Entity & legal | Legal | Entity formation, board, statutes, intercompany agreements |
| Banking & treasury | Treasury | Bank accounts, FX framework, payment rails |
| Tax & finance | Finance | Tax registration, ERP entity setup, intercompany flows |
| Product localisation | Product | UI strings, regulatory product features, e-invoice integration |
| Marketing & brand | Marketing | Localised website, brand assets, launch campaign |
| Partner channel | Channel | Partner sourcing, certification, MDF activation |
| Sales motion | Sales | Pricing approval, contract templates, CRM configuration |
| Customer success | Success | Onboarding playbooks, language coverage, support routing |
| IT infrastructure | IT | Data residency, sub-processors, regional cloud |
| Security & compliance | Security | Country-specific compliance posture, audit readiness |
| HR & talent | HR | Local hires, employment contracts, payroll setup |
| Risk & insurance | Risk | Country-specific risk register, insurance coverage |

**RACI summary (illustrative for the Entity workstream):**

```
ENTITY WORKSTREAM RACI

                              CPM   Legal   CFO   Country Manager
  Entity type selection        C     R       A     C
  Local counsel selection      I     R       A     C
  Incorporation filing         I     A/R     C     C
  Board appointments           C     R       A     I
  Bank account opening         I     C       A/R   I
  ZATCA / tax registrations    I     R       A     C
  Intercompany agreements      I     R       A     I
  Initial capitalisation       I     C       A/R   I

  A = Accountable    R = Responsible    C = Consulted    I = Informed
```

The RACI for each workstream is documented in the Country PMO Operating Handbook (a Confluence/SharePoint repository owned by the CPM) and reviewed at kick-off, mid-program, and post-steady-state.

## 4. Cadence — Standups, Reviews, and Gate Reviews

**Weekly standup (45 minutes).**

- All workstream leads present
- Round-robin status: 2 minutes per workstream — on track / at risk / blocked
- Dependencies surfaced and assigned
- Blockers escalated for CPM or steering-committee resolution
- Action register updated

**Biweekly leadership review (90 minutes).**

- CPM presents consolidated status
- Functional steering committee members attend
- Review against milestone calendar
- Decisions taken on scope/timing trade-offs within CPM authority
- Escalations to next month's steering committee meeting

**Monthly steering committee (2 hours).**

- COO chairs
- CPM presents executive summary
- Critical decisions taken on scope, capital, risk
- Country Manager presents (once recruited)
- Forward look to next 60 days

**Gate reviews.** Five formal gates structure the country launch:

| Gate | Trigger | Approval criteria |
|---|---|---|
| Gate 1: Entity Live | Legal entity registered and operational | Bank account open, tax IDs issued, statutory officers appointed |
| Gate 2: Product Live | Country-specific product capability deployed | Localisation complete, regulatory features live, integration with tax authority |
| Gate 3: Pilot Live | First 2-3 customers in production | Pilot contracts signed, customers in active production, support routing operational |
| Gate 4: GA Launch | General availability declared | Marketing site live, sales motion fully tooled, partner channel operational |
| Gate 5: Steady-State | PMO ready to close | Country Manager fully onboarded, monthly cadence operating, 3 months without PMO intervention |

Gate reviews are formal — each gate requires a written gate-review package submitted 5 days in advance, a 60-minute review with the steering committee, and a documented gate decision (pass / pass with conditions / fail). Failed gates are not embarrassments to be hidden but data points indicating real risk requiring real intervention.

```
COUNTRY LAUNCH GATE PROGRESSION (typical timeline)

  Month 0   1   2   3   4   5   6   7   8   9   10  11  12  13  14  15
            │   │   │   │   │   │   │   │   │   │   │   │   │   │   │
            ▼                                                        
            G1: Entity Live  (typically months 2-4)                  
                              ▼                                      
                              G2: Product Live (months 4-7)         
                                              ▼                      
                                              G3: Pilot Live (6-9)   
                                                       ▼             
                                                       G4: GA (9-12) 
                                                                ▼    
                                                          G5: Steady (12-18)
```

## 5. Decision Authority and Escalation

The CPM has explicit decision authority over:

- Dependency sequencing and inter-workstream timing
- Allocation of contingency budget within approved envelope
- Minor scope adjustments that do not affect gate criteria
- Workstream resource arbitration up to ~10% effort reallocation

The CPM escalates to the steering committee on:

- Material timing slippage (>30 days against published milestone)
- Capital request exceeding approved envelope
- Material scope change that affects gate criteria
- Risk requiring committee-level acceptance (regulatory, OFAC, security)
- Workstream lead resource conflicts not resolvable at functional level

The steering committee escalates to the CEO on:

- Strategic redirection (e.g., delay country launch, change phasing, exit)
- Capital request exceeding committee approval limit
- Material change to the country business case

The escalation discipline is what allows the CPM to drive pace — every workstream lead knows that an unresolved decision will be elevated within 7 days, which forces operational resolution at the lowest possible level.

## 6. Tooling, Documentation, and Knowledge Capture

**Tooling.** The PMO operates a defined toolkit:

- **Roadmap and milestones**: visualised in Smartsheet or Asana with dependencies and gate markers
- **Status reporting**: weekly written status in Confluence (PMO Handbook)
- **Decision log**: numbered decisions with rationale, owner, and date
- **Risk register**: live document with mitigation owners
- **Document repository**: SharePoint or Confluence with PMO Handbook structure
- **Communication channel**: dedicated Slack channel for the PMO with workstream subchannels

**Documentation.** Five categories of documentation are maintained:

1. **PMO Operating Handbook** (durable; updated as patterns refine)
2. **Country-specific gate packages** (snapshot at each gate review)
3. **Decision log** (chronological; searchable)
4. **Risk register** (live; reviewed weekly)
5. **Lessons learned register** (closed-loop; reviewed at PMO close and at next country kick-off)

**Knowledge capture.** The PMO close-out includes a 6-hour structured retrospective covering: what went well; what went badly; decisions to redo; patterns to institutionalise; PMO Handbook amendments. The output feeds directly into the next country's PMO kick-off, creating a learning-organisation effect across the expansion programme.

## 7. Use Cases — Country PMO in Practice

**Use case 1 — Critical-path dependency surfaced at Week 4.** During the Turkey PMO kick-off, the CPM walks the workstream leads through the dependency map and discovers that the e-Fatura integration (Product workstream) has a 14-week development timeline that depends on a Turkish technical advisor (Legal workstream) who has not yet been engaged. The CPM escalates to the steering committee within 5 days; the legal workstream prioritises the advisor engagement (completing in 2 weeks instead of 6); the e-Fatura workstream stays on critical path. Without the PMO, the dependency would have surfaced at Month 4 when Product began the integration — adding 4 weeks of delay to the Gate 2 timeline.

**Use case 2 — Gate 3 (Pilot Live) fails first attempt.** The Iraq PMO reaches Gate 3 with two pilot customers in production but the third customer (a Federal Iraq dealer) has not completed its first month due to a banking integration issue. The steering committee fails the gate, restoring the gate to pass only when the third pilot is in production. The decision is uncomfortable for the team but preserves the integrity of the gate framework. Three weeks later, the banking integration is resolved and the gate passes. Subsequent gates carry the lessons: pilot customers selected with proactive banking-integration assessment, rather than discovered at production-go-live.

**Use case 3 — PMO close-out feeds next country.** At the close of the Turkey PMO, the structured retrospective surfaces three patterns: (a) the country-specific compliance workstream consistently slipped because the regulatory deep-dive started too late; (b) the partner-channel workstream over-relied on the Country Manager who was simultaneously building the direct team; (c) the customer success staffing began 6 weeks too late because the hiring lead-time was underestimated. These patterns are documented in the PMO Handbook with specific countermeasures; the next country's PMO begins the regulatory deep-dive in Month 1, separates the partner-channel lead from the Country Manager role, and begins success-team hiring at the Gate 2 milestone rather than at Gate 3.

## 8. Related Topics and Adjacent Documents

- `16_iraq_market_entry.md` — Iraq country launch context
- `17_turkey_market_entry.md` — Turkey country launch context
- `19_in_country_partner_selection.md` — partner due diligence during PMO
- `20_country_p_l_governance.md` — Country P&L review post-PMO
- `theme_08_multi_country/04_country_manager_playbook.md` — Country Manager role during and after PMO
- `theme_14_process_excellence/05_daily_management_system.md` — Daily management cadence as steady-state pattern

## 9. Sources

- PMI (Project Management Institute) PMBOK Guide programme management standards
- McKinsey, BCG, and Bain expansion-PMO frameworks (publicly published methodology)
- Software industry expansion case studies (HubSpot, Atlassian, Stripe published expansion stories)

## 10. Audiences

| Audience | Why they read this |
|---|---|
| COO and international MD | Governance structure and steering responsibilities |
| Country Programme Manager | Operating handbook and decision authority |
| Functional workstream leads | Their RACI and cadence obligations |
| Country Manager (incoming) | How they integrate during PMO and inherit steady-state |
| Strategy and corp-dev | Pre-PMO business case feeds and post-PMO outcomes |
| Internal audit | Gate-review framework and decision-log integrity |
