# Section Starter Template — Learning & Certification

| | |
|---|---|
| **Audience** | Writers, trainers, and section owners producing learning and certification articles |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_seed_article.md`, `../README.md`, `../../SalisAuto Knowledge Base/Learning & Certification/01_learning_paths.md` |

## Summary

This template is the skeleton for articles that guide someone through learning SALIS AUTO or earning a credential. These readers are following instructions in sequence, so the template forces a clear prerequisite list, a numbered path with durations, a safe-practice rule, and an explicit statement of what "done" or "passed" means. It also keeps the article aligned with the lesson structure used across every training track.

## Article skeleton (copy from here)

```markdown
# <Title: a path or a task, for example "Learning Paths" or "How to Enrol in a Certification Track">

| | |
|---|---|
| **Audience** | <trainees by role, trainers, owners, external accountants, resellers> |
| **Status** | Draft v1.0 |
| **Last updated** | <YYYY-MM-DD> |
| **Related** | <the learning-paths article, the certification FAQ, the training README> |

## Summary
<2 to 4 sentences: who this is for, what they will be able to do, how long it takes.>

## Prerequisites
<Account, browser, sandbox access, prior courses.>

## The path or procedure
| Step | What | Time |
|---|---|---|
<or numbered steps>

## What you will learn / What each module covers
<One row or bullet per module or track.>

## Practise safely
<Sandbox rule; never practise on live records.>

## How you are assessed / What "done" means
<Quiz, capstone, sign-off, pass mark, retake rules.>

## After completion
<Badge, validity, recertification, next path.>

## Open items
```

## Writing guidance

1. **Give durations for everything.** Orientation about 1 hour; tracks 4 to 8 hours; certifications 45 minutes to 6 hours. Use the figures from the training README and the academy plan; do not estimate your own.
2. **Keep the lesson structure visible.** Every lesson has Objective, Steps, Hands-on Exercise, Knowledge Check; every track ends with a final assessment checklist. Say so once per article so learners know the shape.
3. **Use the same menu-path notation as the courses**: `Sidebar group → Item`, for example Operations → Job Cards.
4. **State the sandbox rule in every article.** Practise in a sandbox or a clearly marked test garage; never on real invoices or job cards. The Academy sandbox is tenant-isolated, refreshed daily, and never writes to production.
5. **Quote assessment rules exactly.** Open-book quizzes at 80% for the internal tracks; time-boxed randomised pools for the Academy; capstone pass conditions as written; retakes after a cooldown with harder questions.
6. **Separate the internal tracks from the Academy certifications.** Tracks 01 to 05 are the role courses; the nine certifications (Garage Owner, Branch Manager, Service Advisor, Technician, Accountant, Parts Agent, Customer Service, Trusted Accountant Pro, Reseller) are the credentials built on them.
7. **State validity and cost.** Certifications last 24 months; recertification takes about half the time; free for paying customers, SAR 99 per year for non-customer individuals, SAR 999 per year for non-customer firms, free for TVTC-partnered students.
8. **Arabic first.** Videos are Arabic-primary with English available; say so, and keep any Saudi example (VAT 15%, ZATCA steps, GOSI) accurate.
9. **Link the manual chapter** each track references so learners can go deeper.
10. **Do not include demo credentials** even though the training material uses seeded accounts.

## Required metadata

| Field | Rule |
|---|---|
| Audience | Roles by badge name plus "trainers" where applicable |
| Status | `Draft v1.0` until a trainer has run the path once; then `Published` |
| Last updated | ISO date; refreshed when any referenced menu path, duration, or pass rule changes |
| Related | The learning-paths article and the certification FAQ |

## Pre-publish checklist

- [ ] Durations present and sourced from the training README or academy plan
- [ ] Lesson structure (Objective, Steps, Exercise, Knowledge Check) stated
- [ ] Menu paths in `Group → Item` notation and verified in the current release
- [ ] Sandbox rule stated
- [ ] Assessment rules quoted exactly; pass marks and retake rules present or marked `[to confirm]`
- [ ] Internal tracks and Academy certifications clearly distinguished
- [ ] Validity, recertification, and cost stated where relevant
- [ ] No demo credentials or seeded passwords
- [ ] Manual chapter links present
- [ ] Under 200 lines
- [ ] Folder README updated

## Open items

- Confirm the section owner and the trainer who validates paths before publication `[to confirm]`.
