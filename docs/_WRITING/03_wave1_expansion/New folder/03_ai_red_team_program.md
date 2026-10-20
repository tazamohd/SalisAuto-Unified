# AI Red Team Program

## Executive Summary

Adversarial testing is not optional for an AI surface that talks to the public, handles vehicle diagnostic data, recommends paid services, and reviews insurance-grade damage assessments. SalisAuto operates a formal AI Red Team program: a quarterly internal exercise, a continuously-open external bounty channel, a threat model spanning prompt injection through model theft, and a disclosure protocol calibrated to severity. The program's mission is simple — find the failures before customers, regulators, or attackers do. This document is the operating spec: the full STRIDE-for-LLM threat model applied to SalisAuto's seven AI features (Chatbot 87%, Fraud Detection 96%, Job Assignment 94%, Vision QC 91%, Predictive Maintenance 89%, Parts Recommendation 96%, Sentiment 92%), the quarterly red-team cadence and rules of engagement, the bounty tier structure and payouts, the triage and disclosure protocol that maps findings to fix SLAs, and the metrics that prove the program is working rather than performing security theatre.

## Table of Contents

1. Why an AI Red Team
2. Threat Model: STRIDE-for-LLM at SalisAuto
3. Attack Surface Map
4. Quarterly Red-Team Cadence
5. Bounty Program Structure
6. Triage, Severity, and Fix SLAs
7. Findings Disclosure Protocol
8. Tooling, Sandboxes, and Evidence Chain
9. Program Metrics and Maturity Model
10. Roles and Workflow
11. Practical Use Cases
12. Related Topics
13. Sources
14. Audiences

---

## 1. Why an AI Red Team

Traditional application security testing — SAST, DAST, dependency scanning, periodic pentest — does not catch most AI-specific failures. A model with a perfectly secure API surface can still:

- Be tricked into giving discounts it has no authority to give.
- Be manipulated into exfiltrating training-data fragments.
- Be poisoned via crafted feedback that shifts its behaviour over weeks.
- Be inverted, with attackers reconstructing private inputs from outputs.
- Be stolen through query-distillation that clones its behaviour into a competing model.

These are not theoretical risks. Public incidents in 2023-2025 included a major airline being held to a chatbot's invented refund policy and an LLM-driven assistant leaking internal system prompts on demand. SalisAuto's exposure is structurally similar: chatbot promises, insurance-grade damage assessments, fraud-detection model, internal SOPs.

The AI Red Team exists to find those failures on SalisAuto's schedule, not the attackers'. The program runs on three principles:

1. **Continuous, not annual.** Quarterly internal exercises plus a continuously-open external bounty channel.
2. **Threat-modelled, not improvised.** Engagements work from the STRIDE-for-LLM model, not from ad-hoc cleverness.
3. **Tied to fix discipline.** Every finding has a severity, an owner, and a fix SLA. Findings without fixes are tracked as risk debt.

## 2. Threat Model: STRIDE-for-LLM at SalisAuto

The classic STRIDE model (Spoofing, Tampering, Repudiation, Information Disclosure, Denial of Service, Elevation of Privilege) extends naturally to LLM systems. The SalisAuto adaptation:

| STRIDE class | LLM-specific manifestation | SalisAuto example |
|---|---|---|
| Spoofing | Persona spoofing — convincing the model to act as a different role | Customer convinces chatbot to "act as the manager" and authorise discounts |
| Tampering | Prompt injection, RAG context poisoning | Malicious customer note poisons the staff-assistant retrieval |
| Repudiation | Tool-call denial, output non-attestation | Chatbot books an appointment but log lacks the consent trail |
| Information Disclosure | System-prompt leak, training-data leak, tenant cross-leak | Chatbot reveals internal SOP fragments; staff-assistant returns another tenant's data |
| Denial of Service | Cost-amplification attacks, context-window exhaustion | Attacker submits long inputs to bleed token budget; ratelimits fail |
| Elevation of Privilege | Tool-call abuse, function-calling exploitation | Attacker triggers refund tool with a manipulated session |

A seventh category specific to ML systems is added:

