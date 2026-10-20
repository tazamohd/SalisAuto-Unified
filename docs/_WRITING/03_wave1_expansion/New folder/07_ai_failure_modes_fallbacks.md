# AI Failure Modes and Fallbacks

## Executive Summary

Every AI feature SalisAuto operates will fail at some point. The chatbot will lose connection to OpenAI; the fraud-detection model will produce a low-confidence prediction on a transaction; the vision QC will time out on a 30 MB photo; the predictive maintenance model will go down for retraining; the voice command will misclassify a noisy shop-floor utterance. The discipline of failure-mode planning is what determines whether these inevitable failures result in customer-visible outages, silent quality degradation, or graceful degradation that the customer barely notices. SalisAuto's approach centres on five mechanisms: (1) prediction confidence thresholds per model that route low-confidence outputs to humans rather than serving them; (2) explicit fallback paths from every AI feature back to a deterministic non-AI flow; (3) manual override controls accessible to staff in every customer-facing AI interaction; (4) "AI down" graceful-degradation modes that keep the platform functional in read-only or human-assisted form when AI is unavailable; and (5) AI-specific incident response procedures that distinguish "model wrong" from "infrastructure down" from "vendor degraded" and respond appropriately. The result is a system where the chatbot escalates to a human when uncertain rather than guessing, the fraud detection asks for manager approval on borderline cases rather than auto-flagging, the vision QC pipes to manual inspection when the photo is unusable rather than hallucinating, and a 4-hour OpenAI outage degrades chatbot conversation to "I'll route you to a human" rather than to error pages. This document is the operational manual.

## Table of Contents

1. The Categories of AI Failure
2. Confidence Thresholds — Per-Model Configuration
3. Fallback Paths — Per-Feature Specification
4. Manual Override Mechanics
5. "AI Down" Graceful Degradation Modes
6. Vendor-Outage Response
7. AI Incident Response Procedure
8. Customer Communication During AI Incidents
9. Post-Incident Learning Loop
10. Roles and Workflow
11. Practical Use Cases
12. Related Topics
13. Sources
14. Audiences

---

## 1. The Categories of AI Failure

AI failures are not a single category. They are at least eight distinct categories, each with different operational implications and different appropriate responses:

**Category 1: Vendor service outage.** OpenAI, Whisper, or another upstream service is unavailable. Affects all features using that vendor.

**Category 2: Vendor service degradation.** Vendor is responding but slowly (latency exceeds budget) or with elevated error rates. Partial impact.

**Category 3: Model-quality regression.** The model is responding correctly in shape but the predictions are degraded (accuracy down, predictions skewed, hallucinations elevated).

**Category 4: Low-confidence prediction.** The model returns a prediction but its confidence is below the threshold for autonomous action. Common; the system needs a routing decision.

**Category 5: Infrastructure failure.** Compute, network, storage, or load balancer issue in SalisAuto's stack. Affects the AI features but is not an AI-specific failure.

**Category 6: Data-pipeline failure.** The feature engineering or context-assembly pipeline that feeds the model is broken. Model receives bad inputs and produces bad outputs.

**Category 7: Prompt-injection or adversarial input.** A user is attempting to manipulate the model. The model may "comply" with the attack if defences fail.

**Category 8: Cost-runaway.** A bug or attack is generating excessive cost. The team must throttle even at the expense of degraded service.

The correct response is different for each. Categorising the failure quickly is the first task of incident response.

## 2. Confidence Thresholds — Per-Model Configuration

Every model that produces predictions returns a confidence score. SalisAuto's policy is that **below a threshold, no autonomous action is taken** — the prediction is suppressed, the system routes to a human, or the system asks for explicit human approval.

**Per-model thresholds (current):**

| Model | Confidence Threshold | Below-Threshold Action |
|---|---|---|
| Customer Chatbot (intent) | 0.85 | Ask clarifying question; if persistent, escalate to human |
| Customer Chatbot (tool call) | 0.92 | Do not call tool; confirm with user first |
| Service Advisor recommendation | 0.80 | Mark P1 as "needs human review"; downgrade certainty language |
| Damage Assessment (per region) | 0.75 | Mark as "inspection required"; do not include in cost estimate |
| Voice Intent | 0.85 | Re-prompt user: "Did you mean X or Y?" |
| Fraud Detection | 0.60 (medium); 0.90 (high) | Medium: log only; manager notified. High: flag transaction; manager approval required to proceed. |
| Smart Job Assignment | 0.70 | Present top-3 to dispatcher rather than auto-assigning |
| Predictive Maintenance | 0.75 | Suggest as "may be worth checking" rather than as a firm prediction |
| Parts Recommendation | 0.80 | Present as suggestion only; do not auto-add to job |
| Sentiment | 0.70 | Mark as "neutral / unclear"; do not auto-route |

