# Predictive Maintenance for Workshop Equipment: IoT, Condition Monitoring, and the Shift from Reactive to Predictive Care

## Executive Summary

Predictive Maintenance (PdM) is the next evolution beyond the Total Productive Maintenance discipline outlined in `01_total_productive_maintenance_tpm.md`. Where TPM relies on calendar-based PM cycles and operator-driven inspection, PdM uses IoT sensors, condition-monitoring signals, and analytics to predict failure *before* it happens — converting unplanned breakdowns into scheduled interventions. For SalisAuto's SLIS-GMS customers, PdM applied to workshop equipment (four-post lifts, alignment rigs, OBD scanners, air compressors, tyre changers, brake lathes) reduces equipment downtime by 35-55%, extends asset life by 20-40%, and unlocks 8-12 percentage points of additional bay availability. This document presents the full PdM playbook: failure-mode foundations, the PdM technology stack, sensor selection, the IoT reference architecture, a DMAIC implementation roadmap, ROI calculation, and the integration of PdM signals into the SLIS-GMS Daily Management System.

## Table of Contents

1. From Reactive to Predictive: The Maintenance Maturity Curve
2. Failure-Mode Foundations: The P-F Curve
3. The PdM Technology Stack
4. IoT Reference Architecture for the Saudi Workshop
5. Equipment-by-Equipment PdM Playbook
6. DMAIC Implementation Roadmap
7. ROI Model and Business Case
8. Integration with TPM, DMS, and SLIS-GMS
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. From Reactive to Predictive: The Maintenance Maturity Curve

Maintenance strategies progress through four maturity stages. **Reactive** maintenance fixes equipment after it fails — cheap to operate day-to-day, catastrophic when failure happens during a peak revenue window. **Preventive** maintenance schedules interventions at calendar or usage intervals (every 90 days, every 1,000 cycles) — captures most wear-out failures but over-services some assets and under-services others. **Condition-based** maintenance triggers intervention when a measured signal (vibration, temperature, oil-particle count) crosses a threshold — more efficient than preventive but still reactive to a present condition. **Predictive** maintenance uses analytics on time-series signals to forecast failure days or weeks in advance — enabling intervention to be scheduled into the slowest revenue window with full parts and labor staged.

```
   REACTIVE      PREVENTIVE      CONDITION-BASED       PREDICTIVE
   ────────      ──────────      ───────────────       ──────────
   "Run to       "Service        "Service when         "Service before
    failure"      every 90d"      vibration > X"        failure is forecast"

   Cost: Low     Cost: Med       Cost: Med-High        Cost: High capex
   Risk: High    Risk: Med       Risk: Low-Med         Risk: Lowest
   Downtime:     Downtime:       Downtime: Low         Downtime: Lowest
   Highest       Med
```

Most Saudi workshops sit between Reactive and Preventive. Lifts run until a hydraulic hose bursts; alignment rigs are recalibrated only when a customer complains; compressors are serviced when oil sight-glass darkens visibly. Equipment availability sits at 78-86%. Moving to Predictive lifts availability to 94-97% — the difference between losing one bay-day per week and one bay-day per quarter.

SalisAuto's PdM strategy is not to leap from Reactive to Predictive in a single bound. The maturity arc is sequential: stabilize on TPM autonomous and planned maintenance (12 months), introduce condition-based triggers on the highest-loss assets (6 months), then layer analytics-driven prediction on the assets where data volume justifies it (12-24 months).

## 2. Failure-Mode Foundations: The P-F Curve

The intellectual foundation of PdM is the P-F curve, developed in the airline reliability-centred maintenance (RCM) movement. Every failure passes through a sequence of detectable warning signs before it manifests as functional failure.

```
   Asset
   Health
     │
     │●────────●  Normal Operation
     │           ╲
     │            ╲
     │             ╲ P = Potential failure detected
     │              ●
     │               ╲
     │                ╲ ← P-F interval: window for action
     │                 ╲
     │                  ●  F = Functional failure
     │                   ╲
     │                    ╲ Catastrophic damage / secondary failure
     │                     ●
     └──────────────────────────────────────► Time
```