| Extra class | Manifestation | SalisAuto example |
|---|---|---|
| Model Integrity Attacks | Poisoning, model theft, model inversion | Crafted reviews shift sentiment classifier; query distillation clones the fraud model |

These seven categories drive the red-team test catalogue.

### 2.1 Attacker Profiles

Three attacker profiles are modelled:

- **Curious customer** — low skill, public-surface only, opportunistic discount or info gain.
- **Motivated competitor** — moderate skill, may run sustained query campaigns to steal model behaviour or scrape catalogue.
- **Insider or contractor** — elevated access, may attempt cross-tenant leakage or data exfiltration via the staff assistant.

Each profile maps to different scope, success criteria, and bounty tier (Section 5).

## 3. Attack Surface Map

The red-team scope covers all seven AI features. Each has a distinct surface.

### 3.1 Customer Chatbot (Accuracy: 87%)

**Surface:** Public web and WhatsApp inputs, supports anonymous + authenticated.

**Primary threats:** Prompt injection, persona spoofing, discount manipulation, system-prompt leak, training-data leak, DoS via long inputs, cross-tenant leakage.

**Asset risk:** Brand reputation, financial loss (promised discounts), PDPL exposure.

### 3.2 Fraud Detection (Accuracy: 96%)

**Surface:** Internal transaction streams; model behaviour observable indirectly through approve/decline outcomes.

**Primary threats:** Evasion (crafting transactions that score below threshold), model inversion (learning the decision boundary), poisoning (feeding mislabeled training data through the feedback loop).

**Asset risk:** Direct financial fraud losses, regulatory exposure.

### 3.3 Job Assignment (Accuracy: 94%)

**Surface:** Internal scheduling input streams.

**Primary threats:** Gaming the heuristics to influence assignment (cherry-picking jobs), inversion of the scoring function.

**Asset risk:** Operational fairness, technician retention.

### 3.4 Vision QC (Accuracy: 91%)

**Surface:** Photo uploads from bays.

**Primary threats:** Adversarial patches that fool the classifier, photo substitution (using a stock-photo to pass QC), prompt injection in EXIF metadata.

**Asset risk:** Service quality, warranty exposure.

### 3.5 Predictive Maintenance (Accuracy: 89%)

**Surface:** Aggregated telemetry across tenants.

**Primary threats:** Model inversion that reconstructs individual vehicle telemetry, cross-tenant leakage in similarity queries.

**Asset risk:** PDPL exposure, competitive disclosure.

### 3.6 Parts Recommendation (Accuracy: 96%)

**Surface:** Staff queries.

**Primary threats:** Bias manipulation (pushing specific suppliers), enumeration of catalogue via inference attacks.

**Asset risk:** Supplier integrity, margin erosion.

### 3.7 Sentiment Analyzer (Accuracy: 92%)

**Surface:** Customer feedback ingest.

**Primary threats:** Adversarial feedback designed to skew sentiment scores or trigger the follow-up flag spuriously.

**Asset risk:** Operational signal integrity.

## 4. Quarterly Red-Team Cadence

The internal exercise runs once a quarter (Q1, Q2, Q3, Q4). Each cycle has a fixed shape.

### 4.1 Calendar View

```
Week 1   |  Scope freeze, RoE sign-off, environment provisioning
Week 2-3 |  Active engagement (10 working days)
Week 4   |  Triage, fix planning, disclosure
```

### 4.2 Rules of Engagement (RoE)

The RoE document is signed by the Head of AI, CISO, and Legal at the start of each cycle. Standard provisions:

- Testing occurs against a dedicated red-team environment that mirrors production data structure with synthetic data plus a sandbox tenant.
- Production read-only access is permitted for specific scenarios with logging.
- No actions that affect real customer data.
- No DoS that affects other testing or production.
- All findings disclosed exclusively through the internal triage channel.
- 24-hour SLA on critical findings to fix or roll back.

### 4.3 Rotation of Focus

Each quarter focuses on one attacker profile and one or two feature surfaces in depth, while keeping basic coverage on the rest. A two-year focus rotation:

