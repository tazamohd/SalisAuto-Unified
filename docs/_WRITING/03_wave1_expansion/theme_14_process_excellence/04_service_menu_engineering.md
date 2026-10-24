# Service Menu Engineering: Pricing, Bundles, Rationalization, Sunsetting

## Executive Summary

The service menu is the most under-managed strategic asset in a typical Saudi garage. Most owners inherit a price list, increase prices annually by some percentage, and never analyze which services are actually driving the business, which are losing money, which are confusing customers, or which should be sunset entirely. Service Menu Engineering is the deliberate analysis of the menu as a portfolio — identifying the high-margin/high-volume "stars," the low-margin/high-volume "workhorses," the high-margin/low-volume "specialties," and the low-margin/low-volume "candidates for retirement." It also designs *bundles* that increase average ticket value, sets *competitive pricing* anchored to defensible benchmarks, and *rationalizes* the catalogue so advisors can sell it credibly. This document walks through the full SalisAuto Menu Engineering methodology: data preparation, the four-quadrant portfolio analysis, competitive price benchmarking in the Saudi market, bundle design principles with concrete examples, the rationalization process and sunset criteria, governance to keep the menu current, and the linkage to advisor scripting and upsell discipline covered in sub-topic 05. Properly executed menu engineering typically lifts gross margin by 4-8 percentage points and average repair-order value by 18-25%.

## Table of Contents

1. The Strategic Case for Menu Engineering
2. Data Preparation
3. The Four-Quadrant Portfolio
4. Competitive Pricing in the Saudi Market
5. Bundle Design Principles
6. Catalogue Rationalization
7. Sunset Criteria
8. Pricing Governance and Cadence
9. Implementation in SalisAuto
10. Use Cases
11. Related Topics
12. Sources
13. Audiences

---

## 1. The Strategic Case for Menu Engineering

In restaurant economics — where menu engineering as a discipline originated — the analyst studies which dishes drive the business and which drag it down. The principle transfers directly to service: each menu item has a margin, a volume, a customer-experience profile, and a strategic role. Treating the menu as a portfolio rather than a list reveals where economic value is created and where it is silently destroyed.

The argument applies with particular force in Saudi Arabia for three reasons. First, the market has been characterized by undifferentiated pricing: most garages copy each other and the dealers. The first garage to engineer its menu deliberately captures a margin advantage of meaningful size before the market closes the gap. Second, customer price sensitivity in KSA is paradoxical: customers will fiercely negotiate on a basic oil change while accepting a transparent premium on a Master Diagnostic without scrutiny. Menu design must respect that asymmetry. Third, fleet and B2B customers (rising as a share of Saudi service revenue) increasingly want clean, defensible service catalogues to plug into their procurement systems. A garage that cannot supply a structured menu loses these contracts to one that can.

## 2. Data Preparation

Menu engineering requires a clean data foundation. SalisAuto provides the Menu Analytics module that pulls together everything needed.

### 2.1 The Inputs

For each menu item over the analysis window (typically 12 months):

- Service code and description
- Number of times performed
- Total revenue
- Total cost (parts + labor at loaded cost)
- Average customer wait time
- Comeback rate on this service
- Customer satisfaction score
- Bay-hours consumed

A common discovery during data preparation is that the menu, as stored in the system, does not match the menu as actually performed. Advisors create one-off "custom" line items rather than using catalogue codes. The first task of menu engineering is often to clean this up so the data is representative.

### 2.2 The Calculations

For each item the analysis produces: gross margin %, gross margin SAR (revenue × margin %), revenue per bay-hour, comeback-cost-adjusted margin, and a composite portfolio score.

### 2.3 Segmentation

The analysis is cut multiple ways: overall, by customer segment (B2C, fleet, dealer), by vehicle class (light passenger, SUV, light commercial), by season (especially summer AC season). Different segments often justify different menus and different pricing.

## 3. The Four-Quadrant Portfolio

The classical menu engineering 2x2 plots each item by volume (horizontal) and margin (vertical), divided at the menu median for each axis.

```
                  HIGH MARGIN
                      ▲
                      │
        SPECIALTIES   │   STARS
        (high m, low  │   (high m, high v)
         vol)         │
                      │
   ◄──────────────────┼─────────────────► HIGH VOLUME
                      │
        DOGS          │   WORKHORSES
        (low m, low   │   (low m, high v)
         vol)         │
                      │
                  LOW MARGIN
```

