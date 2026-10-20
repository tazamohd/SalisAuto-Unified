# Incident Postmortems Culture — Blameless Template, Action Tracking, and Pattern Detection

**Document type:** Engineering practice deep dive
**Audience:** SRE, on-call engineers, engineering managers, product engineers, security engineers, leadership, customer success
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/04_platform_architecture.md`, `_TOPIC_FULL/22_release_engineering.md`

---

## Executive Summary

Every production incident at SalisAuto produces a postmortem. The postmortem is not paperwork — it is the team's mechanism for converting an incident's cost into organisational learning. Done well, postmortems make the system more resilient, reduce the recurrence of similar incidents, and reinforce a culture where engineers feel safe to surface problems. Done badly, postmortems become blame exercises that drive engineers to hide incidents, paper over root causes, and erode psychological safety. This document specifies SalisAuto's blameless postmortem template, the action-item tracking discipline that prevents "we'll fix it" from becoming "we forgot," the pattern-detection practice that surfaces systemic issues invisible at the individual-incident level, and the cultural reinforcement that keeps the practice alive across the team's growth. It is written for the SRE who facilitates postmortems and for the engineering manager who must defend the culture against pressure to assign blame.

---

## Table of Contents

1. Why Postmortems Are Cultural, Not Procedural
2. The Blameless Principle and Its Defenders
3. The SalisAuto Postmortem Template
4. The Postmortem Process — From Incident to Published Document
5. Action-Item Tracking and the 30-Day Rule
6. Pattern Detection Across Incidents
7. Cultural Reinforcement and Anti-Patterns
8. Compliance, Audit, and Customer Communication
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Why Postmortems Are Cultural, Not Procedural

The post-incident review is a familiar artefact. Most engineering teams have a template. Most teams claim to be "blameless." Most teams have a half-empty action-item tracker. The artefact alone is not the practice; the practice is what surrounds the artefact.

The postmortem's job, in SRE language, is to convert an incident into:

- **A shared understanding** of what happened, why, and when.
- **A list of contributing factors** at the technical, organisational, and cultural levels.
- **A set of action items** that reduce the probability or impact of recurrence.
- **A record** that future engineers can search when they suspect they're seeing the same thing again.

The postmortem fails when any of these is absent. A postmortem with no shared understanding produces engineers who argue forever about what happened. A postmortem without contributing factors stops at the proximate cause and misses the system. A postmortem without action items is a document, not a change. A postmortem without a record is not searchable, and the next incident repeats.

But the postmortem also fails when the act of writing it produces fear. An engineer who knows the postmortem will name them as the cause of an incident has incentive to:

- Not file the postmortem at all.
- Minimise the incident's scope and impact.
- Blame an upstream dependency rather than a code change.
- Avoid being on-call.
- Avoid risky-but-valuable work.

The blameless principle exists not because engineers don't make mistakes, but because punishing the mistakes drives the team into a culture that produces more incidents, not fewer. The principle is hard to maintain — it requires deliberate defence by managers, and it requires engineers to extend grace to themselves and each other.

The SalisAuto principles:

- **The system, not the individual, is the unit of analysis.** Why did the system allow the incident? What surface created the trap?
- **Hindsight bias is named explicitly.** It is easy to know, after the fact, what the on-call engineer should have done. The question is what they could reasonably have known at the time.
- **Multiple contributing factors are the norm.** Single-cause incidents are rare; documenting only one factor is documenting the iceberg's tip.
- **Action items are tracked to completion.** A postmortem with un-shipped action items is incomplete.
- **Patterns matter more than individual incidents.** The most valuable postmortem analysis happens across incidents, not within one.

## 2. The Blameless Principle and Its Defenders

### 2.1 What "Blameless" Means

The blameless principle does not mean nobody is responsible for anything. Engineers own their changes; they are accountable for the quality of their work. The principle means:

- The postmortem does not punish.
- The postmortem does not name individuals as "the cause."
- The postmortem does not produce performance-management consequences.
- The postmortem treats "human error" as a starting point for inquiry, not an endpoint.

"The engineer pushed a bad migration" is not the cause; it is the proximate event. The actual analysis is: how did the bad migration pass review? Why did the test harness not catch it? What pressure was the engineer under that contributed to the mistake? What about the deploy pipeline allowed the bad migration to reach production? Each of these is a system property, and each is amenable to change.

### 2.2 The Manager's Job

The blameless principle is fragile. It requires the engineering manager to:

- Publicly endorse the principle, repeatedly.
- Defend engineers in any cross-functional conversation where the postmortem is referenced.
- Intervene in postmortem meetings when the discussion drifts toward blame.
- Ensure that postmortem participation does not carry implicit performance consequences.

When the principle fails — when an engineer is reprimanded for an incident, even informally — the team learns that "blameless" is a slogan, not a contract. The next incident is hidden.

### 2.3 The Just Culture Concept

The team draws on "just culture" from aviation and healthcare safety: a culture that distinguishes between:

- **Human error.** Mistakes that any reasonable person could make under the conditions. These get system fixes, not consequences.
- **At-risk behaviour.** Drifting from procedure because the procedure is broken or because the engineer is under pressure. These get coaching and system fixes.
- **Reckless behaviour.** Conscious disregard for known risks. These can carry consequences, but they are rare and require a high evidence bar.

Most postmortems land in the first category. Almost all the rest land in the second. The third is exceptional and would, in practice, involve a separate HR conversation, not the postmortem itself.

### 2.4 The "Counterfactual Trap"

A common failure mode in postmortems is the counterfactual: "if the engineer had done X, the incident would not have happened." This is true but useless — by definition, hindsight makes the right action obvious. The question is what surface made the wrong action plausible.

The team's facilitators are trained to redirect counterfactual statements back to system properties: "Yes, the engineer could have run the migration in staging first. What would have made that the obvious next step rather than a special case? What signal would have nudged them?"

## 3. The SalisAuto Postmortem Template

### 3.1 The Template

```markdown
# Postmortem: [Incident Title]