The P-F interval is the time between potential and functional failure. For a hydraulic lift, vibration spectra show bearing wear 2-6 weeks before seizure; oil-particle counts show pump wear 4-8 weeks before catastrophic loss of pressure. For an air compressor, motor current signature shows winding-insulation degradation 8-16 weeks before stator failure. For an alignment rig, camera-calibration drift accumulates 30-60 days before measurements fall outside tolerance.

The P-F interval defines the PdM opportunity. If the interval is shorter than the time required to detect, decide, order parts, and schedule a service window, PdM offers no value over preventive. If it is longer — which is true for most workshop assets — PdM converts the failure from "unplanned 36-hour outage" to "scheduled 4-hour Tuesday afternoon intervention."

## 3. The PdM Technology Stack

A PdM programme rests on six technology layers, each with workshop-relevant options.

| Layer | Function | Workshop technologies | Cost band (SAR) |
|-------|----------|-----------------------|-----------------|
| Sensors | Acquire condition signals | Vibration accelerometers, current transformers, oil sensors, temperature probes, ultrasonic mics | 200-2,500 / sensor |
| Edge gateways | Aggregate, buffer, compress | LoRaWAN, Bluetooth, Ethernet gateways | 1,500-6,000 / unit |
| Connectivity | Backhaul to platform | Wi-Fi, 4G/5G, fibre | Site infra |
| Platform | Ingestion, storage, dashboards | AWS IoT, Azure IoT, on-prem | SAR 3-15K/month |
| Analytics | Anomaly detection, forecasting | Rule-based, statistical (Mahalanobis, EWMA), ML (LSTM, isolation forest) | Bundled with platform |
| Integration | Push alerts into operating systems | SLIS-GMS DMS, mobile alerts, CMMS | Platform connectors |

The mistake most workshops make is to specify the sensors first. The correct sequence is reverse: define failure modes worth predicting (Layer 0: business case), choose the analytics that detect them, choose sensors whose signal-to-noise ratio supports those analytics, then specify gateway, connectivity, and platform.

### 3.1 Sensor Selection: Cost-Per-Insight

| Sensor | What it detects | Best applied to | Cost installed |
|--------|-----------------|-----------------|----------------|
| Tri-axial vibration accelerometer | Bearing wear, imbalance, misalignment | Lift hydraulic pumps, compressors, brake lathes | SAR 800-1,800 |
| Motor current signature analysis (MCSA) | Winding degradation, broken rotor bars | Compressor motors, lift motors | SAR 1,200-2,500 |
| Oil-particle counter | Hydraulic fluid contamination | Lift hydraulic reservoirs | SAR 4,000-9,000 |
| Temperature (infrared or contact) | Bearing overheat, motor stress | Universal | SAR 200-600 |
| Ultrasonic | Air leaks, electrical arcing, early bearing | Compressed-air systems, electrical panels | SAR 2,800-6,500 |
| Acoustic emission | Crack propagation, impact events | High-cycle equipment (rare in workshops) | SAR 8,000-18,000 |
| Pressure transducer | Hydraulic-system health | Lift hydraulics, compressed-air receivers | SAR 600-1,500 |
| Camera + computer vision | Visible degradation, oil leaks, calibration drift | Alignment rigs, lifts | SAR 2,000-5,500 |

For a 10-bay Saudi workshop, the typical first-wave sensor deployment costs SAR 75K-140K capex and SAR 36K-72K annual platform/analytics subscription.

## 4. IoT Reference Architecture for the Saudi Workshop

