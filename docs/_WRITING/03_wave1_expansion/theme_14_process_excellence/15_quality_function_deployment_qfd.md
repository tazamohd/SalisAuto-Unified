# QFD Applied to New Product Features — Customer Requirements to Engineering Specs

## Executive Summary

Quality Function Deployment (QFD) is the discipline of translating *what customers say they want* into *what engineering must do*. It survived the original Toyota and Mitsubishi shipyard era because the underlying problem — feature teams optimising local engineering metrics that don't move customer outcomes — never goes away. This document specifies how SalisAuto applies QFD to new SLIS-GMS feature development: how we build the House of Quality, how we connect it to the multi-channel VoC pipeline, how we cascade requirements from customer needs to engineering parameters to design constraints, and how we prevent QFD from becoming a one-off spreadsheet that nobody updates. It complements the foundational QFD document (`04_qfd_quality_function_deployment.md`) by focusing on the *new-feature* execution pattern.

## Table of Contents

1. Why QFD for Software Features
2. Inputs from VoC, Telemetry and Field Notes
3. The House of Quality
4. Cascading the Four Houses
5. Workflow Integration with Product Discovery
6. Tooling and Templates
7. Pitfalls and Anti-Patterns
8. Use Cases, Related Topics, Sources, Audiences

---

## 1. Why QFD for Software Features

The most common failure mode in feature development is not bad engineering — it is correctly engineering the wrong thing. Product managers translate "I want pricing transparency" into "show a price card before quote," ship it, see no metric movement, and conclude the customer was wrong. The real failure is that "pricing transparency" decomposed into eight distinct underlying needs, of which only one was actually engineered.

QFD forces the decomposition. It is more rigorous than a user-story-driven backlog and more humble than a pure designer-led "vision." It is most useful at the moment of feature commitment — between discovery and detailed design — when the requirements should still be in customer language but engineering needs to begin design.

For SalisAuto's SLIS-GMS roadmap, QFD adds value when:

- The feature touches multiple personas (e.g., service advisor + customer + technician).
- Cross-functional tradeoffs are likely (latency vs accuracy vs cost).
- A reasonable engineer could "build it correctly" three different ways.
- The feature ties to a measurable customer outcome (NPS, churn, retention, satisfaction).

Below those thresholds, lightweight RICE prioritisation and well-written user stories are enough.

## 2. Inputs from VoC, Telemetry and Field Notes

The HoQ is only as good as the customer needs that fill its rows. Inputs come from:

- **VoC dashboard** (channels 1-11, see `14_voice_of_customer_listening_posts.md`). Aggregated themes filtered by feature area.
- **Telemetry analysis** — what users actually do in current product.
- **Detractor interviews** transcribed and coded.
- **Sales-call objections** (Gong).
- **Frontline tech and advisor notes** in SLIS-GMS.
- **Direct user research** — 8-12 contextual interviews per feature.
- **Competitive teardowns** — what comparable products do/don't.

The PM and UX researcher synthesise these into 8-20 customer-language needs at the right level of abstraction. Too granular ("the button should be 4px bigger") and the QFD becomes a backlog; too vague ("be helpful") and it cannot guide design.

## 3. The House of Quality

```
                           +---------------+
                           |   Correlation |
                           |     Roof      |
                           +-------+-------+
                                   |
   +---------------+-------------+-+-------+----------------+
   |               | Engineering Characteristics            |
   | Customer      | (Hows)                                 |
   | Needs         |                                        |
   | (Whats)       +----------------------------------------+
   |               | Importance / Relationship matrix       |
   +---------------+----------------------------------------+
                   | Target values / units                  |
                   +----------------------------------------+
                   | Competitive benchmark                  |
                   +----------------------------------------+
```

### Building it

1. **Whats** — 8-20 customer needs, written in customer voice. Importance weighted 1-5 from VoC quantitative data.
2. **Hows** — engineering characteristics: measurable, testable, technology-neutral where possible. Example HoW for "I trust the price": "Variance between pre-arrival quote and final invoice (SAR)."
3. **Relationship matrix** — 9, 3, 1 strength of relationship (or blank). Sparsely filled HoQ is fine; over-filled is a red flag.
4. **Roof** — correlations among Hows (positive synergy, negative tradeoff). Negative correlations are exactly what design must resolve.
5. **Targets** — for each How, a quantitative target value and threshold.
6. **Competitive benchmark** — for each Why, score our and competitor offerings.

### Worked example excerpt (SLIS-GMS "Pricing Transparency v2" feature)

| Customer Need (importance) | Pre-arrival quote accuracy | Quote latency | Quote explainability | Quote channel parity |
|---|---|---|---|---|
| I want to know the price before I drive in (5) | 9 | 9 | 3 | 9 |
| I want to understand why the price is what it is (4) | 3 | 1 | 9 | 1 |
| I want the same price in app, SMS and at counter (5) | 3 | 1 | 1 | 9 |
| I don't want to be surprised on pickup (5) | 9 | 1 | 9 | 3 |

