# Compensation Band Governance: When to Adjust and Market Data Sources

## Executive Summary

Compensation bands define the salary range for each role at each level in each market. They are the structural backbone of pay decisions: hiring offers, merit increases, internal transfers, promotion raises, geographic moves. SalisAuto/SLIS-GMS operates across UAE, Lebanon, Kazakhstan, Pakistan with vastly different labor markets, currencies, and cost-of-living. This document defines the band structure, governance process for adjusting bands, market data sources, geographic differentials, refresh cadence, exception process, and transparency posture. Done well, band governance enables fair, competitive pay across markets. Done poorly, it produces hiring failures, internal inequity, and an annual budget surprise.

## Table of Contents

1. Band Structure and Architecture
2. Market Data Sources by Country
3. Geographic Differentials and Pay Philosophy
4. Annual Refresh Cycle
5. Off-Cycle Adjustments and Exceptions
6. Transparency and Communication
7. Use Cases
8. Related Topics, Sources, Audiences

## 1. Band Structure and Architecture

Bands are defined by:
- **Job family** (engineering, sales, support, GTM ops, GA).
- **Level** (e.g., IC1-IC6, M1-M4).
- **Geography** (UAE, Lebanon, Kazakhstan/AIFC, Pakistan, Remote).

Each band has:
- Minimum (typically 80% of midpoint).
- Midpoint (the target for a fully proficient performer).
- Maximum (typically 120% of midpoint).
- Median market reference (P50) and aggressive market reference (P75).

```
SENIOR SOFTWARE ENGINEER (IC4) - UAE EXAMPLE
Min      Mid      Max      P50      P75
$78K  -  $98K  -  $118K    $95K    $112K
```

The relationship between band points and market percentile is set by pay philosophy (see section 3). SalisAuto targets midpoint = P55-P60 of relevant market for engineering, P50 for non-engineering, with strategic flexibility.

## 2. Market Data Sources by Country

Different countries have different data quality:

| Country | Primary Sources | Secondary | Notes |
|---|---|---|---|
| UAE | Mercer ME, Aon, Korn Ferry, Robert Half | Bayt, LinkedIn | Strong vendor coverage |
| Lebanon | Mercer Levant, Beirut local surveys | LinkedIn | Sparse data, dollarization adjusts |
| Kazakhstan/AIFC | Mercer CIS, Hays, AIFC peer comp | LinkedIn | Strong for senior, weaker for IC |
| Pakistan | Mercer Asia, Hay, LinkedIn | local recruiter networks | Volatile due to PKR moves |
| Cross-region | Carta, Pave (where private firm data available) | - | Best for tech-startup comparisons |

For specialized roles (e.g., country manager, principal engineer) where market data is thin, hiring manager + recruiter triangulate from offer history, candidate counter-offer patterns, and competitive intelligence.

Pakistan and Lebanon require currency-stability adjustments. Pakistan bands track USD-equivalent ranges with quarterly PKR conversion based on rolling 90-day average rates. Lebanon bands are USD-denominated given LBP impracticality.

## 3. Geographic Differentials and Pay Philosophy

SalisAuto applies a country-of-residence pay philosophy with geo differentials:

```
GEO DIFFERENTIAL TABLE (vs UAE base = 1.0)
UAE (Abu Dhabi, Dubai):    1.00
Kazakhstan (Almaty):       0.65
Lebanon (Beirut):          0.45
Pakistan (Karachi/Lahore): 0.30
Pakistan (other cities):   0.25
Remote (other):            case-by-case
```

This means a Senior IC role at UAE midpoint $98K has Almaty midpoint ~$64K, Beirut ~$44K, Karachi ~$29K. Differentials reflect cost-of-labor (not cost-of-living) for the comparable role in each market.

Philosophy choices documented:
- We pay competitive in the local market, not "global remote" rates.
- We adjust geo if employee relocates (60-day notice, prospective only).
- We do not surprise-cut on currency moves; we adjust on annual refresh.

This philosophy is contested in some quarters (employees argue for global rates); the trade-offs are explicit and reviewed annually by the executive team.

## 4. Annual Refresh Cycle

The annual refresh cycle:

