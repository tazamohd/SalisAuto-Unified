# AI Product Management Discipline

## Executive Summary

AI product management is not classical product management with a model attached. It is a distinct craft, with its own backlog shape, its own roadmap rhythm, its own definition of done. SalisAuto and SLIS-GMS now ship AI on eight customer-visible and staff-visible surfaces; the discipline that decides what to ship next, what to deprecate, what to leave in research, what to promote from prototype to production, must be deliberate. This document specifies the AI PM operating model: how AI features enter the backlog, how they are sized, how they are prioritised against non-AI work, how eval-driven roadmapping replaces story-point velocity, how a PM reads a confusion matrix as fluently as a funnel, and how the AI portfolio is governed end-to-end.

## Table of Contents

1. Why AI PM Is a Distinct Craft
2. Backlog Shape and Item Types
3. Eval-Driven Roadmapping
4. Prioritisation Frameworks for AI Features
5. The AI PM Operating Cadence
6. Skills, Hiring, and Career Path
7. Governance and Portfolio Management
8. Practical Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. Why AI PM Is a Distinct Craft

A classical product manager owns the what and the why, leaves the how to engineering, and measures success in funnel and retention metrics. An AI PM does all of that and three additional things that classical PM does not require.

First, an AI PM owns the **eval set** for every feature they ship. The eval set is the artefact that defines what "the feature works" means. It is curated, versioned, expanded as edge cases surface, and treated as a first-class deliverable alongside the design and the spec. A feature without an eval set cannot be approved for production at SalisAuto; the PM is the owner of that artefact, not the ML engineer.

Second, an AI PM owns the **acceptable error mode**. Every AI feature fails sometimes. The PM decides what kind of failure is acceptable and what is not. For the Service Advisor agent, a false positive on a TSB match (the agent suggests a TSB that does not apply) is more tolerable than a false negative (the agent misses a TSB that does apply, and the vehicle goes back to the customer with an unaddressed safety bulletin). The PM specifies that asymmetry; the model is tuned to it.

Third, an AI PM owns the **deprecation and rollback plan**. Models drift, eval scores degrade, and a feature that worked at launch can quietly become a liability six months later. The PM defines the thresholds at which a feature is paused, retrained, or retired, and the operational cost of carrying it through that lifecycle.

These three responsibilities — eval set, error-mode specification, lifecycle ownership — are what make AI PM a discipline rather than a label on a classical PM doing AI work.

## 2. Backlog Shape and Item Types

The SalisAuto AI backlog has five item types. Each has its own template, its own definition of done, and its own promotion path.

| Item Type | Definition of Done | Owner | Promotion Path |
|---|---|---|---|
| Research spike | Documented experiment with go/no-go recommendation | ML researcher | Decision: kill, prototype, or production-track |
| Prototype | Working demo against eval set v0 | ML eng + AI PM | Eval-passing → MVP |
| MVP | Production code, eval set v1, monitoring live | AI PM | A/B with control → GA |
| GA feature | Shipped to 100% traffic, SLOs met | AI PM | Lifecycle ownership |
| Lifecycle action | Retrain / pause / retire / migrate | AI PM | Documented in changelog |

The five types prevent the most common AI PM mistake: treating a research spike like an MVP, or treating an MVP like a GA feature. A research spike has no SLO. An MVP must pass eval set v1 but can ship to 5% of traffic. A GA feature must meet the customer-facing SLOs documented in the monitoring spec.

### 2.1 The AI Feature Spec Template

The standard AI feature spec at SalisAuto has seven mandatory sections.

```
1. Problem and user
2. Proposed AI capability
3. Eval set (link, version, size, curation method)
4. Acceptable error modes (asymmetry, thresholds)
5. Human-in-the-loop design (handoff triggers, agent UX)
6. Monitoring and SLOs (link to dashboard)
7. Lifecycle plan (retraining cadence, deprecation criteria)
```

Sections 3, 4, 6, 7 are the AI-specific additions. Without them the spec is treated as incomplete and is not scheduled for engineering work.

### 2.2 Backlog Hygiene Rituals

The AI PM runs three rituals every two weeks. A **stale-prototype review** kills prototypes that have been sitting for more than 60 days without a promotion decision; in practice 40% of prototypes never make MVP and admitting it early frees the team. An **eval-set audit** confirms every active feature has a current eval set; features whose eval sets have not been touched in 90 days get a refresh task in the next sprint. A **lifecycle scan** reviews production models for drift signals from the monitoring stack and queues any that have crossed amber thresholds.

## 3. Eval-Driven Roadmapping

The single largest difference between classical and AI roadmapping is that AI roadmaps are scored against an evaluation harness, not against story points. The unit of progress is "eval score on the production set went from X to Y," not "we shipped feature Z."

### 3.1 The Eval-Score Ledger