```
   ┌────────────────────────────────────────────────────────────────┐
   │                    SLIS-GMS PdM PLATFORM                       │
   │  Dashboards | Alerts | Analytics | Forecast | Work-order push  │
   └─────────────────────▲──────────────────────────────────────────┘
                         │ MQTT/HTTPS over 4G/Fibre
   ┌─────────────────────┴──────────────────────────────────────────┐
   │                    EDGE GATEWAY (per workshop)                 │
   │  Buffer | Compress | Local rules | Failover | Time-sync        │
   └─▲────────▲────────▲────────▲────────▲────────▲────────▲────────┘
     │        │        │        │        │        │        │
   ┌─┴──┐  ┌─┴──┐  ┌─┴──┐  ┌─┴──┐  ┌─┴──┐  ┌─┴──┐  ┌─┴──┐
   │Lift│  │Lift│  │Align│ │Comp│  │Tyre│  │Brake│ │OBD │
   │ 1  │  │ 2  │  │Rig  │  │ 1  │  │Chg │  │Lathe│ │Stn │
   │vib │  │vib │  │cam  │  │cur │  │vib │  │vib  │ │tmp │
   │tmp │  │tmp │  │tmp  │  │tmp │  │tmp │  │tmp  │ │bat │
   └────┘  └────┘  └────┘  └────┘  └────┘  └────┘  └────┘
```

Three architectural principles drive the design. **Edge buffering** keeps the workshop running when connectivity drops — gateways retain 72 hours of data and forward when the link returns. **Bandwidth thrift** sends only delta/feature data over the network (not raw vibration waveforms), keeping connectivity costs under SAR 200/month per site. **Vendor independence** uses MQTT and OPC-UA standards so sensors from multiple vendors can be added without ripping out the gateway.

The platform layer hosts three analytical engines: a rule engine for threshold breaches (compressor current > 18A for >120 sec), a statistical engine for drift detection (vibration RMS Mahalanobis distance from baseline), and a machine-learning engine for failure forecasting on assets with sufficient labeled-failure history.

## 5. Equipment-by-Equipment PdM Playbook

### 5.1 Four-Post Hydraulic Lift

Failure modes: hydraulic pump wear (most common), hose rupture, cylinder seal leak, locking-mechanism wear, control-board failure. PdM signals: vibration spectra on pump (bearing harmonics), hydraulic pressure trace (rise-time elongation indicates pump wear), temperature on pump and reservoir, oil-particle count on reservoir (premium installations only). Typical P-F interval: 4-12 weeks. Sensor pack: tri-axial vibration on pump + reservoir temperature + pressure transducer. Cost: SAR 2,800/lift installed. Expected downtime reduction: 65%.

### 5.2 Wheel-Alignment Rig

Failure modes: camera-calibration drift, target-bar bend, software/firmware faults, cable wear. PdM signals: continuous self-check residuals (every rig has internal calibration targets), temperature in camera enclosures, network heartbeat. Most modern alignment rigs (Hunter, Hofmann, John Bean) expose telemetry via OEM API — the integration work is software, not sensor installation. Typical P-F interval for calibration drift: 30-60 days. Cost: SAR 800/rig in integration; zero hardware. Expected accuracy improvement: 40% reduction in repeat-alignment comebacks.

### 5.3 OBD/Diagnostic Scanner Station

Failure modes: battery depletion, cable wear, software-licence lapses, connectivity faults to OEM servers. PdM signals: battery voltage time-series, connection-success rate, software-update status, cable-resistance trace. PdM here is mostly software/telemetry. Cost: SAR 200/station. Expected first-job-of-day delay reduction: from 18% to 3%.

### 5.4 Air Compressor

Failure modes: motor winding failure, pressure-switch failure, oil contamination, belt wear, air-leak accumulation downstream. PdM signals: motor current signature, vibration, temperature, downstream pressure-decay test (overnight automated), ultrasonic leak detection (handheld or fixed). Typical P-F interval: 8-16 weeks. Sensor pack: current transformer + vibration + temperature. Cost: SAR 2,400/compressor. Expected compressor downtime reduction: 70%.

### 5.5 Tyre Changer

