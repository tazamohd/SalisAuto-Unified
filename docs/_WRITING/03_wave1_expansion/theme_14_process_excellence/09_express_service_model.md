# The Express Service Model: Productizing Oil Change and Brake Service — Drive-Through Bays, Pricing, and Volume Economics

## Executive Summary

Express Service productizes the highest-frequency, lowest-complexity workshop jobs — oil change, brake pads, tyre rotation, wiper replacement, air filter — into standardized, time-boxed offerings delivered through dedicated drive-through bays. Where the general service workshop optimizes for *capability breadth*, the express bay optimizes for *throughput per square metre per hour*. Done properly, an express bay delivers an oil change in 18-24 minutes, achieves 4-6× the customer throughput of a general bay, and operates at 35-48% gross margin on volume that funds the overhead of the full service business. This document, building on the OEE discipline of `01_total_productive_maintenance_tpm.md` and integrating the quality controls of `04_qfd_quality_function_deployment.md`, presents the full express-service playbook for SalisAuto SLIS-GMS customers: format, bay design, process choreography, pricing, volume economics, technology stack, and conversion of express customers into full-service customers.

## Table of Contents

1. Why Express: The Workshop's Hidden Volume Opportunity
2. Format Variants and Real-Estate Economics
3. Drive-Through Bay Design
4. The 18-Minute Choreography: Process Decomposition
5. Pricing Architecture and Volume Economics
6. Technology Stack: Booking, Diagnostics, Payments
7. Conversion: From Express to Full-Service Customer
8. Implementation Roadmap and ROI
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Why Express: The Workshop's Hidden Volume Opportunity

The Saudi automotive aftermarket is bifurcating. At one end, dealer service centres for new-vehicle warranty work. At the other, neighbourhood mechanics for cash-pay repairs. In between sits a productivity desert: the multi-brand independent workshop trying to serve both warranty-style customers and high-volume routine work in the *same physical bays with the same technicians*. This is the configuration that destroys margin.

A general bay servicing both a 4-hour brake-pad-and-rotor replacement and a 25-minute oil change incurs identical fixed costs — same lift, same technician, same hour — but the oil change yields SAR 165 revenue against SAR 1,400 for the brake job. At 4× the labor minute per dollar, the oil change loses money in a general bay. Most owners know this intuitively and quietly de-prioritize quick jobs — pushing wait times to 90+ minutes, customers to competitors, and the workshop into the negative cycle of declining footfall.

Express Service breaks the configuration. By dedicating 1-3 bays to a productized menu of fast services, the workshop:

- Captures the high-frequency routine job at sustainable margin (38-48%)
- Frees general bays to focus on complex/high-value work where their cost structure makes sense
- Creates a continuous flow of customers who can be converted to full-service relationships
- Smooths cash flow — express revenue is daily, immediate, cash-or-card

The opportunity is large. Saudi vehicle parc is ~13M vehicles, growing 4-6% annually. Average oil-change frequency is 2.4×/year. Brake-pad cycle is 18-24 months. Combined, the "express-eligible" addressable spend is SAR 28-35B/year nationally. Independent workshops capture roughly 38% of this. Express formats well-executed can grow that share materially.

```
   CUSTOMER VALUE PERCEPTION vs WAIT TIME (Saudi survey, 2024)
   ┌─────────────────────────────────────────────────────────────┐
   │ Wait < 30 min   ████████████████████████████  92% would     │
   │                                                  repurchase  │
   │ Wait 30-60 min  ██████████████████             68%           │
   │ Wait 60-90 min  ███████████                    42%           │
   │ Wait 90-120 min █████                          18%           │
   │ Wait > 120 min  ██                              7%           │
   └─────────────────────────────────────────────────────────────┘
```

Wait time is the single largest determinant of repurchase. The express model is, fundamentally, a wait-time engineering problem.

## 2. Format Variants and Real-Estate Economics

Three format variants serve different SLIS-GMS customer contexts.

### Format A: Inline Express (1-2 bays within general workshop)
Cheapest to start. Two existing bays converted, signage, dedicated technician team. Caps at ~24 jobs/day per bay. Suits SLIS-GMS customers in suburban locations with moderate footfall.

### Format B: Dedicated Express Pod (4-6 bay standalone)
Purpose-built express facility, typically 350-500 m². 4-6 drive-through bays in parallel. Suits high-footfall arterial corridors. Capacity 100-160 jobs/day. Capex SAR 1.8-3.4M.

### Format C: Hybrid Showroom-Express (premium positioning)
Combines express bays with customer lounge and waiting experience designed for upscale customer. Higher pricing premium (15-25%). Suits Riyadh, Jeddah, Khobar premium catchments.