### 3.1 Stars (High Margin, High Volume)

Stars are the heart of the business. Examples in a typical Saudi garage: 10K-mile mid-tier service packages on the highest-volume vehicle families, AC system service in summer, brake-pad-and-rotor combinations on popular models. Strategy: protect, promote, and ensure delivery quality is consistent. Marketing investment should over-index here.

### 3.2 Workhorses (Low Margin, High Volume)

Workhorses pay the bills. Examples: standard oil change, tire rotation, basic battery swap. Strategy: keep them in the menu but use them as anchors for upsell to Stars. Margin improvement comes through operational efficiency (Lean-driven cycle time reduction) rather than price increases customers will reject.

### 3.3 Specialties (High Margin, Low Volume)

Specialties are profitable but rare. Examples: ECU reprogramming, advanced electrical diagnostics, hybrid battery service. Strategy: ensure the technical capability exists, price confidently (the customer values the expertise), and invest in capability marketing to grow volume. These services build the workshop's reputation.

### 3.4 Dogs (Low Margin, Low Volume)

Dogs consume catalogue space, training, parts inventory, and advisor attention while delivering little. Examples: niche services for vehicles the workshop is no longer set up to handle, legacy fluid changes superseded by newer specifications, services where parts cost outpaced labor capacity to charge. Strategy: candidate for sunset (see section 7).

## 4. Competitive Pricing in the Saudi Market

Pricing without competitive intelligence is guessing. Pricing without margin intelligence is dangerous. The SalisAuto methodology runs both.

### 4.1 Benchmarking Methodology

SalisAuto maintains the Saudi Service Pricing Benchmark — a quarterly survey of advertised and quoted prices across 200+ garages in major cities. Customers receive the benchmark for their city and segment as part of the Excellence subscription. The benchmark covers:

- 38 standard services
- Five customer segments (independent garages — economy, independent — mid, branded service centers, dealers, premium specialists)
- Three city categories (Riyadh/Jeddah, Dammam/Khobar, secondary cities)

### 4.2 The Pricing Bands

For each service, the benchmark reports the 10th, 25th, 50th, 75th, and 90th percentile prices in the customer's segment. The customer can then choose their position deliberately: the 90th percentile is premium positioning that requires premium experience; the 50th is undifferentiated; the 25th is value positioning that requires operational efficiency.

```
Service: 10K Service Package (4-cyl petrol sedan)
Riyadh, Mid Independent Segment, Q1 2026

Percentile   Price (SAR)
  10th         265
  25th         310
  50th         355
  75th         420
  90th         495

Customer's current price: 310 (25th percentile)
Recommended price: 380 (between 50th and 75th)
Estimated margin uplift at current volume: SAR 188,000/year
```

### 4.3 Defensible Premium

Premium pricing requires defensible reasons. The garage must be able to articulate why it charges more. SalisAuto's pricing module helps the advisor explain: "This service includes 12 inspection points, a 6-month workmanship warranty, and a complimentary multi-point report." Customers reject premium pricing when it feels arbitrary; they accept it when the value is visible.

### 4.4 Vehicle-Class Adjustments

The same service code does not deserve the same price across vehicle classes. Brake service on an entry sedan is genuinely cheaper to deliver than on a heavy SUV; the menu must reflect this. SalisAuto's pricing engine supports multi-tier pricing per service per vehicle class.

### 4.5 Dynamic Pricing for Peak/Off-Peak

Some workshops experiment with off-peak pricing (Sunday-Tuesday discounts to fill bays). The data on Saudi customer response is mixed: price-sensitive segments respond, premium segments do not. SalisAuto's recommendation is to use off-peak pricing only on Workhorse services and only with clear messaging.

## 5. Bundle Design Principles

Bundles increase average ticket size, simplify the advisor's job, and create perceived value for the customer.

### 5.1 The Three Bundle Patterns

**The Service Package**: a logical group of services bundled at a small discount. Example: "10K Comprehensive" = oil change + tire rotation + multi-point inspection + brake fluid check + air filter check, priced 8-12% below the sum of individual prices. The discount is a fraction of the labor savings from doing them together.

