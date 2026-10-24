# Post-Incident Learning Program — SalisAuto / SLIS-GMS

## Executive Summary
Every DR / BCP event — real incident, exercise, near-miss — is a learning opportunity. Most organizations capture lessons in isolation, producing after-action reports that get filed and forgotten. The result is repeated mistakes, recurring root causes, and a steady drag on resilience maturity. SalisAuto's post-incident learning program turns episodic events into systematic learning: structured after-action reviews, blameless culture, pattern recognition across incidents, action-tracking with closure verification, and an annual learning synthesis that shapes future investment. This document defines the operating model: AAR methodology, lesson taxonomy, pattern-detection, action tracking, organizational learning rhythms, and the governance that prevents the program from collapsing into ritual. The goal is fewer repeat incidents, faster maturity gain, and a culture where failure becomes raw material for improvement.

## Table of Contents
1. The Learning Program — Purpose and Principles
2. After-Action Review Methodology
3. Lesson Taxonomy and Knowledge Base
4. Pattern Recognition Across Events
5. Action Tracking and Closure
6. Annual Synthesis and Organizational Learning
7. Three Use Cases
8. Related Topics, Sources, Audiences

## 1. The Learning Program — Purpose and Principles
The program covers all events on the spectrum:

- Real Severity-1 / 2 incidents
- Exercises (tabletop, functional, full-scale)
- Near-misses (events that almost became incidents)
- Chaos engineering experiment findings
- External-industry incidents (peers / public events worth learning from)

**Principles.**
1. **Blameless.** Lessons are about systems, not individuals. People did the best they could with what they knew. Blame closes mouths and ends learning.
2. **Specific.** Lessons name the system, the decision, the gap. "Improve communication" is not a lesson.
3. **Actionable.** Lessons translate into commitments with owners and dates.
4. **Verified closure.** A lesson is not closed when an action is "done" — it is closed when a follow-up demonstrates the change holds.
5. **Pattern-aware.** Individual lessons matter; patterns across events matter more.
6. **Shared.** Lessons travel across teams. Hoarded knowledge is wasted knowledge.

**What this is not.**
- A punishment process
- A documentation exercise that has no operational consequence
- An auditor-pleasing checkbox

```
LEARNING PROGRAM PRINCIPLES

Blameless    Specific    Actionable    Verified-closure    Pattern-aware    Shared
```

## 2. After-Action Review Methodology
The AAR is the unit of learning capture.

**AAR structure.**
1. **Event summary.** What happened, when, who was involved, severity.
2. **Timeline.** Detailed event timeline with decisions and information available at each point.
3. **What went well.** Strengths to preserve and replicate.
4. **What did not go well.** Gaps in process, tooling, decisions, communication.
5. **Root cause analysis.** 5-Whys, fishbone, or equivalent. Often multiple causes contributing.
6. **Contributing factors.** Conditions that increased likelihood or severity.
7. **Lessons.** Specific, named, actionable.
8. **Actions.** Owners, dates, success criteria.
9. **Verification approach.** How we will confirm the lesson holds.

**Facilitation principles.**
- Convene within 5 business days for Severity-1; 10 for Severity-2; pre-scheduled for exercises
- Include all relevant role-holders, not just leaders
- Independent facilitator where possible (avoids reporting-line dynamics)
- 2-3 hour session for major events; 60-90 minutes for routine
- Decisions log from CCC (Theme 12 doc 19) is mandatory input
- Distinct from incident response — separate session, calmer environment

**Blameless discipline.**
- No use of AAR for performance management
- Names appear in timeline (necessary) but not in lessons (avoid singling out)
- "Why didn't X do Y" reframed as "What system made Y hard"
- HR partnership to enforce — HR partners commit to blameless protection