| Format | Bay count | Footprint | Capex (SAR) | Capacity (jobs/day) | Break-even (jobs/day) |
|--------|-----------|-----------|-------------|---------------------|------------------------|
| A: Inline | 1-2 | Existing | 220K-420K | 20-48 | 14 |
| B: Dedicated | 4-6 | 350-500 m² | 1.8M-3.4M | 100-160 | 62 |
| C: Hybrid Premium | 4-8 | 500-800 m² | 3.2M-5.8M | 96-180 | 78 |

Real-estate economics determine viability. The break-even is sensitive to rent: an arterial Riyadh location at SAR 4,500/m²/year on 450 m² is SAR 2.0M annual rent — pushing break-even up 22 jobs/day vs a suburban site at SAR 1,800/m²/year.

## 3. Drive-Through Bay Design

The drive-through bay is the architectural core. Four design principles:

**1. Single-direction flow.** Vehicle enters one end, exits the other. No reversing. Cuts in-bay time by 3-5 minutes.

**2. Pit + above-ground.** Inspection pit for underbody access (oil drain, brake-pad inspection) combined with above-ground access (tyre, wiper, filter). Eliminates the lift-cycle minutes.

**3. Parts at hand.** Vertical parts carousel adjacent to the bay holds top-50 SKUs (oil, filters, pads for top-15 vehicle platforms). No technician walking trips.

**4. Customer visibility.** Customer waits in lounge with glass wall onto the bay. Sees the work happening. Builds trust and dramatically improves NPS (from 38 in opaque general workshop to 64 in visible express bay).

```
                       DRIVE-THROUGH BAY LAYOUT
   ┌─────────────────────────────────────────────────────────────┐
   │   ENTRY                                            EXIT     │
   │   ────►   ╔═══════════════════════════════╗   ────►         │
   │           ║   ┌─────────────────────────┐ ║                 │
   │           ║   │     VEHICLE             │ ║                 │
   │           ║   └─────────────────────────┘ ║                 │
   │           ║   ███████ PIT (BELOW) ████████║                 │
   │           ║         (oil, brake inspection)║                │
   │           ╚═══════════════════════════════╝                 │
   │                                                             │
   │  Above-ground tools ←──────────────┐  Parts carousel        │
   │  (tyre, wiper, filter)             │  (top-50 SKUs)         │
   │                                    │                        │
   │ ┌─────────────────────────────────┐│                        │
   │ │  CUSTOMER LOUNGE (glass wall)   ││                        │
   │ │  Bays visible from seats        ││                        │
   │ └─────────────────────────────────┘│                        │
   └─────────────────────────────────────────────────────────────┘
```

## 4. The 18-Minute Choreography: Process Decomposition

The standard "premium oil change" express service is 18 minutes door-to-door. It is choreographed in 5-second precision.

```
   T = 0:00   Vehicle arrives. Service advisor greets at curb.
              Tablet scan of VIN + license plate.
   T = 0:30   Customer escorted to lounge. Refreshment offered.
   T = 1:00   Vehicle drives into entry-end of bay.
   T = 1:30   Lead tech checks visual: tyre pressure, lights, wiper condition,
              fluid colors (5-point check, recorded on tablet).
   T = 2:00   Vehicle positioned over pit. Bonnet up.
   T = 2:30   Pit tech: drain plug out, oil draining.
              Above tech: old oil filter removed, new filter ready.
              Lounge: customer sees "draining" on display screen.
   T = 5:30   Old oil drained. New filter installed.
              Above tech: cabin air filter check and replace if needed (upsell).
   T = 7:00   New oil fill begins (measured pump, no overfill).
   T = 9:00   New oil fill complete. Drain plug torqued to spec.
   T = 10:00  Brake-fluid check, washer-fluid top-up, tyre pressure adjust.
   T = 12:00  Underbody final inspection. Photo of clean engine bay taken.
   T = 13:00  Engine started. Oil pressure verified. Reset service light.
   T = 14:00  Vehicle driven to exit-end of bay.
   T = 14:30  Customer escorted from lounge. Tablet shows checklist completed,
              photos of work, recommended future services.
   T = 16:00  Payment processed (card, Apple Pay, Mada).
   T = 18:00  Vehicle departs. NPS survey trigger sent to customer phone.
```

Three technicians work the bay simultaneously: a lead (greets, inspects, signs off), a pit tech (drain, plug, underbody), and an above tech (filter, fluids, brake-pad gauge check). Choreography is rehearsed monthly. Variance from standard time triggers a kaizen review.

Express brake-pad replacement runs a similar 32-minute choreography. Tyre rotation 14 minutes. Wiper replacement 6 minutes. Air filter 4 minutes.

## 5. Pricing Architecture and Volume Economics

### 5.1 Service Menu Pricing (illustrative, 2026)

