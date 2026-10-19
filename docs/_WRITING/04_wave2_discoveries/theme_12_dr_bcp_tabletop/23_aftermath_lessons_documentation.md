# Aftermath Lessons Documentation — SalisAuto / SLIS-GMS

## Executive Summary

Every incident, exercise, and crisis produces lessons. Only documented, accessible, and actively used lessons create organizational learning; the rest decay. This playbook defines the lessons documentation discipline at SalisAuto/SLIS-GMS: the post-incident review (PIR) process, the lessons-learned repository structure, the categorization and tagging schema enabling retrieval, the action-tracking mechanism ensuring lessons become changes, and the knowledge management practices that keep the corpus useful over time. The objective is to move lessons from one-off PIR documents into a queryable, evergreen knowledge asset that informs future preparation, training, and design decisions. Current state: PIR process established; lessons repository in standardization; coverage gaps in exercise-driven lessons being closed.

## Table of Contents

1. PIR Methodology
2. Lessons Repository Structure
3. Categorization and Tagging
4. Action Tracking
5. Knowledge Management Practices
6. Anti-Patterns to Avoid
7. Use Cases

## 1. PIR Methodology

Post-incident reviews (also called retrospectives or after-action reviews) follow a blameless methodology. The premise: incidents result from systemic factors more often than individual error; the goal is system improvement, not individual evaluation.

PIR triggers:

- All Sev-1 incidents (mandatory)
- Sev-2 incidents where AAR adds learning value (default yes)
- All exercise and tabletop events
- Crisis events
- Near-misses where impact was avoided through controls or chance
- Repeat incidents (even Sev-3) where pattern signals systemic issue

PIR process:

```
   Event closure
        |
        v
   +-----------+
   | Convene   |  -- Within 5 business days
   | review    |     IC + participants + facilitator
   +-----+-----+
         |
         v
   +-----------+
   | Timeline  |  -- Construct facts; no judgment
   +-----+-----+
         |
         v
   +-----------+
   | Analyze   |  -- What contributed? What worked?
   +-----+-----+
         |
         v
   +-----------+
   | Identify  |  -- Lessons (general) and actions (specific)
   +-----+-----+
         |
         v
   +-----------+
   | Document  |  -- PIR record + repository entries
   +-----+-----+
         |
         v
   +-----------+
   | Track     |  -- Actions to closure with owner+date
   +-----+-----+
         |
         v
   +-----------+
   | Share     |  -- Sanitized lessons to broader org
   +-----------+
```

**Blameless principles:**

- Names of individuals omitted from broader-distribution artifacts (used only in restricted core PIR record).
- Hypothetical "human error" stops the analysis prematurely; ask why the system allowed the error.
- Counterfactuals avoided ("if only they had...") in favor of system observations.
- Contributing factors documented even when comfortable narratives would oversimplify.

## 2. Lessons Repository Structure

```
/lessons-repository/
   /by-event/
      /{year}/{event-id}/         -- per-event PIR with full record
   /by-domain/
      /security/
      /availability/
      /capacity/
      /change/
      /supplier/
      /communications/
      /compliance/
   /by-system/
      /slis-gms/
      /parts-marketplace/
      /payment-flow/
      /...
   /index/
      lessons-index.csv           -- searchable lessons listing
      tag-vocabulary.md           -- controlled tagging vocabulary
      action-register.csv         -- open and closed actions
```

Each PIR record includes:

- Event summary (what, when, impact)
- Timeline (chronological facts)
- Contributing factors (what allowed the event)
- What worked well (what prevented worse impact)
- Lessons (generalizable observations)
- Actions (specific changes, with owner and date)
- Linked artifacts (incident records, change records, related lessons)

The repository is access-controlled but broadly readable across the engineering and operations organization. Restricted versions exist for incidents with privacy or legal sensitivity.

## 3. Categorization and Tagging

Lessons are categorized for retrieval. Tagging vocabulary:

| Dimension | Example tags |
|---|---|
| Cause family | config-error, code-defect, dependency-failure, capacity, security-event, human-process, supplier |
| Affected layer | network, compute, storage, data, application, identity, payment |
| Detection mode | monitoring-alert, user-report, scheduled-check, exercise, audit |
| Communication | external-impact, internal-only, regulatory-touch |
| Recovery type | self-recovered, failover, manual-intervention, data-recovery, communications |
| Lesson type | process, technical, communications, organizational |

Tags are controlled vocabulary. New tags require lightweight review to prevent vocabulary sprawl. Periodic tag consolidation prunes underused tags.

```
   Lessons Tag Distribution (Q1 2026, 47 lessons)
   
   process              ##########  
   technical            ########
   communications       ######
   organizational       ####
                          --- 32 unique combinations
```

## 4. Action Tracking

Lessons without actions are noise; actions without tracking are aspirations. Each action:

- Has a single named owner
- Has a specific completion criterion (not "improve" but "implement X")
- Has a target date
- Has a sponsor (escalation contact)
- Has linked verification (how we'll know it's done and effective)

