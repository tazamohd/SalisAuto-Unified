# Developer Relations (DevRel) Program

## Executive Summary

As SalisAuto opens APIs to partners — telematics integrators, insurance providers, fleet customers, and B2B parts marketplaces — a developer relations function becomes business-critical. Without DevRel, partner integrations stall, support tickets pile up, and the platform reputation degrades. This document defines the SLIS-GMS DevRel program: charter, the four pillars (docs, advocacy, community, support), developer advocate role, content production cadence, event strategy, and metrics tied to integration depth. The program has supported the launch of the SalisAuto Partner API, growing from 8 to 64 active integrators in 14 months with a 4.6/5 developer satisfaction (DSAT) score.

## Table of Contents

1. Why DevRel for an Auto Aftermarket Platform
2. The Four DevRel Pillars
3. Developer Advocate Role and Profile
4. Content Production Cadence
5. Event Strategy (Online + In-Person)
6. Metrics and KPIs
7. Use Cases
8. Related Topics, Sources, Audiences

## 1. Why DevRel for an Auto Aftermarket Platform

The SalisAuto Partner API exposes booking, vehicle history, parts catalog, claim status, and EV charging session data. Integrators include insurance (B2B claims), telematics (predictive maintenance), fleet (corporate vehicle pools), parts (marketplace), and OEM (warranty data exchange). Each integration is a partnership multiplier — done well, it expands the SalisAuto ecosystem and drives traffic. Done poorly, it creates churn and risk.

DevRel is the function that makes developers successful — and developers' success is partner success.

## 2. The Four DevRel Pillars

```
+--------- DevRel ---------+
|                          |
|  1. Docs & Reference     |
|  2. Advocacy & Content   |
|  3. Community            |
|  4. Developer Support    |
|                          |
+--------------------------+
```

| Pillar | Purpose | Output |
|--------|---------|--------|
| Docs | Frictionless self-serve onboarding | Reference, tutorials, sandbox |
| Advocacy | External visibility, recruitment | Blog, talks, demos |
| Community | Peer-to-peer support, advocacy | Forum, Discord, hackathons |
| Support | Unblock when self-serve fails | Slack channel, tickets, SLA |

A balanced DevRel program invests across all four. Over-rotating on advocacy without docs creates churn; over-rotating on docs without community creates lonely developers.

## 3. Developer Advocate Role and Profile

```
Required:
  - 5+ years software engineering
  - Public speaking comfort
  - Strong writing
  - API design sense
  - Empathy for early-career devs

Nice-to-have:
  - Saudi market experience
  - Arabic + English bilingual
  - Open source maintainer history
```

Reports to: Head of Platform (engineering org), dotted line to CMO for content/event alignment. Career path: senior advocate -> head of DevRel -> head of platform partnerships. SLIS-GMS currently runs with 2 advocates per million API calls/month.

## 4. Content Production Cadence

| Content | Frequency | Owner | Channel |
|---------|-----------|-------|---------|
| API reference updates | Per release | Engineering + tech writer | docs.salisauto.dev |
| Tutorial blog post | 2 / month | Advocate | dev blog |
| Video walkthrough | 1 / month | Advocate + producer | YouTube |
| Office hours livestream | Weekly | Advocate | YouTube live |
| Partner spotlight | 1 / quarter | Advocate + partner | Newsletter |
| Changelog | Per release | Engineering | RSS + email |

All content is bilingual where economical (Arabic + English). Code samples are kept in a runnable monorepo to prevent doc-rot.

## 5. Event Strategy (Online + In-Person)

| Event | Audience | Cadence | Format |
|-------|----------|---------|--------|
| Office hours | Active devs | Weekly 1h | Livestream Q&A |
| Hackathon | Builders + partners | 2 / year | 36 hours + judges |
| Partner Day | Strategic partners | Annual | Tracks + keynotes |
| Saudi DevDay | KSA developer ecosystem | Annual | Co-hosted with MCIT |
| Conference talks | Industry developers | Quarterly | External CFPs |

Hackathons are sponsored by SalisAuto with cash prizes for "Best Integration", "Best Use of Telematics Data", "Most Ambitious". Top finishers receive integration partnership offers.

## 6. Metrics and KPIs

| Metric | Target | Definition |
|--------|--------|------------|
| Time to first API call | < 30 min | Signup to first 200 |
| Time to production | < 14 days | First call to live integration |
| Active integrators | ≥ 60 | Made calls in last 30d |
| Developer satisfaction | ≥ 4.5 / 5 | Quarterly survey |
| Documentation NPS | ≥ 40 | Doc page survey |
| Support ticket deflection | ≥ 65% | Self-serve solved % |
| Community engagement | 200+ MAU | Forum + Discord |

These KPIs roll into the platform partnerships quarterly business review.

## Use Cases

**UC-1 — Insurance Partner Onboarding.** Tier-1 insurer onboarded to claims-status API in 9 days using DevRel tutorials and 2 office-hours sessions. Saved estimated 40 engineering hours per side vs. prior partner integrations.

**UC-2 — Hackathon-to-Partnership Pipeline.** 2025 hackathon winner built a telematics-to-booking integration; signed as official partner within 60 days; now drives 320 monthly bookings. SAR 110K revenue uplift.

**UC-3 — Documentation Refresh Sprint.** 4-week doc sprint refactored reference to match real-world patterns; doc NPS rose from 22 to 51; support tickets on covered topics fell 64%.

## Related Topics

- `theme_15_documentation_km/24_open_source_contribution_strategy.md`
- `theme_15_documentation_km/25_documentation_sprint_methodology.md`
- `theme_07_partner_channel/api_partner_program.md`

## Sources

- Mary Thengvall, "The Business Value of Developer Relations"
- DevRel Foundation Frameworks
- Smashing Magazine, "Developer Experience" 2023
- SLIS-GMS DevRel Charter SLIS-GMS-PLT-023

## Audiences

Head of Platform, Developer Advocates, CMO (for content alignment), Partnership Lead, Engineering Leadership, Customer Support, Marketing.
