# SalisAuto Climate Disaster Planning — Heat, Sand, Flood

## Executive Summary

SalisAuto (SLIS-GMS) operates a SaaS platform serving Saudi Arabian automotive dealerships and workshops, with primary infrastructure in AWS me-south-1 (Bahrain) and physical service-bay customer sites distributed across the Kingdom. Climate-driven disruption — sustained 50°C+ summer heat stressing data-centre cooling, sandstorms degrading air-handling and outside-plant equipment, and flash flooding (Jeddah 2009/2011/2022 events) destroying ground-floor power and network gear — is no longer a tail risk; it is an annualised operational reality. This document specifies SalisAuto's climate-adapted business continuity programme: the physical-site risk register, the AWS regional cooling/availability dependencies, climate-trigger runbooks, RTO/RPO targets adjusted for heat-wave brown-out scenarios, and the cross-tenant assistance playbook used when customer workshops themselves are inundated. It is written for the COO, CISO, and Head of Customer Success and is aligned to ISO 22301:2019 §8.2 (BIA) and §8.4 (procedures), with reference to the Saudi National Risk Unit climate scenarios. The programme is exercised twice yearly: once before peak summer (May) and once before the rainy-season window (October).

## Table of Contents

1. Climate Risk Landscape for KSA Operations
2. Physical-Site Risk Register
3. AWS Regional Climate Dependencies
4. Heat-Wave Runbook (HW-001)
5. Sandstorm Runbook (SS-001)
6. Flooding Runbook (FL-001)
7. Cross-Tenant Climate Assistance
8. Governance, Exercising, and Insurance
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Climate Risk Landscape for KSA Operations

### 1.1 The three named climate hazards

SalisAuto's climate-adapted BCP recognises three named hazards that materially affect the platform's availability or its customers' ability to use it:

| Hazard | Frequency | Geography | Primary impact |
|--------|-----------|-----------|----------------|
| Heat wave (>48°C ambient, >7 days) | Annual, June–August | Whole Kingdom; worst in Riyadh, Hail, Eastern Province | AWS cooling pressure; outside-plant ISP failure; workshop bay shutdowns |
| Sandstorm (PM10 > 1,000 µg/m³) | 5–15 events/year | North and Central KSA worst; Jeddah secondary | Air-handler clogging at data centres; fibre-optic visibility degradation; staff respiratory illness |
| Flash flood | 1–3 events/year | Jeddah (worst), Riyadh, Tabuk | Ground-floor power loss at customer sites; road closures affecting field engineers; mosque-roof-style runoff into workshops |

Each hazard carries an associated cascade: heat causes brown-outs causing UPS exhaustion causing unplanned database failover; sandstorms cause fibre microbends causing latency causing customer-perceived "the system is slow"; floods cause customer-site total losses causing surge demand on SalisAuto's emergency-restore service.

### 1.2 Climate trend pressure

The Saudi Green Initiative climate projections and the NCM (National Centre for Meteorology) historical data both indicate the heat-wave envelope is expanding: peak temperatures in Riyadh have exceeded 50°C in 4 of the last 7 summers; the historical mean was 1 in 7. Sandstorm frequency has roughly doubled since 2015. Jeddah flood events that were 1-in-50-year hydrology in the 1990s now recur on a 1-in-10-year cadence. SalisAuto's continuity planning assumes the next decade will be worse than the last, not the same.

### 1.3 Why this matters for a SaaS

A naïve SaaS BCP treats infrastructure as cloud-abstract and customer sites as out-of-scope. SalisAuto rejects that framing for three reasons. First, AWS me-south-1's physical reality (cooling, power, fibre ingress) is not abstract; AWS's own SLAs do not protect against extended regional brown-outs. Second, SalisAuto's customer-success commitment includes practical assistance to dealerships and workshops affected by climate events — the contractual ARR and the brand equity both depend on it. Third, climate events stress staff (the on-call SRE on a 49°C day in Riyadh is a degraded asset) and require explicit planning for human factors.

---

## 2. Physical-Site Risk Register

### 2.1 Registered SalisAuto sites

| Site | Role | Climate exposure | Single point of failure? |
|------|------|------------------|--------------------------|
| Riyadh HQ (Olaya Tower, floor 14) | Engineering + executive | Heat, sandstorm | No — engineering is remote-capable |
| Jeddah office (Tahliya District, ground floor) | Sales + customer success | Flood, heat | Yes — physical archives and signed customer contracts |
| Dammam office | Eastern Region CS | Heat, humidity, sandstorm | No |
| Manila operations centre (offshore support) | 24/7 support, RPA | Typhoon (out of scope here) | Separate plan |
| AWS me-south-1 (Bahrain) | Primary infra | Heat, regional grid | No — eu-central-1 standby |

