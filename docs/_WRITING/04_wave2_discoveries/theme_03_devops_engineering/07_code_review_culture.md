# Code Review Culture — PR Standards, Review SLAs, and CODEOWNERS Discipline

**Document type:** Engineering practice deep dive
**Audience:** All product engineers, engineering managers, tech leads, platform engineers, security engineers
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/04_platform_architecture.md`, `_TOPIC_FULL/22_release_engineering.md`

---

## Executive Summary

Code review is the highest-leverage practice in SalisAuto's engineering culture and the single most-frequent ritual that shapes the team's quality, velocity, and tone. Done well, code review catches defects, propagates knowledge, mentors junior engineers, enforces architectural coherence, and creates the audit trail that satisfies SOC 2. Done badly, code review is a bottleneck, a venue for ego, a performance theatre, and a source of resentment that drives engineers out. This document specifies the PR standards (size, description, atomicity), the review SLAs that prevent reviewer bottlenecks, the comment etiquette that keeps reviews productive and humane, the CODEOWNERS discipline that ensures the right eyes see the right code, and the pairing and mob-programming alternatives that complement asynchronous review. It is written for the senior engineer who must both author and review, and for the engineering manager who must defend the culture against scale and stress.

---

## Table of Contents

1. Why Code Review Is Cultural Infrastructure
2. PR Standards — Size, Description, Atomicity
3. Review SLAs and Reviewer Load Balancing
4. Comment Etiquette and the Conventional-Comments Convention
5. CODEOWNERS Discipline and Approval Routing
6. Pair Programming and Mob Programming
7. Anti-Patterns and Failure Modes
8. Metrics and Continuous Improvement
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Why Code Review Is Cultural Infrastructure

Code review is more than a quality gate. It is the place where engineering culture happens — the tone, the standards, the willingness to ask questions, the willingness to push back, the willingness to admit you do not know. Every PR is a conversation, and every conversation either reinforces or erodes the team's culture.

Consider what code review actually does, beyond catching bugs:

- **Knowledge propagation.** The reviewer learns the part of the codebase they would otherwise not touch. Six months later, when the reviewer is on-call and that code breaks, they have at least seen it once.
- **Architectural coherence.** The reviewer asks "does this fit the patterns we use elsewhere?" Without this, every part of the codebase drifts into its own idiom.
- **Mentorship.** Junior engineers learn by being reviewed. Senior engineers learn by reviewing — explaining a pattern to someone else clarifies your own understanding.
- **Defect detection.** Bugs caught in review cost minutes; the same bugs caught in production cost hours and trust.
- **Audit and compliance.** Every change is reviewed by someone other than the author, with a recorded approval. SOC 2 CC8.1 satisfied.
- **Cultural reinforcement.** Code review is where norms are enforced — naming, error handling, observability, accessibility, security.

The investment is real: SalisAuto engineers spend ~20% of their time on code review (author + reviewer time combined). The question is not "should we do this?" but "how do we do it well?"

The SalisAuto principles for code review:

- **Reviews are about the code, not the author.** Critique the change, not the person.
- **The author owns the change; the reviewer offers feedback.** The author makes the call.
- **Speed matters.** A review that takes 3 days kills the author's flow.
- **Small PRs are a kindness.** A 50-line PR is reviewed in 10 minutes; a 1000-line PR is rubber-stamped or rejected.
- **Comments are categorised.** Not every comment is a blocker.
- **Disagreements escalate, not fester.** Two engineers who disagree on a design point pull in a third within 24 hours.

## 2. PR Standards — Size, Description, Atomicity

### 2.1 The PR Size Budget

The team's target: every PR under 400 lines changed (additions + deletions), with a hard ceiling at 1000 lines. Larger PRs are split.

Why 400? The empirical evidence is clear: reviewer attention degrades sharply past ~200-400 lines. Beyond 1000, the review becomes ceremonial — the reviewer cannot meaningfully hold the change in their head.

A bot comments on every PR with line counts:

> **PR Size:** 287 lines (additions: 234, deletions: 53). Within budget (400 lines).

PRs over 400 lines get:

> **PR Size:** 612 lines. **Above budget.** Consider splitting. If this is necessary, please explain in the PR description.

PRs over 1000 lines require an explicit reviewer ack:

> **PR Size:** 1247 lines. **Above hard ceiling.** A reviewer must explicitly acknowledge accepting the review scope before approving.

### 2.2 The PR Description Template

Every PR uses the template, enforced by the repository's PR template file:

```markdown
## What
One-paragraph description of what this change does at the user level.

