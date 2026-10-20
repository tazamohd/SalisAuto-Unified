# AI-Human Handoff UX

## Executive Summary

The handoff between AI and human is where most AI-powered products either earn their reputation or lose it. SalisAuto operates AI on three customer-visible surfaces — chatbot, voice service advisor, scheduling assistant — and three staff-visible surfaces — Staff Assistant, Inventory Ordering agent, Service Advisor agent. Each surface fails sometimes; the question is whether the failure is graceful. This document is the design specification for handoff: when the AI escalates, what the customer sees, what the human agent sees on takeover, how the conversation history is presented, how the human picks up without losing context, and how the quality of handoffs is measured. The objective is twofold: zero "the bot dumped me to a queue with no context" experiences, and zero "the human takes over and asks the customer to repeat everything" experiences. Both happen by default and have to be designed out.

## Table of Contents

1. When AI Should Hand Off
2. The Customer-Visible Escalation
3. The Agent Takeover UI
4. Conversation-History Presentation
5. The Mechanics of a Clean Handoff
6. Quality Measurement
7. Voice-to-Human and Cross-Channel Handoff
8. Roles and Workflow
9. Practical Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. When AI Should Hand Off

Handoff is not a single decision; it is a set of triggers, each with its own UX implication.

**Confidence-driven handoff.** The hallucination stack (Document 07) produces a confidence score for every AI answer. Scores below 0.65 in the customer chatbot trigger a soft handoff: the bot's reply explicitly says "let me get a human to confirm" and a human is paged. Scores between 0.65 and 0.85 ship with a confirmation prompt: "did this answer your question, or would you like a human?"

**Policy-driven handoff.** Some categories are never handled end-to-end by AI. Pricing commitments above a tenant-configured threshold, warranty claims, accident reports, anything involving a personal injury complaint, and any legal correspondence are routed to humans before generation. The customer sees: "this requires a service advisor; one will message you within X minutes."

**Customer-driven handoff.** "Talk to a human." "I want to speak with someone." The bot recognises explicit requests in Arabic and English and hands off without resistance. There is no dark pattern that tries to keep the customer with the bot.

**Loop-driven handoff.** If the conversation has had three back-and-forth turns without convergence on a resolution, the bot offers escalation. Empirically, beyond three turns the probability of bot-resolved success drops sharply; offering help before the customer is frustrated saves the relationship.

**Sentiment-driven handoff.** A sentiment classifier scores each customer message. A sustained negative sentiment trend over two turns triggers an offer of escalation. The bot says something like "I sense this is frustrating; would you prefer to speak with a service advisor?" The classifier is tuned conservatively to avoid false escalation, but tuned at all because a frustrated customer who is dropped after one more bad reply is the worst possible churn signal.

### 1.1 Trigger Summary

```
Trigger                  Scope                    UX                       Page humans?
-------                  -----                    --                       ------------
confidence < 0.65        any AI reply             "let me get a human"     yes
policy-restricted topic  pricing, warranty, etc   "this needs an advisor"  yes
explicit request         "talk to a human"        immediate handoff        yes
turn-3 without resolve   any conversation         offer escalation         on confirm
sentiment trend negative two consecutive turns    offer escalation         on confirm
agent-loop limit         agentic flows            forced escalation        yes
```

## 2. The Customer-Visible Escalation

The customer-facing message at handoff is small but consequential. It sets the customer's expectation for what happens next, and it carries the tonal weight of the brand at a sensitive moment.

### 2.1 Principles

**Be explicit about the handoff.** Do not let the customer think they are still talking to the bot. "I'm connecting you to a service advisor now" is the standard line; never "let me check on that" with the human silently taking over.

**Set a time expectation.** "Typical wait: 90 seconds. Maximum: 4 minutes." The number reflects the queue SLA (Document 07). If the queue is over SLA, the message updates to reflect the actual wait, not the optimistic one.

**Preserve a recovery path.** "If the wait is longer than you want, I can take your number and have someone call you back within an hour." This option is always offered for waits above two minutes.

