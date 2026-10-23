# Customer Segmentation Strategy at SalisAuto and SLIS-GMS

## Executive Summary

SalisAuto and SLIS-GMS serve a heterogeneous customer base — individual vehicle owners, SME fleets, large corporate fleets, government accounts, insurers, OEMs, and a growing channel of resellers — across a wide range of geographies, vehicle types, and digital maturities. Treating that population as one undifferentiated market wastes acquisition spend, blunts product roadmaps, and produces uninformative success metrics. This document specifies the segmentation framework we use: a multi-axis primary segmentation by vertical, size, and digital maturity, a behavioural RFM (Recency, Frequency, Monetary) overlay for retention and expansion, and an explicit treatment for outliers. We describe how each segment is operationalised across marketing, sales, customer success, product, and finance.

## Table of Contents

1. Why Segment, and Why Not Over-Segment
2. The Primary Segmentation: Vertical × Size × Maturity
3. The Behavioural Segmentation: RFM and Health Score
4. Operationalisation Across Functions
5. Segment Migration and Lifecycle
6. Pitfalls and Anti-Patterns
7. Practical Use Cases
8. Related Topics
9. Sources
10. Audiences

---

## 1. Why Segment, and Why Not Over-Segment

The case for segmentation is straightforward: different customers want different things, at different price points, with different sales cycles and different success criteria. Treating an insurer with 80,000 claims a year the same as an individual selling a used Camry is not just inefficient, it produces a product that serves neither well.

The case against over-segmentation is equally important. A segmentation with 47 buckets, 6 of which contain more than a handful of customers, is useless. The operating teams cannot internalise it; the marketing automation cannot personalise to it; the product cannot ship 47 variants of anything. Useful segmentation has roughly 6–12 active segments, with clear rules for assignment and clear consequences attached to each.

The discipline is to choose segmentation axes that:

- Are observable from data we already have (or can collect cheaply)
- Predict actual differences in customer behaviour or economics
- Map to actions our operating teams can take differently
- Are stable enough that customers do not flicker between segments

## 2. The Primary Segmentation: Vertical × Size × Maturity

The primary segmentation has three axes. Each axis has 3–4 values. Not every combination is occupied.

### 2.1 Axis 1: Vertical

| Vertical | Description |
|---|---|
| Consumer | Individual vehicle owners, end consumers |
| SME Fleet | 5–50 vehicles, no dedicated fleet manager |
| Enterprise Fleet | 50+ vehicles, dedicated fleet operations |
| Government | Ministry, municipal, GACA, defence |
| Insurer | Insurance company partner consuming SLIS-GMS services |
| OEM | Original equipment manufacturer partner |
| Reseller | Channel partner reselling our services |

### 2.2 Axis 2: Size (Modulated by Vertical)

Size is measured in our consumption units (vehicles serviced, claims volume, GMV through our platform). The values are: Micro / Small / Mid / Large / Strategic. The thresholds differ per vertical (a "Mid" Insurer is much larger than a "Mid" SME Fleet by any absolute measure) and are reviewed annually.

### 2.3 Axis 3: Digital Maturity

| Level | What "looks like" |
|---|---|
| L0 — Walk-in | Engages by physical visit and phone, no app, no online account |
| L1 — App-aware | Has the app installed, uses for status checks, still phones for transactions |
| L2 — Self-serve | Performs most routine transactions through the app or web |
| L3 — API-native | Integrates our APIs into their own systems (fleets, insurers, OEMs) |

Digital maturity is a strong predictor of cost-to-serve, cross-sell rate, and churn risk. It also evolves — most L0 customers move to L1 within a year of first engagement, and our segment dashboards track that motion.

### 2.4 Occupied Segments

The fully-enumerated 7 × 5 × 4 product has 140 cells. The occupied cells are about 24. The four segments that drive the bulk of our economics:

| Segment label | Vertical / Size / Maturity | % revenue (illustrative) |
|---|---|---|
| Mass consumer | Consumer / Micro+Small / L1+L2 | 28% |
| SME fleet | SME Fleet / Small+Mid / L1+L2 | 19% |
| Strategic insurer | Insurer / Large+Strategic / L3 | 22% |
| Enterprise fleet | Enterprise Fleet / Mid+Large / L2+L3 | 14% |

The remaining ~17% is distributed across smaller and emerging segments (Government, OEM partner channels, reseller).

## 3. The Behavioural Segmentation: RFM and Health Score

RFM (Recency, Frequency, Monetary) is the workhorse behavioural overlay. It is independent of the primary segmentation and applies within each primary segment.

### 3.1 Recency

Days since the customer's last meaningful interaction. "Meaningful" is segment-specific: for Mass consumer it is a service visit, for Strategic insurer it is a transaction-volume check-in, for SME fleet it is a service or claim.

### 3.2 Frequency

Interactions in a rolling 12-month window. Buckets: 1, 2-3, 4-6, 7-12, 13+.

### 3.3 Monetary

Revenue contribution in a rolling 12-month window, indexed within segment (so that an RFM-M5 SME fleet is not directly compared to an RFM-M5 strategic insurer).

### 3.4 The RFM Score

Each axis is bucketed 1–5; the composite is a three-digit string (e.g., 543 = recent, frequent, high spend). The strategic uses:

| Composite | Treatment |
|---|---|
| 5xx (very recent) | Default; in-product engagement |
| 4xx | Slight increase in re-engagement effort |
| 3xx | Win-back motion begins |
| 2xx (long gap) | Win-back campaign; possible discount |
| 1xx | Archive after one win-back attempt |
| xx5 (high spend) | Strategic account flag for review |

