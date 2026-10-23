# Physical Security Systems and SalisAuto Integration

## Executive Summary

A SalisAuto workshop stores customer vehicles overnight, holds parts inventory worth SAR 1-4M, contains diagnostic equipment worth SAR 0.5-1.5M, processes payments, and is staffed at unsocial hours. Physical security is therefore a customer-trust requirement, an insurance requirement and a regulatory requirement (KSA High Commission for Industrial Security where applicable). This document specifies the SalisAuto physical security standard: perimeter detection, intrusion alarms (zoned), motion sensors, glass-break, vibration, panic buttons, internal segmentation (parts cage, cash room, server room, key cabinet), monitoring/response (central station + on-call), integration with SLIS-GMS for incident management, and the operational discipline that keeps a security system from becoming security theatre.

## Table of Contents

1. Threat Model for a KSA Workshop
2. Perimeter and Outer Layer
3. Intrusion Detection: Alarms, Motion, Glass-Break
4. Inner Layer: Cages, Safes, Key Cabinets
5. Monitoring, Response and SLA
6. Integration with SLIS-GMS
7. Use Cases, Related Topics, Sources, Audiences

---

## 1. Threat Model for a KSA Workshop

We threat-model methodically. KSA crime rates are low but not zero; specific risks are:

| Threat | Likelihood | Impact | Primary control |
|---|---|---|---|
| Opportunistic theft of small parts | Medium | Low (SAR thousands) | Perimeter, CCTV, parts cage |
| Targeted theft of high-value parts (catalytic, ECU, diagnostic PCs) | Low-Medium | Medium (SAR 50-200k) | Cage, alarm, locked cabinets |
| Vehicle theft from compound | Low | High (customer trust) | Perimeter, key cabinet, CCTV |
| Insider theft (parts, tools) | Medium | Medium | Cage access logs, inventory cycle counts |
| Cash robbery | Low | Medium | Cashless payment, drop safe, panic button |
| Arson / vandalism | Very low | Catastrophic | Perimeter, intrusion, fire system |
| Industrial espionage (diagnostics data) | Low | Medium | Network segmentation, MFA |
| Workplace violence | Very low | High (life) | Panic buttons, training |

The risk register lives in SLIS-GMS Compliance module and is reviewed twice yearly.

## 2. Perimeter and Outer Layer

### Fencing and gates

- Compound fence 2.4 m, palisade or weld-mesh, anti-climb topping where required.
- Vehicle gates: motorised, IP rated, with bollards on customer driveway.
- Pedestrian gate: separate from vehicle gate, with intercom + camera.

### Lighting

- Perimeter LED at ≥ 50 lux with motion-up to 150 lux when sensors trigger.
- Avoid full-blackout night to discourage opportunism.
- See `18_workshop_lighting_design.md` for exterior wall pack spec.

### CCTV

Refer to `06_cctv_video_surveillance.md` for camera spec; integration considerations for security:

- Perimeter cameras integrated with alarm system; alarm trigger pre-records 30s, post-records 5 min.
- Analytics: tripwire and loitering at perimeter; license plate recognition at vehicle gate.
- Video walls in monitoring room display the active alarm; operator sees what is happening.

### Vehicle compound

Customer vehicles overnight inside a fenced compound, not on a public street. Compound has:

- Per-row vehicle accountability — RTO records bay location.
- Night spot-check by security guard every 4 hours; report logged in SLIS-GMS.

## 3. Intrusion Detection: Alarms, Motion, Glass-Break

### Zoning

The intrusion system is zoned. Each zone arms/disarms independently and reports independently:

| Zone | Description | Sensors |
|---|---|---|
| Z1 | Perimeter doors | Magnetic contacts on all exterior doors |
| Z2 | Workshop bays | PIR motion sensors |
| Z3 | Parts cage | Door contact + interior PIR + vibration on safe |
| Z4 | Server room | Door contact + interior PIR |
| Z5 | Cash room / safe | Door contact + vibration + duress button |
| Z6 | Reception | After-hours PIR |
| Z7 | Key cabinet | Door contact + tamper |
| Z8 | Roof / skylights | Vibration + acoustic |

### Sensors

- **PIR (passive infrared) motion sensors:** dual-tech (PIR + microwave) preferred to reduce false alarms (HVAC airflow, rodents).
- **Glass-break sensors:** acoustic detection for showroom windows.
- **Vibration sensors:** on safes, cages, server racks.
- **Magnetic door contacts:** balanced reed switches (tamper-resistant).
- **Duress / panic buttons:** at reception desk, cashier, manager office. Silent — alarm fires but no audible local indication.

### Panel and communication

- Approved EN50131 Grade 3 panel (commercial / industrial).
- Dual-path communication: IP (primary) + GSM/4G (backup).
- Self-test daily; comm-fail alarm if panel does not check in.
- Battery backup ≥ 12 hours.

### Arming logic

- Z2-Z8 armed automatically at 22:00, disarmed by user code at workshop open.
- Z1 (perimeter doors) always armed; opening any door without disarm triggers alarm.
- Z3 (parts cage) requires named user code; access logged.
- Z5 (cash) cannot be disarmed without dual-control (two codes).