## Why
Link to the Linear ticket, the bug report, or the design doc. Explain the
why if it is not obvious from the linked artefact.

## How
Two- to four-paragraph description of the technical approach. Call out
non-obvious choices, alternatives considered and rejected, and any
patterns being established or broken.

## Risk
What could go wrong? What is the blast radius if this is wrong in
production? What is the rollback?

## Testing
What did you test? What did you not test? Are there integration scenarios
you exercised manually?

## Screenshots / Demos
For UI changes: before/after screenshots. For new features: a 30s Loom.

## Checklist
- [ ] Tests added or updated
- [ ] Documentation updated (if user-facing)
- [ ] Feature flag added (if user-facing)
- [ ] Migrations are backwards compatible
- [ ] No PII in logs
- [ ] Accessibility verified
```

The description is not paperwork — it is the artefact the reviewer reads first. A well-written description makes the review three times faster and reduces back-and-forth.

### 2.3 Atomic Commits and Squash Strategy

The team uses "squash and merge" as the default. Authors are free to develop their PR with messy intermediate commits ("wip," "fix typo," "address review feedback"); the final merge produces one clean commit on `main` with the PR title and description as the commit message.

The exception: when a PR includes a refactor + a behavioural change, the team prefers two PRs — refactor first, behavioural change second. This keeps the review surface small and the rollback boundary clean.

### 2.4 The Draft PR

Engineers open PRs as drafts early — sometimes when the work is 20% done — to get directional feedback. The draft PR is not a review request; it is a "is this approach right?" conversation. Reviewers should not nitpick a draft.

When the work is ready for full review, the author marks the PR ready and requests reviewers.

### 2.5 The "Why Not Just Push to Main?" Question

Trunk-based development at SalisAuto is real, but every change goes through a PR with at least one reviewer (CODEOWNERS requirements may demand more). The only exceptions:

- Documentation-only changes to non-runbook docs (still reviewed, but auto-merge enabled).
- Dependabot version bumps in low-risk packages (auto-merged after CI passes).
- Reverts of recently-merged changes that are causing a P0 (the original author is paged; revert can ship without their approval).

## 3. Review SLAs and Reviewer Load Balancing

### 3.1 The SLA Targets

| PR state | SLA | Measurement |
|---|---|---|
| First reviewer response | 4 business hours | Time from "ready for review" to first comment/approval |
| Subsequent round response | 2 business hours | Time from author's "addressed feedback" comment to reviewer response |
| Full review-to-merge | 24 business hours | Time from "ready for review" to merge |
| Urgent (P1 fix) | 30 minutes | Slack ping required; reviewer drops what they are doing |

"Business hours" = 09:00-18:00 KSA, working days. PRs opened Friday afternoon do not have a Saturday SLA.

### 3.2 The Reviewer Auto-Assigner

The team uses GitHub's CODEOWNERS plus a custom auto-assigner that:

- Picks reviewers based on the files touched (CODEOWNERS).
- Load-balances across the eligible reviewers (the engineer with the smallest open review queue gets assigned first).
- Skips reviewers who are on PTO, on-call, or have flagged themselves as "heads-down" in Slack.
- Notifies the assigned reviewer via Slack DM, not just GitHub.

The Slack notification:

> Maria, you have been assigned to review #4231 by Hassan. ETA target: 4 hours. PR size: 287 lines. Link: [PR]

### 3.3 The Review Queue Visibility

Every engineer has a "review queue" page in the developer portal:

- PRs assigned to them, sorted by SLA urgency.
- PRs they have authored that are awaiting review, with reviewer status.
- Their personal review-throughput metric (rolling 7-day, for self-awareness).

The visibility means a reviewer does not need to remember to check; the dashboard is the front door.

### 3.4 The Escalation Path

If an SLA is missed:

- 1 hour after SLA breach: the reviewer is pinged in Slack.
- 4 hours after breach: the author can request a re-assignment to a different reviewer.
- 1 business day after breach: the engineering manager is auto-notified.

The mechanism is not punitive — most missed SLAs reflect competing priorities, not bad faith. The escalation surfaces the conflict so it can be resolved.

### 3.5 Async-First, but Sync-Available

The team is async-first because engineers work across time zones (KSA + occasional remote). Most reviews happen in the GitHub UI. But when a review is stuck — two engineers disagreeing in writing, or a complex design point that text cannot capture — the convention is:

> "Let's hop on a quick call." (15-minute video call, decision recorded in a PR comment.)

The sync conversation costs less than 24 hours of asynchronous disagreement.

## 4. Comment Etiquette and the Conventional-Comments Convention

### 4.1 The Tonal Baseline

The hardest part of code review culture is tone. A reviewer who writes "this is wrong" hurts; the same reviewer writing "I think this might have a subtle bug — what happens when `count === 0`?" educates. The same content, opposite cultural effect.

The SalisAuto convention is direct but kind. The author is a colleague, not a defendant. Critique is about the code, not the person. Ambiguity is named explicitly.

### 4.2 The Conventional-Comments Prefixes

The team uses the conventional-comments convention (conventionalcomments.org) to label every review comment by intent:

```
nitpick:       Minor stylistic / aesthetic preference. Non-blocking.
suggestion:    A change the reviewer thinks should be made. The author
               decides.