### 3.5 Health Score Cross-Reference

File 11 in this theme covers customer health score design. The RFM segment and the health score are cross-referenced — a customer who is RFM-554 but health-red is treated as at-risk despite the strong RFM, because the health signals are more leading.

## 4. Operationalisation Across Functions

Segmentation is only useful if functions treat segments differently. The matrix below specifies what each function does with each segment.

### 4.1 Marketing

| Segment | Acquisition channel | Content theme |
|---|---|---|
| Mass consumer | Performance (paid social, paid search) | Speed, trust, price |
| SME fleet | LinkedIn, partner channels | Fleet TCO, uptime |
| Strategic insurer | Direct outreach, industry events | Embedded service, claims throughput |
| Enterprise fleet | Account-based marketing | Reliability, SLA, integration |

### 4.2 Sales

Self-service is the default for Mass consumer and the smaller SME tier; an SDR-led motion for Mid SME; a named-account model for Large and Strategic across all verticals.

### 4.3 Customer Success

Pooled CS for Mass consumer (driven by content, community, and product); 1-to-many CSM coverage for SME fleet; named CSM coverage for Large; strategic account management (file 14) for Strategic.

### 4.4 Product

The product roadmap is segmented: high-priority items are explicitly tagged with the segments they serve. A feature shipped only for Strategic insurers, with no roadmap impact for Mass consumer, is accepted; a feature that consumes general capacity without serving any priority segment is challenged.

### 4.5 Finance

Pricing (file 17) is differentiated by segment. Discounting policy is differentiated by segment. Collection terms are differentiated by segment.

## 5. Segment Migration and Lifecycle

Segments are not static. A customer's segment changes; a healthy go-to-market motion produces migrations from lower-value to higher-value segments.

```
L0 Consumer ──app installs──> L1 Consumer ──repeat usage──> L2 Consumer
        │
        └──vehicle count grows──> SME Fleet ──claim integration──> Insurer-via-channel
```

The segment dashboard tracks monthly cohort migration. The key migration metrics:

- L0 → L1 / L2 conversion within 6 months of acquisition
- Mass consumer → SME fleet (customer becomes business)
- SME fleet → Enterprise fleet (growth)
- Within-segment expansion (cross-sell to additional products)

A successful go-to-market produces visible motion in this graph. A stagnant graph is a signal that the activation, expansion, and account growth motions need attention.

## 6. Pitfalls and Anti-Patterns

### 6.1 Over-Segmentation

Adding axes does not improve utility past a point. The team has been burned by attempts to segment on "intent" or "psychographic" inputs that turn out to be unstable or unmeasurable.

### 6.2 Vanity Segmentation

"VIP" segments that do not have a real operational consequence are noise. If we define a VIP segment, the VIP segment gets actually different treatment, materially.

### 6.3 Segment-Locking

A segmentation that prevents motion ("you're in the SME segment so you can't access the enterprise feature") is a self-imposed expansion ceiling. Segments are organising lenses, not gates.

### 6.4 Mismatched Segmentation Across Functions

If marketing thinks "premium consumer" is a real segment and product does not, the experience the segment receives is incoherent. The segmentation has to be shared across functions or it should not exist.

### 6.5 RFM Without Action

RFM scores that nobody acts on are dashboards, not decisions. Each RFM cohort has an owner and a documented treatment.

## 7. Practical Use Cases

**Use Case 1: Acquisition Budget Re-Allocation**

The growth team is allocating Q3 acquisition budget. The segment-level CAC and LTV table shows that SME fleet is yielding 3.1x LTV/CAC while a planned Mass consumer push is at 1.4x. The budget is re-weighted toward SME with a documented hypothesis ("this is sustainable for the next two quarters before saturation"). Mass consumer keeps a smaller, brand-supportive budget.

**Use Case 2: Product Prioritisation Disagreement**

Two teams disagree on a feature. The proposed feature serves Strategic insurer and Enterprise fleet only. The segment revenue table shows those two segments together contribute 36% of revenue and 51% of margin; the team that wanted a Mass-consumer feature concedes priority. The Mass-consumer feature gets quarter-later allocation.

**Use Case 3: A Mass Consumer Migrates to SME Fleet**

A single-car customer adds her husband's car, then her brother-in-law's small delivery van, then converts a small fleet from a competitor. Within nine months she is a 12-vehicle SME fleet customer. The segment migration alert fires when she crosses 5 vehicles; she is assigned a CSM, the pricing is re-quoted on the SME schedule, and the marketing-automation track shifts. Her LTV roughly triples in the following year.

## 8. Related Topics

- File 11: Customer health score design (cross-reference for risk)
- File 12: Quarterly business review template (segment-aware)
- File 14: Strategic account management (Strategic segment treatment)
- File 17: Pricing packaging redesign (segment-differentiated pricing)
- File 18: Customer advocacy metrics (segment-aware)
- File 19: Customer data platform (segment computation)

## 9. Sources

- McCarthy & Perreault, segmentation framework
- Internal go-to-market planning v2026, segment cuts
- HBR, "Segmenting B2B Markets" series
- Customer Lifetime Value academic literature
- Internal LTV/CAC studies, FY24 and FY25

## 10. Audiences

- **Primary**: Marketing, Sales, Customer Success leadership
- **Secondary**: Product Management, Finance, Strategy
- **Tertiary**: Executive (segment-level dashboards), Board (annual review)