## Summary
One-paragraph description of what happened, in plain language.

## Severity and Scope
- Severity: P0 / P1 / P2
- Customer impact: [number of garages affected, duration, business impact]
- Data impact: [yes/no, details]
- Revenue impact: [estimate, currency]
- Regulatory impact: [yes/no, e.g. ZATCA implications]

## Timeline (KSA time)
- HH:MM — [event]
- HH:MM — [event]
- HH:MM — [resolution]

## What happened
Detailed narrative. Include the system state, the change that triggered
the incident, the cascading effects, and what was observed.

## Root cause and contributing factors
Multiple bullets. Do not stop at one. Examples:
- Direct cause: [what immediately caused the failure]
- Underlying cause: [what allowed the direct cause to manifest]
- Contributing factor: [what made the incident worse or longer]
- Detection delay: [why the incident wasn't caught sooner]

## What went well
What did the team do right? This matters — it's what we want to keep.

## What went poorly
What could the team have done better? Not who; what.

## Where we got lucky
What was random chance, not skill? Naming this prevents the team from
believing it has a control it doesn't.

## Action items
| ID | Description | Owner | Priority | Due |
|----|-------------|-------|----------|-----|
| AI-1 | [action] | [team] | P1 | [date] |
| AI-2 | [action] | [team] | P2 | [date] |

## Detection
- How was the incident detected?
- How long between cause and detection?
- What alerting did/did not fire?

## Customer communication
- Was the status page updated? When?
- Were customers notified directly? Which ones?
- What did we say?

## Lessons learned
Free-form section for cultural / process learnings that don't fit
elsewhere.

## Related incidents
Links to prior postmortems with similar root cause or shape.
```

### 3.2 The Five Whys and Its Limits

The "five whys" technique (ask "why" five times to reach root cause) is useful as a discovery prompt but pernicious as a final-answer method. The team uses it as a starting question — "let's keep asking why until we feel we've reached the system level" — without treating the fifth answer as the canonical root cause.

The reality is most incidents have multiple contributing factors, none of which is "the" cause. The template's "Root cause and contributing factors" section accepts this.

### 3.3 What the Template Refuses

The template's structure refuses certain phrasings:

- "Engineer X pushed a bad change." Not allowed; rewrite as "the change introduced a defect that the review and test harness did not catch."
- "User error." Not allowed; rewrite as "the user interface allowed a state that the system could not handle."
- "We need to be more careful." Not allowed; not actionable.

The facilitator enforces these rephrasing exercises during the postmortem meeting.

## 4. The Postmortem Process — From Incident to Published Document

### 4.1 The Trigger

Every incident at P2 or higher gets a postmortem. The trigger is the incident's resolution; the on-call engineer files a placeholder document within 24 hours of resolution.

P3 and below get a lightweight "incident note" (a paragraph in the incident channel, captured in the incident log) but not a full postmortem. The boundary is judgment-based; when in doubt, write the postmortem.

### 4.2 The Author

The postmortem author is typically the on-call engineer who led the response, but ownership can transfer to another engineer with relevant context. The author's job:

- Reconstruct the timeline from chat logs, monitoring data, and engineer recollection.
- Draft the narrative and the contributing factors.
- Propose initial action items.
- Schedule the postmortem meeting.

### 4.3 The Postmortem Meeting

The meeting is held within 5 business days of the incident. Attendees:

- The author and the on-call team.
- The engineers whose changes were involved.
- A facilitator (usually an SRE or engineering manager not directly involved).
- Optional: customer success (if customer-impacting), security (if security-implicated), leadership (for P0s).

Duration: 60-90 minutes. Structure:

1. Read the draft together (15 minutes).
2. Walk the timeline; correct and expand (15 minutes).
3. Discuss contributing factors (20 minutes).
4. Propose and refine action items (15 minutes).
5. Discuss "where we got lucky" and "lessons learned" (10 minutes).

The facilitator's job is to keep the conversation system-focused and to surface what the draft missed. The facilitator is empowered to stop blame-adjacent phrasing.

### 4.4 The Publication

After the meeting, the author revises the document and publishes it to the postmortem library (a folder in the engineering wiki). Every postmortem is visible to all engineers; high-severity postmortems are circulated in the engineering all-hands.

The postmortem is also linked in the originating incident's record and in any related Linear tickets.

### 4.5 The 24-Hour, 5-Day, 30-Day Cadence

The internal commitment:

```
T+0      Incident resolved.
T+24h    Postmortem placeholder filed.
T+5d     Postmortem meeting held; document published.
T+30d    Action item review; all P1 actions due.
T+90d    Long-running action items reviewed.
```

The cadence is enforced by an automated tracker that surfaces overdue postmortems and actions to the engineering manager.

## 5. Action-Item Tracking and the 30-Day Rule

### 5.1 The Action Item

Every action item has:

- A description (specific enough to be done).
- An owner (a named team or individual, never "TBD").
- A priority (P0/P1/P2 — separate from the incident's severity).
- A due date.
- A linked Linear ticket for the work.
- A "blocked by" or "blocks" relationship to other items if applicable.

Vague action items are rejected by the facilitator:

- "Improve monitoring." Not an action item; rewrite as "add a Datadog monitor on the `/api/zatca/submit` route's p99 latency with a threshold of 2 seconds."
- "Better testing." Not an action item; rewrite as "add an integration test covering the ZATCA timeout case where the upstream takes longer than 30 seconds to respond."

### 5.2 The Priority Bar

- **P0 action items:** preventing recurrence of the same incident, required within 7 days. Almost never used; usually reserved for security incidents.
- **P1 action items:** reducing the probability or impact of similar incidents, required within 30 days.
- **P2 action items:** improving processes that surrounded the incident, required within 90 days.

The team's discipline: a P1 action item that slips past 30 days is escalated to the engineering manager. Past 60 days, it is either re-prioritised or explicitly de-scoped (with a written justification).

### 5.3 The Tracker

All postmortem action items live in a single Linear project ("Postmortem Action Items"). The project's filters and views surface:

- Items due in the next 7 days.
- Items overdue.
- Items by owner team.
- Items by incident.
- Items completed in the last 30 days.

The engineering manager reviews the project weekly. The platform team's quarterly review includes a summary of action-item completion rates.

### 5.4 The "Long-Running Action Item" Reality

Some action items are months of work (e.g. "rebuild the queue infrastructure to remove the single point of failure"). The template handles these:

- They are filed as P1 with a 30-day due date.
- The 30-day due date is "milestone 1 of the rebuild" — a meaningful interim deliverable.
- The full work is scoped and tracked separately.

This avoids the alternative — filing a "we'll get to it" action item that nobody owns and nobody tracks.

### 5.5 The Action Item That Doesn't Get Done

The team's honest acknowledgement: some action items will not be done. The tracker surfaces these; the engineering manager makes an explicit decision (deprioritise, re-scope, or escalate). The decision is recorded.

An action item that has slipped 3 review cycles without progress is closed with a "won't fix" status. The closing comment explains why. This is preferable to leaving it open in perpetuity — it forces the conversation about whether the work matters.

## 6. Pattern Detection Across Incidents

### 6.1 The Limit of Single-Incident Analysis

Each postmortem analyses one incident. But the most valuable lessons often emerge from looking across incidents:

- "Three of our last five incidents involved the queue worker." → systemic queue worker issue.
- "Four of our last ten incidents were detected by customer reports, not monitoring." → monitoring gap.
- "Six of our last fifteen incidents involved a deploy on Friday." → process issue with Friday deploys.

These patterns are invisible at the individual-incident level.

### 6.2 The Quarterly Pattern Review

Every quarter, the SRE team conducts a pattern review across all P2+ incidents from the prior quarter. The review surfaces:

- **Component patterns.** Which services or modules appear repeatedly?
- **Cause patterns.** Are most incidents caused by deploys? Migrations? Third-party failures?
- **Detection patterns.** How are we finding incidents? How long does detection take?
- **Response patterns.** How long is mitigation? How well does the on-call rotation perform?
- **Action item completion patterns.** What percentage of P1 actions ship on time? Which incidents had the highest unresolved action count?

The output is a one-page summary distributed to engineering and a set of cross-cutting initiatives proposed for the next quarter.

### 6.3 The Tooling

The team uses a structured incident database (Linear with custom fields) so that pattern detection is queryable:

- Each incident is tagged with affected services, root-cause category, detection method, and resolution method.
- The categories are a controlled vocabulary maintained by the SRE team.
- Custom dashboards visualise the distributions.

The first cut: every quarter, build a histogram of incidents by root-cause category. The category that grew quarter-over-quarter is the focus.

### 6.4 Recent Patterns and Responses

Recent examples from SalisAuto's pattern detection:

- **Q3 2025:** 5 of 12 incidents involved the ZATCA submission service. Response: invested in a circuit breaker and a kill switch (now operational flag); refactored the retry logic; added the kill-switch chaos drill.
- **Q4 2025:** 4 of 9 incidents were detected by customer reports more than 30 minutes after the underlying failure. Response: invested in synthetic monitoring on the critical paths; added p99 latency alerting that fires faster than the existing p95 alerting.
- **Q1 2026:** 3 of 7 incidents involved Friday afternoon deploys. Response: tightened the Friday deploy policy — no migrations, no infrastructure changes, no new third-party integrations after 14:00 Friday KSA.

Each pattern produced a multi-quarter initiative, not just a single fix.

## 7. Cultural Reinforcement and Anti-Patterns

### 7.1 The Practices That Reinforce the Culture

- **Reading postmortems together.** Quarterly, the engineering all-hands reviews a published postmortem with the original author. Other engineers ask questions. The discussion is technical, not personal. The author's reputation is enhanced, not damaged.
- **Treating the postmortem document as a teaching artefact.** New engineers read selected postmortems as part of onboarding. The team's history becomes their context.
- **Celebrating action items shipped.** When a postmortem-driven change ships, the originating incident is referenced in the change announcement. The team sees the loop close.
- **The manager taking the public hit.** When a P0 incident involves leadership-level decisions or pressures (a launch deadline that compressed testing), the manager owns the contributing factor in the postmortem visibly. This reinforces that managers are not exempt from system analysis.

### 7.2 The Anti-Patterns to Watch For

- **The "human error" closing.** Postmortems that conclude with "engineer was distracted" or "missed the warning" without follow-up to system properties. The facilitator must catch and rewrite.
- **The unowned action item.** "Someone should add monitoring." Nobody adds monitoring.
- **The repeated postmortem.** A pattern of identical postmortems (same root cause, same action items) means the action items are not landing. The pattern review surfaces this.
- **The performative postmortem.** A postmortem that exists to be filed, not to produce learning. Symptoms: rushed, generic, no specific timeline. The facilitator should refuse to publish until the document is genuine.
- **The "we're too busy" skip.** A P2 incident does not get a postmortem because the team is on a deadline. The next P2 incident finds the same cause. The 24-hour SLA on the placeholder document prevents this; if the placeholder is not filed, the engineering manager is notified.
- **The "executive summary for leadership."** A separate, sanitised postmortem version produced for leadership consumption. The full document should be the document. Sanitising erodes trust.

### 7.3 The Maturity Curve

The team's postmortem maturity progression (loosely tracking the broader SRE practice):

- **Stage 0:** No postmortems. Incidents recur because nothing changes.
- **Stage 1:** Postmortems exist but are blame-tinged; engineers hide incidents.
- **Stage 2:** Postmortems are blameless in intent but inconsistent in execution; some get published, some don't.
- **Stage 3:** Postmortems are routine; the template is followed; action items are tracked.
- **Stage 4:** Pattern detection is a routine practice; cross-incident learning is visible.
- **Stage 5:** The team writes pre-mortems — they anticipate failure modes before they happen, write the postmortem template, and use it as a design input.

SalisAuto is at Stage 4 as of Q1 2026, with Stage 5 practices emerging in the platform team's design reviews.

## 8. Compliance, Audit, and Customer Communication

### 8.1 The Audit Trail

Every postmortem is retained for 7 years. The retention satisfies:

- **SOC 2 CC7.5** (system operations: response to security events and incidents).
- **SOC 2 CC4.1** (monitoring: identifying and addressing internal control deficiencies).
- **ZATCA operational documentation requirements** for any incident affecting the invoice submission flow.

The postmortems are stored in the engineering wiki with controlled access — internal-only, with the audit team having read access.

### 8.2 Customer-Facing Postmortems

For incidents that visibly impact customers, the team publishes a sanitised customer-facing postmortem on the status page. The customer-facing version:

- Includes the timeline, impact, and remediation.
- Excludes specific engineer names and internal system details.
- Highlights the action items relevant to preventing recurrence.

The customer-facing postmortem is written by the engineering manager and reviewed by customer success and the comms team before publication.

The customer-facing version typically lags the internal postmortem by 1-2 weeks. The cadence is publicised in the customer-facing incident commitment: "we publish post-incident reports within 14 days of resolution for any incident at P2 or higher with customer impact."

### 8.3 The Trust Asset

The team's view on customer-facing postmortems: they are a trust asset. Customers who see clear, honest, technically substantive postmortems trust the team more, not less. The fear that publishing postmortems damages reputation is widely held and almost always wrong.

This is consistent with the broader trust posture documented in the company's open-source and engineering blog presence — the company's reliability story is told through evidence, not assertion.

## 9. Use Cases

### Use Case 1 — The ZATCA Submission Outage

A November 2025 P1 incident: ZATCA invoice submissions started failing at 14:23 KSA. The on-call engineer flipped the operational kill switch within 4 minutes; invoices queued for retry. The postmortem revealed three contributing factors: (1) the ZATCA sandbox's certificate rotation was not coordinated with production, (2) the team's certificate-expiry monitor was on a different alert channel than the on-call's primary channel, (3) the retry queue's backpressure caused secondary degradation. Five action items were filed; four shipped within 30 days. The fifth (the queue redesign) was a long-running item with a milestone-1 delivery 30 days out. The 30-day check-in confirmed the milestone.

### Use Case 2 — The Pattern Detection That Surfaced Friday Deploys

The Q1 2026 pattern review revealed that 3 of 7 incidents in the prior quarter occurred from Friday afternoon deploys. The data made the conversation possible: rather than a hunch ("Friday deploys feel risky"), the SRE team had a number. The engineering manager proposed and the team adopted a tightened Friday deploy policy: no migrations, no infrastructure changes, no new third-party integrations after 14:00 KSA Friday. The Q2 2026 review will measure whether the policy reduced the Friday-incident share.

### Use Case 3 — The Repeated Postmortem That Triggered the Reset

In late 2024, the team noticed that three consecutive postmortems on the queue worker had identical contributing factors. The fourth queue postmortem was reframed: rather than a per-incident analysis, the SRE team led a "queue worker retrospective" that examined the full series, identified the root architectural issue (a shared-state assumption that should have been a per-message lock), and led a multi-quarter rebuild. The rebuild shipped in Q2 2025; the queue worker has been incident-free for three quarters.

### Use Case 4 — The Customer Trust Outcome

After a P1 incident affecting payment processing in October 2025, the customer-facing postmortem was published 11 days after resolution. The postmortem detailed the root cause (a third-party gateway issue), the team's response (failover to the secondary), and the action items (improved health-check sensitivity, expanded chaos drill coverage). Two enterprise customers cited the postmortem in their next renewal conversations as evidence of the team's operational maturity. Both renewed at the next tier; the postmortem was, by one estimate, worth more in retained revenue than its writing cost.

## 10. Related Topics

- `01_feature_flags_progressive_delivery.md` (theme 03) — Kill switches as incident response.
- `06_developer_experience_dx.md` (this theme) — Postmortems for platform incidents.
- `07_code_review_culture.md` (this theme) — Blameless culture shared across reviews and postmortems.
- `08_database_migration_safety.md` (this theme) — Migration incidents as postmortem source.
- `09_test_pyramid_strategy.md` (this theme) — Tests added post-incident.
- `_TOPIC_FULL/04_platform_architecture.md` — Architectural context.
- `_TOPIC_FULL/22_release_engineering.md` — Release engineering and incident interplay.

## 11. Sources

- John Allspaw. "Blameless PostMortems and a Just Culture." Etsy / Code as Craft, 2012.
- Sidney Dekker. *The Field Guide to Understanding 'Human Error,' 3rd ed.* Ashgate, 2014.
- Google. *Site Reliability Engineering: Postmortem Culture chapter.* O'Reilly, 2016.
- Google. *The Site Reliability Workbook: Postmortems chapter.* O'Reilly, 2018.
- Jeli. *The Howie Guide to post-incident analysis.* 2022.
- Etsy. *Debriefing Facilitation Guide.* 2016.
- Charity Majors and Liz Fong-Jones. "Sociotechnical systems and incident response." Honeycomb, 2023.
- David Marx. *Patient Safety and the 'Just Culture': A Primer for Health Care Executives.* 2001.
- Internal: SalisAuto incident registry and quarterly pattern review notes.

## 12. Audiences

- **SRE and on-call engineers** — primary facilitators and authors.
- **Engineering managers** — defenders of the culture, owners of action-item completion.
- **Product engineers** — participants in postmortems for changes they own.
- **Security engineers** — co-facilitators for security-implicated incidents.
- **Customer success** — consumers of customer-facing postmortems.
- **Leadership** — consumers of pattern reviews and severity distributions.
- **Compliance / audit** — auditors of the postmortem record.
- **New-hire engineers** — readers of selected postmortems as part of onboarding.