Target values: accuracy variance <SAR 50 (95th pct), latency <8s, explainability ≥80% of customers can answer "why" in a follow-up survey, parity = identical price across channels.

## 4. Cascading the Four Houses

Full QFD cascades through four houses:

```
House 1: Customer Needs    -> Engineering Characteristics
House 2: Engineering Char. -> Part / Component Characteristics
House 3: Part Char.        -> Process Characteristics
House 4: Process Char.     -> Production / Operations
```

For a software product the cascade adapts:

| House | What | How |
|---|---|---|
| 1 | Customer Needs | Product Capabilities (PM/UX) |
| 2 | Product Capabilities | System Components (Engineering) |
| 3 | System Components | Algorithms / APIs / Data |
| 4 | Algorithms / APIs / Data | Operational Practices (SLOs, monitoring) |

A typical SLIS-GMS new-feature project completes Houses 1 and 2 in detail and Houses 3-4 partially. Beyond House 2, the value-add of QFD diminishes versus standard engineering design.

## 5. Workflow Integration with Product Discovery

```
Discovery (research) -> QFD HoQ -> Spec -> Design -> Build -> Beta -> GA -> Validate (back to VoC)
                          |
                          +-- Stays alive: updated each release
```

Integration points:

- **Discovery doc** must list inputs to the HoQ.
- **Spec doc** references the HoQ as the requirements source.
- **Acceptance criteria** map 1:1 to HoQ engineering targets.
- **Beta hypothesis** maps to expected movement in customer-need importance × satisfaction.
- **Post-GA review** updates the HoQ with achieved values; gap to target drives the next iteration.

## 6. Tooling and Templates

- **HoQ template:** Excel and Notion variants in `templates/qfd/`.
- **Notion database**: every HoQ is a record linked to the feature spec, the JIRA epic, the VoC themes and the OKR.
- **Python helper** `qfd-cli` for importing weighted VoC themes into the Whats column automatically.
- **Sanity-check linter** flags HoQs where: weighted Hows don't sum, all relationships are 9 (over-claimed), no negative roof correlations (suspiciously easy feature).

## 7. Pitfalls and Anti-Patterns

- **The "set and forget" HoQ.** If it isn't updated after beta, it dies.
- **Engineering language in the Whats.** "API should be RESTful" is not a customer need.
- **Solution language in the Whats.** "I want a chatbot" is a solution; the underlying need is "I want quick answers without calling."
- **Over-large HoQ.** >20 Whats × >20 Hows becomes unreadable. Split into multiple features.
- **Sparse but oversold.** A HoQ with three 9s and 100 blank cells implies more rigour than the team did. Be honest.
- **HoQ as backlog.** It is a *requirements* artefact, not a task list.
- **Ignoring negative roof correlations.** They are exactly the tradeoffs the team must consciously resolve.

## ASCII summary

```
+---------------------+
| Customer (Whats)    |   <- from VoC
+----+----------------+
     v
+----+----------------+
| Engineering (Hows)  |   <- spec inputs
+----+----------------+
     v
+----+----------------+
| Targets & Benchmark |   <- acceptance & KPI
+---------------------+
```

## Use Cases

**Use Case A — Pricing Transparency v2.** Built from a HoQ with 14 Whats and 11 Hows. The dominant negative roof correlation was "quote accuracy" vs "quote latency." The team chose to invest in a fast-path heuristic + slow-path actual-cost reconciliation, hitting both targets. Result: 6-point NPS uplift in the affected segment, churn down 18% in the same cohort.

**Use Case B — Mobile booking flow redesign.** Initial HoQ surfaced that "booking is too long" was conflating three different needs: too many fields, unclear progress, fear of losing entry. Each need mapped to a distinct How; the redesign addressed all three rather than just shortening forms. Beta showed a 21% completion-rate lift.

**Use Case C — Internal Service Advisor copilot.** HoQ for an LLM-based advisor copilot identified "explainability of recommendation" as a top customer-facing need (advisor to customer). Engineering responded with a forced "why" panel; advisor-to-customer satisfaction in pilot improved noticeably.

## Related Topics

- `03_voc_voice_of_customer_listening.md`
- `04_qfd_quality_function_deployment.md`
- `14_voice_of_customer_listening_posts.md`
- `_TOPIC_PRODUCT/Discovery framework`
- `_TOPIC_PRODUCT/Spec-writing template`

## Sources

- Akao, Y. — Quality Function Deployment: Integrating Customer Requirements into Product Design (1990)
- Hauser & Clausing — The House of Quality, Harvard Business Review (1988)
- GOAL/QPC — The Memory Jogger Plus
- ASQ — QFD body of knowledge
- IBM — Applying QFD to Software (Technical Paper)

## Audiences

Product Managers, UX Researchers, UX Designers, Engineering Leads, Architects, QA Leads, VoC Manager, Head of CX, Marketing PMM, Customer Success, Internal Coaches (theme_14/13), Executive Sponsors.