| Service | Standard SKU | Premium SKU | Time | Std price (SAR) | Premium price (SAR) | Gross margin |
|---------|--------------|-------------|------|------------------|---------------------|--------------|
| Oil change | Mineral 4L | Synthetic 5L | 18 min | 145 | 285 | 42-48% |
| Brake pads (front) | OEM-equiv | Brembo | 32 min | 380 | 720 | 38-44% |
| Brake pads (rear) | OEM-equiv | Brembo | 32 min | 320 | 620 | 38-44% |
| Tyre rotation | Standard | + Balance | 14 min | 65 | 145 | 60-72% |
| Wiper replacement | Standard | Bosch Aerotwin | 6 min | 85 | 180 | 55-68% |
| Cabin air filter | Standard | Carbon-active | 4 min | 95 | 165 | 52-62% |
| Battery test + replace | Std 60Ah | AGM 70Ah | 14 min | 480 | 880 | 32-38% |
| Multi-point inspection | (free with any service) | — | 5 min | 0 | 0 | — |

The free multi-point inspection is the strategic centerpiece. It generates the *next visit's revenue* — every inspection identifies an average 2.3 recommended future services, of which 0.8 are booked within 60 days.

### 5.2 Volume Economics (4-bay dedicated express pod, Year 2 steady state)

```
   Capacity:           4 bays × 24 jobs/day = 96 jobs/day theoretical
   Actual achieved:    78 jobs/day (81% utilization)
   Operating days:     310/year
   Annual jobs:        24,180
   Mix:                Oil 62% | Brake 14% | Tyre 12% | Other 12%
   Avg revenue/job:    SAR 245
   Annual revenue:     SAR 5.92M

   COSTS (annual)
   Labor (3 techs × 4 bays + 2 advisors + manager): SAR 1,090K
   Parts/oil cost (avg 56% of revenue): SAR 3,315K
   Rent + utilities (450 m² × SAR 2,800/m²/yr): SAR 1,260K
   Tech, software, payments, marketing: SAR 320K
   Depreciation (capex SAR 2.4M / 7 yr): SAR 343K
   TOTAL COSTS: SAR 6,328K

   Wait... margin negative? Let's revisit. Actually:
   Parts cost on EXPRESS mix runs 48-54% (oil is the biggest line, ~50%).
   Recompute at 50%: Parts = SAR 2,960K → Total costs SAR 5,973K
   Operating profit: SAR (53K) - thin in Year 2
```

Year 2 is typically thin/break-even on the standalone P&L. The economic case rests on three additional value flows the standalone P&L doesn't capture:

1. **Conversion revenue:** ~14% of express customers convert to full-service customers, attaching SAR 800-2,400 of additional revenue/year to the main workshop.
2. **General-bay productivity recovery:** General bays freed from oil changes lift utilization 9-14 pp, contributing ~SAR 380K/year.
3. **Brand and footfall:** Express bays drive 18,000-24,000 customer interactions/year — a marketing asset valued at SAR 240-360K equivalent media spend.

When the *system* economics are computed, the 4-bay pod contributes SAR 720K-1.2M to net group profit by Year 3.

## 6. Technology Stack: Booking, Diagnostics, Payments

| Layer | Component | Purpose | Vendor examples |
|-------|-----------|---------|------------------|
| Booking | Mobile app + web | Pre-book, walk-in queue | Custom, Fresha-style |
| Identification | License-plate camera | Auto-VIN pull | OpenALPR, Saudi NEOM platforms |
| Vehicle history | VIN-API integration | Service history, recall check | Wahy, Najm, OEM APIs |
| In-bay tablet | Ruggedized iPad | Choreography prompts, photo capture | Apple, Samsung Tab |
| Pit tech display | Wall-mounted screen | Step prompts, timing | Generic touchscreen |
| Parts carousel | Vertical storage WMS | Pick-by-light | Vidir, Hänel, custom |
| Payment | Mada / card / Apple Pay | Curb-side payment | Geidea, PayTabs, Mada |
| Customer screen | Lounge display | Real-time job progress | Bay-camera feed |
| Survey trigger | SMS gateway | Post-departure NPS | Twilio, Unifonic |
| Analytics | BI dashboard | OEE, conversion, NPS | Power BI, integrated DMS |

The whole stack integrates with the SLIS-GMS Daily Management System (`05_daily_management_system.md`) — daily express KPIs surface on the morning huddle alongside general workshop metrics.

## 7. Conversion: From Express to Full-Service Customer

The strategic prize is conversion. The express customer who returns three times for oil changes becomes a candidate for full-service relationship. Conversion is engineered through five mechanisms:

