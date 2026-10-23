# Internal Customer Support Documentation: Macros, Escalation, and Playbooks

## Executive Summary

A high-performing support team at SalisAuto / SLIS-GMS depends on documentation invisible to customers but indispensable to agents: macros, escalation matrices, internal playbooks, decision trees, and known-issue logs. This document defines what internal support documentation exists, who owns it, how it is structured, how it stays current, and how it ties into the public KB and the engineering escalation flow. We target a first-contact resolution rate of 65%, a median time-to-response under 12 minutes, and an agent-satisfaction score above 4.3/5 — all dependent on documentation that is accurate, discoverable, bilingual, and integrated with the ticketing surface so agents work from one screen, not many.

## Table of Contents

1. Internal Documentation Inventory
2. Macros and Canned Response Library
3. Escalation Paths and Decision Trees
4. Known Issues, Workarounds, and War Rooms
5. Playbooks for High-Stakes Scenarios
6. Tooling, Search, and Surfacing
7. Ownership, Review, and Quality
8. Onboarding New Support Agents

---

## 1. Internal Documentation Inventory

Internal support documentation falls into eight categories, each with a distinct purpose, owner, and update cadence. Confusion between categories causes documentation rot: a macro becomes a playbook becomes a runbook and nobody knows where the source of truth lives. We enforce category labels at creation time, and each artifact gets a stable internal ID.

| Category | Purpose | Owner | Cadence |
|---|---|---|---|
| Macros | Stock replies, bilingual | Support Lead | Weekly review |
| Playbooks | Step-by-step for complex scenarios | Senior Agents | Monthly |
| Decision Trees | Routing and triage logic | Support Lead | Quarterly |
| Escalation Paths | Who to ping, when, how | Support Ops | Quarterly |
| Known Issues | Active bugs and workarounds | Engineering Liaison | Daily |
| Runbooks | Operational recovery procedures | Engineering | Quarterly |
| Customer Profiles | Account context for top customers | CSM Lead | Monthly |
| Policy Docs | Refund, credit, comp policies | Finance + Support | Quarterly |

Each artifact carries metadata: ID, title (EN and AR), category, owner, last reviewed, next review due, tags (persona, surface, regulatory anchor), and a "use case" field that helps agents decide whether this is the right artifact for the situation in front of them.

## 2. Macros and Canned Response Library

Macros are the most-used support artifact and the most likely to cause damage when wrong. A poorly written macro sent 200 times a week becomes the customer's perception of the company. Our macro library follows six rules: **bilingual** (every macro has EN and AR variants, both approved by native speakers, not auto-translated), **variable-driven** (no copy-pasted hardcoded account names — variables for customer name, account ID, ticket number, etc.), **tone-tagged** (apology, informative, escalatory, congratulatory — each tone has a style guide), **one job per macro** (no Frankenstein macros that cover three situations badly), **dated** (each macro shows last-reviewed date in the agent UI), and **anti-pattern flagged** (macros known to cause follow-up tickets carry a warning).

The library is organized by **journey stage** (onboarding, regular usage, billing, churn risk, post-cancellation) and **issue type** (how-to, bug, feature request, policy explanation, escalation acknowledgment). The top 30 macros account for 70% of usage; these get the most editorial care, monthly review, and A/B testing on phrasing. The long tail of 400+ macros gets quarterly review and lighter scrutiny.

```
Macro Anatomy
─────────────
ID         : MAC-INV-127
Title      : "Invoice download failure — known font issue"
Category   : Bug / Workaround
Language   : EN, AR (paired)
Variables  : {customer_name}, {invoice_id}
Tone       : Informative, apologetic
Last review: 14 days ago
Known issue: KI-2024-088
```

A meta-rule: a macro that triggers a follow-up question more than 25% of the time is failing. Either the macro is incomplete, the underlying problem is mis-classified, or the customer needs a richer response that a macro cannot deliver. These get flagged weekly and revised.

## 3. Escalation Paths and Decision Trees

Escalation is the highest-trust act a support agent performs — it consumes engineer, CSM, or executive time. Mis-escalation (escalating when the agent should have handled it) burns goodwill and trust; under-escalation (handling when the agent should have escalated) burns customers. The decision tree exists to make this choice deterministic.

The primary tree branches on five dimensions: **severity** (P0 outage to P4 cosmetic), **customer tier** (enterprise, mid-market, SMB), **issue type** (billing, data integrity, compliance, security, product question), **time of day** (business hours vs after hours, ZATCA window vs not), and **agent confidence** (do they know the answer or not). The tree outputs a target queue and a recommended SLA.

```
Simplified Escalation Tree
──────────────────────────
                   ┌── Yes ──► Sec on-call (immediate)
   Security incident? ┤
                   └── No ──► continue
                   ┌── P0 ──► Eng on-call (15 min SLA)
   Severity?       ┤── P1 ──► Eng triage queue (2 hr SLA)
                   ├── P2 ──► Eng backlog (next business day)
                   └── P3+ ─► Agent handles + KB capture
                   ┌── Ent ──► CSM ping for context
   Customer tier?  ┤── Mid ──► CSM notified
                   └── SMB ──► no CSM ping
```

Escalation paths are documented per area: invoicing escalates to the finance squad, parts catalog to the catalog team, ZATCA submission to a dedicated submitter team with on-call rotation. Each path lists primary contact, backup, paging method (Slack channel, PagerDuty, phone for P0), expected response time, and what context the agent must include in the escalation handoff.