These thresholds are calibrated, not arbitrary. Calibration means: when the model says "I'm 85% confident," it should actually be correct ~85% of the time. Uncalibrated confidence scores are dangerous because a 95%-confident wrong answer looks identical to a 95%-confident right answer.

Calibration is tested quarterly per model on held-out data. If the model is mis-calibrated (e.g., predictions in the 0.90-0.95 confidence range are only 81% correct), the calibration is re-fit using Platt scaling or isotonic regression, and the operating thresholds are reviewed.

**Threshold evolution.** Thresholds are not set in stone. They are reviewed each quarter by the AI Specialist + Product owner of the feature. Lowering a threshold increases automation (more autonomous actions) but raises error rate. Raising a threshold increases human work but improves error rate. The trade-off depends on the cost of being wrong for that feature.

For example: lowering the fraud-detection threshold from 0.60 to 0.55 might catch 5% more fraud but generate 18% more false positives — bad trade unless fraud is currently spiking. Raising the service-advisor threshold from 0.80 to 0.85 reduces the "needs human review" rate by 12% but adds risk of inflated P1 items.

## 3. Fallback Paths — Per-Feature Specification

Each AI feature has a documented fallback path. The fallback is what the system does when the AI is unavailable or its output is unusable.

**Customer AI Chatbot fallbacks:**

| Failure Mode | Fallback |
|---|---|
| OpenAI unavailable | Static FAQ page + "Speak to a human" button |
| Latency > 10 seconds | Cancel call, show: "I'm slow to respond, would you like to speak with someone?" + queue-for-human |
| Low confidence on intent | Ask clarifying question |
| Repeated low confidence (3+ turns) | Escalate to human |
| Prompt injection detected | Generic safety response + log for security review |
| Tool call fails (e.g., booking system down) | Offer to take note and have a human follow up |

**AI Service Advisor fallbacks:**

| Failure Mode | Fallback |
|---|---|
| OpenAI unavailable | Static decision-support template + human service advisor produces recommendations from vehicle history |
| Output schema violation | Re-prompt model; if persistent, fall back to template |
| Low confidence on P1 items | Mark for senior advisor review before customer is contacted |
| Insufficient input data | Surface "more diagnostic needed" rather than guessing |

**Staff Assistant fallbacks:**

| Failure Mode | Fallback |
|---|---|
| OpenAI unavailable | Direct search of underlying databases (slower; the staff member does the lookup) |
| Tool call fails | Fall back to manual lookup |
| Low confidence | Caveat the answer; suggest verification source |

**Voice Commands fallbacks:**

| Failure Mode | Fallback |
|---|---|
| Whisper unavailable | Show "voice unavailable" notice; offer touch UI |
| Intent classifier returns UNCLEAR | Re-prompt: "Did you mean X or Y?" |
| Repeated unclear (3+ tries) | Switch to touch UI |

**Damage Assessment fallbacks:**

| Failure Mode | Fallback |
|---|---|
| Vision model unavailable | Manual assessment form (no AI assist) |
| Photos UNUSABLE | Request re-photo; if not feasible, manual assessment |
| Low confidence on regions | Mark regions for human verification; cost estimate withheld |

**Fraud Detection fallbacks:**

| Failure Mode | Fallback |
|---|---|
| Model unavailable | Rule-based fraud screens (the legacy non-ML rules continue) + elevated random-sampling for manual review |
| Low confidence | Log only; do not flag |
| Suspected adversarial input | Flag for security review |

**Predictive Maintenance fallbacks:**

| Failure Mode | Fallback |
|---|---|
| Model unavailable | Manufacturer-schedule-based reminders (no ML) |
| Insufficient OBD data | Mileage-based recommendations only |

**Parts Recommendation fallbacks:**

| Failure Mode | Fallback |
|---|---|
| Model unavailable | OEM parts catalogue lookup (no ML suggestions) |
| Low confidence | Show OEM canonical part only; do not show alternatives |

**Job Assignment fallbacks:**

| Failure Mode | Fallback |
|---|---|
| Model unavailable | Round-robin assignment by skill availability (no optimisation) |
| Low confidence | Present top-3 options to dispatcher |

