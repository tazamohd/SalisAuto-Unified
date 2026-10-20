# AI Disclosure to Customers

## Executive Summary

Customers interacting with SalisAuto encounter AI in seven distinct places: the chatbot, the voice IVR, the automated damage assessor, the sentiment-driven follow-up, the recommendation feed, the email reply assist, and the inside-workshop diagnostic. Some of these are visibly AI; some are invisible. The question of when, where, and how to tell customers they are interacting with AI is no longer a marketing choice — under the EU AI Act (applicable when serving EU customers), under emerging KSA AI governance principles, and under PDPL Article 5's transparency obligation, certain disclosures are legally required and certain framing decisions are reputationally critical. This document defines the SalisAuto AI disclosure policy: what is disclosed, when, where in the journey, in what language, and how disclosure scales with the stakes of the interaction.

## Table of Contents

1. Disclosure Principles
2. Disclosure Triggers and Tiers
3. Per-Feature Disclosure Pattern
4. Surface, Language, and Tone
5. Regulatory Alignment (PDPL, KSA AI principles, EU AI Act)
6. Operational Ownership and Update Cadence
7. Customer Choice and Opt-Out
8. Practical Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. Disclosure Principles

Five principles anchor every disclosure decision:

**1. Honest by default.** If a reasonable customer would assume they were speaking to a human and are not, they are told. The bar is the reasonable customer's expectation, not a technical edge-case.

**2. Proportionate to stakes.** A low-stakes AI suggestion ("you might also like a wiper refill") gets a light disclosure. A high-stakes AI decision (fraud decline, diagnostic recommendation) gets explicit disclosure plus a path to a human.

**3. Useful, not legalistic.** Disclosure that no one reads is performative. Disclosure is written for comprehension — short, plain, in the language of the interaction.

**4. Reversible.** Every customer can opt out of AI-driven interactions and be routed to a human at reasonable speed (within minutes for synchronous, within one business day for asynchronous).

**5. Consistent across surfaces.** A customer who heard "you're speaking with our AI assistant" on the phone hears congruent language in the app and email. Inconsistency erodes trust.

## 2. Disclosure Triggers and Tiers

A three-tier system aligns disclosure to stakes:

| Tier | When it applies | Disclosure intensity | Examples |
|---|---|---|---|
| Tier A (high) | AI makes a decision that materially affects the customer (decline, accept, diagnose, schedule) | Explicit pre-interaction notice + decision rationale + human escalation path | Fraud decline, diagnostic recommendation, automated assessor outputs |
| Tier B (medium) | AI mediates a conversation that the customer might mistake for human | "You are chatting with our AI assistant" at the start, with "talk to a person" option always visible | Chatbot, voice IVR, email reply assist |
| Tier C (low) | AI personalises or suggests, without acting | Footer or info icon disclosing "recommendations are AI-generated" | Recommendation feed, sentiment-driven follow-up timing |

The tier is assigned at feature-design time and reviewed by the AI steering committee. Tier changes follow eval evidence: if a Tier B feature begins influencing decisions materially, it is reclassified to Tier A.

## 3. Per-Feature Disclosure Pattern

| Feature | Tier | Disclosure surface | Language sample (En) | Arabic equivalent provided |
|---|---|---|---|---|
| Chatbot (WhatsApp, web) | B | First message of each session | "Hi, I'm Salim, the SalisAuto AI assistant. I can help with booking, status, and pricing. Type 'agent' anytime to talk to a person." | Yes |
| Voice IVR | B | Welcome prompt | "Welcome to SalisAuto. You're speaking with our voice assistant. Say 'agent' anytime to be transferred." | Yes |
| Damage assessor (in-app) | A | On photo submission and on result | "Our AI assessor will provide an initial estimate. A workshop technician will confirm before any work starts. You can request a human review at any time." | Yes |
| Fraud decline | A | Decline notification | "Your transaction was flagged by our automated system. You can request a manual review by replying to this message or calling [number]." | Yes |
| Predictive maintenance alert | A | Alert delivery | "Based on patterns in your vehicle history, our system suggests a check on [component]. This is a recommendation, not a diagnosis. Please consult with your workshop." | Yes |
| Recommendation feed | C | Footer / info icon | "Recommendations generated using your service history. Tap (i) to learn more." | Yes |
| Sentiment-driven follow-up | C | First-touch email footer | "We use AI to identify customers who may need extra attention. We've reached out personally as a result." | Yes |