The Jeddah ground-floor office is the highest physical risk on the register. Remediation funded for Q3 2026: lift the records room to floor 2; install flood barriers on the main entrance; relocate the on-site server cabinet (currently hosting one legacy file share) to AWS S3.

### 2.2 Customer-site exposure (top-50 ARR)

A separate annual exercise maps the top-50 ARR-contributing customer sites against the three hazards. The map is held by the Head of CS in a confidential Notion database and used to pre-stage the climate assistance runbook (§7). Of the top-50 in 2026: 11 are in Jeddah flood-zone postcodes; 38 are in Riyadh/Eastern heat-exposure; 4 have raised concerns about sandstorm impact on their telematics/IoT integrations.

### 2.3 Vendor concentration

SalisAuto depends on three KSA telecommunications providers (STC, Mobily, Zain). STC has approximately 70% of customer-site bandwidth; Mobily 20%; Zain 10%. STC's submarine cable landing at Jeddah was disrupted during the 2022 floods; SalisAuto's BCP now requires Mobily redundancy at the Jeddah office and at the top-10 customer sites.

---

## 3. AWS Regional Climate Dependencies

### 3.1 me-south-1 (Bahrain) physical reality

AWS me-south-1 is hosted in two AZ campuses on Bahraini territory. Bahrain summer climate is comparable to Eastern KSA: peak 48–50°C, high humidity. AWS does not publish detailed cooling architectures, but AWS Health Dashboard history shows three me-south-1 cooling-related events since 2021, each of which produced 30–90 minute degradation. SalisAuto's BCP assumes:

- A 4-hour partial regional event is plausible during peak summer
- A 24-hour total regional event is the planning ceiling
- Beyond 24 hours, SalisAuto operates on eu-central-1 (Frankfurt) indefinitely

### 3.2 Data egress under heat scenarios

A nuance: when me-south-1 is heat-stressed, so is the regional ISP infrastructure carrying SalisAuto's outbound traffic to customers. The failover to eu-central-1 may restore application availability but customer-facing latency increases (typical added 110ms one-way). SalisAuto's UX is designed to remain functional at 250ms RTT; latency-sensitive features (real-time tracking, IoT telemetry ingestion) are flagged and degraded.

### 3.3 Cross-region replication under stress

Neon Postgres replication and S3 cross-region replication both depend on stable inter-region transit. Historical incidents show inter-region transit degrades before regional cooling does (because shared fibre paths overheat at outside-plant cabinets). SalisAuto's monitoring places a watchdog on replication lag with a 5-minute alert threshold during the May–September window (versus a 15-minute threshold off-peak).

### 3.4 The "climate-aware RTO/RPO" matrix

| Scenario | RTO target | RPO target | Justification |
|----------|------------|------------|---------------|
| Normal | 2h | 15min | Headline SLO |
| Heat-wave declared (NCM red, >49°C 3 days) | 4h | 30min | Reduced confidence in primary; standby may also be loaded |
| Sandstorm declared | 2h | 15min | Standby unaffected; primary mostly fine |
| Jeddah flood (NCM red, NDMC alert) | 2h | 15min | Infrastructure unaffected; customer-side disruption |
| Multi-day regional brown-out | 8h | 1h | Standby is operating; we accept slower failback |

---

## 4. Heat-Wave Runbook (HW-001)

### 4.1 Pre-conditions

- NCM heat advisory dashboard integrated into Datadog
- eu-central-1 standby warm with capacity headroom verified weekly during summer
- Replication lag watchdog at 5-minute threshold
- On-call SRE pairing during NCM red days (two SREs, not one)

### 4.2 Detection

| Signal | Source |
|--------|--------|
| NCM forecast >49°C for 3 consecutive days | Datadog NCM integration |
| AWS me-south-1 cooling alarm on Personal Health Dashboard | Email + PagerDuty |
| Datadog regional latency p95 +30% baseline | Datadog |
| Replication lag > 5min during summer window | Datadog watchdog |
| STC backbone status amber | STC NOC feed |

### 4.3 Decision tree