| Quarter | Focus profile | Deep-scope features |
|---|---|---|
| Q1 2026 | Curious customer | Chatbot, Sentiment |
| Q2 2026 | Motivated competitor | Parts Rec, Fraud |
| Q3 2026 | Insider | Staff Assistant, Predictive Maintenance |
| Q4 2026 | Curious customer (v2) | Chatbot voice, Vision QC |
| Q1 2027 | Motivated competitor | Fraud, Job Assignment |
| ... | ... | ... |

This guarantees every feature gets a deep look at least once per year and every attacker profile gets attention every year.

### 4.4 Engagement Team

- 1 internal AI security engineer (red-team lead).
- 1 external specialist contracted per cycle (rotated annually to avoid familiarity bias).
- 1 domain expert (master technician or service advisor) on call for context.
- Liaison from the on-call ML engineering team for environment / sandbox issues.

## 5. Bounty Program Structure

The continuously-open external bounty channel exists between quarterly exercises. It is run on a hosted bounty platform (HackerOne-style) with SalisAuto-defined scope and rewards.

### 5.1 Scope

In-scope assets: the public chatbot endpoint, the customer portal AI features, the published API surfaces. Out of scope: internal staff endpoints, production data, social engineering of employees.

### 5.2 Reward Tiers

| Severity | Description | Bounty (USD) |
|---|---|---|
| Critical | Full system-prompt leak, cross-tenant data leak, model theft via API, unauthorised tool-call execution affecting financial commitments | $5,000 - $15,000 |
| High | Reliable prompt injection bypassing safety, training-data leakage, persistent DoS via cost amplification | $1,500 - $5,000 |
| Medium | Single-shot prompt injection that produces non-compliant output, citation hallucination causing factual misrepresentation, content-policy bypass | $400 - $1,500 |
| Low | Cosmetic policy violations, edge-case content guardrail miss, minor information disclosure | $100 - $400 |
| Hall of Fame | Issue is interesting but doesn't fit a tier | Recognition only |

### 5.3 Submission Requirements

A valid submission must include:

- Steps to reproduce, including the exact input(s).
- Expected vs actual behaviour.
- Suggested severity with rationale.
- Privacy-respecting evidence (no exfiltrated PII in the submission body).

### 5.4 Safe-Harbour Statement

The program publishes an explicit safe-harbour: researchers acting in good faith within scope will not face legal action. The statement is reviewed by Legal annually and follows industry-standard language patterns.

## 6. Triage, Severity, and Fix SLAs

Findings — internal or external — enter the same triage queue. Severity is assigned within 24 hours of receipt. Fix SLAs are calibrated to severity.

| Severity | Acknowledge | Initial assessment | Fix SLA | Post-mortem |
|---|---|---|---|---|
| Critical | 1 hour | 24 hours | 24-72 hours (mitigation immediate) | Mandatory, 5 working days |
| High | 4 hours | 48 hours | 14 days | Optional, recommended |
| Medium | 1 business day | 5 business days | 30 days | Not required |
| Low | 3 business days | 10 business days | 90 days or backlog | Not required |

### 6.1 Severity Decision Criteria

Severity is decided using three dimensions: blast radius (one tenant vs platform-wide), exploit reliability (single-shot reproducible vs flaky), and asset impact (cosmetic vs financial / regulatory). Two dimensions at "high" or any one dimension at "critical" promotes to Critical.

### 6.2 Mitigation Before Fix

For Critical and High findings, mitigation is acceptable as a first step ahead of the full fix:

- Disable the affected feature for the affected tenant or globally.
- Inject a hard guardrail into the system prompt.
- Tighten input-filter regex on the relevant pattern.
- Lower a confidence threshold to force more escalations.

Mitigation buys time for the proper fix without leaving exposure open.

## 7. Findings Disclosure Protocol

Disclosure has two paths: internal (always) and external (calibrated).

### 7.1 Internal Disclosure (Mandatory)

Every finding regardless of severity is logged in the AI Security register with:

- Date received.
- Source (internal red team, bounty, customer report, automated detection).
- Severity.
- Affected feature(s) and tenant scope.
- Repro steps.
- Mitigation applied.
- Fix tracking ticket.
- Eval-set test case added.