```
AAR DOCUMENT TEMPLATE

Section 1: Event summary
Section 2: Timeline (decisions log + ops timeline)
Section 3: What went well (3-5 items)
Section 4: What did not go well (3-7 items)
Section 5: Root cause analysis
Section 6: Contributing factors
Section 7: Lessons (specific, named)
Section 8: Actions (owner, date, success criterion)
Section 9: Verification approach
Section 10: Distribution and follow-up
```

## 3. Lesson Taxonomy and Knowledge Base
Without taxonomy, lessons fragment.

**Taxonomy dimensions.**
- Domain: cyber / BCM / comms / ops / supplier / people / regulatory
- Subdomain: e.g., for cyber — ransomware, DDoS, data breach, IAM, etc.
- Lesson type: process / tooling / training / culture / governance / architecture
- Recurrence: first observation / repeat (link to prior)
- Severity of underlying gap: high / medium / low

**Knowledge base structure.**
- Lesson record per item
- Tags per dimension
- Linked AAR source
- Linked action(s)
- Closure status
- Verification record

**Cross-linking.** Related lessons cross-referenced; recurrent patterns flagged when a new lesson matches an old one.

**Access.** Read-access broad (we want lessons to travel). Write-access controlled (curation matters). Search-friendly.

**Annual KB review.** Stale lessons retired; closed-and-verified lessons archived; open lessons re-prioritized.

```
LESSON RECORD EXAMPLE

Lesson ID: L-2026-047
Title: Backup verification gap on tier-2 file shares
Domain: cyber / BCM
Subdomain: backup-restore
Lesson type: process + tooling
Recurrence: 2nd observation (prior: L-2024-019)
Severity: high
Source AAR: AAR-2026-12 (ransomware drill)
Action: A-2026-088
Closure: open
Verification: planned test in Q4 2026
```

## 4. Pattern Recognition Across Events
Individual AARs miss the systemic story.

**Pattern detection methods.**
- Tag-frequency analysis: which lesson tags appear most often?
- Root-cause clustering: are different events pointing to same upstream issue?
- Action-overdue clustering: which categories of action consistently overrun?
- Recurrent gaps: lessons matching prior lessons within 24 months
- Cross-event timeline overlay: do incidents repeat in similar contexts?

**Cadence.**
- Quarterly: BCM Lead produces a pattern summary
- Annually: deeper synthesis with executive sponsor

**Output.** A "patterns brief" naming the 3-5 dominant patterns of the period. Each pattern leads to a structural intervention (architecture change, governance change, capability investment) — not yet-another-action.

**Examples of patterns to watch.**
- "Decision delayed by waiting for absent role" — implies role-coverage gap
- "Failover technically worked but degraded customer experience" — implies graceful-degradation gap
- "Vendor notification was late" — implies third-party contractual gap
- "Comms misaligned across channels" — implies comms governance gap
- "Same engineer fixed it last time" — implies knowledge-concentration gap

```
PATTERN BRIEF EXAMPLE

Pattern P-2026-Q2-A: "Decision delayed by waiting for absent role"
   Observed in: AAR-2026-12, AAR-2026-15, AAR-2026-18
   Root: deputy roster incomplete; no escalation rule for absent primary
   Structural intervention: deputy-roster mandatory completeness audit;
                            5-min escalation rule added to CCC playbook
   Owner: BCM Lead; Target Q3 2026
```

## 5. Action Tracking and Closure
The graveyard of post-incident learning is the action register that nobody closes.

**Action discipline.**
- Every AAR action has owner, date, success criterion
- Tracking in a single register (not scattered across team backlogs)
- Status review monthly
- Aging visibility (red over deadline)
- Escalation path for overdue actions

**Closure standard.**
- Action marked "done" requires evidence (test result, deployed change, completed training, signed-off process update)
- Closure verified by independent reviewer (not the action owner alone)
- Lesson reviewed after a defined interval to confirm change holds (often via subsequent exercise)
- Only after verification: lesson archived

**Anti-patterns to prevent.**
- "Done" without evidence
- Closure of action without closure of underlying lesson
- Re-opened lessons because action was cosmetic