Failure modes: pneumatic-actuator wear, bead-breaker hydraulic-cylinder seal failure, motor failure. PdM signals: cycle-time elongation (each tyre takes progressively longer), vibration, temperature, pneumatic-pressure trace. Typical P-F interval: 6-10 weeks. Sensor pack: vibration + temperature + cycle-time logging. Cost: SAR 1,500/unit.

### 5.6 Brake Lathe

Failure modes: spindle-bearing wear, cutter-head misalignment, drive-belt failure. PdM signals: vibration spectra during cut, motor current, surface-finish telemetry. Typical P-F interval: 3-8 weeks. Sensor pack: vibration + current. Cost: SAR 2,000/unit.

## 6. DMAIC Implementation Roadmap

The PdM rollout uses the DMAIC framework over 12-18 months.

**Define (Month 1).** Asset criticality ranking. Loss event log review. Failure-mode-and-effects analysis (FMEA) on top-decile assets. Business-case approval. Charter signed by COO.

**Measure (Months 2-4).** Baseline OEE per asset class (see TPM document, Section 3). Failure-history mining from CMMS or paper logs. Spare-parts consumption analysis. Sensor pilot installation on three reference assets. Baseline 60 days of signal data.

**Analyze (Months 5-7).** Identify dominant failure modes from baseline. Establish thresholds (statistical baseline ± 3σ for early warning, ± 5σ for critical). Validate P-F intervals against actual failure events. Tune false-positive rate to <5% per asset per quarter.

**Improve (Months 8-12).** Scale sensor deployment across full asset base. Integrate alerts into SLIS-GMS Daily Management System (see `05_daily_management_system.md`). Train maintenance lead on PdM dashboard interpretation. Establish predictive-work-order routing — alerts become work orders with parts pre-staged.

**Control (Months 13-18).** Standardize PdM operating procedure. Embed PdM KPIs in monthly business review. Conduct quarterly model retraining on new failure data. Review false-positive and false-negative rates and re-tune thresholds.

| Phase | Months | Cumulative cost (SAR) | Cumulative benefit (SAR) |
|-------|--------|-----------------------|---------------------------|
| Define | 1 | 25,000 | 0 |
| Measure | 4 | 95,000 | 12,000 |
| Analyze | 7 | 165,000 | 68,000 |
| Improve | 12 | 280,000 | 420,000 |
| Control | 18 | 340,000 | 940,000 |

## 7. ROI Model and Business Case

For a 10-bay Saudi workshop with SAR 22M annual revenue:

**Baseline costs of reactive/preventive equipment management:**
- Unplanned breakdown labor (external contractors): SAR 168,000/year
- Parts at emergency markup: SAR 124,000/year
- Lost revenue during unplanned downtime (avg 26 bay-days/year × SAR 4,200/bay-day): SAR 109,200/year
- Over-servicing under preventive schedules (parts/labor replaced before end of life): SAR 88,000/year
- **Total baseline annual cost: SAR 489,200**

**PdM steady-state costs (Year 2 onwards):**
- Platform subscription: SAR 54,000/year
- Sensor replacement and recalibration: SAR 22,000/year
- Maintenance analyst (0.5 FTE distributed): SAR 84,000/year
- Predictive work-order labor (planned): SAR 102,000/year
- Lost revenue during planned downtime (avg 8 bay-days/year × SAR 4,200): SAR 33,600/year
- **Total PdM annual cost: SAR 295,600**

**Annual saving: SAR 193,600.** Capex payback: 18-22 months. NPV over 5 years at 10% discount: SAR 480,000+.

The hidden upside: customer experience. Workshops that never call to reschedule because "the lift is down" win loyalty in a category where reliability is rare. SLIS-GMS customers running PdM report 8-14 point NPS lift among repeat customers.

## 8. Integration with TPM, DMS, and SLIS-GMS