```
   Daytime: Z1 monitored (door open, not alarm)
   Night:   Z1-Z8 armed -> any trigger -> central station + on-call + CCTV record
   Special: Z3/Z5 daytime two-factor access
```

## 4. Inner Layer: Cages, Safes, Key Cabinets

Defence-in-depth: an intruder past the perimeter still cannot reach the high-value items easily.

### Parts cage

- Mesh-walled cage (or full-block walls) with single controlled door.
- Access control on door (badge + PIN).
- Internal PIR sensor and vibration on the high-value shelf.
- Inventory under continuous cycle count; daily reconciliation in SLIS-GMS Parts module.

### Diagnostic tool cabinet

- Locked steel cabinet at end of shift; OEM laptops and VCI tools stored.
- Asset tag scanned out and back in; SLIS-GMS Asset module logs.

### Key cabinet (vehicle keys overnight)

- Electronic key cabinet (e.g., Traka, KeyWatcher) with badge access.
- Each key fob has RFID + bay-location tag.
- SLIS-GMS RTO logs which technician has which key, when.

### Cash and safe

- Drop safe at cashier — single-direction deposit slot.
- Main safe in cash room — UL TL-15 rated minimum.
- Dual-control opening; daily reconciliation, weekly cash-in-transit pickup.

### Server room

- Locked door, biometric access for sysadmins.
- Tamper-evident seals on rack doors.
- See `03_server_room_design.md`.

## 5. Monitoring, Response and SLA

### Central station

- 24/7 monitoring via licensed KSA central station vendor.
- Alarm verification (audio or video) before dispatch — reduces false-alarm fees.
- Police-dispatch when verified.

### On-call

- Workshop manager and security manager on-call rotation.
- Notification by SMS, app push and phone call — escalating if not acknowledged.
- Response SLA: acknowledged in 10 minutes, on-site within 30-60 minutes depending on city.

### False-alarm management

- KPI: ≤ 1 false alarm per zone per quarter.
- Repeat false alarms trigger root-cause (sensor placement, HVAC, training).
- Operator training mandatory; mis-arming counts as false alarm.

### Insurance

- Insurer requires alarm certificate annually; system installer provides.
- Discount on coverage when integrated CCTV + alarm + central station documented.

## 6. Integration with SLIS-GMS

### Event ingestion

The alarm panel publishes events to SLIS-GMS Facility module via OPC-UA or MQTT (depending on panel vendor). Each event:

- Workshop site
- Zone, sensor, type (PIR, contact, vibration, panic)
- Timestamp
- Resolution status (open, acknowledged, closed, false)

### Access logs

Badge events (parts cage, server room, key cabinet) flow into SLIS-GMS. The system correlates:

- Parts cage open → which technician → which RTO is active → was a part picked → does inventory reconcile.
- Key cabinet remove → which RTO is the vehicle on → does the bay assignment match.

This correlation is the daily reconciliation that catches small thefts before they aggregate.

### Incident management

A "physical security incident" record:

- Detection time, response time, on-site time.
- People involved (staff, intruder, police).
- Damage, loss, customer impact.
- Root cause.
- Preventive actions.

Incidents flow into the quarterly risk review.

### Dashboard

The Operations dashboard surfaces:

- Open alarms by site
- Mean false-alarm rate (target ≤ 1/zone/quarter)
- Open access events on cage / server room / key cabinet
- Insurance certification status

## 7. Use Cases, Related Topics, Sources, Audiences

### Use cases

**Use case 1 — After-hours intrusion attempt.** At 02:14 a PIR in Z2 (workshop bay) triggers. CCTV pre-record shows a person climbing the back fence. Central station verifies the video, dispatches police. The person flees; arrives, no theft, no damage. SLIS-GMS logs the incident; the perimeter fence height is reviewed and a topping is added.

**Use case 2 — Insider theft prevented.** A technician's badge opens the parts cage 14 times in a week — significantly above the median of 4. SLIS-GMS flags the anomaly to the workshop manager. Investigation finds a pattern of small-part removals not matched to RTO. Loss prevented; HR process initiated.

**Use case 3 — Cash robbery attempt.** A reception staff member presses the duress button during a robbery attempt. Silent alarm + CCTV recording fire. Central station dispatches. The would-be robber leaves with cash drawer (~SAR 800). Police identify from CCTV LPR on the car; staff are unhurt. Post-incident: SalisAuto moves to fully cashless payment in customer-facing areas.

### Related topics

- `06_cctv_video_surveillance.md` — CCTV is the verification layer.
- `07_access_control_systems.md` — Badge access control.
- `03_server_room_design.md` — Inner-layer protection for IT.
- `theme_14_process_excellence/16_andon_visual_management.md` — Andon and security signaling.

### Sources

- EN 50131 series — Intrusion and hold-up systems.
- KSA High Commission for Industrial Security guidelines.
- ISO 27001 (information security, physical control families).
- Insurance industry standards for commercial workshops.
- SalisAuto Physical Security Standard v1.4.

### Audiences

- Facility & security directors
- Workshop managers
- HR (insider risk)
- Insurance & risk team
- IT (integration with SLIS-GMS)