Every AI feature has a ledger of eval scores tracked over time. The PM publishes the ledger to the leadership weekly. A roadmap commitment is expressed as "the Service Advisor agent will hit 87% answer-accuracy on the eval-v2 set by end of Q3, up from 82% today." That sentence is the AI-PM equivalent of "we will ship Feature X by end of Q3."

```
Feature              eval set    Q1     Q2     Q3 target   Q3 actual
-------              --------    --     --     ---------   ---------
Service Advisor      v2          82%    84%    87%         86%  (amber)
Inventory Agent      v1          78%    81%    85%         85%  (green)
Staff Assistant      v3          71%    74%    80%         77%  (amber)
Customer Chatbot     v2          88%    89%    91%         92%  (green)
```

The colour coding is enforced. Amber items get an explicit recovery plan: more training data, a model upgrade, a prompt revision, or an explicit lowering of the target with leadership sign-off. There is no quiet target-shifting; AI PM credibility depends on the ledger being honest.

### 3.2 Eval Sets as Strategic Assets

The eval set is the single most underweighted asset in most AI organisations. At SalisAuto the eval set for the Service Advisor agent is treated as comparable in value to the production model itself: it took six months to curate, it is versioned in git, it is reviewed for representativeness quarterly, and access is gated. A competitor with the same model architecture and the same training data but without the eval set cannot ship the feature with confidence.

The AI PM owns eval-set curation as a multi-quarter programme, not a sprint task. New scenarios are added from production traffic monthly; failure modes that surface in customer complaints are added as regression cases; the set is rebalanced as the product evolves.

## 4. Prioritisation Frameworks for AI Features

Classical prioritisation frameworks (RICE, MoSCoW, Kano) work for AI features but need two AI-specific adjustments.

### 4.1 The Eval-Lift-Per-Sprint Heuristic

For features whose value is captured by an eval score, the prioritisation question reduces to: how much eval lift do I get per engineering sprint? A two-sprint prompt-engineering tweak that raises Service Advisor answer accuracy from 82% to 84% beats a six-sprint architectural change that raises it from 82% to 86%, because the slope is steeper. The PM keeps a backlog ordered by this slope, and reorders as new spike results come in.

### 4.2 The Risk-Adjusted Score

Some AI features are eval-positive but risk-negative; the model gets better at answering, but in a way that increases the chance of a high-cost failure. A model that confidently produces wrong pricing answers is worse than a model that occasionally refuses to answer pricing questions, even if the average accuracy is higher. The PM applies a risk-adjustment to the eval-lift score using the asymmetry from section 2: features that improve the symmetric metric but worsen the high-cost-failure rate are deprioritised.

| Feature candidate | Eval lift | Risk score | Sprints | Adjusted score |
|---|---|---|---|---|
| Service Advisor prompt v3 | +2.1% | low | 2 | 1.0 |
| Service Advisor model swap | +3.4% | medium | 6 | 0.5 |
| Inventory Agent guardrail | +0.8% | very low | 1 | 0.8 |
| Chatbot tone retrain | +1.2% | low | 3 | 0.4 |
| Hallucination filter v2 | -0.2% | strongly negative | 4 | 1.6 |

The hallucination filter has negative eval lift on the standard accuracy metric but strongly reduces the high-cost-failure rate; its adjusted score reflects that. This is the kind of judgement that classical RICE does not capture and AI PMs must build.

## 5. The AI PM Operating Cadence

### 5.1 The Weekly Loop

Every Monday the AI PM publishes an eval-score delta report covering the previous week: which features moved, in which direction, and why. The report is short — half a page — and is consumed by the leadership team. It is the closest thing AI PM has to a sprint review.

Every Wednesday the AI PM runs the prototype-promotion meeting. Each prototype owner presents the eval results from the last week; the PM, the ML lead, and the on-call engineer decide whether the prototype advances to MVP, stays in spike, or is killed.

Every Friday the AI PM publishes the customer-facing changelog for shipped AI improvements. The customer-facing language is plain and specific: "The chatbot now correctly identifies the Toyota Hilux model code from natural-language descriptions 7% more often than last week." This builds trust both internally and externally.

### 5.2 The Quarterly Rhythm

```
Quarter rhythm at SalisAuto AI PM
---------------------------------
Week 1-2:  Quarterly OKR set, eval targets published
Week 3-4:  Eval-set refresh; new edge cases ingested
Week 5-8:  Feature development and A/B tests
Week 9-10: Lifecycle reviews; deprecation candidates surfaced
Week 11-12: Retrospective, eval ledger published to board
```

The quarterly board pack includes the eval ledger, the lifecycle changes (what was retired, what was promoted), the cost-per-call trend (linking to the AI pricing strategy document), and the next-quarter eval-lift commitments.

## 6. Skills, Hiring, and Career Path

The AI PM role does not yet have an established hiring pipeline in KSA. SalisAuto sources from three pools.