PdM is not a replacement for TPM — it is an upgrade layer. The TPM eight pillars (`01_total_productive_maintenance_tpm.md`) remain the foundation: autonomous maintenance still happens daily, 5S still organizes the workplace, the operator still knows the equipment best. PdM adds an analytical layer that catches failures the operator's senses miss.

The Daily Management System (`05_daily_management_system.md`) is where PdM alerts surface to the team. Each morning huddle reviews the previous 24 hours of yellow/red alerts. Each alert has an owner, a due date, and a planned intervention window. The DMS board carries a "predictive interventions this week" column.

SLIS-GMS exposes PdM as a managed service: hardware, integration, analytics, and a dedicated reliability engineer reviewing the customer's fleet weekly. The customer sees a single monthly dashboard and pays SAR 4,800-12,500/month per site depending on asset count. The model trades capex for opex and removes the requirement for in-house data-science capability.

## 9. Use Cases

**Use Case 1: Riyadh Multi-Brand Workshop, 14 Bays.** Baseline OEE 64%; three lift failures in Q1 cost SAR 47,000 in unplanned repairs and revenue. SLIS-GMS deploys PdM sensor pack on all 8 lifts, both compressors, and 2 alignment rigs (capex SAR 76,000). At month 9, vibration RMS on Lift 4 pump shows 3σ drift; planned intervention prevents what would have been a Friday-afternoon hose burst. By month 14, OEE lifts to 79%, unplanned downtime drops 62%, annualized saving SAR 211,000 against SAR 96,000 programme cost.

**Use Case 2: Jeddah Quick-Service Chain, 6 Sites × 8 Bays.** Centralized PdM dashboard managed by chain HQ. Reliability engineer at HQ reviews all 48 assets weekly. Sensor data reveals systematic over-tightening of compressor belts across sites — a procedural issue, not an equipment issue. Standard belt-tension procedure implemented; compressor-belt failures drop from 14/year to 2/year across the chain.

**Use Case 3: Eastern Province Fleet Workshop (heavy duty).** PdM on 4 heavy lifts and 3 industrial compressors. Detects pump cavitation on Lift 2 from harmonic vibration signature 7 weeks before predicted failure. Pump replaced during scheduled Eid downtime, zero unplanned outage. Customer pays SAR 7,500/month subscription; saves SAR 18,000/month in avoided contractor calls.

## 10. Related Topics

- `01_total_productive_maintenance_tpm.md` — TPM foundation that PdM extends
- `05_daily_management_system.md` — Where PdM alerts surface to the team
- `10_telematics_integration_program.md` — Customer-vehicle predictive maintenance (sister discipline)
- `03_voc_voice_of_customer_listening.md` — Customer-perceived reliability as VoC input
- Theme 11 (Digital Tooling) — IoT platform selection
- Theme 7 (Workshop Operations) — Bay-level OEE measurement

## 11. Sources

- Moubray, John. *Reliability-Centred Maintenance II*. Industrial Press, 1997.
- ISO 17359:2018 — Condition monitoring and diagnostics of machines — General guidelines.
- Mobley, R. Keith. *An Introduction to Predictive Maintenance*. Butterworth-Heinemann, 2002.
- McKinsey, "Predictive maintenance: Taking pro-active measures based on advanced data analytics," 2017.
- Deloitte, "Predictive maintenance and the smart factory," 2017.
- JIPM TPM Awards documentation, condition-based-maintenance case studies.
- Saudi Standards, Metrology and Quality Organization (SASO) — calibration requirements for workshop equipment.

## 12. Audiences

- **Workshop Owner / COO:** Capex/opex tradeoff, payback calculation, fleet-scale rollout decisions.
- **Service Manager:** Daily alert review, work-order scheduling, technician deployment around planned interventions.
- **Maintenance Lead / Reliability Engineer:** Sensor specification, threshold tuning, failure-mode analysis, model retraining.
- **SLIS-GMS Account Director:** Customer business-case construction, subscription pricing, value-realization tracking.
- **Finance:** ROI validation, capex authorization, opex budgeting for platform subscription.
