# Voice of Customer (VoC) for the Saudi Workshop: Structured Listening to CTQ Specifications

## Executive Summary

Voice of Customer (VoC) is the disciplined practice of capturing, structuring, and acting on what customers actually want — distinct from what the business assumes they want. For a Saudi workshop, the gap between assumption and reality is wide: management believes customers value speed, customers actually value predictability; management believes customers want lower prices, customers want fewer surprise charges; management believes the WhatsApp update channel is enough, customers want a milestone-by-milestone view. VoC closes that gap with a structured pipeline: capture across surveys, interviews, direct observation, and social listening; analysis via affinity diagrams and the Kano model; translation through Critical-to-Quality (CTQ) trees into measurable specifications that drive operations. This document presents the full VoC curriculum for SalisAuto's SLIS-GMS customers: capture-channel design, sample size and stratification, interview protocols, affinity-diagram facilitation, Kano-model categorization, CTQ derivation, integration into Quality Function Deployment, and the operational discipline of acting on VoC findings within defined timeframes.

## Table of Contents

1. Foundations: Why VoC Matters in Service
2. The VoC Pipeline
3. Capture Methods
4. Sampling and Segmentation
5. Affinity Diagrams and Theming
6. The Kano Model
7. CTQ Trees: From Need to Specification
8. Action Discipline: Closing the Loop
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Foundations: Why VoC Matters in Service

Most Saudi workshops have some form of customer feedback. A WhatsApp survey link, a Net Promoter Score (NPS) request, a complaint hotline that rings into the service-manager phone. These mechanisms generate data but rarely produce understanding. The data is unstructured, biased toward extremes, and disconnected from operational change. Management reads the comments, feels validated or aggrieved, and continues as before.

VoC is the discipline that converts customer signal into operational action. The core conviction is that customer needs are knowable, structurable, and translatable into measurable engineering specifications. This conviction has three pillars.

First, *customers have stable underlying needs that they express in variable surface language*. A customer who complains "the car took too long" may be expressing a need for predictability (they were not told it would take long) rather than speed (the actual time was acceptable). VoC analysis surfaces the underlying need.

Second, *needs differ across segments*. The fleet customer's needs are not the retail customer's needs. The warranty customer's needs differ from the cash customer's. Aggregating across segments produces a meaningless average.

Third, *not all needs are equal*. The Kano model distinguishes Must-Be needs (their absence destroys satisfaction), Performance needs (more is better), and Delighters (their presence pleasantly surprises). A workshop investing equally in all three wastes money.

For SalisAuto customers, structured VoC typically reveals 3-5 high-priority unmet needs not previously visible to management, translates into a CTQ list of 12-25 measurable specifications, and drives a 6-12-month action portfolio that produces measurable CSAT and retention gains within two quarters.

## 2. The VoC Pipeline

A mature VoC practice is a pipeline, not a one-off project. The pipeline has five stages, each with owners, methods, and cadence.

```
   CAPTURE         ANALYZE         PRIORITIZE       TRANSLATE        ACT
   ─────────       ─────────       ──────────       ──────────       ─────
   Surveys         Affinity        Kano             CTQ tree         Project
   Interviews      Theming         Importance       Spec table       Charter
   Observation     Segmentation    Frequency        QFD HoQ          Pilot
   Listening       Sentiment       Gap              Operations       Roll-out
                                                                     KPI track
```

### 2.1 Cadence

Each stage has its own rhythm. Capture runs continuously; analysis runs monthly; prioritization runs quarterly; translation runs as projects launch; action runs against project plans. A VoC committee — typically the operations manager, service manager, marketing lead, and SalisAuto customer success contact — owns the pipeline.

### 2.2 The Single VoC Repository

All VoC data — survey responses, interview transcripts, observation notes, social posts — lives in one structured repository. SalisAuto's VoC module provides this repository with tagging by segment, source, theme, and date, plus full-text search and sentiment scoring.

## 3. Capture Methods

Each capture method has strengths and weaknesses; a mature practice uses all four in complementary balance.

### 3.1 Surveys

Surveys are the workhorse. They are cheap, scalable, and produce quantifiable trends. Their weaknesses are well known: response bias (extremes respond; the middle does not), forced-choice language that constrains what customers can express, and shallow signal that rarely reveals the underlying why.

The SalisAuto VoC standard survey for service customers has three modes:

- **Transactional (post-service)**: 4-6 questions, sent 24 hours after vehicle delivery, completion target 35%+.
- **Relational (semi-annual)**: 12-18 questions, sent to active customers twice yearly, completion target 18%+.
- **NPS pulse (monthly)**: single-question with optional comment, sent to a 200-customer rotating panel, completion target 28%+.

```
   Transactional survey example (Arabic + English)

   1. Was your vehicle ready when promised?
        Yes / Slightly later / Significantly later
   2. Were charges as quoted?
        Yes / Within 10% / More than 10% over
   3. Were updates frequent enough?
        Yes / Acceptable / Not enough
   4. NPS (0-10): How likely to recommend us?
   5. Optional: tell us anything else
```

### 3.2 Interviews

Interviews — typically 30-45 minutes, with 12-20 customers per VoC cycle — produce qualitative depth surveys cannot. The interviewer follows a structured protocol but probes the *why* behind any answer. Interviews are the only reliable method for surfacing unstated needs.

A standard SalisAuto interview protocol covers: the customer's last service experience minute-by-minute, what they expected versus what happened, what they would change, what they value most, what frustrates them most, what they would tell a friend, what would make them switch to a competitor. The protocol is conducted in Arabic or English at the customer's preference, recorded with consent, and transcribed.

### 3.3 Direct Observation

Observation — sometimes called *contextual inquiry* — is the practice of watching customers actually engage with the service. The observer sits at reception during peak intake and notes how long customers wait, what they ask, what advisers do that confuses them, what visual cues they look for, what they do on their phones while waiting. Observation surfaces friction the customers themselves do not articulate because it has become normal to them.

A monthly observation block of 4 hours produces consistently surprising findings. Reception layouts, signage in Arabic, queue management, advisor visibility, restroom proximity, parking-to-reception walking distance — all surface in observation but rarely in surveys.

### 3.4 Social Listening

Social listening monitors Google Reviews, X (Twitter), TikTok, Instagram, WhatsApp groups, and the Mawthuq vehicle service forums for mentions of the workshop, of competitors, and of the broader service category in Saudi Arabia. SalisAuto's VoC module pulls Google Review and X data via API and tags by sentiment and theme.

Social listening reveals the customers who never complete a survey — who simply post once and move on. It also reveals competitor weaknesses (themes that recur in competitor reviews) that become opportunities for differentiation.

### 3.5 Complaint Channels

Existing complaint channels — phone, walk-in, WhatsApp — are also VoC data. The discipline is to log every complaint into the repository, even those resolved on the spot, so patterns become visible. A single complaint is noise; six complaints with the same root cause is signal.

## 4. Sampling and Segmentation

### 4.1 Sample Size

For surveys, statistical confidence requires 380 responses for ±5% confidence at 95% on a 10,000-customer base. For interviews, the relevant heuristic is *saturation* — additional interviews stop revealing new themes. In practice, saturation occurs at 10-15 interviews per segment for service workshops.

### 4.2 Segmentation

Aggregated VoC data hides the most important findings. Standard SalisAuto segmentation is by:

| Dimension | Typical segments |
|-----------|------------------|
| Customer type | Retail / SME fleet / large fleet / insurance / warranty |
| Vehicle category | Passenger sedan / SUV / pickup / luxury / commercial |
| Job type | Diagnostic / scheduled service / repair / body / accessory |
| Loyalty status | New / returning / lapsed |
| Geography | Site-specific within a multi-site group |

Each VoC analysis produces both an aggregate view and a per-segment view. The most valuable insights almost always live in the segment differences.

### 4.3 The Lapsed-Customer Interview

A particularly valuable subset is the lapsed customer — a former customer who has not returned in 12 months. Their VoC is the most honest because they have no current relationship to protect. Five lapsed-customer interviews per quarter often produce the highest-leverage findings.

## 5. Affinity Diagrams and Theming

Raw VoC data is unstructured text. Affinity diagramming is the manual process of clustering that text into themes.

### 5.1 The Affinity Diagram Method

A facilitator (typically a Green-Belt) leads a 90-minute session with 4-6 participants. Each VoC observation is written on a single sticky note. The team silently moves notes into groups that feel related. Once stable, the team names each group. Once named, groups are clustered into higher-level themes. The result is a hierarchical theme tree.

```
   Raw observations  →  Clusters  →  Themes  →  Categories
   (sticky notes)       (groups)     (named)    (top-level)

   "wait was too      ──┐
    long at reception"  ├──── "Wait friction"  ──┐
   "no place to sit" ───┤                         ├── "Time and
   "advisor busy"    ───┘                         │    flow"
                                                  │
   "couldn't see        ──┐                       │
    progress"             ├──── "Visibility gap" ─┘
   "didn't know          ─┘
    car was ready"
```