The first pool is classical PMs with strong quantitative backgrounds who are willing to retrain. They bring the customer-focus and prioritisation craft; they need a 12-week internal onboarding into evaluation methodology, prompt engineering basics, and the AI-specific spec template.

The second pool is ML engineers who want a product-facing role. They bring the technical fluency for eval-set design and model-trade-off reasoning; they need coaching on customer interviews, written communication, and prioritisation under ambiguity.

The third pool is industry hires from the autocare and parts world who understand the domain deeply. They bring the strategic context that prevents the AI organisation from optimising the wrong thing; they need a six-month residency next to an experienced AI PM.

The career path runs from AI PM → Senior AI PM → AI Group PM → Head of AI Product. The eval-score ledger and the lifecycle-decision record are the artefacts that promotion committees review.

## 7. Governance and Portfolio Management

The AI PM portfolio at SalisAuto is governed by a quarterly Portfolio Review chaired by the CTO. The review answers three questions.

First, **does the portfolio match the strategy?** The Service Advisor and Staff Assistant agents are strategic priorities; if engineering capacity has drifted to fashionable prototypes, that is corrected.

Second, **is the portfolio in healthy lifecycle distribution?** A portfolio dominated by GA features and no MVPs is starving; a portfolio dominated by prototypes and no GA is not yet earning. The target distribution at SalisAuto is 20% spike, 30% prototype, 30% MVP, 20% GA. Significant deviations trigger discussion.

Third, **is the portfolio risk-balanced?** A portfolio where every feature is in a single risk category — for instance, every feature is customer-facing — concentrates regulatory and reputational risk. The portfolio review tracks the risk distribution and recommends rebalancing if a single category dominates.

```
Portfolio snapshot Q2 2026
--------------------------
Spike       Prototype    MVP          GA
-----       ---------    ---          --
3 items     4 items      5 items      4 items
60% staff   50% customer 40% customer 75% staff
40% custr   50% staff    60% staff    25% customer
```

The Portfolio Review feeds into the Quarterly Board Pack and ultimately into the AI budget for the following year.

## 8. Practical Use Cases

### 8.1 Use Case: Killing a Prototype After Eight Weeks

The team prototyped a voice-based parts-quote feature for the customer chatbot. After eight weeks the eval set showed 61% accuracy on Saudi-dialect inputs versus a 80% bar required for MVP promotion. The PM presented the eval-lift-per-sprint trajectory: each of the last four weeks added 0.4% accuracy on average; reaching 80% at that slope would take 47 more weeks. The portfolio review killed the feature and redirected the engineering capacity to upgrading the text-chat NLU. The decision was painful but the eval data made it inarguable, and the team avoided sinking a year into a feature that would never hit production quality.

### 8.2 Use Case: Promoting Service Advisor v3 to GA

Service Advisor v3 had been in MVP for six weeks, running at 10% traffic. The eval ledger showed 86% accuracy on eval-v2, up from the 82% v2 baseline. The A/B test in production confirmed a 4.3% lift in first-call-resolution. The error-mode audit confirmed that the asymmetry on high-cost failures (missed TSBs, wrong torque specs) had improved, not worsened. The lifecycle plan documented quarterly retraining and the deprecation criteria for v4. The promotion to GA was approved with a 25%/50%/100% ramp over two weeks.

### 8.3 Use Case: Refreshing the Eval Set After a Customer Complaint Wave

A Riyadh dealer surfaced five customer complaints in one week about the chatbot mishandling questions about EV battery warranties. The PM convened a one-day eval refresh sprint: the five complaints became regression cases, ten more synthetic but representative scenarios were generated, and the eval set v2 was promoted to v2.1. The Service Advisor agent's accuracy on the new scenarios was measured at 47%; the PM raised an urgent feature request to add EV-warranty grounding documents to the RAG corpus. Within four weeks the agent's accuracy on the new scenarios reached 84% and the regression cases stayed in the eval set permanently.

## 9. Related Topics

- Evaluation Harness Design (Document 05) — the artefact AI PMs own
- Model Monitoring and Observability (Document 06) — how lifecycle decisions are surfaced
- Hallucination Detection (Document 07) — the high-cost-failure category
- AI Pricing Strategy (Document 04) — the cost dimension of portfolio review
- AI Talent Pipeline (Document 15) — sourcing the people who do this work

## 10. Sources

- Marty Cagan, "Inspired" and "Transformed" — classical PM craft baseline
- Andriy Burkov, "The Hundred-Page Machine Learning Book" — evaluation foundations
- Internal SalisAuto AI PM playbook v3, December 2025
- LinkedIn job-architecture survey of AI PM roles at MENA enterprises, Q1 2026
- "Designing Machine Learning Systems," Chip Huyen — eval-driven development

## 11. Audiences

- SalisAuto AI Product Managers — the day-job operating manual
- ML Engineering Lead — interface and expectations
- Group CTO — portfolio-governance reference
- Head of HR — career-path and hiring inputs
- Board AI committee — quarterly-review framework
