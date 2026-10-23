# Remote-First Culture Design: Async Communication and Documentation Discipline

## Executive Summary

A remote-first culture is not "remote work" - it is a deliberate operating model where remote is the default, synchronous gatherings are the exception, and documentation replaces meetings as the primary medium of decision-making. For SalisAuto/SLIS-GMS operating across UAE, Lebanon, Kazakhstan, and Pakistan time zones, remote-first is the only viable model for many functions. This document defines the principles, async communication protocols, documentation standards, meeting hygiene, manager practices, and culture metrics. The objective is not "no meetings" - it is high-leverage meetings, with documentation as the durable artifact. Done right, remote-first compresses decisions, improves quality, and reduces burnout.

## Table of Contents

1. Remote-First Principles
2. Async Communication Channels and Norms
3. Documentation Discipline
4. Meeting Hygiene
5. Manager and IC Practices
6. Culture Metrics and Health Signals
7. Use Cases
8. Related Topics, Sources, Audiences

## 1. Remote-First Principles

Five operating principles define remote-first at SalisAuto/SLIS-GMS:

1. **Writing is the company.** Decisions are documented before, during, and after - never relying on memory or hallway conversation.
2. **Default async.** Most communication does not require immediate response; tolerate a 24-hour reply window.
3. **Time-zone-aware scheduling.** No recurring meetings before 9am or after 6pm local for any required attendee.
4. **One-way doors trigger sync; two-way doors stay async.** Reversible decisions go async; irreversible decisions get a meeting.
5. **Inclusion by design.** No information lives only in synchronous channels; the remote-first colleague has equal access.

```
DECISION SPECTRUM
+-----------------+-----------------+-----------------+
| Two-way door    | Mid-stakes      | One-way door    |
| Async fine      | Async + checkin | Sync needed     |
| Examples:       | Examples:       | Examples:       |
| Doc edits       | Quarterly plan  | Hiring          |
| Process tweaks  | Pricing change  | Org restructure |
| Code reviews    | Vendor select   | Layoffs         |
+-----------------+-----------------+-----------------+
```

## 2. Async Communication Channels and Norms

Three channels carry different intent:

| Channel | Use | Response SLA |
|---|---|---|
| Email | External, formal records, calendar invites | 24 business hours |
| Slack | Internal team work, quick coordination | 4 business hours (M-F local) |
| Long-form docs (Notion/Confluence) | Decisions, plans, retros, specs | 48 business hours (review window) |

Norms:
- **No DM-only decisions.** Decisions in DMs must be summarized in the team's main channel or docs.
- **Status-channel discipline.** Every team has a #status-* channel for daily/weekly written updates replacing standups.
- **No "ping" without context.** Messages include the question, deadline, and context to act on - not "got a sec?"
- **Threaded replies.** Channels stay scannable when conversation lives in threads.
- **Emoji as low-cost signaling.** :eyes: I'm reading, :white_check_mark: agreed, :raised_hand: I'll take it.

## 3. Documentation Discipline

Documentation is the binding artifact of remote-first. Standards:

- **Every decision has a doc.** Decisions made in meetings are summarized in a decision doc within 24 hours.
- **Every project has a project page.** Pinned in the team's workspace, containing scope, owner, status, risks, links.
- **Every team has a handbook.** Onboarding new members reads the handbook before meeting anyone.
- **Every recurring activity has a runbook.** Replicable activities (deal-reg approval, MDF claim review, etc.) are step-by-step documented.

Document templates standardize structure. The Decision Doc template:

```
TITLE: [Decision name]
STATUS: Draft / In review / Approved / Superseded
OWNER: [Name]
DECIDED BY: [Name / committee]
DATE: [Date]
CONTEXT: 1-2 paragraphs
OPTIONS CONSIDERED: 2-4 options with pros/cons
DECISION: 1 paragraph
TRADE-OFFS: What we knowingly give up
NEXT STEPS: Action items with owners
```

The Project Page template, Spec template, Retro template, and Runbook template follow similar discipline. Templates are linked from the team's homepage.

## 4. Meeting Hygiene