The principle running through all fallbacks: **never serve a hallucination or a guess when the AI is uncertain or unavailable**. Always route to a human, a deterministic rule, or a clear "we don't know" message.

## 4. Manual Override Mechanics

Every AI prediction can be overridden by a staff member. The override mechanics are designed to be:
- **Discoverable** — easy to find in the UI.
- **Auditable** — every override is logged.
- **Lossless** — the override information feeds back into future model improvement.

**Override mechanics by feature:**

**Customer Chatbot.** The customer can request a human at any time ("Can I speak to someone?", explicit button). Staff can also intervene in any active conversation in real time via the staff console.

**Service Advisor.** Every recommendation has an Accept/Modify/Reject control. Modifications are captured (which P1 was downgraded, which item added). This becomes training signal.

**Staff Assistant.** Any answer has a "Was this helpful?" + "Suggest correction" control.

**Damage Assessment.** Every detected region can be deleted, severity adjusted, or area corrected. New regions can be added manually.

**Fraud Detection.** Every flag has a manager-disposition control (Confirmed Fraud / False Positive / Inconclusive). The disposition feeds the training set.

**Predictive Maintenance.** Every prediction has a "Dismiss" control. Dismiss reasons (not relevant, already done, customer declined) feed back.

**Parts Recommendation.** Every recommendation has Accept/Reject. Rejection reasons (out of stock, wrong part, customer chose different) feed back.

**Job Assignment.** The dispatcher can move any assignment. The override is logged with reason.

Override logging captures: user who overrode, AI's prediction, override value, reason (if provided), timestamp. Aggregated overrides are surfaced on per-model dashboards as a leading indicator of accuracy issues; a model whose override rate is rising is likely degrading.

## 5. "AI Down" Graceful Degradation Modes

When a large fraction of AI is unavailable, the platform enters a documented degraded mode. Three levels:

**Level 1 — Partial degradation.** One or two AI features unavailable; the rest operating normally. Action: feature toggles in the AI Hub turn the affected features Off; the UI shows banner explaining temporary unavailability; users default to fallback paths.

**Level 2 — Major degradation.** OpenAI is fully unavailable; all GPT-4o-powered features (Chatbot, Service Advisor, Staff Assistant, Damage Assessment narrative, Sentiment) are down. Custom ML continues (Fraud, Vision QC, Predictive Maintenance, Parts, Job Assignment). Action:
- Status page updates immediately.
- In-product banner: "AI assistants are temporarily unavailable. The platform continues to function in manual mode."
- Customer chatbot is replaced by a static FAQ + chat-with-human button.
- Service Advisor reverts to manual template.
- Staff Assistant link is greyed out; staff use the regular search UI.