**Carry the context forward visibly.** "Here is what I have so far: [summary]. Your advisor will have this." This reassures the customer that they will not have to repeat themselves.

### 2.2 Standard Templates

The templates are Arabic-first (Gulf dialect register) with English versions where the tenant runs an English UI.

**Soft handoff (low confidence):**
> "أبغى أتأكد من جواب دقيق لك. أحوّلك لمستشار خدمة لتأكيد المعلومة. الانتظار عادة أقل من دقيقتين."

> "I want to make sure I give you the right answer — let me connect you with a service advisor to confirm. Typical wait under two minutes."

**Policy handoff (pricing, warranty, etc.):**
> "هذا الموضوع يحتاج مستشار خدمة معتمد. سأحوّلك الآن. الانتظار عادة أقل من ٣ دقائق."

**Explicit request handoff:**
> "بالتأكيد، أحوّلك مباشرة. ثانية واحدة."

### 2.3 What Not to Say

- "I'm sorry, I don't understand." (Apologising for the AI's own limit when the right move is just to escalate.)
- "Let me transfer you." (No timeframe, no context preservation.)
- "Please hold." (Implies a phone-call paradigm in a chat surface.)
- Anything that implies the human will see less than the AI saw.

## 3. The Agent Takeover UI

The human side of handoff is the half that is most often under-designed. SalisAuto's Agent Takeover UI is built explicitly for the moment a human inherits an in-progress AI conversation.

### 3.1 The Layout

```
+---------------------------------------------------------------+
|  Customer: Mohammed Al-Otaibi   VIN: 1HG... last service: 6mo  |
+---------------------------------------------------------------+
|  AI summary (auto):                                            |
|   - reported brake noise                                       |
|   - bot identified possible TSB match (TSB-T-SB-0089-21)       |
|   - bot proposed appointment Tue 09:00; awaiting confirmation  |
|   - confidence: 0.71 (offered handoff per policy)              |
+---------------------------------------------------------------+
|  Full conversation transcript ............................... |
|  [scrollable]                                                  |
|                                                                |
|  bot:  hello, how can I help?                                  |
|  cust: car is making a noise when I brake                      |
|  bot:  let me look into that... [tool: vehicle_history]        |
|  bot:  I see a TSB for your model that matches. ...            |
|  ...                                                           |
+---------------------------------------------------------------+
|  Suggested next moves (AI):                                    |
|   1. confirm TSB-T-SB-0089-21 fits the symptom                 |
|   2. confirm Tue 09:00 slot with the customer                  |
|   3. quote a price range once parts are confirmed              |
+---------------------------------------------------------------+
|  [type message to customer]              [send] [end session]  |
+---------------------------------------------------------------+
```

### 3.2 What the Agent Sees First

The advisor opens the takeover and the first thing visible is the **AI summary**: a three-to-five-line condensation of the conversation so far, the bot's working hypothesis, the bot's confidence, and the reason for handoff. The advisor should be able to take over within 20 seconds of opening the conversation.

### 3.3 The Suggested Next Moves Panel

Crucially, the takeover UI shows the bot's *recommended* next moves. This is not the bot trying to keep control — it is the bot handing the advisor a head start. The advisor can ignore the suggestions, but most of the time they shave 60-90 seconds per interaction.

### 3.4 Audit Trail in the UI

The full conversation transcript, including the bot's internal reasoning trace (collapsed by default, expandable), is visible. This lets the advisor see why the bot made a particular suggestion, not just what it said. In an agentic-flow handoff (the Service Advisor agent escalates), the full tool-call trace is visible too.

## 4. Conversation-History Presentation

How the prior conversation is *summarised* and *presented* is the difference between a graceful and an embarrassing takeover.

### 4.1 The Summary Is Generated, Not Concatenated

A separate LLM call produces the summary at the moment of handoff. The prompt instructs: "summarise this conversation in 3-5 short lines, focusing on the customer's actual request, what the bot has done so far, and what is still open." The summary is calibrated against the human-review queue: advisors rate the summary's usefulness on takeover, and summaries below a threshold are surfaced for prompt iteration.

### 4.2 The Summary Includes Customer-State Markers

If the sentiment classifier flagged frustration, the summary surfaces that: "customer expressed frustration in turn 4; tone has improved since." If the customer mentioned a deadline ("I need this fixed before Thursday"), the summary surfaces that. These cues help the advisor pick up with the right emotional register.

### 4.3 The Transcript Is Searchable

A search bar in the takeover UI lets the advisor query the transcript ("did the customer mention warranty?") without re-reading from scratch. For long conversations this is a meaningful time saver.

## 5. The Mechanics of a Clean Handoff

Beyond the UI, the mechanics matter. A handoff is a state transition with several moving parts.

**1. Notify the customer first.** The bot's last message announces the handoff and the expected wait. The handoff event is not silent.

**2. Page the human queue.** The escalation event hits the routing system, which selects an available advisor based on skill, tenant, and language. The advisor's queue UI lights up with the new item.

**3. Hold the conversation alive.** The customer does not see "session ended" or any other disruption. The chat surface stays open and the typing-indicator is replaced by a "your advisor [Name] is reviewing — joining shortly" message.

**4. Mute the bot.** The moment a human takes over, the bot stops generating replies in this conversation. No mixed authorship. The transition is clean.

**5. Pass the context bundle.** The advisor's takeover UI loads the summary, transcript, customer profile, vehicle history, prior interactions, and any tool results from the bot's session.

**6. Log the handoff event.** The event includes the trigger, the bot's confidence, the queue wait, the resolution time, and a satisfaction rating from both customer and advisor after the session closes. This data feeds Section 6.

## 6. Quality Measurement

Handoff quality is measured along four dimensions.

### 6.1 Wait Time

Queue wait from handoff event to advisor first message. Targets: median ≤ 90 s, p95 ≤ 4 min. Tracked per tenant and per channel. Breaches alert.

### 6.2 Context Preservation

Did the customer have to repeat themselves? Measured by an automated detector that looks for the customer restating earlier content within the first three advisor turns. Repeat rate target: < 8%.

### 6.3 Customer Satisfaction

A two-question post-conversation survey: "Did your advisor resolve your issue?" and "On a scale of 1-5, how was the handoff?" Target: handoff CSAT ≥ 4.3.

### 6.4 Advisor Satisfaction

A one-question advisor survey at session close: "Did the AI summary help you take over efficiently?" Target: ≥ 4.0. Aggregated weekly and used to tune the summary prompt.

### 6.5 The Handoff Quality Dashboard

A single dashboard tracks all four dimensions per tenant per week. The same dashboard surfaces the trigger mix (what fraction of handoffs came from confidence, policy, customer request, loop, sentiment). Trigger mix shifts often explain shifts in the other metrics — a sudden rise in sentiment-driven handoffs may reflect a UX issue upstream, not a handoff issue.

### 6.6 Metrics Summary

| Metric | Target | Frequency |
|---|---|---|
| Wait time median | ≤ 90 s | continuous |
| Wait time p95 | ≤ 4 min | continuous |
| Context-preservation repeat rate | < 8% | daily |
| Customer handoff CSAT | ≥ 4.3 | weekly |
| Advisor takeover ease | ≥ 4.0 | weekly |
| Handoff acceptance (customer accepts the offered handoff) | ≥ 75% | weekly |

## 7. Voice-to-Human and Cross-Channel Handoff

Handoff has additional complications in voice and across channels.

### 7.1 Voice-to-Human

When the voice Service Advisor needs to escalate, the IVR transitions to a human agent — but the human needs the same context bundle as a chat takeover. The voice flow generates a written summary of the call so far (transcript + AI's interpretation) and delivers it to the advisor's screen as the call patches through. The advisor sees the summary before they hear the customer.

### 7.2 Chat-to-Phone Handoff

Sometimes the right move is to convert a chat session to a phone callback. The bot offers: "would you prefer a 5-minute callback?" If accepted, the conversation closes with a confirmed callback time, the advisor's queue gets the callback item with the full chat context, and the customer gets an SMS confirmation.

### 7.3 Phone-to-Chat Handoff

After a phone call, if the resolution requires follow-up (a PDF quote, a part lookup), the advisor can send the customer a continuing chat session pre-populated with the call summary. The customer receives a link; the chat opens with "here is the summary of our call; the parts list you asked for is below."

### 7.4 Across-Tenant Boundary

Handoffs never cross tenant boundaries. A customer in tenant A is never routed to an advisor in tenant B. The routing system enforces this at the queue level.

## 8. Roles and Workflow

| Activity | R | A | C | I |
|---|---|---|---|---|
| Handoff trigger policy | Head of AI + Head of CS | CTO | Product, Legal | All |
| Customer-visible UX | Product + Design | Head of Product | CS, AI/ML | Eng |
| Takeover UI | Frontend Eng | Head of Eng | CS | Product |
| Summary prompt ownership | AI/ML Specialist | Head of AI | CS | — |
| Queue routing rules | Platform Eng | Head of Eng | CS | All |
| Quality dashboard | SRE + MLE | Head of AI | CS, Product | Exec |
| Advisor training | Head of CS | Head of CS | AI/ML | All |
| Cross-channel handoff | Product | Head of Product | Eng, CS | All |

## 9. Practical Use Cases

### Use Case 1 — Customer Asks "Talk to a Human" Immediately

A returning customer opens the chat, types "Connect me to Khalid." The bot recognises the explicit handoff request and the named advisor. It checks Khalid's availability; he is online. The bot replies "connecting you to Khalid now" and the handoff completes in 6 seconds. Khalid opens the chat, sees the customer's profile and last service, and greets the customer by name. No dark pattern; no friction. The customer's CSAT for this session is 5/5.

### Use Case 2 — Low-Confidence Answer Triggers a Soft Handoff

The chatbot is asked an obscure question about an out-of-warranty Hyundai's transmission service interval. The Staff Assistant retrieval surfaces partial evidence; the confidence score lands at 0.58. The bot replies "let me get a service advisor to confirm" and the handoff fires. The advisor opens the takeover UI; the AI summary explains the question and notes the partial-evidence concern. The advisor calls a colleague who serviced a similar vehicle last month, gets the precise interval, replies. Total elapsed time: 3 minutes. The conversation closes with the customer satisfied and the eval set gaining a new item: a previously-unanswered query now has a documented answer.

### Use Case 3 — Sentiment Decline Catches Frustration Early

A customer's first two messages are neutral; the third has frustration markers ("هذا ثاني مرة أكلمكم"). The sentiment classifier flags the decline. The bot offers escalation: "I want to make sure this gets resolved — would you prefer a service advisor right now?" The customer says yes. The handoff completes in 70 seconds. The advisor opens the conversation, sees the sentiment marker in the summary, leads with an apology and an explicit acknowledgement: "I see this is your second time reaching out. Let me make sure we close this today." The customer's session ends at 4/5 CSAT — not perfect, but recovered from a trajectory that would otherwise have ended in churn.

## 10. Related Topics

- Document 02 (RAG for Staff Assistant) — the retrieval that backs both the bot and the advisor's takeover view.
- Document 06 (Model Monitoring) — handoff metrics are first-class monitored.
- Document 07 (Hallucination Detection) — confidence scoring is the primary handoff trigger.
- Document 08 (Agentic AI) — agent escalation is a special case of handoff.
- Document 09 (Arabic LLM Benchmarking) — the summary model selection feeds the handoff UX.

## 11. Sources

- Intercom and Zendesk "AI handoff best practices" public materials.
- "Designing Human-AI Collaboration" — Nielsen Norman Group references.
- Internal: `handoff_trigger_policy.md`, `takeover_ui_spec.md`, `summary_prompt_v3.md`.

## 12. Audiences

- Product Managers and Designers — primary owners of the handoff UX.
- Customer Success — operational owners of the queue.
- AI/ML Specialists — summary prompt, confidence scoring.
- Frontend Engineers — takeover UI.
- Platform Engineers — routing and queue mechanics.
- Heads of CS and AI — joint policy ownership.
- Service Advisors — daily users of the takeover UI.
- Executives — quality dashboard consumers.