issue:         The reviewer believes this is a defect that must be fixed
               before merge.
question:      The reviewer needs to understand something before approving.
praise:        Acknowledgement of a particularly good piece of work.
              (Yes, praise is part of the convention. Use it.)
thought:       A musing that is not a request — the reviewer noting
              something to consider but explicitly not blocking on.
chore:         A minor task (e.g. "add a changelog entry").
todo:          A noted follow-up the author should track elsewhere.
```

Examples:

> **nitpick:** Could rename `tmp` to `pendingInvoices` for clarity. Up to you.

> **issue (blocking):** This `await` is missing — the promise is fired and forgotten, the error will be swallowed.

> **question:** Why bypass the `InvoiceFactory` here? I would have expected to see it used.

> **praise:** Beautiful use of the discriminated union here — much clearer than the existing pattern.

> **thought:** I wonder if this would be worth abstracting once we have a third caller. Not a request now.

The convention reduces ambiguity about whether a comment is blocking. A "nitpick" is never grounds for refusing a merge; an "issue" must be addressed.

### 4.3 The "Address or Reply" Rule

Every comment from the reviewer is either:

- Addressed by a code change in the PR (and the comment is resolved).
- Replied to with the author's reasoning (and the conversation continues).

The author cannot ignore a comment. The reviewer cannot block a merge on an un-replied "thought" or "nitpick."

### 4.4 The "One Round of Surprises" Heuristic

If the reviewer's first round of comments contains surprises ("I didn't expect to see this approach at all"), the right response is often a synchronous conversation, not 30 follow-up written comments. The author and reviewer hop on a call, walk through the design, and update the PR with the agreed direction. The PR description is amended to record the conversation.

The reverse is also true: if the reviewer has more than 15 distinct comments on a PR, the review process itself has broken — the PR is probably too big, the design was not socialised, or the author and reviewer have differing assumptions. The PR is closed, the design is discussed offline, and a new (smaller) PR is opened.

### 4.5 Bots and Suggestions

Automated suggestions (from GitHub Copilot for PRs, Renovate, the in-house linter bot) are welcomed but labelled — the bot comments are visually distinct, and engineers know to treat them as advisory.

The team intentionally limits the bot surface: a PR review that is 90% bot comments hides the human review. The platform team tunes the bots quarterly to reduce noise.

## 5. CODEOWNERS Discipline and Approval Routing

### 5.1 The CODEOWNERS File

Every repository ships a `.github/CODEOWNERS` file mapping file paths to owning teams or individuals:

```
# Global owners — fallback for anything not covered below
*                              @salisauto/platform-team

