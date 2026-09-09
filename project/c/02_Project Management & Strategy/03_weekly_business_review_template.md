# Weekly Business Review Template

| | |
|---|---|
| **Audience** | Function leads who present; founder and operations who run the review |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_okr_program_and_operating_rhythm.md](01_okr_program_and_operating_rhythm.md) · [../Executive_Pack/03_key_metrics_dashboard_definition.md](../Executive_Pack/03_key_metrics_dashboard_definition.md) · [../Help Center & Support/02_support_tiers_and_sla.md](../Help%20Center%20%26%20Support/02_support_tiers_and_sla.md) |

## Summary
This template standardises the weekly business review (WBR) so that the same metrics appear in the same order every week and the meeting produces decisions instead of status theatre. It draws on the weekly function-leads sync and GTM review in the communications plan, the daily management system from the process-excellence theme, and the KPI targets scattered across the project plans. Copy the skeleton in the last section into the meeting document each week.

## Purpose and rules

- Purpose: surface the week's deviations from plan, agree corrective actions, and unblock owners.
- Cadence: weekly, 50 minutes, same slot every week. Owned by Operations; chaired by the founder or the COO.
- Pre-read: the completed template is posted 24 hours before the meeting. Attendees read before, not during.
- Output: a list of decisions and actions with owner and date, logged in the decision log within the same day.
- Kill rule: if the WBR produces no decision for six consecutive weeks, it is redesigned at the quarterly meeting audit.

## Agenda (50 minutes)

| Minutes | Segment | Presenter |
|---|---|---|
| 0 to 5 | Wins and customer voice (one quote or story) | Rotating |
| 5 to 15 | KPI scorecard walk: only red and amber lines are discussed | Operations |
| 15 to 25 | Go-to-market: pipeline, wins, losses, churn risks | GTM lead |
| 25 to 35 | Product and engineering: shipped, slipped, incidents | Tech lead |
| 35 to 42 | Customer success and support: SLA, CSAT, escalations | CS lead |
| 42 to 47 | People and finance: hiring, cash, runway flags | Ops / Finance |
| 47 to 50 | Decisions and actions recap | Chair |

## KPI scorecard

Each line carries: this week, last week, target, status (green / amber / red), owner, one-line comment if not green. Targets below come from the plans; adjust once the OKR quarter sets new ones.

| Area | Metric | Target reference |
|---|---|---|
| Growth | New paying tenants this week | Per quarterly key result |
| Growth | Pipeline coverage (next quarter) | At or above 3x |
| Growth | Trial-to-paid conversion | Tracked; baseline `[to confirm]` |
| Retention | Logo churn (rolling 30 days) | Logo retention at or above 90% annualised |
| Retention | Net revenue retention (rolling) | At or above 110% |
| Retention | NPS (rolling) | At or above 30 in Year 1, rising |
| Product | Sev-1 incidents | At most 2 per year |
| Product | ZATCA clearance success rate | At or above 99.5% |
| Product | API P95 latency | Under 500 ms (SLA), under 200 ms average target |
| Product | Uptime (rolling 30 days) | 99.5% / 99.9% / 99.95% by tier |
| Support | First-response SLA attainment | At or above 95% |
| Support | SLA breaches this week | 0 |
| Support | Self-serve deflection | Above 30% by Year 2 |
| Support | CSAT | Tracked weekly |
| Finance | Cash buffer (months of OpEx) | At or above 12 |
| Finance | Days sales outstanding | Under 35 days |
| Finance | Weekly cash forecast accuracy | Within plus or minus 5% |
| People | Open roles vs plan | On-time hires per plan |
| People | Nitaqat tier | Green |

## Go-to-market segment

Present in this order, with numbers on the slide and words for the reasons:

1. Wins this week: tenant name `[internal only]`, tier, channel, cycle length.
2. Losses and stalls: reason codes (price, feature gap, competitor, timing, no decision).
3. Churn risks: tenants with health score dropping; the play being run (renewal T-90 to T-7, winback, expansion).
4. Channel mix: referral, organic, content, paid, outbound, reseller, trusted accountant, against the blended CAC target of about SAR 1,800 by Year 3.
5. Discount exceptions: anything above 10% off list needs founder approval and is logged.

## Product and engineering segment

1. Shipped this week and whether it was announced to customers.
2. Slipped items with new dates and the reason.
3. Incidents: severity, duration, customer impact, post-mortem status (post-incident summary due within five business days).
4. Compliance watch: ZATCA conformance status, any regulator communication, PDPL requests in flight.
5. Security: pending findings, including any unauthenticated endpoints flagged in the API catalogue.

## Customer success and support segment

1. Queue health: oldest open ticket, tickets at 75% of SLA (the breach alarm threshold).
2. Tag distribution: product area, issue type, persona.
3. Top three issues and whether each has a knowledge-base article.
4. Escalations to Tier 3 and Tier 4, with age.
5. Onboarding in flight: tenants at day 0, day 7, day 30 checkpoints; multi-branch rollouts by wave.

## Decisions and actions log

| # | Decision or action | Owner | Due | Status |
|---|---|---|---|---|
| 1 | | | | |
| 2 | | | | |

Rules: every action has one owner and a date. Actions older than two weeks without progress are escalated to the founder. Decisions are copied into the decision log with title, context, options, decision, consequences, decider and date.

## Template skeleton (copy each week)

```
# WBR — week of YYYY-MM-DD

## 1. Wins and customer voice
- ...

## 2. Scorecard (red/amber only)
| Metric | This week | Last week | Target | Status | Owner | Comment |

## 3. Go-to-market
Wins / Losses / Churn risks / Channel mix / Discount exceptions

## 4. Product and engineering
Shipped / Slipped / Incidents / Compliance / Security

## 5. Customer success and support
Queue health / Tags / Top issues / Escalations / Onboarding

## 6. People and finance
Hiring / Cash / Runway flags

## 7. Decisions and actions
| # | Item | Owner | Due | Status |
```

## Open items
- Set the trial-to-paid conversion baseline once the product-analytics pipeline reports it.
- Confirm whether the WBR replaces or sits alongside the separate weekly engineering and GTM reviews in the communications plan.