Meetings exist for one of three reasons: decisions, debate, or relationship-building. If none apply, the meeting becomes a doc. Meeting hygiene rules:

- **Agenda required.** No agenda = no meeting (calendar bot enforces).
- **Pre-read 24 hours ahead.** Meetings are conversation, not presentation.
- **30-minute default.** 60 minutes is an exception requiring justification.
- **No-meeting hours.** All teams reserve at least 3 hours/day of no-meeting time.
- **Outputs documented.** Decisions and action items posted to channel within 24 hours.
- **Quarterly meeting audit.** Each recurring meeting evaluated; cancel any without clear value.

A no-meeting day per week (Wednesday recommended) provides deep-work time. Cross-time-zone meetings rotate uncomfortable hours so no single region carries the burden every week.

## 5. Manager and IC Practices

Remote-first managers:
- **Weekly 1:1s** with each direct, written agenda built async, recorded notes in shared doc.
- **Weekly written team update** summarizing decisions, blockers, wins.
- **Skip-level cadence** (see document 23) at least quarterly.
- **Annual offsite** for relationship-building when possible.
- **Async-first thinking** - default to writing before scheduling.

ICs:
- **Daily status update** in team channel (1-3 lines, what shipped, what's next, what's blocked).
- **Weekly plan post** Monday, retrospective Friday.
- **Explicit working hours** in shared calendar and Slack profile.
- **Camera-on for relationship-building meetings**, camera-optional for working sessions.

## 6. Culture Metrics and Health Signals

Remote-first health is measurable:

| Metric | Source | Target |
|---|---|---|
| Meeting hours / week (avg) | Calendar | <12 |
| Decisions documented within 24h | Sample audit | >80% |
| Async response SLA met | Slack/email sampling | >85% |
| eNPS | Quarterly survey | >40 |
| "I can do deep work" agreement | Quarterly survey | >75% |
| Skip-level conducted (manager) | HRIS | 100% quarterly |
| Onboarding NPS | New-hire survey | >60 |

Signals of strain: rising meeting hours, falling decision-doc rate, declining survey scores, rising late-night Slack activity, manager skips on 1:1s. The People Ops team reviews dashboards monthly and intervenes with team leads showing strain.

```
HEALTH DASHBOARD (illustrative quarterly)
Meeting hrs:   ##########.. (10 avg, target <12) GREEN
Doc rate:      ########.... (78%, target >80%)   YELLOW
Async SLA:     ##########.. (89%, target >85%)   GREEN
eNPS:          ########.... (42, target >40)     GREEN
Deep work:     #######..... (71%, target >75%)   YELLOW
```

## Use Cases

**UC-1: Cross-region pricing decision.** Pricing team distributed Beirut/UAE/Almaty/Karachi proposes Q3 price change. Decision doc circulated Monday, 48-hour async review, 30-minute video sync Thursday for last debate, decision logged Friday, communicated to sales Monday. No back-and-forth meetings; full record preserved.

**UC-2: New hire onboarding in Pakistan.** Karachi engineer joins team. Reads team handbook + project pages day 1-2, pairs async with senior engineer day 3-5, first 1:1 with manager day 4 (recorded notes), first decision doc authored day 14. Onboarding NPS: 78. No physical office required.

**UC-3: Meeting audit reduces calendar load.** Q2 audit finds 18 recurring meetings across engineering. 6 cancelled (no clear value), 4 made async (replaced with weekly status doc), 8 retained but trimmed to 30 minutes. Average meeting hours/week drops from 14 to 9; deep-work agreement rises from 71% to 84%.

## Related Topics

- Document 22: Employee Referral Program
- Document 23: Manager-of-Manager Development
- Document 24: Performance Calibration Process
- Document 25: Compensation Band Governance

## Sources

- GitLab Remote Manifesto (public)
- Doist async manifesto (public)
- "An Elegant Puzzle" (Will Larson)
- SalisAuto People Ops Charter 2025
- Quarterly Pulse Survey 2024-2025

## Audiences

CEO, CHRO, People Ops, All Managers, All ICs, IT/Workplace (tools), Communications.
