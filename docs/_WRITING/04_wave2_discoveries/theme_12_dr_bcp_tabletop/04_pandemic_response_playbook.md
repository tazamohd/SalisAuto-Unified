# SalisAuto Pandemic Response Playbook — Lessons from COVID-19

## Executive Summary

The COVID-19 pandemic produced the most consequential operational disruption SalisAuto and its customers have faced. This document captures lessons learned, codifies them into an executable pandemic response playbook, and aligns the playbook to ISO 22301:2019 §8.4 procedures and to WHO/Ministry of Health guidance frameworks. It covers the activation triggers, the remote-work activation runbook (PA-001), the customer business continuity assistance runbook (PA-002), and the service-bay safety protocol for SalisAuto field staff and customer-side workshop operations (PA-003). It defines the staged-response model from "watch" through "national emergency" with concrete actions at each stage, names the executive sponsors at each stage, and embeds the human and ethical considerations (staff welfare, sick-leave policy, vulnerable colleague accommodation) that the COVID-19 experience underscored. This is a CEO/COO/HR-grade document with clear handoffs to engineering for remote-work readiness and to customer success for cross-tenant assistance.

## Table of Contents

1. The COVID-19 Lessons Captured
2. The Staged-Response Model
3. Runbook PA-001 — Remote-Work Activation
4. Runbook PA-002 — Customer Business Continuity Assistance
5. Runbook PA-003 — Service-Bay Safety Protocols
6. Staff Welfare and HR Provisions
7. Communications, Governance, and Exercising
8. Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. The COVID-19 Lessons Captured

### 1.1 What worked

Reviewing the SalisAuto 2020–2022 response, the following operational responses worked well and are codified here:

- **Rapid remote-work pivot** — engineering and back-office functions transitioned within 5 business days. The pre-existing cloud-native architecture meant infrastructure was unaffected by office closure.
- **Customer outreach as care** — the customer success team's proactive outreach to affected dealers and workshops produced strong loyalty during recovery; ARR retention exceeded 96% through the worst quarter.
- **Service-bay safety partnership** — SalisAuto provided practical safety guidance and PPE assistance to customer workshops, which strengthened the brand and the partnership model.
- **Transparent staff comms** — the CEO's weekly all-hands during the acute phase, with honest financial and operational updates, maintained morale.

### 1.2 What was learned the hard way

- **Equipment for remote work was scrambled** — staff using personal devices for production work surfaced security gaps that took 18 months to fully remediate.
- **The Manila offshore team's connectivity was assumed reliable** — when Metro Manila lockdowns affected ISPs, the team's productivity dropped 30% for 6 weeks before mitigation.
- **Customer financial distress was under-anticipated** — payment-term flexibility was reactive rather than designed; cash-flow stress accumulated.
- **Mental-health support was thin** — staff burnout in months 6–18 produced regrettable attrition that better support might have prevented.
- **No clear "return-to-office" framework** — the eventual return was managed ad-hoc and produced friction.

### 1.3 The principles

The playbook below is built on five principles:

1. **Be ready in advance** — equipment, policy, and infrastructure should not be scrambled when a pandemic is declared.
2. **Communicate early and honestly** — staff and customers respond to clarity, not optimism.
3. **Care for people first** — operations follow people, not the other way round.
4. **Help customers stay alive** — their survival is our retention strategy.
5. **Treat recovery as a planned project** — not as an event that just happens.

---

## 2. The Staged-Response Model

### 2.1 The four stages

| Stage | Trigger | Executive sponsor | Posture |
|-------|---------|------------------|---------|
| Watch | WHO or MoH-KSA signal of a regional novel outbreak | CISO | Monitoring; no operational changes |
| Heightened | KSA cases confirmed or sustained regional transmission | COO | Voluntary remote-work; travel restrictions; PPE procurement |
| Activated | KSA government action (school closure, restrictions) | CEO | PA-001 + PA-003 activated; PA-002 prepared |
| Emergency | National emergency declaration or comparable | CEO + board | Full activation; weekly board reporting |

