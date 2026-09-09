# Trainer Guide

| | |
|---|---|
| **Audience** | Trainers, customer success managers delivering training, partner consultants |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_training_program_overview.md`, `../../a/09_Expert_Training/01_expert_curriculum_overview.md`, `../Best Practices/` |

## Summary

How to run a session that produces competent users rather than satisfied attendees. The difference is almost entirely in preparation and in whether learners touch the system themselves.

## Before the session

| Task | Why |
|---|---|
| Confirm the tenant is configured and populated | Teaching on an empty system teaches nothing |
| Confirm every learner can sign in | Ten minutes of password resets destroys a two-hour session |
| Confirm roles are assigned | A learner who cannot see the page you are teaching will disengage |
| Learn the shop's own vocabulary | If they say "card" and you say "job card", you are teaching translation, not software |
| Ask what they do today | The lesson lands when it maps to the process they already run |
| Prepare three real examples from their data | Generic examples get generic attention |

## Session shape

1. **Why this matters, in their terms.** Two minutes. Not features: the phone calls that stop, the evening at month end that disappears.
2. **Demonstrate once, whole.** Run the flow end to end without stopping to explain. Learners need the shape before the detail.
3. **Demonstrate again, narrated.** Same flow, explaining each decision.
4. **They do it.** This is the session. Everything before it is preamble. Learners perform the flow on their own tenant while you watch.
5. **Break it.** Introduce the common mistake deliberately and have them recover. A user who has recovered once will not panic later.
6. **Questions and close.** Confirm what they will do differently tomorrow morning.

The ratio that works is roughly one third demonstration, two thirds hands-on. Sessions that invert it produce learners who watched.

## Teaching by role

| Role | What lands | What to avoid |
|---|---|---|
| Service advisor | The chain from arrival to invoice, worked repeatedly | Touring the whole sidebar |
| Technician | The phone, on the floor, in short bursts | Classroom sessions with a projector |
| Manager | The dashboard and the exception views | Feature tours; managers want the questions answered |
| Accountant | The compliance path and the month-end sequence | Anything about the workshop floor |
| Administrator | Configuration order and consequence | Teaching settings screen by screen |

## Handling mixed ability

Most garage cohorts contain someone confident with software and someone who has never used a system before. Pair them. The confident learner consolidates by explaining, the hesitant learner asks a peer questions they would not ask a trainer. Never run at the pace of the fastest.

Older technicians frequently expect to struggle and then do not, because the mobile surface is closer to WhatsApp than to a desktop system. Saying this out loud early removes the anxiety.

## Questions you will be asked

| Question | Honest answer |
|---|---|
| "Will this replace someone's job?" | No. It removes the typing and the chasing, not the people |
| "What happens if the internet goes down?" | Explain the actual behaviour and the fallback, and do not overclaim |
| "Can I still do it the old way?" | For a transition period, but a shop running both systems gets the cost of both and the benefit of neither |
| "Who can see my customers' data?" | Their tenant is isolated; explain the four layers of isolation plainly |
| "What if I make a mistake on an invoice?" | Show them. Correct and cancel, never delete. This is the most reassuring five minutes in any session |

## Assessment

Assessment is scenario-based. Give the learner a brief and watch them perform it. A learner who reaches the right result by a route that breaks the audit trail has not passed. Record what you observed, not just whether they finished.

## After the session

Leave a one-page summary of the flows taught, in Arabic, with the shop's own examples. Confirm who the internal champion is and give them the escalation path. Schedule the check-in for a week later, because the questions that matter arrive on day three, not on day one.

## Open items

- Offline behaviour: confirm exactly what the platform does without connectivity before answering that question in a session. `[to confirm]`