**Action register governance.**
- BCM Lead owns
- Reported monthly to CRO
- Quarterly to ExCo on aggregate health
- Annual review of completion rates and overrun causes

```
ACTION REGISTER ROW

Action ID: A-2026-088
Lesson: L-2026-047
Title: Implement automated backup verification for tier-2 file shares
Owner: IT Ops Lead
Due: 2026-09-30
Success criterion: Quarterly automated verification report with pass rate > 99%
Status: In progress (60%)
Evidence (when done): Verification report attached
Verified by: Internal Audit
```

## 6. Annual Synthesis and Organizational Learning
The annual synthesis turns 12 months of incidents and exercises into organizational learning.

**Annual report contents.**
- Inventory of events (real and exercise)
- Pattern summary
- Closure rate of actions
- Recurrent lessons (failures to learn)
- Capability gains (what we can now do that we could not last year)
- Investment recommendations for next year
- Forward exercise calendar

**Audiences.** CRO presents to ExCo and Audit Committee.

**Distribution.** Sanitized version shared internally — employees see how learning translates into improvement.

**Organizational learning rhythms.**
- Monthly: BCM Lead summary to CRO
- Quarterly: pattern brief to ExCo
- Annually: comprehensive report
- Ad-hoc: significant-event briefs to relevant audiences

**External learning.**
- Curate public industry incident write-ups
- Participate in industry sharing forums (under appropriate confidentiality)
- Incorporate external lessons into our exercise library

**Cultural reinforcement.** Stories of "we caught this because we learned from X" celebrated internally. The honest acknowledgment of past failures is the credibility that allows future learning.

```
ANNUAL LEARNING RHYTHM

Q1: Prior-year synthesis to ExCo / Board
Q2: Pattern brief; mid-year action register health
Q3: Pattern brief; preparation for annual exercise
Q4: Pattern brief; annual exercise; preparation for prior-year synthesis
```

## 7. Three Use Cases

**Use Case 1: Repeat Lesson Surfaced.**
A 2026 ransomware drill produces AAR with a lesson on backup verification. KB search reveals a 2024 lesson on the same gap with an action that was marked "done" but never operationally verified. Pattern flagged. Structural intervention: backup verification automated and added to monthly evidence pack via CCM platform. Verified at next exercise. The repeat lesson becomes the moment we actually close the gap.

**Use Case 2: Pattern Detection Across Comms Events.**
Three separate AARs in one quarter cite "comms misaligned across channels" — internal, customer, social, regulator messages contradicting each other in timing or detail. Pattern brief identifies it as governance gap, not individual error. Structural intervention: Comms Director appointed single approval authority for all crisis-period messages; tooling consolidated into single drafting / approval workflow. Next quarter: zero alignment lessons.

**Use Case 3: Annual Report Drives Investment.**
Annual synthesis shows 60% of high-severity lessons trace to dependency-mapping gaps — we discover dependencies during incidents that we did not know existed. ExCo approves investment in service-mapping tooling and an updated BIA covering modern cloud / SaaS landscape. The annual report becomes the case for the budget.

## Related Topics
- Theme 12 — All DR / BCP playbooks; tabletop facilitator certification; BC dashboard; CCC; chaos engineering
- Theme 10 — Risk culture, internal audit, business resilience
- Theme 11 — Continuous compliance monitoring (action verification)
- HR — Blameless culture policy

## Sources
- US Army Center for Lessons Learned methodology
- "Learning from Incidents" (Etsy, Honeycomb, public post-mortem libraries)
- ISO 22361 / ISO 22301 monitoring and improvement clauses
- Sidney Dekker — Field Guide to Understanding Human Error
- Internal: AAR template, lessons KB

## Audiences
- Primary: BCM Lead, CRO, function heads
- Secondary: Incident participants, exercise facilitators, internal audit
- Tertiary: ExCo, Audit Committee, all employees (sanitized annual report)