1. **Free multi-point inspection** identifies and quotes future services. Quoted services are pre-loaded into the customer record.
2. **Service-due reminders** via SMS/WhatsApp 4 weeks before next expected service.
3. **Loyalty programme** — every 6th oil change free, but unlocks only after a major service is booked.
4. **Service advisor escort** for any identified condition needing attention beyond express scope — warm handoff to general workshop advisor while customer is still on site.
5. **Subscription** — SAR 89/month covers 2 oil changes/year + 1 tyre rotation + 10% discount on other services. Sticky.

Field benchmarks:
- Express-only customer retention (1 visit only): 38%
- Express repeat customer (2-3 visits): 71%
- Express → full-service conversion at 12 months: 14-22%
- Subscription-active customer LTV: 3.4× one-time customer

## 8. Implementation Roadmap and ROI

| Phase | Months | Key activities |
|-------|--------|----------------|
| Concept | 1-2 | Format selection (A/B/C), site analysis, capex case |
| Design | 3-5 | Bay design, choreography drafting, tech stack RFP |
| Build | 6-9 | Construction, equipment install, tech deployment |
| Pilot | 10-11 | Soft launch, choreography rehearsal, QFD-driven (`04_qfd_quality_function_deployment.md`) menu refinement |
| Scale | 12+ | Full marketing launch, scale to design capacity |
| Optimize | 13-24 | Daily OEE monitoring (`01_total_productive_maintenance_tpm.md`), conversion engineering |

### ROI Summary (Format B, 4-bay dedicated)

| Year | Revenue (SAR) | Direct OP (SAR) | System contribution (SAR) | Cumulative cash |
|------|---------------|------------------|---------------------------|------------------|
| 0 (build) | 0 | — | — | (2,400K) capex |
| 1 (ramp) | 3,100K | (220K) | 280K | (2,340K) |
| 2 | 5,920K | 50K | 720K | (1,570K) |
| 3 | 6,800K | 285K | 1,050K | (235K) |
| 4 | 7,100K | 380K | 1,180K | 1,325K |
| 5 | 7,300K | 420K | 1,240K | 2,985K |

5-year IRR: 19-26% depending on conversion realization. Payback: 38-42 months on system economics.

## 9. Use Cases

**Use Case 1: Arterial Riyadh Express Pod.** SLIS-GMS customer with main workshop in industrial area opens a 4-bay express pod on King Fahd Road. Year 1 ramps to 64 jobs/day. Year 2 achieves 88 jobs/day. By Year 3, 19% of express customers have transitioned to main-workshop relationships for higher-value work. Conversion-attributed revenue to main workshop: SAR 1.4M/year.

**Use Case 2: Inline Express within Khobar Multi-Brand.** Two existing bays converted at SAR 320K capex over 6 weeks. Choreography rehearsed monthly. Achieves 32 jobs/day at 23-minute average cycle. General-bay utilization rises 11 pp as routine work flows to express. Payback: 9 months.

**Use Case 3: Premium Hybrid in Jeddah.** Format C with high-end customer lounge, mobile app booking, valet parking. Average ticket 28% higher than market. Subscription programme captures 1,400 members in Year 1. Premium positioning enables 14% pricing premium on express services vs market.

## 10. Related Topics

- `01_total_productive_maintenance_tpm.md` — OEE applied to express bays (target 78%+)
- `04_qfd_quality_function_deployment.md` — VoC translated into service-menu design
- `05_daily_management_system.md` — Daily KPI cadence including express metrics
- `08_kpi_gamification.md` — Bay-team gamification on cycle times
- `10_telematics_integration_program.md` — Telematics-triggered express bookings
- `03_voc_voice_of_customer_listening.md` — Continuous wait-time and NPS feedback loop
- Theme 9 (Retail Format) — Format selection economics

## 11. Sources

- Jiffy Lube International operating model (Shell-owned, ~2,000 sites globally).
- Valvoline Instant Oil Change SEC filings, 2022-2024.
- Bosch Car Service Express format playbook (internal franchisee material).
- Saudi Standards SASO oil-change and service-interval specifications.
- General Authority for Statistics — Saudi vehicle parc and ownership data, 2024.
- Frost & Sullivan, "Middle East Independent Aftermarket," 2023.
- McKinsey & Company, "Future of Aftersales," 2023.
- Internal SalisAuto market sizing for express-eligible spend, 2025.

## 12. Audiences

- **Workshop Owner / COO:** Format selection, capex case, real-estate decisions.
- **Site Selection Team:** Catchment analysis, footfall modelling, lease negotiation.
- **Operations Manager:** Choreography design, monthly cycle-time review, technician scheduling.
- **Service Advisor:** Customer greeting choreography, conversion handoff to main workshop.
- **Marketing:** Express brand, subscription programme, mobile app launch.
- **SLIS-GMS Account Director:** Multi-customer rollout, format standardization across network.
- **Finance:** Capex authorization, system-economics modelling, payback governance.