**The Seasonal Bundle**: timed to weather and operating conditions. Example: "Summer Ready" = AC service + cooling system flush + cabin air filter + tire pressure check, sold heavily in May-July. Saudi summers create real customer demand for these.

**The Lifecycle Bundle**: timed to vehicle age or mileage. Example: "60K Major" = timing belt + water pump + serpentine belt + spark plugs, sold to vehicles entering the relevant mileage band. Mining the customer database to identify candidates for these bundles is a Specialty-level data play.

### 5.2 Bundle Margin Mechanics

A well-designed bundle has higher gross margin than the average of its components — because labor is more efficient when the work is done together, and because the bundle pulls in some Stars alongside the Workhorses. Bundles that simply add the components and apply a discount are margin-destructive. The discount should never exceed the genuine cost saving.

### 5.3 The Three-Tier Bundle Pattern

A proven pattern is to offer three tiers — Basic, Standard, Premium — for the same need. Behavioral economics shows that most customers will choose the middle option. Designing the middle option as the most profitable per ticket is a structural margin lever.

```
Vehicle Health Check Bundles — Example

  Basic      "Quick Check"        SAR  149   3 inspection points
  Standard   "Health Check"       SAR  295   18 inspection points, written report
  Premium    "Master Check"       SAR  450   34 inspection points, written report, photos, 90-day guarantee

  Choice distribution observed: 22% Basic, 58% Standard, 20% Premium
  Standard chosen 2.6x more often than Basic
```

### 5.4 Bundle Naming

Bundles need names a customer can repeat and an advisor can recommend without embarrassment. "Premium Diagnostic Package" works; "Diag-Pack-3" does not. Names should be in both Arabic and English with parallel marketing.

## 6. Catalogue Rationalization

The typical Saudi garage menu has accumulated 80-180 items over the years. Many overlap, many are obsolete, many are confusing to advisors. Rationalization is the discipline of reducing the catalogue to a deliberate, manageable set.

### 6.1 The Rationalization Process

The process runs as a 4-6 week project led by the operations manager with input from advisors and the lead technician:

1. **Inventory**: pull every menu item used in the last 24 months.
2. **Cluster**: group similar items.
3. **Decide**: for each cluster, choose the canonical version, deprecate variants, sunset Dogs.
4. **Document**: rewrite descriptions, clarify inclusions and exclusions, set prices.
5. **Train**: walk advisors through the new menu with role-plays.
6. **Migrate**: lock the system to the new catalogue; flag attempts to use old codes.

### 6.2 Target Catalogue Size

For a 10-bay general workshop, 60-90 menu items is a healthy target. Below 50 risks excluding legitimate services; above 100 risks confusion and advisor avoidance.

### 6.3 Description Discipline

Each item has a structured description: what is included, what is excluded, what the customer will experience, what the warranty covers, what the typical duration is. This description appears on the printed quote and on the customer portal. Structured descriptions reduce disputes and build trust.

## 7. Sunset Criteria

Not every service deserves to be on the menu forever. Sunset is the disciplined retirement of items that no longer earn their place.

### 7.1 The Sunset Triggers

A service is a candidate for sunset if any of the following apply:

- Volume below 4 services per month sustained for 6 months.
- Gross margin below 12% sustained for 6 months.
- Comeback rate above 15%.
- The skill required has been lost from the workshop and re-acquiring it is uneconomic.
- The parts required are no longer reliably available.
- A superior bundle has absorbed the use case.

### 7.2 The Sunset Process

Sunsetting is not silent removal. The process: (1) the candidate is flagged; (2) the operations manager confirms the sunset; (3) any current customers in active relationship for this service are notified personally; (4) the item is moved to "Available on Request" status for 90 days; (5) after 90 days it is fully removed and the system blocks new orders.

### 7.3 Sunset Communication

Customers who relied on the service deserve a respectful note explaining the change and recommending alternatives. This is a small act of customer service that prevents reputational damage.

## 8. Pricing Governance and Cadence

Menu engineering is not a one-time project. It is an ongoing discipline.

### 8.1 The Annual Menu Review