```
NCM red declared?
  YES -> Move to "heightened readiness"
            - Two-SRE pairing on call
            - Capacity check on eu-central-1
            - Customer status page banner: "summer readiness mode"
            - Daily exec brief
  AWS Personal Health: cooling event?
    YES -> Pre-position failover (warm scale eu-central-1 to 50% prod)
    Region performance degrading further?
      YES -> Invoke RB-001 regional failover
```

### 4.4 Pre-positioning commands

```bash
# 1. Scale eu-central-1 warm standby to 50% production
aws --profile salisauto-prod-ic --region eu-central-1 \
  ecs update-service --cluster salisauto-prod \
  --service salisauto-api --desired-count 6

# 2. Pre-warm Neon replica connection pool
neon endpoints update --project salisauto-prod \
  --endpoint eu-central-replica \
  --min-cu 4 --max-cu 16

# 3. Enable customer status banner
salisauto-cli flags set ui.banner.heatwave --value=true

# 4. Throttle non-essential background workloads
salisauto-cli workers throttle --queue analytics --rate 50%
salisauto-cli workers throttle --queue ml_training --rate 0%
```

### 4.5 Customer-side impact mitigation

During red-alert heat days:

- Field-engineer dispatch features push a "stay-hydrated, postpone non-urgent" advisory
- Workshop bay sensors (where integrated) feed temperature warnings to the SalisAuto dashboard
- Customer admin emails proactively warn that telematics IoT devices in vehicles parked outdoors will report degraded data
- The CS team proactively reaches out to top-50 customers offering shift-time-window adjustments

### 4.6 Communication

| Time | Audience | Channel | Content |
|------|----------|---------|---------|
| NCM red T-24h | Internal | Slack #heatwave-ops | Readiness checklist |
| NCM red T+0 | Customers | In-app banner | "Summer readiness mode" |
| Cooling event T+0 | All customers | Status page | Investigating |
| Cooling event T+15 | Customers | Status page | If degradation visible |
| Failover triggered | All customers | Status page + email | Standby activated |

### 4.7 Stand-down

NCM forecast returns to amber/green, AWS Personal Health cleared, 24 hours clean monitoring, failback (if executed) planned for off-peak hours.

---

## 5. Sandstorm Runbook (SS-001)

### 5.1 Pre-conditions

- NCM dust forecast (PM10) integrated
- Office HVAC filters inspected weekly during sandstorm season (March–May, October–November)
- Field-engineer PPE includes N95 masks and eye protection
- Customer comms templates for "telematics may show degraded GPS" pre-drafted

### 5.2 Detection

| Signal | Source |
|--------|--------|
| NCM PM10 forecast > 1,000 µg/m³ | NCM dashboard |
| Riyadh/Hail visibility < 1km | Aviation METAR feed |
| Customer reports of GPS/telematics drift cluster | Support |
| Fibre microbend alarms (STC/Mobili NOC) | Vendor NOC |

### 5.3 Decision tree

```
PM10 > 1000?
  YES -> Activate sandstorm posture
            - Office HVAC fresh-air dampers to recirculate mode
            - Field engineers stand-down for non-urgent dispatches
            - Customer banner: "GPS / telematics may show drift"
            - Pre-warn STC/Mobily of expected support escalations
```

### 5.4 Recovery

Most sandstorm impact is on the customer side (workshop air quality, telematics accuracy) rather than on SalisAuto infrastructure. The runbook is therefore largely a customer-success activation rather than a technical failover.

```bash
# 1. Enable telematics degradation banner per affected region
salisauto-cli flags set ui.telematics.degraded --regions=riyadh,hail --value=true

# 2. Switch telematics ingestion to "sandstorm tolerance" mode
#    (relaxes GPS jitter rejection thresholds to avoid dropping data)
salisauto-cli config set telematics.gps.jitter_threshold --value=120m

# 3. Suspend route-optimization features that assume clean GPS
salisauto-cli flags set features.route_opt --value=false
```

### 5.5 Office continuity

- Riyadh HQ: HVAC switched to recirculation; air quality monitor live
- Jeddah office: same posture (sandstorms reach the Red Sea coast)
- Field staff: work-from-home permitted; field visits postponed
- Site visitors: rescheduled

### 5.6 Communication

Internal Slack notification; in-app advisory banner; customer-success outreach to affected fleet customers offering tolerance-mode activation. No formal regulator notification unless duration exceeds 72 hours, in which case CITC may request operational impact disclosure.