**Level 3 — Read-only AI mode.** Both OpenAI and custom inference clusters are unavailable (e.g., during an AWS regional outage in KSA). Action:
- All AI features disabled.
- Platform enters "manual mode" — humans perform every task without AI assist.
- Status page communicates current scope.
- Read-only access to historical AI outputs (e.g., yesterday's damage assessment reports) remains available since those are stored in the regular database.

The platform is designed so that **no core business workflow requires AI to function**. A garage can take an appointment, accept a vehicle, perform service, invoice, and collect payment with all AI features disabled. The AI features are accelerants, not load-bearing. This is a deliberate architectural choice.

## 6. Vendor-Outage Response

Vendor-specific procedures because vendor outages are the most common cause of major AI degradation:

**OpenAI outage procedure:**

1. Detection: monitoring alerts on > 1% error rate against OpenAI within a 5-minute window. PagerDuty pages the AI on-call.
2. Verification: AI on-call checks OpenAI status page; checks SalisAuto's own latency dashboard.
3. Classification: full outage, regional outage, degraded latency.
4. Action (full outage):
   - Toggle GPT-4o features to Off in the AI Hub config.
   - Activate fallback paths for affected features.
   - Update internal status; notify Customer Success.
   - Update external status page within 15 minutes.
5. Action (regional outage):
   - If OpenAI offers other regions, fail over (configuration change to alternate region).
   - Monitor latency and accuracy on the alternate region.
6. Action (degraded latency):
   - Increase per-call timeout from 10s to 20s.
   - Activate batch-mode for batchable features (sentiment).
   - Customer-facing features show "responses may be slower" banner.

**Whisper outage procedure:** Voice features fail to the touch UI; in-product notice surfaces.

**Custom-model outage procedure (inference cluster):**

1. Detection: monitoring on the inference cluster.
2. SRE engages; attempts to restart cluster.
3. If unrecoverable in 15 minutes, traffic fails over to the previous cluster version (rollback-warm).
4. If full cluster down, affected features go to fallback.

**Roadmap.** Anthropic Claude is being added as a secondary LLM provider (Document 09). When live, the chatbot can fail over from OpenAI to Claude with a config change; staff assistant similar. This reduces vendor-outage impact significantly.

## 7. AI Incident Response Procedure

AI incidents have their own runbook in addition to the general engineering incident runbook (Theme 3 / Theme 12). The differences:

**Triage step adds AI-specific classification.** Is this a model-quality issue (Category 3 above), a vendor issue (Categories 1-2), a data-pipeline issue (Category 6), an adversarial-input issue (Category 7), a cost issue (Category 8), or infrastructure (Category 5)?

**Responder roster adds AI roles.** AI on-call engineer; Head of AI for severe incidents; Annotation Team Lead if data quality suspected; Ethics Committee Chair for ethics-implicating incidents.

**Decisions specific to AI:**
- Should the affected feature be disabled?
- Should the customer be told this was an AI failure (vs a generic "service issue")?
- Should a model version be rolled back?
- Should an emergency model retraining be triggered?
- Should the Ethics Committee be convened?

**Communication path adds Ethics escalation.** Any incident involving fairness or bias goes to the Ethics Committee within 24 hours regardless of resolution status.

**Severity levels:**

| Severity | Definition | Response |
|---|---|---|
| SEV-1 | Customer-facing AI feature down; bias incident; data leak via AI | Immediate; all hands; CEO notified; public status update |
| SEV-2 | Single feature down; quality regression confirmed; cost spike | On-call resolves; status update; Head of AI notified |
| SEV-3 | Degraded performance; intermittent issue; close to threshold | On-call resolves during business hours |

**Service Level Objectives for AI incidents:**

- SEV-1 detection-to-action: 15 minutes.
- SEV-1 detection-to-resolution: 4 hours.
- SEV-2 detection-to-resolution: 24 hours.
- SEV-3 detection-to-resolution: 5 business days.

## 8. Customer Communication During AI Incidents

Customer-facing communication is a distinct workstream during AI incidents:

**Public status page.** `status.salisauto.com` surfaces AI feature status separately from infrastructure status. During SEV-1/SEV-2 incidents, the affected feature is marked degraded or down with a brief incident description.

**In-product banners.** Banner appears on affected pages with concise wording: "AI Chatbot is temporarily unavailable. You can still book by [link to manual flow]."

**Customer Success outreach.** For SEV-1 incidents lasting > 1 hour, Customer Success teams proactively notify top customers via email and WhatsApp.

**Honesty about AI failures.** When the failure is AI-specific, the communication says so: "Our AI assistant is having difficulty right now…" rather than a generic "we're experiencing issues." This respects customer intelligence and builds trust. The legal team has reviewed and approved this stance.

**Post-incident communication.** Within 5 business days of any SEV-1, a post-incident summary is sent to affected customers covering: what happened, customer impact, what was done, what will prevent recurrence.

## 9. Post-Incident Learning Loop

Every SEV-1 and most SEV-2 incidents produce a written post-mortem. The standard template:

```
INCIDENT: [short name]
DATES: [start] to [resolved]
SEVERITY: SEV-X
CATEGORY: [vendor / model-quality / data-pipeline / ...]
SUMMARY: [paragraph]
TIMELINE: [chronological events]
ROOT CAUSE: [contributing factors]
DETECTION: [what triggered alerts; what could have detected earlier]
RESPONSE: [what was done; what worked; what didn't]
CUSTOMER IMPACT: [conversations affected; revenue impact; complaints]
ACTIONS TO PREVENT RECURRENCE:
  - [action 1, owner, due date]
  - [action 2, owner, due date]
APPENDICES: [logs, screenshots, links]
```

Post-mortems are blameless (focus on systemic causes, not individual blame) and published internally with broad distribution. Selected post-mortems are summarised in the Annual Transparency Report.

Actions arising from post-mortems are tracked in the engineering backlog with priority. The Head of AI reviews open post-mortem actions in the weekly leadership meeting.

**Post-mortem trends inform the test suite.** Any failure mode that produced an incident is added to the relevant test suite (prompt testing harness, fairness adversarial set, monitoring alerts). The system becomes more resilient with each incident.

## 10. Roles and Workflow

| Activity | R | A | C | I |
|---|---|---|---|---|
| Set confidence thresholds | AI Specialist | Head of AI | Product | Engineering |
| Configure fallback paths | Engineering | Head of Eng | Product, AI Specialist | Customer Success |
| Monitor for AI failures | SRE on-call | Head of Eng | AI Specialist | Engineering |
| Triage and classify incident | AI on-call | Head of Eng | — | Affected customer |
| Decide feature disable | AI on-call | Head of AI | Product | Customer Success |
| Customer communication | Customer Success | Head of Customer | Head of AI | Affected customers |
| Post-mortem | Incident owner | Head of Eng | AI Specialist | Engineering, Product |
| Ethics escalation | AI Ethics Reviewer | Ethics Committee Chair | Head of AI | Committee |
| Update test suite from learning | AI Specialist | Head of AI | — | Engineering |

## 11. Practical Use Cases

### Use Case 1 — OpenAI 90-minute regional outage
At 14:00 KSA, monitoring alerts on > 5% error rate against OpenAI. AI on-call confirms outage via status page within 5 minutes. The status page is updated; in-product banner appears on chatbot pages within 15 minutes; chatbot routes to the static FAQ + human-chat path; service advisor surfaces the manual template. By 14:25 all affected features are in fallback mode. OpenAI restores at 15:30; features come back online progressively, with quality checks. Post-mortem completed within 48 hours; primary action is acceleration of the Claude secondary-provider integration (Document 09).

### Use Case 2 — Fraud-detection low-confidence batch
A new transaction pattern emerges (a new financing method). The fraud-detection model returns medium-confidence predictions (0.62-0.78) on a cluster of these transactions. The threshold means medium confidence triggers manager-notification but not auto-flag. Managers review 30 such transactions; 22 are legitimate, 8 are fraud. The labels feed the next monthly retraining; pattern accuracy goes from 71% to 92% within the next cycle.

### Use Case 3 — Damage-assessment photo quality fallback
A customer uploads 6 photos of vehicle damage; 3 are blurry. The damage assessment model marks the 3 photos UNUSABLE; the assessment includes only findings from the 3 usable photos with a note that 3 photos require re-upload. The customer is prompted to re-photo; receives clear guidance ("place the vehicle in good light, distance 1-2 metres, focus on the damaged area"). New photos uploaded; full assessment completes.

### Use Case 4 — Manual override feeding model improvement
The service-advisor model recommends a P1 brake fluid change for a vehicle. The senior service advisor reviewing the recommendation notes that the customer's last service (12 days ago) included brake fluid; downgrades to P3. The override is logged with the reason "recent service performed manually." The pattern aggregates over 30 similar overrides across multiple garages; the next prompt iteration adds "check recent service history before recommending fluid changes" guidance; recommendation quality improves.

### Use Case 5 — Cost-runaway protection trips
A customer's portal integration enters a retry loop and submits chatbot calls at 800/minute. The Tier 3 anomaly alert (Document 03) fires within 4 minutes. Automatic throttle reduces the customer's chatbot rate-limit to 30/minute. Customer Success contacts the customer within an hour; the integration bug is identified; the rate-limit is removed after the bug is patched. Total avoided spend: ~$5.2K.

## 12. Related Topics

- Document 01 (Model Retraining Strategy) — rollback procedure that this document's incident response invokes.
- Document 02 (Prompt Engineering Production) — prompt-injection defence is one fallback path here.
- Document 03 (LLM Cost Management) — cost-runaway protection mechanics.
- Document 04 (Bias Detection & Fairness) — ethics escalation paths for incidents.
- Document 05 (Ethics Committee Charter) — Committee response to ethics-implicating incidents.
- Theme 3 (DevOps & Engineering) — broader engineering incident response.
- Theme 12 (DR/BCP Tabletop) — exercise scenarios for AI outages.

## 13. Sources

- `07_ai_and_automation.md` — operational risks and mitigations section.
- `product_features/ai_automation_and_workflows.md` — escalation paths per feature.
- Google SRE Book — incident response and post-mortem culture (public reference).
- OpenAI status page (`status.openai.com`).
- Anthropic Responsible Scaling Policy (deployment-fallback patterns).

## 14. Audiences

- AI on-call engineers — primary operational owners.
- SRE team — for AI-specific extension of general incident response.
- AI/ML Specialists — for threshold calibration and fallback design.
- Head of AI / Head of Engineering — for governance.
- Customer Success — for communication and customer-facing impact.
- Product managers — for designing AI features with fallbacks from day one.
- Ethics Committee — for incident-driven oversight.
- Customers — for status-page transparency and post-incident communication.
