# Retrospectives and Learning Loops

| | |
|---|---|
| **Audience** | All teams, function leads, engineering, operations |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_continuous_improvement_framework.md`, `../../13_Lessons_Learned_and_Project_Closure/`, `../../21_Crisis_Management_and_Business_Continuity/` |

## Summary

How the company learns from what it has already done: retrospectives on work, postmortems on failures, a register that outlives the people who wrote it, and the practices that turn a recorded lesson into changed behaviour. The last part is the one most organisations skip.

## Retrospectives

A retrospective looks at a period of work and asks what to change. It runs after each delivery cycle and after any significant piece of work, whether it went well or badly.

**Shape, 45 to 60 minutes:**

1. **Set the frame.** What period, what work, and the reminder that this is about the system, not the people.
2. **Gather the facts.** What actually happened, including the timeline, before anyone interprets it.
3. **Generate insight.** Why did it happen that way? Look for causes in process and structure before looking at individual decisions.
4. **Decide actions.** No more than three, each with a named owner and a date. A retrospective producing ten actions produces none.
5. **Review last time's actions.** First item on the agenda, not the last. If prior actions were not done, that is the most important discussion in the room.

Reviewing prior actions first is the single change that most improves retrospective quality, because it makes clear that actions are commitments rather than sentiments.

## Postmortems

A postmortem follows an incident: an outage, a data problem, a failed deployment, a compliance miss, a customer escalation that should not have happened.

| Principle | Practice |
|---|---|
| Blameless | The question is what let this happen, not who did it. People who fear blame do not report problems, and unreported problems recur |
| Factual timeline first | Reconstruct exactly what happened and when, before interpreting |
| Contributing factors, plural | Almost no incident has a single cause. Stopping at the first plausible one guarantees recurrence |
| Actions that change the system | Prefer a guardrail that makes the mistake impossible over a reminder to be careful |
| Published internally | A postmortem read only by the team that wrote it teaches nobody else |

Every incident above a defined severity gets a postmortem within a week, while memory is accurate.

## The lessons register

A single register carries every lesson from retrospectives, postmortems, project closures, and deployments, so that lessons survive the people who learned them.

| Field | Purpose |
|---|---|
| What happened | The specific situation, not a generalisation |
| What we learned | The transferable insight |
| What changed as a result | The action taken; blank means the lesson was recorded but not learned |
| Where it now lives | The runbook, procedure, checklist, or product change that carries it forward |
| Owner and date | Who is accountable and when it was captured |

The fourth field is the important one. A lesson that has not been written into a runbook, a checklist, or the product itself has not been learned; it has only been noticed.

## Learning loops that actually close

| Loop | How it closes |
|---|---|
| Support ticket theme to product change | Weekly theme review feeds the improvement backlog; the change is measured against the ticket volume that prompted it |
| Onboarding friction to onboarding change | Every onboarding produces notes; the notes change the next onboarding path |
| Incident to guardrail | Postmortem actions become tests, alerts, permissions, or validation rather than reminders |
| Deployment experience to playbook | Each customer deployment updates the deployment playbook before the next one starts |
| Experiment result to roadmap | Results, including negative ones, are recorded so ideas are not re-argued |
| Retrospective action to practice | Reviewed at the start of the next retrospective; unfinished actions are escalated or explicitly dropped |

## What prevents learning

- **No time allocated.** Retrospectives scheduled and then cancelled under delivery pressure, repeatedly.
- **Blame.** The fastest way to stop hearing about problems.
- **Actions without owners.** Or with the whole team as owner, which is the same thing.
- **Lessons recorded but not embedded.** A register that grows while behaviour does not change.
- **Only learning from failure.** Successful work has as much to teach, and is easier to examine calmly.
- **Losing the record when people leave.** Which is why the register exists outside anyone's notes.

## Cadence

| Rhythm | Activity |
|---|---|
| Per cycle | Team retrospective, starting with prior actions |
| Per incident | Postmortem within a week |
| Per deployment | Deployment review feeding the playbook |
| Quarterly | Lessons register reviewed for themes and for lessons that never got embedded |
| Annually | Programme-level review feeding the closure and governance record |

## Open items

- Confirm the incident severity threshold that triggers a mandatory postmortem. `[to confirm]`
- Confirm where the lessons register lives and who owns its quarterly review. `[to confirm]`
