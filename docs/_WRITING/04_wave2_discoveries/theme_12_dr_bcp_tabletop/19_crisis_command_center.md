# Crisis Command Center Design — SalisAuto / SLIS-GMS

## Executive Summary
When a crisis escalates beyond routine incident response, SalisAuto must convene a Crisis Command Center (CCC) — the time-and-place where decisions get made, communication coordinates, and the organization speaks with one voice. The CCC is not a war-room cliché; it is a designed function with defined roles, tooling, decision authorities, communication protocols, and a physical-plus-virtual operating model. Poorly designed command centers fail in three ways: wrong people in the room, wrong information available, wrong decisions made too slowly. This document defines our CCC architecture: roles, tools, decision rights, room design, virtual-CCC fallback, activation triggers, and the discipline of standing it down without stranding important follow-ups. The goal is a CCC that is ready to convene within 30 minutes of activation, with decisions documented and executable.

## Table of Contents
1. Crisis Command Center Concept and Scope
2. Roles and Composition
3. Physical Room and Virtual CCC Architecture
4. Tooling Stack
5. Decision-Making Discipline and Authorities
6. Activation, Operation, Stand-Down
7. Three Use Cases
8. Related Topics, Sources, Audiences

## 1. Crisis Command Center Concept and Scope
**What it is.** A defined location (physical or virtual) where designated crisis-team members assemble to manage a Severity-1 incident through coordinated decision-making.

**When it activates.**
- Confirmed Severity-1 incident
- Multiple simultaneous Severity-2 incidents
- Reputational crisis escalating
- Regulatory enforcement event
- Force majeure event affecting operations materially
- Pre-planned high-risk events (major product launches, large public events at our facilities)

**When it does not activate.**
- Routine incidents handled by on-call
- Single-function issues without cross-function impact
- Below severity threshold (judgment by CRO or designee)

**What it is not.**
- A daily ops meeting room
- A status update theater
- A space for non-decision-makers to watch

```
CCC ACTIVATION CRITERIA

Severity 1 confirmed                              → Activate
Multiple Sev 2 simultaneous                       → Consider
Reputational crisis trending nationally           → Activate
Regulatory enforcement / inquiry                  → Activate
Force majeure (regional disaster, pandemic)       → Activate
Pre-planned high-risk event                       → Stand by + part-activate
```

## 2. Roles and Composition
The CCC has fixed roles, each with a designated primary and two deputies (so the role is always filled).

**Crisis Director (CD).** Senior executive — typically CEO for major crises; CRO or designated principal for others. Owns decisions, sets the tempo, manages stakeholder expectations.

**Operations Lead.** COO or designate. Owns operational response — what we are actually doing on the ground.

**Communications Director.** Owns all external and internal comms — drafts statements, manages media, coordinates customer comms.

**Legal / General Counsel.** Owns regulatory and legal exposure decisions; reviews comms for legal risk.

**Security / CISO.** For cyber crises; owns technical incident response.

**HR Director.** People-impact decisions, internal-comms partnership, family-welfare coordination.

**Customer Care Lead.** Owns customer-facing response; large-scale customer comms.

**Finance / CFO.** Financial decisions (spend authorization, insurance liaison, financial-impact estimation).

**IT / CTO.** For tech-dependent crises.

**Scribe.** Documents decisions and timeline (junior role, often rotated; critical for after-action review).

**Liaisons.** Regulator liaison, parent group liaison, insurance liaison — present as needed.

```
CCC ROLE MAP

         [Crisis Director]
              │
   ┌──────────┼──────────┐
   │          │          │
[Ops Lead] [Comms]   [Legal]
   │          │          │
[CISO]    [HR]      [Customer Care]
   │          │
[CTO]     [CFO]

                [Scribe]
                [Liaisons as needed]
```

**Size discipline.** Maximum 10 active decision-makers in room. Larger crises break into sub-teams reporting in.

## 3. Physical Room and Virtual CCC Architecture
**Physical CCC.**
- Dedicated room in HQ, capable of seating 10-12
- Backup location at secondary HQ / alternate building
- Tertiary in Eastern Province hub

**Physical room features.**
- Large central table with screens facing all participants
- 3-4 wall-mounted screens (situational picture, comms feed, video conference, news/social feed)
- Whiteboard / smart board for decision capture
- Reliable power with UPS and generator backup
- Independent network connection (separate from main office)
- Backup voice channel (satellite or independent line)
- Stocked: water, charging points, printed contact lists, runbook binder
- Soundproofing and physical-access control

**Virtual CCC.**
- Microsoft Teams / Zoom dedicated room with persistent link
- Pre-built channels (war-room, sub-teams, internal-only, leadership)
- Shared collaborative documents (decisions log, incident timeline)
- Out-of-band backup (separate vendor, separate identity if main IdP is compromised)

**Hybrid is normal.** Real crises mix in-person and remote. The design assumes hybrid as default.

```
CCC PHYSICAL LAYOUT (illustrative)

                  [Wall screen: situational]
                  [Wall screen: comms feed]
                  [Wall screen: video conf]

         ┌────────────────────────────┐
         │                            │
         │     Central Decision       │
         │     Table (10 seats)       │
         │                            │
         └────────────────────────────┘

      [Smart board]              [Scribe station]

                  [Door — controlled access]
```

## 4. Tooling Stack
**Communication.**
- Primary: Microsoft Teams (incident channel, war-room channel, leadership channel)
- Backup: Slack or WhatsApp Business
- Out-of-band: SMS bridge (e.g., Everbridge) — works when corporate comms fail
- Voice: bridge with toll-free + international + dial-in numbers