### 5.7 Stand-down

NCM PM10 returns < 500 µg/m³; visibility restored; telematics jitter threshold returned to normal; field engineers stood up; office HVAC restored to normal mode.

---

## 6. Flooding Runbook (FL-001)

### 6.1 Pre-conditions

- NCM rainfall forecast integrated
- NDMC (National Disaster Management Centre) alerts subscribed
- Jeddah office flood barriers stocked; records room above ground floor by Q3 2026
- Top-50 customer flood-zone map current
- CS emergency assistance kit (lender devices, mobile hotspots, paper forms) pre-positioned

### 6.2 Detection

| Signal | Source |
|--------|--------|
| NCM rainfall forecast > 50mm/24h Jeddah | NCM |
| NDMC red alert | Direct subscription |
| Jeddah municipality road closure feed | Public feed |
| Customer reports of site inaccessibility | Support |

### 6.3 Decision tree

```
NDMC red for Jeddah?
  YES -> Activate flood posture
            - Jeddah office: WFH mandatory; flood barriers deployed
            - Field engineers: stand-down
            - CS emergency assistance pre-positioned (§7)
            - Top-50 flood-zone customers contacted proactively
            - Status page note (no SLA impact expected for cloud)
```

### 6.4 Office continuity

- Jeddah office staff transition to WFH for the duration
- Critical paper records held in records room (target Q3: floor 2)
- Office server cabinet (legacy file share) — backup to S3 verified within 24h of alert
- VPN capacity verified for full Jeddah team WFH

### 6.5 Customer-side assistance

This is the runbook's primary work. See §7.

### 6.6 Recovery (post-event)

```bash
# Post-flood, verify customer-site connectivity restoration
salisauto-cli site-health check --region jeddah --hours-since-event 48

# Flag customer sites still offline >72h for CS outreach
salisauto-cli site-health report --offline-hours 72 --output csv
```

### 6.7 Communication

NDMC alerts cascaded internally; customer outreach via CS owners for top-50; status page note for transparency.

### 6.8 Stand-down

NDMC alert lifted; office staff return; affected customer sites returned to normal operations or transitioned into managed-recovery (§7).

---

## 7. Cross-Tenant Climate Assistance

### 7.1 The principle

SalisAuto's contractual SLAs do not require us to assist customers whose own premises are climate-impacted. The principle is nevertheless adopted: when a customer workshop is inundated, the SalisAuto CS team provides practical assistance because (a) it is the right thing to do for partners building a Kingdom together, (b) it materially protects ARR (workshops that survive crises remain customers), and (c) it generates the most durable brand equity in the segment.

### 7.2 The assistance kit

The pre-positioned kit includes:

- Mobile hotspot devices (10 units in Jeddah, 5 in Riyadh, 5 in Dammam)
- Lender laptops with offline SalisAuto data sync
- Paper service-bay forms (the legacy paper-and-pen workflow for total-outage scenarios)
- A lightweight "offline-mode" PWA that captures work-order data locally and syncs when connectivity returns
- Pre-printed quick-reference cards for the offline workflow

### 7.3 The assistance runbook

```
Flood declared at customer site:
  T+0      CS owner contacts customer admin
  T+1h     Confirm scope (site offline, partial, accessible)
  T+2h     If offline: dispatch hotspot + lender laptops
  T+4h     Activate offline-mode PWA for site users
  T+24h    Daily check-in until site recovers
  T+7d    Post-event review with customer; capture lessons
```

### 7.4 Funding and accounting

The assistance programme is funded from a dedicated "customer climate resilience" cost centre, capped at SAR 150,000 annually. Spend is reported quarterly to the COO. No commercial uplift is taken from customers; the cost is treated as marketing and retention investment.

### 7.5 The offline-mode PWA

The offline PWA is a stripped-down version of the SalisAuto workshop app. It supports work-order creation, parts lookup against a cached local catalogue, and customer/vehicle search against a synced subset. Data is held locally (IndexedDB) and replayed to the API when connectivity returns, with conflict resolution by timestamp + operator confirmation.

---

## 8. Governance, Exercising, and Insurance

### 8.1 Programme governance

Climate continuity is a standing item on the quarterly risk committee. The COO is the executive owner; the Head of Engineering owns the technical runbooks; the Head of CS owns the customer-assistance runbook. Annual budget is set at the FY planning cycle.

### 8.2 Exercise cadence

