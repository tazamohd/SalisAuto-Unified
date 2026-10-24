# AI Incident Response Playbook

## Executive Summary

When a traditional system fails, the playbook is well-rehearsed: page on-call, restore service, write a postmortem. When an AI system fails, the failure mode is rarely "down" — it is "wrong in a way that looks confident." A chatbot hallucinates a non-existent service offer. A fraud model starts flagging Hail customers at 3x the rate of Riyadh customers. A vision model that worked yesterday misreads every white panel today. This document defines SalisAuto's incident response process specific to AI failures: detection signals, severity classification, the AI on-call rotation, customer-facing language, rollback patterns, postmortem template, and the regulatory notification thresholds under PDPL and the emerging KSA AI governance frameworks. It is the operational complement to the AI red-team programme.

## Table of Contents

1. Why AI Incidents Need a Different Playbook
2. Severity Classification (P0-P4)
3. Detection Signals and Pager Routing
4. AI On-Call Rotation and Roles
5. Containment Patterns by Failure Mode
6. Customer Communication and Disclosure
7. Postmortem Process
8. Regulatory and Reporting Thresholds
9. Practical Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Why AI Incidents Need a Different Playbook

Traditional incidents have observable failure: a service is 500, a queue is backed up, a database is locked. The on-call engineer sees the symptom in dashboards within minutes. AI incidents have three properties that change the response:

**1. Silent failure.** An LLM that hallucinates returns a 200 OK. The harness in production does not know the answer was wrong unless a downstream signal (customer complaint, eval drift, manual review) catches it. The mean time to detection (MTTD) for AI quality regressions is measured in hours-to-days, not seconds.

**2. Distributional failure.** A fraud model does not fail "for all users." It fails for a slice — first-time customers, customers in Hail, transactions between 22:00 and 04:00. The classical alarm "error rate > 1%" misses this. A 1% error rate concentrated in one slice is a 100% failure for that slice.

**3. Reputational asymmetry.** A 30-second outage on the booking API costs goodwill measured in minutes. A confident hallucination ("Yes sir, oil change is free with your package") costs goodwill measured in weeks and may bind SalisAuto to an obligation it never intended. The cost function is asymmetric: false confidence is far worse than refusal.

The playbook below treats AI incidents as a distinct incident class, owned jointly by the AI/ML platform team and the standard SRE on-call, with explicit handoff between them.

## 2. Severity Classification (P0-P4)

| Severity | Definition | Example | Response time |
|---|---|---|---|
| P0 | Active customer harm at scale, regulatory exposure, or systemic safety failure | Chatbot promising free services across all conversations; fraud model declining majority of legitimate transactions for 30+ min | Page within 5 min; war room within 15 min |
| P1 | Significant accuracy regression or model down for a slice of users | Vision QC mis-grading > 15% of panels; chatbot Arabic intent accuracy drops > 5 pp | Page within 15 min; mitigation within 1 h |
| P2 | Noticeable quality degradation without active harm | Sentiment classifier confidence drift; staff assistant citing wrong manual section in < 5% of responses | Triage within 1 h; fix within 24 h |
| P3 | Single-customer or single-case issue | One advisor reports an unexpected chatbot answer | Ticket within 24 h; fix within 1 week |
| P4 | Cosmetic, edge, low-impact | Formatting quirk, rare language artefact | Tracked in backlog |

The classification is made by the AI on-call within 15 minutes of detection. Misclassification is a postmortem topic. The default bias is toward escalation: ambiguous P1/P2 is treated as P1 until evidence reduces it.

## 3. Detection Signals and Pager Routing

```
+----------------------------------------------------------+
|                  AI INCIDENT DETECTION STACK             |
+----------------------------------------------------------+
| Layer 1: Synthetic probes (golden set, 5-min cadence)    |
|          -> Alert if blended score < baseline - 2 pp     |
| Layer 2: Production telemetry (latency, error, refusal)  |
|          -> Alert on p95 > 2.5x baseline                 |
| Layer 3: Slice monitors (per language, per region)       |
|          -> Alert on slice drift > 3 pp from population  |
| Layer 4: Customer signal (CSAT, escalations, NPS verbatim)|
|          -> Daily digest to AI on-call                   |
| Layer 5: Manual report (advisor flag, support ticket)    |
|          -> Triaged into queue, escalated if pattern     |
+----------------------------------------------------------+
        |
        v
+----------------------+    +-----------------------------+
| Pager (P0/P1)        |--->| AI on-call + SRE on-call    |
+----------------------+    | + product owner of feature  |
                            +-----------------------------+
        |
        v
+----------------------+    +-----------------------------+
| Slack alert (P2)     |--->| AI on-call (review next 1h) |
+----------------------+    +-----------------------------+
```