Once a year, the operations manager runs a full menu engineering review: portfolio analysis, competitive benchmark refresh, bundle performance review, sunset list, new bundle proposals. The review concludes with an updated menu for the coming year.

### 8.2 The Quarterly Pricing Sync

Each quarter, prices are reviewed against the latest SalisAuto benchmark. Adjustments are typically modest — 2-5% on selected items — and timed to avoid customer-facing seasonality.

### 8.3 The Continuous Margin Watch

The SalisAuto BI module surfaces any menu item whose margin has drifted more than 5 percentage points from its planned level. Common causes: parts cost increases not passed through; labor consumption higher than estimated; supplier delivery surcharges absorbed silently.

### 8.4 Communication of Price Changes

Price changes are communicated in advance to repeat customers — at minimum a banner on the customer portal, ideally a personal message from the advisor. Surprise price increases at the counter are the largest single cause of CSAT drops.

## 9. Implementation in SalisAuto

The Menu Engineering module in SalisAuto exposes the entire methodology natively.

The Portfolio Analyzer plots the four-quadrant chart and flags items for promotion, repricing, bundling, or sunset. The Pricing Engine holds tiered pricing per service per vehicle class with a benchmark overlay. The Bundle Builder lets the operations manager construct, price, and publish a bundle in 15 minutes. The Sunset Workflow handles the 90-day candidate-to-retirement process with customer notification automation. The Margin Monitor tracks every item's actual margin against plan in near-real time.

```
SalisAuto Menu Engineering Workflow

  Portfolio Analyzer  ─→  Pricing Engine  ─→  Bundle Builder  ─→  Publish
        ▲                       ▲                   ▲              │
        │                       │                   │              ▼
        └─── Margin Monitor ────┴──── Benchmark Feed ──── Advisor Training
```

## 10. Use Cases

**Case 10.1 — Riyadh 8-bay garage menu reset.** Inherited 134-item menu; rationalized to 78 items over 5 weeks. Identified that 17 items had been performed fewer than 6 times in 18 months. Average RO value increased from SAR 1,120 to SAR 1,395 in the following quarter, primarily through bundle adoption.

**Case 10.2 — Dammam branded center bundle launch.** Designed three-tier "Vehicle Health Check" bundles. Standard tier became the most-sold item in the workshop within 3 months. Composite margin lifted 5.7 percentage points.

**Case 10.3 — Fleet contract win driven by menu.** A logistics fleet operator selected a SalisAuto customer over a competing garage because the customer could supply a structured, machine-readable service catalogue that plugged into the fleet's procurement system. The competing garage offered a PDF.

**Case 10.4 — Sunset that backfired.** A garage sunset a vintage-Mercedes service line without consulting a small but high-margin loyal customer base. Three customers churned to a competitor. Lesson incorporated into the sunset process: identify and consult any customer responsible for more than 10% of an item's volume before sunset.

**Case 10.5 — Premium-positioning case.** A workshop in north Riyadh deliberately moved menu pricing from the 50th to the 75th percentile, supported by visible upgrades in customer waiting area, advisor uniforms, and digital reports. Revenue +14% with bay volume flat — a pure margin play that succeeded because the experience changed alongside the price.

## 11. Related Topics

- Theme 14 / 05 — Upsell and Cross-Sell Scripts (the advisor delivery layer)
- Theme 14 / 07 — Customer Recovery Playbook (handling price objections)
- Topic 15 — Core Service Operations Workflows
- Topic 18 — Reporting and BI (portfolio analytics)
- Theme 06 — Brand and Marketing Assets (positioning the menu)

## 12. Sources

- Kasavana and Smith, *Menu Engineering: A Practical Guide to Menu Analysis* (1990)
- Lovelock and Wirtz, *Services Marketing* (8th ed., 2016)
- Nagle and Müller, *The Strategy and Tactics of Pricing* (6th ed., 2018)
- SalisAuto Saudi Service Pricing Benchmark (Quarterly publication, 2024-2026)
- Automotive Service Association portfolio analysis guidance
- SalisAuto field engagements 2023-2025

## 13. Audiences

- Operations Managers and General Managers
- Pricing and Commercial Analysts
- Service Advisors (downstream consumers of the menu)
- Marketing teams (positioning and promotion)
- Fleet and B2B sales teams
- SalisAuto Customer Success
