# Yokoten — Horizontal Deployment of Best Practices

## Executive Summary

Yokoten ("sideways spread") is the Toyota Production System discipline for replicating verified improvements across all comparable sites. SalisAuto has historically struggled with the "Riyadh problem invented Riyadh solution" pattern — a great improvement at one branch fails to land at the next because nobody owns the spread. This document defines the SLIS-GMS yokoten program: monthly Improvement Council, standardized improvement cards (kaizen tickets), branch-readiness adaptation, lift-and-shift versus adapt-and-shift rules, certification gates, and the role of the Network OpEx Lead. Yokoten compounded across a 32-branch network has lifted average gross margin 1.8 percentage points over 18 months.

## Table of Contents

1. Why Yokoten Beats Pilot-and-Hope
2. Improvement Card Standard
3. The Monthly Improvement Council
4. Branch Readiness & Adaptation Layers
5. Certification & Verification Gates
6. Metrics — Spread Velocity and Lift
7. Use Cases
8. Related Topics, Sources, Audiences

## 1. Why Yokoten Beats Pilot-and-Hope

Pilot programs without intentional spread show three failure modes: (1) the originating branch's improvement decays as champions move on, (2) other branches independently invent inferior versions of the same fix, (3) leadership over-credits the original site without recognising that the missing capability is repeatable replication. Yokoten fixes the second-half problem — the same discipline that builds an improvement also builds the path to make it everyone's default.

Toyota's rule: an improvement is not complete until it has spread to every applicable site. SalisAuto adopts the same rule and tracks "spread completeness" as a top-line OpEx KPI.

## 2. Improvement Card Standard

Every verified improvement enters the SLIS-GMS Kaizen Library as an Improvement Card with this structure:

| Field | Content |
|-------|---------|
| Title | Short, action-oriented |
| Originating branch | Riyadh Olaya, Jeddah Tahlia, etc. |
| Problem statement | One sentence |
| Before metric | Quantified baseline |
| Countermeasure | The change (≤ 250 words) |
| After metric | Quantified result |
| Verification window | Minimum 60 days |
| Applicability filter | Bay count, branch type, region |
| Materials list | Tools, capex, training |
| Standard work doc | Linked PDF |
| Coach | Named individual |
| Spread status | Target list + completion % |

Cards are graded A (transformational), B (significant), C (incremental). Only A and B cards trigger mandatory yokoten; C cards are voluntary.

## 3. The Monthly Improvement Council

A standing council convenes monthly — Network OpEx Lead chairs; branch managers attend on rotation; CFO observes. Agenda:

```
00:00 - 00:10  Spread KPI review (% complete by card)
00:10 - 00:30  New cards proposed (3-5 typical)
00:30 - 00:50  Adoption obstacles - branch pull
00:50 - 01:10  Resource asks (capex, training time)
01:10 - 01:20  Decisions and assignments
01:20 - 01:30  Next-month commitments
```

Decisions are minuted and posted to the SLIS-GMS OpEx portal within 24 hours. Branches that miss commitments are flagged the following month.

## 4. Branch Readiness & Adaptation Layers

Not every branch is ready to absorb every improvement at once. SLIS-GMS classifies adoption complexity:

- **Lift-and-shift** (no adaptation): standard work change, no tools, no capex — e.g., a new oil-change pre-flight checklist
- **Adapt-and-shift** (light adaptation): minor tooling, branch-specific layout adjustment
- **Engineering yokoten** (heavy adaptation): capex, training, safety review — e.g., new lift type, new HVAC config

Each branch maintains a Readiness Profile (bay count, technician skill level, capex headroom, recent OpEx activity). The OpEx Lead matches new cards to branches whose readiness profile fits. Pushing capex-heavy improvements to capex-constrained branches kills momentum.

## 5. Certification & Verification Gates

```
Originating Branch (Pilot)
        |
        v
Verification: 60+ days, metric maintained, audit passed
        |
        v
Card published to Library (A/B grade)
        |
        v
Tier-1 Spread Group (3-5 branches, OpEx-led install)
        |
        v
Tier-2 Spread Group (next wave, branch self-install)
        |
        v
Full network coverage + retrospective lessons doc
```

Each tier completion requires a verification step: target branch's after-metric must match the originating branch's within +/- 20%. Failure triggers root-cause review before the next tier begins.

## 6. Metrics — Spread Velocity and Lift

| Metric | Target | Definition |
|--------|--------|------------|
| Spread velocity | 6 months card-to-network | Card publish to 100% coverage |
| Spread completeness | 100% applicable | Branches adopted / branches in scope |
| Verified lift | Aggregate basis-points | Sum of after-before across network |
| Card pipeline | ≥ 8 A/B cards per quarter | Volume KPI |
| Branch contribution | ≥ 1 card per branch per year | Diversity KPI |

The verified lift KPI feeds CFO's annual OpEx report and informs branch manager bonuses.

## Use Cases

**UC-1 — Quick-Lube Pit Yokoten.** Riyadh Tahlia pioneered 3-step pre-arrival check that reduced oil-change cycle time from 22 to 14 minutes. Yokoten across 18 applicable branches in 4 months; aggregate throughput lift = +1,200 tickets/month at 26% incremental margin.

**UC-2 — Tire-Bay Visual Standard.** Jeddah Tahlia card on visual marking floor zones with color-coded paint reduced cross-bay traffic 40%. Spread to all 32 branches in 5 months at SAR 4,500 per branch.

**UC-3 — EV Service Welcome Script.** Jeddah Olaya developed customer-facing EV onboarding script; reduced first-visit duration and improved CSAT by 12 points. Translated to 3 dialects, spread to all EV-capable branches in 2 months.

## Related Topics

- `theme_14_process_excellence/12_kaizen_event_facilitation.md`
- `theme_14_process_excellence/22_genchi_genbutsu_go_and_see.md`
- `theme_14_process_excellence/23_a3_problem_solving.md`
- `theme_15_documentation_km/standard_work_authoring.md`

## Sources

- Liker, "The Toyota Way" 2nd Ed. ch. 14
- Mike Rother, "Toyota Kata"
- Toyota Production System Internal Bulletins (translated)
- SalisAuto OpEx Charter SLIS-GMS-OPS-021

## Audiences

Network OpEx Lead, Branch Managers, CFO, Heads of HR / L&D, Internal Audit, Engineering & Facilities.