The synthetic probe layer is the lowest-latency detector and the most trusted. Its golden set runs against production every 5 minutes. A drop of 2 percentage points on the blended score pages the AI on-call. Slice monitors catch what aggregate metrics miss — for example, Arabic chatbot intent accuracy can drop 5 pp while overall accuracy drops only 1.5 pp because Arabic is 40% of traffic.

## 4. AI On-Call Rotation and Roles

The AI on-call is staffed by the AI/ML platform team: three engineers plus the AI engineering lead in escalation. Rotation is one week, 24/7, with sleep-paging only for P0/P1.

| Role | Responsibility during incident |
|---|---|
| AI on-call (primary) | Triage, severity classification, technical mitigation, comms drafts |
| SRE on-call | Infrastructure-side mitigation (rollback, traffic shift, failover) |
| Product owner of affected feature | Customer-side communication owner, business decision (acceptable loss) |
| AI engineering lead (P0/P1) | Final call on rollback vs forward-fix, regulator-notification decision |
| Legal/DPO (P0 + PDPL-relevant) | Notification timing, content review |
| CS leadership (P0/P1) | Frontline brief, refund authority |

The on-call engineer's first action is always to declare an incident in the `#ai-incident` Slack channel with severity, feature, and one-line symptom. This starts the clock for MTTD/MTTR tracking.

## 5. Containment Patterns by Failure Mode

| Failure mode | Containment pattern | Time to apply |
|---|---|---|
| Hallucination (chatbot, staff assistant) | Tighten guardrails (forbid promises, force "I'll connect you"); reduce temperature; route to human earlier | 30 min |
| Bias / distributional regression | Disable feature for affected slice; route to fallback (rule-based) | 15 min |
| Model down / vendor outage | Failover to secondary provider; if no secondary, degrade to safe-mode | 5 min |
| Eval regression on new release | Roll back to previous release tag; freeze promotions | 10 min |
| Drift (slow degradation) | Schedule retraining or prompt tune; if severity high, roll back model snapshot | 1 h |
| Prompt injection in production | Patch input sanitiser; add specific defence rule; rotate any leaked credentials | 1 h |
| PII leak | Disable feature; rotate keys; engage DPO and Legal | 15 min |

Every feature has a "safe mode" defined in advance. For the chatbot, safe mode is "always escalate to human, give no recommendations." For fraud detection, safe mode is "approve all transactions under SAR 500, manual review above." Safe mode is rehearsed in red-team exercises so the operator knows the toggle works before they need it.

### 5.1 Rollback vs Forward-Fix Decision

The default is rollback. A forward-fix is allowed only when:
- The cause is identified with high confidence (specific commit, prompt change, dataset).
- The fix can be deployed and verified through the harness within 30 minutes.
- The product owner of the feature signs off in writing in the incident channel.

If any of these are not met, roll back. A forward-fix that fails in production extends the incident and erodes the team's ability to reason cleanly under pressure.

## 6. Customer Communication and Disclosure

The customer-facing communication owner is the product owner, not the on-call. The on-call drafts; the product owner approves and sends. Three channels:

**1. Status page (status.salisauto.sa).** A banner is posted within 15 minutes of P0/P1 declaration. Language is bilingual, factual, non-defensive. Example:

> "AI Chatbot — degraded. We are aware of an issue where the AI assistant may provide inaccurate service information. We have temporarily reduced its scope and your messages are being routed to a human agent. Updates every 30 minutes."

**2. Affected customer outreach.** If specific customers were given incorrect information that may have set an expectation (e.g., wrong price, wrong service inclusion), a CS lead calls each affected customer within 4 hours. The script is approved by the CS leader and Legal. The default posture is to honour the incorrect promise when the cost is bounded, document the goodwill cost, and resolve.

**3. Public disclosure.** For incidents that received external attention (social media, press), the Marketing lead and Legal jointly draft a public statement within 24 hours. The statement names the failure, what was fixed, and what changes prevent recurrence. It does not blame a model vendor or use the word "AI" defensively.

## 7. Postmortem Process

Every P0/P1 produces a postmortem within five working days. P2 produces a lightweight summary within ten working days. Template:

1. **Summary** — one paragraph, plain language.
2. **Timeline** — minute-by-minute from first signal to resolution.
3. **Impact** — number of customers, transactions, revenue or goodwill estimate.
4. **Root cause** — technical chain, not human blame.
5. **Detection** — what caught it, what should have caught it earlier.
6. **Response** — what worked, what slowed us down.
7. **Action items** — owner, due date, status. Each action is tracked.
8. **Eval set update** — what test cases were added to the golden set so the failure cannot recur silently.

The eval-set update is mandatory and the most important output. Every incident produces new golden-set entries. Over time the eval set becomes the corpus of every way the system has failed, ensuring no failure is repeated unnoticed.

Postmortems are reviewed in a monthly AI incident review with the AI steering committee (see file 25). Patterns across incidents become governance changes.

## 8. Regulatory and Reporting Thresholds

| Trigger | Notify | Timeline |
|---|---|---|
| PII leak in AI output (PDPL personal data) | SDAIA / NDMO + affected data subjects | 72 hours from awareness |
| Material bias affecting protected category | SDAIA (if AI governance regs apply); internal AI ethics review | 5 working days |
| Financial loss > SAR 100,000 from AI error | Insurance carrier, audit committee | 5 working days |
| Safety incident (workshop diagnostic miscall causing damage) | Affected customer, insurance, MoCI complaint registry if filed | 24 h customer, 5 working days regulator |
| Repeated incidents same feature > 3 in 30 days | AI steering committee, board risk committee | At next regular cadence |

The DPO maintains a register of AI incidents independent of the engineering postmortem record. The two records must reconcile during audits. Disclosures are coordinated with the disclosure policy (file 23) so customer-facing language is consistent.

## 9. Practical Use Cases

### Use Case 1: Chatbot hallucinating service inclusions
At 14:20 on a Tuesday, the synthetic probe golden set drops the chatbot blended score from 87 to 82. The AI on-call is paged. Investigation reveals a prompt update merged earlier that day removed a "do not promise services not in the price list" guardrail. By 14:55 the previous prompt is rolled back and the score recovers. Three customers received incorrect promises during the 35-minute window. The product owner calls each within 4 hours, honours the promises (total cost SAR 1,800), and adds the three cases to the golden set. The postmortem identifies a missing pre-merge eval on safety dimension; CI is updated to gate on the safety score. Total elapsed: 35 minutes to mitigation, 4 hours to customer resolution, 5 days to postmortem.

### Use Case 2: Fraud model adversely affecting Hail customers
A slice monitor flags that the fraud decline rate for Hail-region customers has jumped from 1.2% to 6.4% over 48 hours. The AI on-call escalates to P1 because of the bias pattern. Investigation reveals a recent retrain pulled in three weeks of data dominated by a specific dealer's anomalous behaviour. The model is rolled back to the previous snapshot, the feature engineering is corrected, the retrained model is re-evaluated with explicit slice metrics. Affected customers are identified from logs and contacted; transactions are re-decisioned manually. The eval harness adds slice monitors per region as gating tests.

### Use Case 3: Voice intent vendor model deprecation
The voice intent vendor deprecates a model snapshot mid-quarter. Production traffic continues but the harness detects a 3 pp accuracy drop within an hour. AI on-call confirms the cause from vendor changelog. Traffic is failover-routed to the secondary provider; engineering owns the migration to the vendor's recommended snapshot the following week. No customer-visible impact, but the incident triggers a review of vendor SLA terms (file 22) — a 60-day deprecation notice clause is added to the next contract renewal.

## 10. Related Topics

- **theme_04 / 03_ai_red_team_program.md** — Adversarial testing that surfaces incidents before they reach production.
- **theme_04 / 05_evaluation_harness_design.md** — The harness whose probes detect most AI incidents.
- **theme_04 / 22_ai_vendor_due_diligence.md** — Vendor SLA terms that determine response options during a vendor-side incident.
- **theme_04 / 23_ai_disclosure_to_customers.md** — Customer-facing language that aligns with incident comms.
- **theme_16 / 05_cybersecurity_incident_journey.md** — Parallel incident framework for security; AI incident process inherits its escalation conventions.

## 11. Sources

- NIST AI RMF Playbook — Manage function 2.4 (incident response).
- ISO/IEC 23894:2023 — AI risk management.
- Google SRE Book — incident command framework (adapted for AI failure modes).
- SDAIA AI Ethics Principles (KSA) — applicable disclosure and accountability principles.
- PDPL Articles 20-23 — breach notification obligations applied to AI outputs containing personal data.

## 12. Audiences

- AI engineering team and on-call rotation.
- SRE on-call and incident commanders.
- Product owners of each AI feature.
- Customer support leadership.
- DPO, Legal, and risk officers.
- AI steering committee members reviewing incident trends.