Action lifecycle:

```
   Proposed -> Approved -> In-progress -> Implemented -> Verified -> Closed
        |          |             |              |             |
        v          v             v              v             v
   Optional    Sponsor      Owner reports  Verification    Closure
   refine      acceptance   status         per criterion    record
```

Action states are reviewed in monthly operations management forum. Overdue actions are escalated: 30 days late to owner manager, 60 days to sponsor, 90 days to EXCO for material actions.

Verification is distinct from implementation: did the change have the intended effect? Verification methods include re-running the exercise scenario, monitoring metric movement, audit re-check, or simulating the original trigger.

## 5. Knowledge Management Practices

The lessons corpus is valuable only when used. Practices that maintain usefulness:

**Searchability.** Full-text search across all PIR records. Tag-based filtering. Cross-references between related lessons.

**Curated reading lists.** For new hires by role: curated set of "must-read" past incidents to internalize organizational learning. Reduces new-hire time-to-context.

**Recurring digest.** Monthly "lessons digest" summarizing newly closed PIRs and high-value lessons. Distributed to engineering and operations.

**Pre-mortem reuse.** Before launching a new service or major change, the team reviews lessons tagged with related domain and uses them as input to the pre-mortem exercise.

**Exercise scenario library.** Past incidents feed the exercise scenario library, with PIR insights becoming injects in future tabletops.

**Annual review.** Annual review of repository identifies:
- Patterns across multiple lessons
- Themes for organization-wide learning
- Lessons that have lost relevance (archived not deleted)
- Coverage gaps (areas with few or no lessons)

```
   Lessons Lifecycle
   
   Capture -> Curate -> Categorize -> Connect -> Consume -> Compound
                                                              |
                                                              v
                                                         Organizational
                                                         learning asset
```

## 6. Anti-Patterns to Avoid

Common patterns that destroy the value of lessons documentation:

**The blame retrospective.** Names, fault, and individual judgment dominate the discussion. Results: defensiveness, future under-reporting, and missed systemic issues.

**The action laundry list.** PIR produces 30 actions, most of which never close, signaling that action lists are theater. Discipline: focus on the 3-5 highest-leverage actions; defer or reject lower-leverage proposed actions explicitly.

**The PIR with no closure.** PIR is held, document is drafted, never finalized, never shared. Discipline: PIR record finalized within 10 business days; lessons published within 15 business days.

**The repository nobody reads.** Lessons accumulate but nobody queries them. Discipline: pre-mortem requirement, new-hire reading lists, monthly digests.

**The wisdom-in-individuals problem.** Lessons live only in the heads of long-tenured engineers. Discipline: explicit documentation of "tribal knowledge" gathered through structured interviews when these individuals are exit-risk.

**The false-closure action.** Action marked complete based on implementation without verification of effect. Discipline: verification criterion required at action creation, signed off separately from implementation.

## 7. Use Cases

**Use Case A — PIR for Cloud Region Outage.** Sev-1 outage during cloud regional event. PIR held T+4 days. Timeline reconstructed. Contributing factors identified: warm DR not yet live (known accepted risk), DR runbook had stale failover procedure, comms cadence missed one update window. Actions: accelerate warm DR (already planned), update runbook with verified procedure, comms cadence checklist for next time. All three actions closed and verified within 90 days. Lesson tagged dependency-failure, communications, and shared org-wide. Featured in new-hire reading list.

**Use Case B — Tabletop Reveals Vendor BC Gap.** Quarterly tabletop exercise scenario was vendor-side payment processor outage. Exercise AAR identifies that vendor BC attestation coverage was 38%, no joint exercise had ever been run with primary processor. Lessons logged as supplier and process category. Actions: joint annual drill with top 5 suppliers; revise vendor attestation target. Verification: joint drill held Q2 2026, attestation coverage moved from 38% to 67% over two quarters.

**Use Case C — Cross-Incident Pattern Discovery.** Annual lessons review identifies three Sev-2 incidents in a year all involving misconfiguration during change deployment outside business hours. Pattern not visible from individual PIRs. Organization-level lesson published: deployment guardrails for off-hours changes. Action: change management policy updated; off-hours deployment requires elevated approval and additional automated checks. Verification six months later shows incident pattern eliminated.

## Related Topics

- Theme 12 / Doc 21: Third-Party Outage Communication
- Theme 12 / Doc 22: Corporate Communications During Crisis
- Theme 12 / Doc 24: Resilience Testing Plan
- Theme 12 / Doc 25: Recovery Priority Framework
- Theme 10 / Doc 25: Risk Metrics Governance

## Sources

- SalisAuto Incident Response Plan
- Blameless PIR Standard
- Lessons Repository Charter
- Action Tracking Standard

## Audiences

- Incident Commanders
- PIR Facilitators
- Engineering and Operations Leadership
- Service Owners
- Internal Audit
- Risk Committee
- New hires (curated reading)