The damage assessor is the most carefully worded because it sits adjacent to a customer's expectation of professional judgement. The framing — "initial estimate ... workshop technician will confirm" — anchors the role of AI as advisory, not authoritative.

## 4. Surface, Language, and Tone

Disclosure language follows four rules:

**1. First-person agent voice for conversational AI.** The chatbot says "I" — it is a named persona (Salim) representing SalisAuto. The voice IVR says "you're speaking with our voice assistant." Neither pretends to be human; both speak in natural language, not legal language.

**2. Bilingual by default.** Every disclosure exists in Arabic and English. The Arabic copy is reviewed by a native speaker for tone, not just translation. Arabic copy avoids overly formal Fusha when the surface is conversational; it uses Khaleeji-friendly register when appropriate.

**3. Embedded, not popped up.** Disclosures appear in the natural flow of the interaction. A modal dialog that the customer dismisses to proceed is not disclosure — it is friction that customers learn to ignore.

**4. Short, then linked.** The disclosure surface itself is short. A "Learn more" link points to a dedicated /ai-transparency page that explains the AI use, the model providers, the data flow, and the customer's rights in plain language.

The /ai-transparency page is owned jointly by Marketing and Legal and is the canonical reference cited in customer support responses, regulator correspondence, and audit conversations.

## 5. Regulatory Alignment

### 5.1 PDPL (KSA)

PDPL Article 5 establishes transparency as a foundational principle. Article 10 requires the controller to inform the data subject of the purposes and means of processing. Where AI is the means, the disclosure obligation extends to AI. The /ai-transparency page is the operational instrument. The DPO maintains a mapping between PDPL articles and disclosure surfaces; the mapping is reviewed annually.

### 5.2 SDAIA AI Ethics Principles (KSA)

The SDAIA principles include transparency, accountability, and human oversight. The tier-A explicit human-escalation path operationalises human oversight. The customer's ability to obtain a decision rationale operationalises accountability. The disclosure language operationalises transparency.

### 5.3 EU AI Act (extraterritorial reach)

Where SalisAuto serves EU residents — currently a small but growing segment — the EU AI Act applies. Article 50 of the Act requires that natural persons be informed they are interacting with an AI system unless this is obvious. The Tier B disclosures meet this. For tier A decisions that fall in high-risk categories, Article 86 (right to explanation) requires that customers can obtain a meaningful explanation of the decision. The decision-rationale capability is implemented for tier A features.

### 5.4 Sectoral overlays

Where AI is used in any process that touches insurance claims, the disclosures align with SAMA expectations for fair-treatment and explanation. Where AI is used in workshop diagnostics, the disclosure clarifies the advisory role to preserve the technician's professional accountability.

## 6. Operational Ownership and Update Cadence

```
+--------------------------------------------------+
|              AI DISCLOSURE OWNERSHIP             |
+--------------------------------------------------+
| Policy owner: DPO + Head of Product              |
| Surface implementation: Product squads (per      |
|                          feature)                |
| Copy authoring: Marketing (En + Ar)              |
| Legal review: Legal + DPO                        |
| Audit register: DPO                              |
| Change cadence: quarterly review;                |
|                  ad hoc on regulatory change     |
+--------------------------------------------------+
```