**Situational awareness.**
- Status page (internal) showing service state
- ITSM dashboard (incidents, tickets)
- Social listening dashboard (reputational signal)
- News feed (curated)
- BCM platform showing plan status
- Internal staff-safety status (if applicable)

**Decision and documentation.**
- Decisions log (shared doc with timestamp, decision, owner, rationale)
- Action register (assignments with owners and deadlines)
- Communications draft repository (statements at draft / review / approved)
- Stakeholder contact list (regulators, board, key customers)

**Document repository.**
- Plan library (BCP, IR plan, comms templates) accessible regardless of corporate VPN state
- Customer impact assessment template
- Insurance notification template
- Regulator notification templates

**Tooling discipline.** Tools tested in non-crisis. Anyone in CCC role knows where the link is, how to access, and how to switch to backup.

## 5. Decision-Making Discipline and Authorities
Speed without discipline produces bad decisions; discipline without speed produces stale decisions.

**Pre-authorization.** Crisis Director has pre-authorized spending and operational authorities (defined limits) so that crisis decisions do not wait on routine approval cycles. Higher-threshold decisions still require CEO or board where applicable.

**Decision framework.**
1. State the decision needed (clear question)
2. Bound the option set (3-5 options)
3. State known facts and unknowns
4. State trade-offs
5. Recommendation from relevant role
6. Decision by Crisis Director
7. Owner and deadline assigned
8. Recorded in decisions log

**Rhythm.** Standing decision cadence — every 30 minutes initially, every 60 minutes after early stabilization, every 4 hours during sustained crisis. Off-cycle decisions made as needed and recorded.

**Recordkeeping.** Every decision logged with timestamp, who decided, who was consulted, what was known at the time, what was the rationale. Critical for after-action review and any post-event regulatory or legal context.

**Disagreement protocol.** Dissent welcomed and recorded. Crisis Director decides; dissent noted so that if decision proves wrong, learning is honest.

```
DECISIONS LOG ROW

Time        | Decision           | Decider | Rationale          | Owner   | Status
14:32       | Activate customer  | CD      | Reach broad        | Comms   | Done
            | notification email |         | base before media  |         |
14:45       | Cap Riyadh         | Ops     | Safety; expected   | Ops     | Done
            | workshop intake    |         | dust-storm peak    | Lead    |
14:55       | Issue 8-hour       | CD      | Containment        | Ops     | Done
            | service hold       |         | period             |         |
```

## 6. Activation, Operation, Stand-Down
**Activation (T+0 to T+30 min).**
- Trigger met; on-call escalates to CRO / designated principal
- Decision to activate CCC made within 15 minutes
- Roster paged via primary + backup channels
- Physical room or virtual link confirmed
- First decision-makers in seats within 30 minutes
- Scribe begins decisions log

**Operation (steady cycle).**
- Initial situational brief: facts known, decisions pending
- Decision cycles per cadence
- Comms drafts cycled through legal review
- External engagement coordinated
- Sub-teams report in at intervals

**Stand-down.**
- Crisis Director declares stand-down when criteria met (incident contained, no further immediate decisions needed)
- Transition to recovery / sustained-operations mode
- Final summary brief
- Handoff document for next-day operations
- After-action review scheduled within 5 business days

**Anti-pattern.** Standing down too soon (real risk re-emerges). Cure: explicit stand-down criteria pre-defined and recorded.

```
ACTIVATION TIMELINE (target)

T+0      Trigger detected
T+15min  CCC activation decided
T+30min  First decision-makers in CCC
T+45min  Initial situational brief complete
T+60min  First decisions recorded
T+2h     First public comms approved if applicable
T+4h     Sustained-operations rhythm established
T+24h    Stand-down or continue
T+5d     After-action review completed
```

## 7. Three Use Cases

**Use Case 1: Cyber Ransomware Incident.**
Detection at 02:15. CISO on-call confirms severity at 02:45. CCC activated at 03:00. CTO joins from home; CD (CRO) and Comms join virtually. By 04:00, containment decisions made; customer comms drafted; regulator engagement plan formed. Sustained operation through 36 hours. Decisions log later supports SDAIA notification and insurance claim.

**Use Case 2: Workshop Fire.**
Late-night fire; no injuries. Activation at 23:30; physical CCC at HQ at 00:15. Ops Lead coordinates with Civil Defense; Comms drafts morning statement; Customer Care plans next-day outreach. Stand-down at 06:00 with morning sustained-operations brief. After-action review captures real-estate and electrical-safety findings.

**Use Case 3: Pandemic Wave.**
Activation as health authority announces new restrictions. CCC operates in hybrid mode with rotating presence over 6 weeks. Standing decisions weekly. Recordkeeping discipline preserves rationale for downstream regulator review of compliance. Stand-down phased as restrictions lift.

## Related Topics
- Theme 12 — All DR / BCP playbooks
- Theme 12 — Post-incident learning program, BC dashboard, tabletop facilitator certification
- Theme 10 — Reputational risk, business resilience
- Comms — Crisis communications manual

## Sources
- ISO 22361 Crisis Management Guidelines
- DRI International Professional Practices
- NIST SP 800-61r2 Incident Handling
- Internal: Crisis Management Plan, role cards

## Audiences
- Primary: CEO, CRO, Crisis Director designees, role-holders
- Secondary: BCM Lead, internal audit, parent group liaison
- Tertiary: Board, regulators (on request post-event)