# API surface
/services/api/                 @salisauto/api-team
/services/api/auth/            @salisauto/security-team @salisauto/api-team
/services/api/zatca/           @salisauto/regulatory-team @salisauto/api-team

# Frontend
/apps/web/                     @salisauto/frontend-team
/apps/web/src/i18n/            @salisauto/i18n-team @salisauto/frontend-team

# Infrastructure
/infra/                        @salisauto/platform-team
/infra/security/               @salisauto/security-team
/infra/databases/              @salisauto/platform-team @salisauto/data-team

# Critical security paths — require two security approvals
/services/api/payments/        @salisauto/security-team @salisauto/payments-team
/.github/workflows/            @salisauto/platform-team @salisauto/security-team

# Documentation
/docs/                         @salisauto/docs-team
```

### 5.2 The Branch Protection Rules

Branch protection on `main` enforces:

- All CODEOWNERS-required reviewers have approved.
- All CI checks have passed.
- The branch is up to date with `main`.
- The PR has at least one reviewer outside the author's team for cross-team changes (configurable per repository).
- No force pushes; no unsigned commits.

### 5.3 The Two-Pair-of-Eyes Rule on Security-Sensitive Code

Paths under `auth/`, `payments/`, `zatca/`, and `.github/workflows/` require two approvals from the relevant security/regulatory team. This is the audit-trail anchor for the SOC 2 CC6.1 control ("logical access security software, infrastructure, and architectures").

### 5.4 The "Stale CODEOWNERS" Audit

CODEOWNERS files decay — engineers leave, teams rename, paths get refactored, ownership becomes ambiguous. A monthly audit checks:

- Every CODEOWNERS entry references a team that still exists.
- Every team referenced has at least 2 active members.
- Every directory in the repository has a CODEOWNERS entry (no orphans).
- No individual user appears in CODEOWNERS without a team fallback.

Drift triggers a PR to the CODEOWNERS file, assigned to the engineering manager.

### 5.5 The Self-Approval Prohibition

GitHub's branch protection rules prohibit the author from approving their own PR — required by the audit trail. The platform's auto-assigner also avoids assigning the author as their own reviewer if they happen to be a CODEOWNER of the touched paths.

The exception: the author can resolve their own "conventional comment" threads when they have addressed the feedback.

## 6. Pair Programming and Mob Programming

### 6.1 When Pairing Beats Async Review

Async code review is the default, but pairing is the right tool for specific cases:

- **Onboarding a new engineer.** The first three days, the new engineer pairs for several hours daily with their buddy.
- **Cross-team architectural work.** When changes span team boundaries, pairing reduces the rework cycle.
- **High-uncertainty design.** When the engineer does not yet know the right approach, pairing with a senior engineer compresses the discovery loop.
- **Security-critical code.** Auth, payments, ZATCA submission — the team pairs rather than relying purely on async review.
- **Incident debugging.** The post-incident fix is often paired so that the knowledge of the incident propagates.

### 6.2 The Pairing Protocol

The team uses a lightweight pairing protocol:

- **Driver/Navigator split.** One engineer at the keyboard, one watching. Switch every 25 minutes.
- **Tuple/VS Code Live Share.** Both can drive; both see the same code in real time.
- **Recorded only with both engineers' consent.** Pairing sessions are not surveillance.
- **Pairing time is acknowledged.** The pair counts the work toward both engineers' contributions; no "you didn't write code today" anti-pattern.

### 6.3 Mob Programming for Specific Cases

Mob programming (3+ engineers, one driver, all involved) is reserved for:

- **The first implementation of a new architectural pattern.** The platform team mobs the first user of a new pattern to validate the pattern and create the reference implementation.
- **Codebase-wide refactors.** A change that touches every service benefits from a mob to ensure consistency and shared understanding.
- **Production incident remediation.** During and after a P0, the mob is the post-incident fix; everyone sees the wound and the suture.

### 6.4 The Review-Replacing Property

A PR developed by a pair (or a mob) where the pair includes a CODEOWNER for the touched paths can merge with a reduced async-review requirement — the pairing is treated as a synchronous review. The PR description records the pairing partner; the audit trail is preserved.

This recognises that some review has already happened; otherwise we would create review theatre.

## 7. Anti-Patterns and Failure Modes

### 7.1 "Rubber-Stamp Reviews"

The reviewer approves without reading. The PR is too big, the reviewer is too busy, the author is senior and "must know what they're doing." The bug ships.

Mitigation: PR size budgets; the auto-assigner spreads load; the engineering manager looks at "time to review" — a review approved 30 seconds after assignment on a 500-line PR is flagged.

### 7.2 "Bike-Shedding"

The PR adds a critical feature. The review focuses on whether the variable should be `firstName` or `first_name`. Three days of debate; the substance is unreviewed.

Mitigation: the conventional-comments labels — bike-shed comments are tagged "nitpick" and the author is not blocked.

### 7.3 "The Senior Veto"

A senior engineer reviews everything in the codebase, becomes the bottleneck, blocks merges by being unavailable, and treats their preferences as standards without writing them down.

Mitigation: CODEOWNERS spreads ownership across teams; the platform team writes preferences into linters and architectural fitness functions so they are enforced by tooling, not by the senior's opinion; the engineering manager surfaces and addresses bottleneck patterns.

### 7.4 "PR Wars"

Two engineers escalate in PR comments — long, passive-aggressive threads. The team reads them with discomfort. The cultural damage outlasts the PR.

Mitigation: the "hop on a call" norm; the engineering manager's role to intervene; explicit cultural reinforcement that disagreement in writing is fragile.

### 7.5 "Stale Reviewer Queue"

A reviewer accumulates 25 open PRs assigned to them. They review the easy ones and avoid the hard ones. The hard ones rot.

Mitigation: the review-queue dashboard surfaces the backlog; the auto-assigner balances; the engineering manager addresses chronic patterns.

## 8. Metrics and Continuous Improvement

### 8.1 Tracked Metrics

The team tracks at the team level (not individual) to avoid Goodhart effects:

- **Median time to first review.** Target: 4 business hours.
- **Median PR lifetime (open to merge).** Target: under 24 business hours.
- **PR size distribution.** Target: 75th percentile under 400 lines.
- **Review rounds per PR.** Target: median 1-2 rounds.
- **Post-merge revert rate.** A high rate suggests reviews are missing defects.
- **Reviewer satisfaction (quarterly survey).** "Do you feel reviews are productive? Are they timely? Are they kind?"

### 8.2 The Quarterly Review Retrospective

The engineering manager runs a quarterly retrospective on review practice — the team discusses what is working, what is not, and what to change. Recent changes from these retros:

- Added the "praise" conventional-comments prefix because the team felt reviews were too critical.
- Lowered the PR size budget from 500 to 400 lines after data showed PRs above 400 lines had double the defect rate.
- Introduced the "review queue heads-down" Slack status so engineers in deep work weren't being auto-assigned.

### 8.3 The DORA Connection

Code review practice is one of the strongest predictors of the DORA metrics. Faster, smaller, kinder reviews shorten lead time and reduce change-failure rate. The team's investment in review culture is justified in part by the DORA improvement.

## 9. Use Cases

### Use Case 1 — The First-Day PR

A new engineer is reviewed by their buddy on their first-day onboarding PR (a simple bug fix). The buddy uses "praise" liberally, "suggestion" for an idiomatic improvement, and walks the new engineer through the SalisAuto error-handling pattern with a "thought" comment linking to the relevant pattern doc. The PR merges within 4 hours; the new engineer's first impression of code review is supportive, not adversarial. Three months later, when the new engineer is reviewing PRs, they replicate the buddy's tone.

### Use Case 2 — The Bottlenecked Senior Engineer

A senior engineer accumulated 18 open reviews over a sprint and was blocking three other engineers. The engineering manager noticed via the dashboard, had a 1:1 conversation, and reallocated the load — the senior dropped 8 reviews to peers, the other engineers were unblocked within a day, and the senior was relieved (they had not realised the scale of the backlog). The platform team then added a per-reviewer "open review" cap with a Slack reminder when an engineer crosses 8 open reviews.

### Use Case 3 — Pairing on a Security Change

A change to the authentication middleware was paired between an API engineer and a security engineer. The pairing surfaced an edge case (a logout path that did not revoke the refresh token correctly) that an async review would likely have missed. The PR merged after a single approval (the non-author pairing partner counted as the reviewer); the audit trail recorded the pairing in the PR description. The post-merge security review confirmed the fix.

### Use Case 4 — The Bike-Shed Saved

A PR adding ZATCA Phase 2 submission introduced 25 review comments — but 18 were "nitpicks" about naming. The author addressed the 3 "issue" comments, replied to the questions, and merged without addressing the nitpicks. The senior reviewer who left the nitpicks was reminded by the engineering manager about the conventional-comments contract; subsequent reviews from that engineer used the prefixes appropriately. The team's average PR lifetime dropped 30% over the next quarter.

## 10. Related Topics

- `01_feature_flags_progressive_delivery.md` (theme 03) — Flags reduce per-PR risk; smaller PRs.
- `06_developer_experience_dx.md` (this theme) — Review speed is a DX axis.
- `09_test_pyramid_strategy.md` (this theme) — Tests as part of the review surface.
- `10_incident_postmortems_culture.md` (this theme) — Blameless culture extends to reviews.
- `_TOPIC_FULL/22_release_engineering.md` — Release engineering as review consumer.

## 11. Sources

- Conventional Comments. *conventionalcomments.org.* 2025.
- Michaela Greiler. *Code Reviews at Google.* Research papers and talks, 2016-2020.
- Karl Wiegers. *Peer Reviews in Software: A Practical Guide.* Addison-Wesley, 2002.
- Nicole Forsgren et al. *Accelerate.* IT Revolution Press, 2018 (DORA on code review).
- Will Larson. *An Elegant Puzzle.* Stripe Press, 2019.
- Camille Fournier. *The Manager's Path.* O'Reilly, 2017.
- GitHub. *About Code Owners.* docs.github.com, 2025.
- Lara Hogan. *Resilient Management.* A Book Apart, 2019.
- Internal: SalisAuto engineering quarterly retrospective notes.

## 12. Audiences

- **All product engineers** — primary actors as both authors and reviewers.
- **Engineering managers** — defenders and tuners of the practice.
- **Tech leads** — exemplars and arbitrators in disagreements.
- **Platform engineers** — owners of CODEOWNERS, branch protection, and bots.
- **Security engineers** — co-owners of security-sensitive review paths.
- **New-hire engineers** — first beneficiaries of the practice.
- **Compliance / audit** — beneficiaries of the audit trail.