Every change to a disclosure surface goes through a lightweight review: product proposes, Marketing drafts, Legal/DPO approve, engineering ships. The change is logged with timestamp and effective version of the model behind the feature; this log is the audit trail for "what did the customer see on date X."

A quarterly audit samples 30 random customer interactions across surfaces and confirms the disclosure appeared as designed. Findings feed the AI steering committee.

## 7. Customer Choice and Opt-Out

Every AI interaction has a documented opt-out path. The opt-out is real, not theatrical:

| Surface | Opt-out path | SLA |
|---|---|---|
| Chatbot | "Talk to agent" command transfers to human queue | < 3 min during business hours; first-response 1 hr outside |
| Voice IVR | "Agent" or "0" at any time routes to operator | Immediate |
| Damage assessor | "Request human review" button on result | Reviewed within 4 business hours |
| Fraud decline | Reply or call triggers human review | Same business day |
| Predictive maintenance | "Don't show these alerts" preference in profile | Honoured next cycle |
| Recommendation feed | "Show me everything" preference in profile | Immediate |
| Sentiment-driven follow-up | "Don't analyse my messages" preference (whole-account) | Honoured within 24 h |

The whole-account "no AI processing" preference is offered for customers who request it. It degrades the experience (slower replies, no personalised recommendations) and that trade-off is disclosed.

## 8. Practical Use Cases

### Use Case 1: Customer asks why a transaction was declined
A customer calls support after a transaction is declined by the fraud model. The agent sees the case in the CRM with the model's risk indicators (high signal: device new to account, amount anomalous). The agent uses the scripted explanation: "Our automated checks flagged a few patterns that don't match your normal use. I'll review with you now and clear it if everything checks out." The disclosure is matter-of-fact, the human review is real, and the resolution is fast. The case is logged; if the model declines were anomalously concentrated, the slice monitor (file 21) catches it.

### Use Case 2: EU resident requests AI explanation
An EU-resident customer requests a written explanation of how the recommendation feed selected services for them. The DPO handles the request under the right-to-explanation. The response describes the inputs (service history, vehicle type, season), the model class (collaborative filtering plus content-based), and the customer's right to opt out. The /ai-transparency page is referenced and the case is logged in the DPO register.

### Use Case 3: Chatbot disclosure A/B test
Marketing proposes shortening the chatbot opening line for conversion. The new copy drops the "AI assistant" label in favour of "Salim from SalisAuto." Legal and the DPO reject the variant because it removes the AI disclosure required by Tier B. A compromise is reached: "Hi, I'm Salim — your SalisAuto AI assistant" — which preserves disclosure while being warmer. The A/B test runs the compliant version and shows a small lift in completed bookings, demonstrating that disclosure and conversion are not in tension when copy is well-written.

## 9. Related Topics

- **theme_04 / 21_ai_incident_response_playbook.md** — Customer communication during incidents inherits this policy's tone.
- **theme_04 / 22_ai_vendor_due_diligence.md** — Vendor disclosures the /ai-transparency page references.
- **theme_01** — PDPL articles that ground the obligation.
- **theme_05** — Customer lifecycle touch-points where disclosure is rendered.
- **theme_06 / 03_website_brand_standards.md** — Brand standards that the /ai-transparency page must follow.

## 10. Sources

- PDPL Articles 5, 10, 14 — transparency and purpose limitation.
- SDAIA AI Ethics Principles — transparency, accountability, human oversight.
- EU AI Act Articles 50 and 86 — disclosure and explanation obligations for AI systems serving EU residents.
- NIST AI RMF Map function 2.1 — context characterisation including disclosure obligations.
- Consumer protection sentiment research (KSA panel data) on AI transparency, 2024-2026.

## 11. Audiences

- Product teams designing AI-enabled features.
- Marketing copywriters and content reviewers.
- Legal and DPO.
- Customer support frontline and supervisors.
- AI steering committee at policy review.
- Internal audit reviewing PDPL conformance.