### 5.2 Facilitation Discipline

Three rules govern the session. First, the team works silently in the clustering phase to avoid groupthink. Second, no observation is excluded; outliers form their own clusters. Third, theme names are descriptive, not interpretive — "Wait friction" rather than "Customer impatience."

### 5.3 Digital Affinity

SalisAuto's VoC module supports digital affinity diagramming with auto-suggested clusters based on text similarity. The facilitator's judgment remains primary; the tool accelerates the mechanical work.

## 6. The Kano Model

Noriaki Kano's 1980s model distinguishes three categories of customer needs that drive satisfaction differently.

```
            Satisfaction
                 ▲
       Delighter│       ╱
                │      ╱  Performance
                │     ╱    (linear)
                │    ╱
   ─────────────┼──────────────► Need fulfillment
                │    ╲
                │     ╲
                │      ╲ Must-Be
                │       ╲(threshold)
                │
            Dissatisfaction
```

### 6.1 The Three Categories

**Must-Be Needs.** Their absence destroys satisfaction; their presence creates no joy because they are expected. For a workshop: the vehicle does not come back with new damage, the bill matches the quote, the car starts and runs after service.

**Performance Needs.** Satisfaction scales linearly with fulfillment. More is better, less is worse. For a workshop: speed of service, clarity of communication, cleanliness of waiting area.

**Delighters.** Their absence is unnoticed; their presence pleasantly surprises. For a workshop: a complimentary car wash, a personal phone call from the manager on a complex repair, an unexpected upgrade.

### 6.2 The Kano Survey

To classify a feature into a Kano category, the survey asks two paired questions: "How would you feel if this feature WERE present?" and "How would you feel if this feature were NOT present?" Each on a five-point scale (Like / Expect / Neutral / Tolerate / Dislike). The combination maps to Must-Be, Performance, Delighter, Reverse, Questionable, or Indifferent.

### 6.3 Implications for Investment

Kano disciplines investment decisions. Investing in a Must-Be that is already met yields nothing. Investing in a Delighter that customers do not currently expect yields outsized satisfaction gains. Investing in a Performance need yields proportional gains and is the safest investment.

A common SalisAuto pattern: in the first VoC cycle, the priorities are Must-Be gaps (because Must-Be failures are the loudest complaints). In later cycles, with Must-Be stabilized, Performance and Delighter investments produce the differentiation.

### 6.4 The Kano Migration

Delighters become Performance needs over time, and Performance needs become Must-Be. The complimentary car wash that delights customers this year is expected next year. The Kano analysis is refreshed annually to track the migration.

## 7. CTQ Trees: From Need to Specification

A customer need ("I want my car back fast") is not actionable as-is. The CTQ tree translates the customer need into measurable engineering specifications operations can deliver against.

### 7.1 The CTQ Structure

```
   Customer Need        Driver                 CTQ Specification
   ─────────────        ──────                 ──────────────────
   "Fast service"   ──┬─ Time to diagnostic   < 75 min from drop
                     ├─ Time to quote         < 30 min after diag
                     ├─ Time to delivery      < 4 hr for std jobs
                     └─ Pickup notification   within 15 min of done

   "Predictable     ──┬─ Quote accuracy       within 10% of final
    cost"            ├─ Surprise charges     zero unauthorized
                     └─ Price visibility     menu visible at intake

   "Clear           ──┬─ Update frequency     every 90 min
    communication"   ├─ Channel preference    WhatsApp/SMS/call
                     └─ Language fit         Arabic native quality
```

### 7.2 Specification Discipline

Each CTQ must be: measurable (quantitative or binary), time-bound (within a specific window), achievable (within current capability or a defined improvement plan), and observable (someone can verify whether it was met).

### 7.3 The CTQ Table

The output of VoC translation is a CTQ table — typically 12-25 rows — that becomes the requirements input to operational design, to QFD's House of Quality, and to the operations KPI dashboard.

| CTQ | Spec | Current | Target | Owner |
|-----|------|---------|--------|-------|
| Quote accuracy | Within 10% of final | 72% | 92% | Service Mgr |
| Time to diagnostic | 75 min, 90% of jobs | 62% | 90% | Bay Lead |
| Update frequency | Every 90 min | 38% | 85% | Advisors |
| First-time-fix | No comeback within 30d | 78% | 92% | Tech Team |
| Vehicle cleanliness | Clean on delivery | 64% | 95% | Cleaning |