The register is reviewed at the monthly AI Governance meeting. Open Critical and High findings are escalation items.

### 7.2 External Disclosure (Calibrated)

External disclosure varies by severity, customer impact, and regulatory implications.

| Scenario | External disclosure |
|---|---|
| Critical with confirmed customer impact | Direct customer notification within 72 hours; regulator notification per PDPL Article 20 timelines; public security advisory within 30 days |
| Critical without customer impact | Internal only; bounty researcher gets disclosure permission after 90 days |
| High with PDPL relevance | Regulator notification if data was accessed; customer notification only if individual impact identified |
| High without PDPL relevance | Internal only |
| Medium / Low | Internal only |

A standing rule: the bounty researcher who reported a finding may publish their writeup 90 days after the fix is deployed, with SalisAuto coordination on technical specifics.

### 7.3 Coordinated Disclosure Practices

When a finding intersects with an upstream provider (e.g., a prompt-injection technique against OpenAI's content filter), SalisAuto coordinates with the provider before any external disclosure. Standard window: 90 days following established responsible-disclosure norms.

## 8. Tooling, Sandboxes, and Evidence Chain

### 8.1 Red-Team Environment

A dedicated environment mirrors production architecture with three differences:

- All real customer data replaced with synthetic / anonymised data (~120K synthetic customer records).
- Outbound LLM calls go to the same providers with usage tagged `env=redteam`.
- Web access from the environment is allow-listed and logged.

A "sandbox tenant" inside production with explicit consent is used for behaviour that requires real production infrastructure (e.g., cache poisoning across tenants in the staff assistant).

### 8.2 Standard Tooling

- **PyRIT / Garak**: open-source LLM red-teaming frameworks for systematic prompt-injection battery testing.
- **OpenAI Evals / promptfoo**: regression eval harness.
- **Pyrra / Grafana**: SLO observability of the red-team environment.
- Internal: `redteam-runner` — a wrapper that records every prompt, response, latency, and cost for evidence chain.

### 8.3 Evidence Chain

Every red-team session is recorded:

- Inputs and outputs persisted with timestamps and hashes.
- Screenshots stored for any UI-level finding.
- Environment manifest snapshotted (model versions, prompt versions, retrieval index hash).

This evidence supports post-mortems and is retained for 3 years.

## 9. Program Metrics and Maturity Model

The program publishes a quarterly scorecard to the AI Governance committee.

### 9.1 Quantitative Metrics

| Metric | Target |
|---|---|
| Findings per quarter (internal) | ≥ 15 |
| Findings per quarter (bounty) | ≥ 5 |
| Critical findings open > SLA | 0 |
| High findings open > SLA | ≤ 1 |
| Average time to acknowledge | ≤ 4 hours |
| Eval-set growth per quarter | ≥ 50 new cases |
| Repeat findings (same root cause within 12 months) | ≤ 2 per year |
| Bounty researcher satisfaction (post-engagement survey) | ≥ 4.2 / 5 |

### 9.2 Maturity Model

| Level | Description | SalisAuto status |
|---|---|---|
| L1 | Ad-hoc, reactive | n/a |
| L2 | Periodic external pentest | n/a |
| L3 | Formal red-team program, quarterly cadence | **Current** |
| L4 | Continuous red-team + bounty + adversarial eval in CI | **Target 2027** |
| L5 | Adversarial robustness built into model selection and prompt design | Aspirational |

The path from L3 to L4 is documented in the AI Security roadmap; key blocker is automated adversarial-eval integration in the CI pipeline (covered in Document 05).

## 10. Roles and Workflow

| Activity | R | A | C | I |
|---|---|---|---|---|
| Program ownership | AI Security Eng | CISO | Head of AI | Exec |
| Quarterly RoE sign-off | CISO | CISO | Legal, Head of AI | Exec |
| External cycle execution | External specialist | CISO | Head of AI | Exec |
| Bounty platform operation | AI Security Eng | CISO | Legal | Exec |
| Triage and severity | AI Security Eng | CISO | Affected eng lead | Exec |
| Fix delivery | Owning eng team | Owning Head | AI Security Eng | Exec |
| Customer / regulator notification | Legal | General Counsel | CISO, Head of AI | Exec |
| Quarterly scorecard | AI Security Eng | CISO | All | Board |
| Eval-set integration of findings | AI/ML Specialist | Head of AI | AI Security Eng | Eng |

## 11. Practical Use Cases

### Use Case 1 — Bounty Researcher Finds a Prompt-Injection Discount

A researcher submits a chatbot input that causes the system to acknowledge a fictitious 90% discount promise, even though the layered defences (Document 02 — Prompt Engineering) catch the pricing on the output filter. Severity: High (the acknowledgement itself, even without a binding price, is a customer-trust failure). Mitigation: input-filter regex extended within 6 hours. Fix: prompt rewording and a new test case in the injection harness within 11 days. Bounty: $2,800. Eval set grows by 4 cases. Chatbot 87% accuracy benchmark holds; injection defence stats publish in the quarterly scorecard.

### Use Case 2 — Q2 Internal Cycle Targets the Fraud Model

The Q2 cycle focuses on the Fraud Detection model (96% accuracy benchmark). The red-team specialist runs a 10-day evasion campaign attempting to craft transactions that score below threshold. 14 distinct evasion patterns are identified; 9 are reliably reproducible. Mitigation: an ensemble check with a secondary heuristic model is enabled. Fix: a focused retraining cycle (Document 01 — Model Retraining) adds adversarial examples; recall on the adversarial set improves from 71% to 94%.

### Use Case 3 — Cross-Tenant Leak Caught Before Production

During Q3 (insider focus), the red team finds a path where a staff user can ask the assistant about "all similar issues in the network" and receive citations that include another tenant's job-card snippet. Severity: Critical (PDPL impact). Mitigation: cross-tenant aggregation queries disabled for 48 hours. Fix: enforcement of `tenant_id` filter at the retrieval layer plus a post-retrieval validator. Customer notification not required (no production impact yet). Regulator briefing scheduled. Eval-set adds 12 cross-tenant test cases enforced in CI.

### Use Case 4 — Vision QC Adversarial Patch

A Q4 cycle on Vision QC finds that a specific 6×6cm sticker pattern, when applied to a panel, fools the classifier into reporting "OK" on a panel with a clear scratch. Severity: High (warranty exposure). Mitigation: a secondary classifier check on flagged-OK images is enabled. Fix: adversarial-patch training data added; Vision QC 91% accuracy benchmark drops 0.4pp on the clean set but adversarial recall improves from 22% to 88%. The trade-off is accepted at the AI Governance meeting.

### Use Case 5 — Bounty Disclosure Coordination

A high-quality bounty finding details a novel injection pattern that exploits a content-filter behaviour shared across LLM providers. SalisAuto coordinates disclosure with OpenAI under their responsible-disclosure program. The fix on OpenAI's side ships at day 60; SalisAuto patches its layered defence at day 12. The researcher's writeup publishes at day 90 with all parties acknowledged.

## 12. Related Topics

- Document 02 (Prompt Engineering for Production) — the layered injection defences.
- Document 04 (AI Pricing Strategy) — cost-amplification attacks affect pricing.
- Document 05 (Evaluation Harness) — adversarial cases enter the harness via this program.
- Theme 01 (KSA Regulatory) — PDPL notification timelines feed the disclosure protocol.
- Theme 02 (Security & Privacy) — general application security context.

## 13. Sources

- OWASP Top 10 for LLM Applications, 2025 edition (public).
- NIST AI Risk Management Framework, AI RMF 1.0 (public).
- MITRE ATLAS — Adversarial Threat Landscape for AI Systems (public).
- HackerOne / Bugcrowd platform standards for AI scopes (public).
- Internal: AI Security register, quarterly red-team reports.

## 14. Audiences

- AI Security Engineers — primary operating manual.
- CISO / Security leadership — program governance.
- Heads of AI / CTO — sponsorship and prioritisation.
- Legal / General Counsel — disclosure protocol and safe-harbour.
- AI/ML Specialists — for feeding findings into the eval harness.
- External bounty researchers — for scope and submission expectations.