## 4. Known Issues, Workarounds, and War Rooms

The Known Issues log is the most operationally critical internal doc. It is updated in near real-time by an engineering liaison embedded in support. Each entry includes: the bug ID in the engineering tracker, customer-visible symptom, root cause (in plain language for non-engineers), workaround steps, expected fix date, communications template for affected customers, and the macro ID linked to it. Agents search Known Issues before responding to any ambiguous ticket — this single habit lifts first-contact resolution by 18 points.

War rooms are spun up for any incident affecting more than 5% of customers or any P0 / P1 incident. The war-room doc template includes: incident commander, comms lead, current status, what we know, what we don't know, customer impact estimate, links to dashboards, comms cadence (e.g., status page update every 30 minutes), and a running log. The same template is reused for the postmortem 48-72 hours after resolution, with a section added for root cause and follow-up actions.

## 5. Playbooks for High-Stakes Scenarios

Playbooks differ from macros: they are step-by-step procedures for situations that cannot be handled with a single response. Each playbook is owned by a senior agent, runs 500-1,500 words, and includes decision points where the agent must judge rather than execute.

The top 12 playbooks cover: customer threatens public complaint or social media post, ZATCA submission failure during a customer's audit window, data accuracy dispute (customer says the system is wrong about their inventory), refund request above policy threshold, suspected fraud or chargeback, customer asks to delete all data (PDPL DSR), enterprise customer asks for a feature roadmap commitment, payment failure for a customer in good standing, integration partner outage affecting our customer, account access dispute (ex-employee, owner change), suspected counterfeit-parts complaint, and customer churn signal (asking about export, contracts ending).

Playbooks are rehearsed quarterly through tabletop exercises — the support lead runs a simulated scenario, observes how agents navigate the playbook, and identifies friction points for revision. The single most-impactful playbook improvement in the last year was the addition of an explicit "pause and breathe" step in the angry-customer playbook, which reduced escalation rates in those tickets by 30%.

## 6. Tooling, Search, and Surfacing

Internal docs are useless if not surfaced at the moment of need. We integrate the support docs into the ticketing surface in three ways: **contextual suggestions** (the system reads the ticket subject, body, and customer tier, then suggests three macros, two playbooks, and any matching Known Issue), **search bar** (Cmd+K opens a global search across all internal artifacts), and **right-side panel** (always visible, showing customer profile, account context, recent tickets, and active known issues).

The search uses the same hybrid retrieval as the public KB (BM25 + embeddings + reranking) but with different ranking weights — recency of edit and "agent rating" are heavily weighted because operational docs decay fast. Search analytics distinguish "found" vs "not found" terminating actions: a search that ends without a click is a content gap; the gap report is reviewed weekly by the support lead.

## 7. Ownership, Review, and Quality

Each artifact has a named owner. Owners are accountable but not solo — every artifact also has a "reviewer of record" who validates accuracy and tone. The review cadence varies by category (table in Section 1). Stale artifacts are visibly tagged in the agent UI ("Last reviewed 87 days ago — verify before sending"), and after 30 days past due, the macro is demoted from suggestions and the owner's manager is notified.

Quality is measured at the artifact level: usage count, agent thumbs-up/down, customer follow-up rate within 48 hours, and CSAT differential (did tickets using this macro score higher or lower than baseline?). The bottom 10% by CSAT differential get rewritten or retired each quarter.

## 8. Onboarding New Support Agents

A new support agent's first three weeks lean heavily on internal docs. Week 1 is shadowing — they watch senior agents work tickets and read the playbooks alongside them. Week 2 is supervised handling — they take real tickets but every response is reviewed before sending. Week 3 is independent handling with a senior on-call backup for anything ambiguous. By Week 4 they own a queue.

The onboarding tracker requires demonstrated familiarity with the top 30 macros, all 12 playbooks, the escalation tree, the Known Issues log workflow, the PDPL handling rules, and bilingual response capability (verified by a native-Arabic peer for tone and accuracy).

### Use Cases

**Use Case 1 — Agent receives a ticket about ZATCA submission failure during audit week.** Agent searches Known Issues, finds active incident, applies linked macro acknowledging the issue with workaround steps, escalates to ZATCA submitter team with severity P1, and notifies CSM because customer is Enterprise tier. Resolution within 2 hours.

**Use Case 2 — Customer threatens to post negatively on social media over a billing dispute.** Agent invokes the "public complaint" playbook, which routes to senior agent within 15 minutes, pauses any automated comms, and triggers a comp-review per policy. Issue de-escalates without public post.

**Use Case 3 — Newly hired agent in Week 2 hits an unfamiliar issue.** Cmd+K search surfaces a playbook last reviewed 8 days ago, the agent follows the steps, asks the buddy on Slack to spot-check, and ships the response. Confidence builds; competence builds.

## Related Topics

- 06 KB Taxonomy and Information Architecture
- 10 Glossary and Terminology Management
- Customer Escalation Skill (customer-support plugin)
- 05 Decision Logs and ADRs

## Sources

- Support ticketing platform analytics
- Internal CSAT and FCR reporting
- Quarterly support team retrospectives
- Customer comms archive

## Audiences

- Support Agents and Senior Agents
- Support Lead and Support Operations
- Engineering Liaison and On-Call Rotation
- Customer Success Managers