### 7.4 The "Voice of the Business" Companion

A pure customer-needs view ignores business viability — some customer wishes are unprofitable or strategically incompatible. The CTQ table is reviewed against a Voice of the Business filter: which CTQs are feasible at current cost structure; which require investment; which we will not pursue.

## 8. Action Discipline: Closing the Loop

VoC fails most often in the gap between insight and action. The discipline of closing the loop has three elements.

### 8.1 Within-Week Acknowledgment

Every individual customer who provides VoC input — a survey comment, an interview, a complaint — receives a personalized acknowledgment within five business days. The acknowledgment is not a form letter; it references the specific concern raised and identifies the responsible owner.

### 8.2 Within-Quarter Visible Change

The aggregated VoC findings produce a within-quarter visible change. Customers see a posted "you said / we did" summary at reception and in WhatsApp. The change does not have to be transformational; it has to be visible. Closing the loop visibly creates a virtuous cycle: customers see that VoC matters and provide more and better input.

### 8.3 Within-Year Strategic Adjustment

Annual VoC themes feed into the next Hoshin Kanri cycle (Theme 14 / 02). The top three unmet needs become candidates for breakthrough objectives. The CTQ table refreshes the operating KPI dashboard for the year ahead.

### 8.4 The Closed-Loop Scorecard

A simple scorecard tracks the closure cycle:

```
   VoC items received this quarter:        287
   Items acknowledged within 5 days:       262   (91%)
   Items resulting in operational change:   34   (12%)
   "You said / We did" items posted:         9
   CSAT delta on themed items:           +3.4 pts
```

## 9. Use Cases

**Case 9.1 — Lapsed Customer Interviews, Riyadh.** A multi-site group commissioned 15 lapsed-customer interviews. The dominant theme was not speed or price — it was *predictability of cost*. Customers churned not because they paid more, but because surprise charges felt dishonest. CTQ derivation produced a "no-surprise" specification: any new charge requires written customer approval before work begins. A pilot in two sites; lapsed-customer return rate increased from 7% to 22% within four months.

**Case 9.2 — Affinity Analysis, Jeddah Brand Service Centre.** Six months of survey comments (n=412) and 12 interviews fed an affinity workshop. Eleven themes emerged; three were previously unrecognized: difficulty finding the parking lot from the highway, inconsistent advisor communication style, and lack of female-friendly waiting area signage. Three quick fixes (signage, advisor scripts, partitioned waiting zone) yielded a 6.8-point CSAT lift within two quarters.

**Case 9.3 — Kano Survey, Dammam.** A Kano study on six potential service features classified two as Must-Be (transparent quote breakdown, post-service car wash), three as Performance (pickup and delivery service, app-based updates, English-Arabic toggle), and one as Delighter (loyalty cashback toward next service). The group prioritized the Delighter cashback as a competitive differentiator; retention rate among active customers improved 11 points within nine months.

## 10. Related Topics

- Theme 14 / 04 — Quality Function Deployment (consumes CTQ output)
- Theme 14 / 01 — Six Sigma DMAIC (uses CTQ as Y definition)
- Theme 14 / 02 — Hoshin Kanri (consumes VoC themes for strategy)
- Theme 14 / 05 — Daily Management System (VoC complaint cadence)
- Topic 18 — Reporting and BI (VoC dashboards)
- Theme 12 — Marketing and Customer Experience (parallel discipline)

## 11. Sources

- Griffin and Hauser, *The Voice of the Customer*, Marketing Science (1993)
- Kano et al., *Attractive Quality and Must-Be Quality*, Journal of the Japanese Society for Quality Control (1984)
- Hauser, Tellis, and Griffin, *Research on Innovation: A Review and Agenda for Marketing Science* (2006)
- Brunswicker and Hutschek, *Voice of the Customer in Practice* (2017)
- ISO 10004:2018 Quality management — Customer satisfaction — Guidelines for monitoring and measuring
- SalisAuto VoC Library — 31 customer studies 2024-2025

## 12. Audiences

- Operations Managers and General Managers
- Service Managers and Service Advisors
- Marketing and Customer Experience leads
- Quality and Excellence practitioners (Green-Belt and above)
- SalisAuto Customer Success and Industrial Engineering
- Owners commissioning customer-experience transformation