### 2.2 Stage transition decisions

The CEO decides stage transitions on the recommendation of the CISO (watch), COO (heightened), and CEO/CMO (activated, emergency). Transitions are documented; the decision criteria are deliberately simple to avoid paralysis during fast-moving events.

### 2.3 The stage matrix at a glance

```
                                       WATCH        HEIGHTENED     ACTIVATED      EMERGENCY
Travel                                 normal       restrict       suspend         suspend
Office                                 normal       voluntary WFH  mandatory WFH   mandatory WFH
PPE procurement                        sample       confirm        full stock      replenish
Customer outreach                      monitor      prepare        active          intensive
Service-bay engagement                 normal       safety brief   restricted      restricted
Comms cadence                          monthly      weekly         twice-weekly    daily
Exec briefing cadence                  monthly      weekly         daily           twice-daily
Board notification                     none         informational  briefing        weekly meeting
```

---

## 3. Runbook PA-001 — Remote-Work Activation

### 3.1 Pre-conditions

- Remote-work readiness reviewed annually
- Equipment refresh budget includes a "remote-work surge" reserve covering 25% of headcount
- VPN capacity sized for full team
- Endpoint management posture (Intune / Jamf) covers all corporate devices
- BYOD policy is restrictive and explicit on production access prohibitions
- Manila offshore connectivity redundancy (two ISPs minimum, mobile fallback)

### 3.2 Detection

| Signal | Source |
|--------|--------|
| Government school closure or work-from-home directive | MoH-KSA / direct |
| Public-health emergency declaration | MoH-KSA / WHO |
| Internal positive-case cluster | HR |
| Staff request cluster citing safety | HR |

### 3.3 Decision tree

```
Activation trigger met?
   YES -> Open PA-001 incident
            - HR lead + IT lead + facilities lead convene
            - Decision: full mandatory WFH or partial?
            - Communicate within 4 hours of declaration
            - Equipment plan executed within 2 business days
            - VPN capacity verified within 24 hours
            - Manila connectivity confirmed within 24 hours
```

### 3.4 The equipment plan

Equipment is staged for rapid issue:

- Engineering: corporate laptops already standard; no shift needed
- Back-office (finance, HR, ops): each staff member has corporate device; reserve stock for 25% expansion
- Customer success: corporate laptops + headsets; reserve stock
- Sales: corporate laptops + mobile hotspots; reserve hotspots
- Manila: corporate equipment + ISP redundancy verified annually

```bash
# 1. Equipment dispatch (IT inventory)
salisauto-cli equipment dispatch --plan "pandemic-wfh" \
  --staff "$ALL_STAFF" --target "home-address"

# 2. VPN capacity scale
salisauto-cli vpn scale --target-concurrent 200 --reason "PA-001 $INC_ID"

# 3. Endpoint compliance check sweep
salisauto-cli endpoints compliance-check --scope all --strict

# 4. Manila connectivity health
salisauto-cli manila connectivity verify --redundancy
```

### 3.5 Security posture under remote work

Remote work expands attack surface. The PA-001 runbook explicitly tightens controls:

- MFA required on every production access path (no exceptions)
- VPN-only access to production admin tools
- Endpoint posture (disk encryption, EDR, patch level) verified before VPN session
- Heightened monitoring for unusual access patterns
- Phishing campaigns expected; staff briefing within 7 days
- BYOD entirely prohibited from production access (was previously discouraged-but-tolerated)

### 3.6 Productivity posture

Remote-work productivity is supported by:

- Async-first culture (already SalisAuto's baseline)
- Daily standups via video
- Weekly all-hands video
- Pulse surveys monthly to detect burnout/disengagement
- Manager 1:1s minimum fortnightly
- Reasonable accommodation for caregiving and home circumstances

### 3.7 RTO

| Dimension | Target |
|-----------|--------|
| Activation announcement | 4h from trigger |
| Equipment dispatch | 2 business days |
| Full WFH operational | 5 business days |
| Manila connectivity verified | 24h |
| Security posture tightening | 7 days |

---

## 4. Runbook PA-002 — Customer Business Continuity Assistance

### 4.1 Pre-conditions

- Customer impact assessment template ready
- Payment-flexibility policy pre-approved by board for activation
- Onboarding for "essential mode" features documented
- CS team briefed on talk-track and authority limits

### 4.2 The principle

Customers under acute pandemic stress need three things from SalisAuto: financial flexibility, technical features that suit reduced operations, and human support. PA-002 delivers all three deliberately rather than reactively.

### 4.3 Detection (when to activate PA-002)

PA-002 activates with stage transition to "Activated" automatically. The CEO can authorise earlier activation if customer signals warrant.

### 4.4 The four assistance streams

**Stream A — Financial flexibility**
- Payment-term extension (standard +30 days during activation; up to +90 days with CS owner approval)
- Subscription downgrade or pause permitted with no penalty
- New-contract terms include pandemic-pause clauses by default during activated stage
- Existing contracts get an addendum option

**Stream B — Operational adaptation**
- "Essential mode" turns off non-essential features and reduces UI complexity for staff working under stress
- Self-service options expanded for tasks normally CS-mediated
- Workshop-side documentation simplified
- Customer training shifts to async video

**Stream C — Direct assistance**
- CS owners call top-50 accounts weekly during activation
- Dedicated pandemic hotline (number staffed by CS during business hours)
- Workshop safety advisory (see PA-003) shared
- PPE assistance kit (in coordination with PA-003) offered

**Stream D — Marketplace adaptation**
- Substitution engine biased toward suppliers offering payment terms
- Logistics partner flexibility prioritised
- Buyer credit limits tightened automatically (financial-risk hygiene)
- Distressed-buyer detection flagged for CS proactive contact

### 4.5 Runbook commands

```bash
# 1. Activate essential mode feature flag
salisauto-cli flags set features.essential-mode --value=true

# 2. Activate payment-flexibility workflow
salisauto-cli billing flexibility enable --policy "pandemic-activated" \
  --auto-extend 30 --max-extend 90

# 3. Marketplace adaptation
salisauto-cli marketplace pandemic-mode enable --posture "supportive"

# 4. CS outreach campaign
salisauto-cli cs campaign launch --template "pandemic-care" \
  --audience "top-50" --cadence "weekly"

# 5. Dedicated hotline activation
salisauto-cli support hotline create --name "pandemic-support" \
  --staffing "cs-rotation" --hours "08-17 ksa-local"
```

### 4.6 Financial guard-rails

The CFO sets quarterly limits on PA-002 financial flexibility spend:

| Item | Quarterly cap | Authoriser above cap |
|------|---------------|----------------------|
| Payment-term extension exposure | SAR 5M | CFO |
| Subscription pauses (lost MRR) | SAR 1M | CEO + board |
| Direct assistance spend (PPE etc.) | SAR 500k | COO |
| Marketplace credit risk | SAR 2M | CFO + Head of Marketplace |

### 4.7 Measurement

Effectiveness measured by:

- ARR retention through activation period
- Net promoter score in affected segments
- Customer survey on assistance perception (post-stand-down)
- Cost of assistance vs CAC equivalent retained

---

## 5. Runbook PA-003 — Service-Bay Safety Protocols

### 5.1 Scope

PA-003 covers two distinct populations: SalisAuto field staff visiting customer sites and customer workshop staff using SalisAuto-integrated workflows. SalisAuto is not their employer but it has influence and responsibility for the workflow integration.

### 5.2 SalisAuto field-staff protocol

```
Activation:
  - Field visits paused unless critical (customer system down, contractual)
  - Critical visits require manager + HR approval
  - Visiting engineer issued PPE kit (N95 masks, gloves, sanitiser)
  - Engineer briefed on customer-site protocol expectations
  - Travel by private vehicle preferred; ride-share permitted with mask use
  - Post-visit health check via app
```

### 5.3 Customer-workshop guidance

SalisAuto publishes a customer-workshop safety advisory developed with input from automotive industry health resources. The advisory is not a SalisAuto regulation; it is a peer-to-peer sharing of practices. It covers:

- Bay-spacing recommendations
- PPE for technicians
- Customer-receiving protocols (vehicle drop-off contactless)
- Parts-receiving sanitation
- Test-drive hygiene
- Symptom-monitoring among workshop staff
- When to close a bay vs the whole workshop

### 5.4 PPE assistance kit

For top-100 customer workshops that request it, SalisAuto offers a pandemic PPE assistance kit including:

- N95 masks (200 units)
- Disposable gloves (1,000 pairs)
- Hand sanitiser (10 × 1L)
- Sanitising spray for surfaces
- Posters in Arabic and English with workshop protocol summary

The kit is funded from the customer-resilience cost centre (cross-referenced in `01_climate_disaster_planning.md` §7.4) under a separate pandemic allowance up to SAR 300,000 per activation.

### 5.5 Workflow adjustments inside the platform

SalisAuto features that support pandemic workshop operations:

- Contactless customer check-in (QR-based vehicle drop-off)
- Digital signature on work orders (no physical paper)
- Estimate approval via SMS/WhatsApp
- Photo-based progress updates to customers (reduce in-person interaction)
- Payment via PayTabs/Mada online (reduce cash/POS contact)

These features are not pandemic-only; they remain available afterward and have continued to drive customer experience improvements.

### 5.6 Communication

The customer-workshop safety advisory is shared via:

- Email to all workshop admin contacts
- In-app banner during activated stage
- Downloadable PDF in the help centre
- Translated into Arabic, English, Urdu, and Tagalog (reflecting workshop workforce demographics)

---

## 6. Staff Welfare and HR Provisions

### 6.1 Sick-leave and pandemic-leave

During activated stage, an enhanced leave policy applies:

- COVID-or-equivalent illness: 14 paid days, extendable on medical recommendation
- Quarantine-required absence: paid in full, no leave-balance impact
- Caregiving for ill household member: paid in full, up to 14 days
- Loss of household member: bereavement leave doubled
- High-risk household (vulnerable family): accommodation including extended WFH

### 6.2 Mental-health support

SalisAuto's EAP (Employee Assistance Programme) provides:

- 24/7 confidential counselling line
- 8 sessions/year fully paid
- Multilingual coverage (Arabic, English, Tagalog)
- Manager training on burnout signal identification
- Anonymous monthly pulse surveys with action plans

During activated stage, the EAP usage cap is raised and a weekly mental-health-themed all-hands moment is established.

### 6.3 Vulnerable colleague accommodation

Colleagues who are high-risk (immunocompromised, pregnant, with vulnerable household members) are accommodated:

- Extended WFH even after general return-to-office
- Adjusted duties if needed
- Confidential handling — disclosure only to manager + HR

### 6.4 Family support

Staff with school-age children during school closures receive flexibility: adjusted hours, shared parental responsibility encouraged, schedule overlaps respected.

### 6.5 The return-to-office framework

Stand-down from activated stage to heightened or watch triggers the return-to-office framework:

- Minimum 4 weeks of declining-case-count required before mandatory return
- Voluntary return earlier permitted with safety protocols
- Hybrid pattern by default initially (3 days office, 2 WFH)
- Office occupancy capped during transition period
- Mandatory office return only after CEO declares full stand-down

---

## 7. Communications, Governance, and Exercising

### 7.1 Communication cadence

| Stage | All-staff | Customers | Board |
|-------|-----------|-----------|-------|
| Watch | None special | None | Standing report |
| Heightened | Monthly all-hands | None unless asked | Informational note |
| Activated | Weekly all-hands; ad-hoc updates | Weekly digest; in-app banner | Weekly briefing |
| Emergency | Daily exec note; weekly all-hands | Weekly digest + status page | Weekly meeting |

### 7.2 Customer-comms templates

- Activation announcement
- Payment-flexibility offer
- Essential-mode announcement
- Workshop safety advisory
- Stand-down sequence

### 7.3 Governance

PA-001/002/003 is owned by the COO. The CEO is the public face. The HR Director leads staff welfare. The Head of CS leads customer assistance. The CISO leads remote-work security posture. Monthly cross-functional review during activation; weekly board briefing.

### 7.4 Exercising

| Exercise | Cadence | Lead |
|----------|---------|------|
| Pandemic tabletop | Annual | COO |
| Remote-work live drill (one-day all-WFH) | Annual | CISO + IT |
| Customer-assistance comms drill | Annual | Head of CS |
| Staff-welfare scenario tabletop | Biennial | HR Director |

### 7.5 Insurance

SalisAuto's business interruption policy includes pandemic exclusions consistent with post-COVID industry practice; cyber and E&O continue to cover security incidents that occur during pandemic operations. Key person insurance covers prolonged executive incapacity. Travel insurance covers field staff on critical visits.

### 7.6 ASCII summary

```
Trigger (MoH-KSA / WHO / internal) -> Stage decision (CEO)
                                            |
                +---------------------------+---------------------------+
                |                                                       |
            PA-001                                                  PA-002
            Remote-work                                             Customer assist
                |                                                       |
        Equipment + VPN + Security                              Financial + Op
                |                                                       |
        Manila + Office                                         CS + Marketplace
                +---------------------------+---------------------------+
                                            |
                                          PA-003
                                          Safety
                                            |
                                  Field + Workshop guidance
                                            |
                                  Staff welfare + HR provisions
                                            |
                                  Comms cadence (CEO public face)
                                            |
                                  Stand-down (CEO declaration)
```

---

## 8. Use Cases

**Use case 1 — Novel respiratory virus declared by WHO; KSA imposes school closures within 14 days.** Watch stage opened on WHO declaration; heightened stage at first KSA case; activated stage at school-closure announcement; PA-001 equipment dispatch completes in 4 business days; PA-002 essential-mode activated within 24h; PA-003 PPE kits dispatched to 47 requesting workshops in 5 business days; ARR retention through next quarter: 97%; staff satisfaction survey through period: stable.

**Use case 2 — Localised outbreak affecting Manila ISP infrastructure.** Manila connectivity drops 20% over 48h; PA-001 partial activation for Manila team; ISP failover invoked; mobile-hotspot allowance authorised; productivity recovers within 5 business days; lesson: tertiary connectivity option (Starlink-equivalent) considered for future provisioning.

**Use case 3 — Internal cluster of 6 confirmed cases at Riyadh HQ.** Heightened stage local activation; office voluntary closure for 5 business days; HR-led case management; contact-tracing and testing facilitated; affected staff on paid leave with no balance impact; office reopens with capacity cap; no operational disruption to customers; staff comms transparent throughout.

---

## 9. Related Topics

- `00_theme_overview.md`
- `01_business_continuity_plan.md`
- `02_disaster_recovery_runbooks.md` — RB-003 key-person interacts when illness affects key people
- `05_talent_business_continuity.md` — talent continuity during pandemic
- `_ORGANIZED/people/hr_policies.md`
- `_TOPIC_FULL/22_remote_work_security.md`

## 10. Sources

- ISO 22301:2019 §§8.2, 8.3, 8.4
- WHO pandemic preparedness frameworks
- Ministry of Health, KSA — pandemic guidance
- BCI Pandemic Preparedness Good Practice Guidelines
- Internal: SalisAuto 2020–2022 pandemic after-action review
- Internal: Staff pulse survey aggregated outputs 2020–2022
- AWS remote-work secure access reference architecture

## 11. Audiences

- **CEO** — public face of activation; stage decisions
- **COO** — programme owner
- **CISO** — remote-work security posture lead
- **CTO** — infrastructure readiness owner (mostly always-ready)
- **HR Director** — staff welfare lead
- **Head of CS** — customer assistance lead
- **CFO** — financial-flexibility guard-rail owner
- **Head of Marketplace** — marketplace pandemic posture
- **All staff** — playbook reference for their own situation
- **Top-50 customer CS owners** — customer-assistance script owners
- **Board** — weekly briefing audience during activation