```
Sep:  Market data collected, multi-source triangulation
Oct:  Draft bands prepared by Comp team, reviewed with HRBPs
Nov:  Comp Committee approves new bands + budget envelope
Dec:  Bands published internally to managers
Jan:  Merit and band-adjustment increases effective
```

Comp Committee membership: CFO, CHRO, CRO/CTO (rotating), VP People Ops. The Committee reviews:
- Market movement (typically 3-6% in UAE, higher in Pakistan due to inflation).
- Internal equity (compa-ratio distributions by demo group, geo, function).
- Budget envelope (merit pool, promotions, equity refresh).
- Specific exceptions (roles where market moved faster than 6%).

## 5. Off-Cycle Adjustments and Exceptions

Off-cycle adjustments are restricted but possible:

- **Market correction:** A role's market moved >10% in 6 months (e.g., AI/ML engineers in 2024-2025). Off-cycle band adjustment with executive approval.
- **Country macro shock:** A country's currency collapsed or inflation spiked >30%. Off-cycle adjustment to maintain real purchasing power for affected employees.
- **Promotion / level change:** Band changes when employee level changes, off-cycle.
- **Internal transfer with geo move:** Band changes to new-geo band, 60-day notice.
- **Retention case:** Employee with credible outside offer; case-by-case, requires CHRO + CFO approval, documented business justification.

Exceptions tracking: every exception logged, reviewed by Comp Committee monthly, aggregated annually. Pattern of many exceptions in a band suggests the band itself needs revision.

## 6. Transparency and Communication

SalisAuto's transparency posture has three layers:

1. **Band structure transparent.** All employees see the band structure (job family, levels, mid-points) for their role.
2. **Their position in band visible.** Each employee sees their own compa-ratio (current salary / midpoint).
3. **Other individuals' specific pay NOT public.** Aggregate distributions (median by level, by function) published; individual salaries private.

```
EMPLOYEE PAY DASHBOARD (illustrative)
+-------------------------------------------+
| Your role: Senior IC (IC4)                |
| Your geo: UAE                             |
| Band: $78K - $98K - $118K                 |
| Your salary: $94K                         |
| Your compa-ratio: 0.96 (target range 0.9-1.1) |
| Your next review: Jan 2027                |
+-------------------------------------------+
```

Communication includes:
- Annual all-hands segment on pay philosophy.
- Manager training on how to talk about pay.
- Formal channel for pay-equity concerns (escalation to HRBP + People Ops).
- Annual pay equity audit results published in aggregate.

## Use Cases

**UC-1: Annual refresh for engineering bands.** September data shows UAE senior engineer market moved 5.5%. Comp team proposes 5% midpoint shift; Comp Committee approves with note about specialized AI/ML sub-band moving 9%. Bands updated in HRIS December 1; merit budget calibrated to support compa-ratio maintenance.

**UC-2: Pakistan inflation off-cycle adjustment.** Q2 2026 PKR depreciates 15% and CPI rises 22%. Off-cycle review approves a one-time 12% adjustment for Pakistan-resident employees to maintain real purchasing power, plus accelerated annual review date. Communication delivered by Country Manager with CHRO context.

**UC-3: Retention exception for AIFC engineer.** Senior engineer in Almaty receives outside offer at 30% premium. Manager documents business case (key technical lead on flagship project), CHRO + CFO approve a 22% retention adjustment + accelerated equity refresh. Exception logged, pattern reviewed against AIFC engineer band - confirms band needs refresh at next cycle.

## Related Topics

- Document 21: Remote-First Culture Design
- Document 22: Employee Referral Program
- Document 23: Manager-of-Manager Development
- Document 24: Performance Calibration Process

## Sources

- Mercer ME / Mercer CIS / Mercer Asia compensation surveys
- Aon Radford global tech survey
- Korn Ferry Hay compensation data
- Carta and Pave private-company comp data
- LinkedIn Talent Insights
- SalisAuto Compensation Philosophy Statement 2025
- Internal pay equity audit 2025

## Audiences

CFO, CHRO, Compensation Committee, People Ops, HRBPs, All Managers, Finance (budget), Legal (pay equity compliance).