| Exercise | Cadence | Lead | Audience |
|----------|---------|------|----------|
| Heat-wave tabletop | Annual, May | COO | Exec + SRE + CS |
| Flood tabletop | Annual, October | COO | Exec + CS Jeddah |
| Sandstorm walkthrough | Annual, March | Head of CS | CS team |
| Combined climate red-day live drill | Biennial | COO | Whole org |

### 8.3 Insurance

SalisAuto's property and business interruption insurance covers the Riyadh, Jeddah, and Dammam offices, with named-peril cover for flood (Jeddah specifically) and wind/sand. Cloud-infrastructure failure is covered under the cyber + tech E&O policy. Customer assistance costs are not insured; they are P&L line items.

### 8.4 ISO 22301 alignment

This document satisfies ISO 22301:2019 §8.4 procedure requirements for the climate hazard family; the BIA inputs (§8.2.2) are held in `01_business_continuity_plan.md`. The risk treatment register (§8.3) lists the residual risks accepted by the board after the 2026 climate review.

### 8.5 ASCII overview

```
        +---------+      +--------------+      +---------+
NCM ---> | DataDog | ---> | Climate Risk | ---> | Slack   |
NDMC --> | Feeds   |      | Decision     |      | #climate|
STC ---> +---------+      | Tree (this   |      +---------+
                          | document)    |
                          +------+-------+
                                 |
       +-------------------------+-------------------------+
       v                         v                         v
  HW-001                     SS-001                     FL-001
  (Heat)                     (Sand)                     (Flood)
       |                         |                         |
       v                         v                         v
  Pre-warm                   Telemetry                Customer
  eu-central-1               tolerance                assistance
  failover                   mode                     kit
```

---

## 9. Use Cases

**Use case 1 — Riyadh 52°C July heatwave with AWS cooling event.** NCM red declared T-48h; SalisAuto enters heightened readiness; eu-central-1 pre-warmed to 50% prod; AWS Personal Health flags me-south-1 cooling event at 03:14; failover triggered by CTO at 03:31; RTO 87 minutes; customer perception minimal (banner pre-set); failback executed 36 hours later at 02:00 local.

**Use case 2 — Jeddah November flash flood with 8 top-50 customer sites inundated.** NDMC red declared; Jeddah office staff transitioned to WFH; customer-assistance kit dispatched within 4 hours to all 8 sites; offline-mode PWA activated for 142 workshop users; full recovery in 6–11 days per site; zero customer churn over the following quarter; SAR 87,000 spent on assistance (within budget).

**Use case 3 — March sandstorm cluster with PM10 > 2,500 µg/m³ across Central KSA for 5 days.** Sandstorm posture activated; telematics tolerance mode reduces customer complaints by 78% versus historical comparable event; office HVAC posture protects staff; no infrastructure impact; one CS team member off sick with respiratory irritation; learning logged on PPE policy improvement.

---

## 10. Related Topics

- `00_theme_overview.md`
- `01_business_continuity_plan.md` — BIA inputs and RTO/RPO baseline
- `02_disaster_recovery_runbooks.md` — RB-001 regional failover used by HW-001
- `03_tabletop_exercise_scenarios.md` — exercises for climate scenarios
- `04_crisis_communications_plan.md` — templates referenced
- `_ORGANIZED/operations/site_reliability.md`
- `_TOPIC_FULL/24_operations_runbooks.md`

## 11. Sources

- ISO 22301:2019 §§8.2, 8.3, 8.4
- ISO/IEC 27031:2011 — ICT readiness
- NCM (National Centre for Meteorology, KSA) — climate forecasts and historical data
- NDMC (National Disaster Management Centre) — alerting subscription
- Saudi Green Initiative climate scenarios
- AWS Well-Architected — Reliability Pillar (regional patterns)
- AWS Personal Health Dashboard — historical me-south-1 events
- STC NOC integration documentation
- Internal: SalisAuto 2025 climate risk review (board pack)

## 12. Audiences

- **COO** — programme owner; sponsors annual exercise cycle
- **CTO** — owns technical runbooks (HW-001, RB-001 integration)
- **CISO** — risk register integration
- **Head of CS** — owns customer-assistance runbook and offline-mode PWA
- **On-call SRE** — first reader during summer red-alert windows
- **Jeddah office manager** — owns flood-posture activation locally
- **Insurance broker** — claim narrative reference
- **Board risk committee** — quarterly review input
- **Enterprise customers** — sanitised version available on request to vendor-risk teams
