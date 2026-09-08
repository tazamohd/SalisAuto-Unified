# Continuous Improvement Framework

| | |
|---|---|
| **Audience** | Function leads, operations, product, engineering, all staff |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_innovation_and_experimentation.md`, `03_retrospectives_and_learning_loops.md`, `../13_Performance_Monitoring_and_Analysis/` |

## Summary

Improvement is a system, not an attitude. This document sets out where improvement ideas come from, how they are chosen, who owns them, and what makes a change stick rather than decay back to the old way within a month.

## The principle

Small, frequent, owned improvements beat occasional large initiatives. A large initiative concentrates risk, consumes attention, and usually arrives after the problem has changed shape. Ten small improvements shipped over a quarter, each owned by the person closest to the work, produce more compounding benefit and less disruption.

## Where improvement ideas come from

| Source | What it surfaces | Cadence |
|---|---|---|
| Support ticket themes | The friction customers actually hit | Weekly |
| Onboarding call notes | Where new tenants get stuck | Per onboarding |
| Site visits | What people do that the system did not anticipate | Monthly |
| Product analytics funnels | Where users abandon flows | Weekly |
| Retrospectives | What the team already knows but has not acted on | Per sprint or per month |
| Postmortems | What broke and why | Per incident |
| Staff suggestions | The thing the person doing the job would change | Continuous |
| Customer advisory board | What the most engaged customers need next | Quarterly |

The single richest source is the support ticket theme, because it is customer-reported, high-volume, and already categorised. The second is the site visit, because it reveals what nobody thought to report.

## Prioritisation

Ideas are scored on three axes, deliberately simple so that scoring does not become the work:

| Axis | Question |
|---|---|
| Impact | How many people, how often, and how much does it cost them today? |
| Effort | What does it take to fix properly, not to patch? |
| Confidence | How sure are we that this is the real cause, not a symptom? |

High impact and low effort ships this cycle. High impact and high effort becomes a planned piece of work with a named owner. Low impact and low effort is done if someone wants to. Low impact and high effort is declined explicitly and recorded, so it is not proposed again next quarter.

Low confidence is not a reason to decline; it is a reason to investigate before committing effort.

## Ownership

Every improvement has one named owner, and the owner is the person who will live with the result. An improvement owned by a committee does not happen. An improvement owned by someone who will not feel the outcome does not stick.

## Making change stick

This is where most improvement programmes fail. A change sticks when four things are true:

1. **The new way is easier than the old way.** If the improvement adds a step, people will route around it. Improvements that add process must remove more than they add.
2. **The old way is actually closed.** If the paper form still exists, some people will still use it.
3. **Someone measured before and after.** Without a before, "it feels better" is the only available verdict, and it decays.
4. **It is written down where the next person will find it.** Undocumented improvements leave with the person who made them.

## The improvement cycle

| Step | Output |
|---|---|
| Observe | A specific problem statement with evidence, not a general complaint |
| Diagnose | The cause, distinguished from the symptom |
| Design | The smallest change that addresses the cause |
| Trial | Run it with one team or one tenant first |
| Measure | Against the before figure decided at the observe step |
| Adopt or revert | An explicit decision, recorded either way |
| Document | Into the procedure, the runbook, or the product |

Reverting is a success, not a failure. A trial that reverts cheaply has saved the cost of a permanent bad change.

## Anti-patterns

- **Improvement theatre.** A board of suggestions nobody owns and nothing ships from.
- **Fixing symptoms repeatedly.** The same ticket theme recurring quarter after quarter means the diagnosis step was skipped.
- **Process added to solve a judgement problem.** If one person made one bad call, the answer is usually a conversation, not a new checkpoint for everyone forever.
- **Improvements that only the author can operate.** These are not improvements; they are dependencies.
- **Measuring nothing and declaring victory.** The most common failure and the hardest to detect afterwards.

## Cadence

| Rhythm | Activity |
|---|---|
| Weekly | Ticket themes reviewed, quick improvements shipped |
| Monthly | Improvement backlog scored and owners assigned; adoption of last month's changes checked |
| Quarterly | Themes reviewed for systemic causes; declined items revisited; process debt addressed |

## Open items

- Confirm where the improvement backlog lives so it is one list rather than several. `[to confirm]`
- Confirm who owns the weekly support ticket theme review. `[to confirm]`
