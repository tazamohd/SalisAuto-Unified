# Wearables for Technicians: Smart Glasses, Smartwatches, Hearables

## Executive Summary

A workshop technician's hands belong on the vehicle, not on a tablet. Wearables — head-mounted RealWear devices, smartwatches with critical alerts, and hearable headsets for hands-free voice control — let technicians stay in the work while accessing diagnostics, procedures, and remote expert assistance. This document covers device selection, deployment patterns, software stack, AR overlay use cases, communications, safety, and a phased rollout plan. The goal is measurable: 15-20% faster mean repair time, 30%+ first-time-fix rate improvement on novel jobs, and substantially better safety incident reporting.

## Table of Contents

1. The Workshop Wearable Stack
2. RealWear and Head-Mounted Devices
3. Smartwatches for Technicians
4. Hearables for Voice + Comms
5. AR Overlay and Remote Expert Software
6. Safety, Privacy, and Ergonomics
7. Rollout, Lifecycle, and TCO
8. Use Cases, Sources, Audiences

## 1. The Workshop Wearable Stack

A technician's wearable kit is layered:

```
+------- Wearable Layers -------+
|                               |
|  Head:  RealWear HMT-1Z1 or   |
|         Vuzix M400             |
|  Wrist: Garmin Instinct or    |
|         Apple Watch (work)    |
|  Ears:  Bone-conduction or    |
|         single-side over-ear  |
|  Body:  Optional: heat-stress |
|         monitor, fall sensor  |
|                               |
+-------------------------------+
```

Each layer has a job:

| Layer | Primary Job | Secondary Job |
|---|---|---|
| Head | Procedure display, video call to expert | Photo/video capture for records |
| Wrist | Pings, work-order updates | Heart rate / heat alerts |
| Ears | Voice commands, expert audio | Workshop alerts, paging |
| Body | Safety monitoring | Productivity sensing |

## 2. RealWear and Head-Mounted Devices

The dominant industrial smart-glass is **RealWear** (HMT-1, HMT-1Z1 for ATEX hazardous areas, and the newer Navigator 500). Key reasons RealWear over consumer AR (HoloLens, Apple Vision Pro):

- Hands-free voice control trained for noisy environments (90 dB+ workshops).
- Mountable to a hard hat or safety glasses.
- IP66, drop resistant.
- Long battery, hot-swap.
- Wide industrial software ecosystem.

Comparison table:

| Device | Form Factor | Battery | Display | Use |
|---|---|---|---|---|
| RealWear HMT-1 | Boom-mounted display | 9 hr | 854x480 | General workshop |
| RealWear Navigator 500 | Modular | 8 hr | HD | Heavy use |
| Vuzix M400 | Boom-mounted | 6 hr | 854x480 | Lighter weight |
| Microsoft HoloLens 2 | True AR holographic | 2-3 hr | High | Training, design |
| Magic Leap 2 | True AR | 3.5 hr | High | Specialized |

For everyday tech use we standardize on **RealWear**; for training we keep a small pool of HoloLens 2 devices.

## 3. Smartwatches for Technicians

A workshop floor with 30 techs is noisy; voice pages get missed. Smartwatches solve quiet-but-urgent alerting and lightweight task interactions.

Recommended choices:

- **Garmin Instinct 2 Solar / Tactical**: rugged, long battery, no notifications beyond what we whitelist. Good for outdoor/field work.
- **Apple Watch SE (work-issued)**: rich notifications, integrate with Microsoft 365, dedicated workshop app.
- **Samsung Galaxy Watch (work-issued)**: cheaper, Android ecosystem.

Use cases:

- **Critical alert**: "Bay 4 hydraulic warning" — vibrate + glance.
- **Task assignment**: "New job: Toyota Camry, Bay 3."
- **Heart rate / heat stress**: alert tech and supervisor when elevated.
- **Lone worker check-in**: hourly tap; missed taps trigger supervisor check.
- **Time tracking**: clock in/out without leaving the bay.

```
+------ Watch Alert Tiers ------+
|                               |
|  Tier 1 (red): vibrate strong |
|     - Safety / panic          |
|  Tier 2 (orange): vibrate     |
|     - Critical equipment      |
|  Tier 3 (blue): subtle        |
|     - Task update             |
|  Tier 4 (silent): badge       |
|     - Informational           |
|                               |
+-------------------------------+
```

## 4. Hearables for Voice + Comms

Standard earbuds fail in a workshop: they isolate the wearer from situational awareness (lift bell, brake pop, colleague shout). Hearable solutions:

- **Bone-conduction headsets (AfterShokz / Shokz OpenComm)**: voice rides through cheekbone; ears remain open. Best for general workshop.
- **Single-side over-ear (Plantronics Voyager)**: one ear free; good for office-style calls.
- **Active hearing protection (3M PELTOR WS6)**: passive attenuation + Bluetooth + push-to-talk. Best for high-noise areas (>90 dB).

Hearables connect to:

- Smartphone (or smart glasses) for voice commands.
- Workshop PTT (push-to-talk) network for fast intra-shop coordination.
- Calls to remote expert.

Battery: minimum 8 hours; charged at lunch or via hot-swap.

## 5. AR Overlay and Remote Expert Software

The hardware is only useful with the right software stack. Our stack:

```
+----- Wearable Software Stack -----+
|                                   |
|  Layer 1: Device OS               |
|    RealWear OS (Android-based)    |
|                                   |
|  Layer 2: MDM/UEM                 |
|    Microsoft Intune + RealWear    |
|    Foresight management           |
|                                   |
|  Layer 3: AR / Expert apps        |
|    TeamViewer Frontline / Assist  |
|    Microsoft Dynamics Remote      |
|    Assist (Teams-based)           |
|    Scope AR / Librestream         |
|                                   |
|  Layer 4: Workshop integrations   |
|    SLIS-GMS work-order viewer     |
|    Diagnostics overlay            |
|    Knowledge base / videos        |
|                                   |
+-----------------------------------+
```

Three workflows:

1. **Guided procedure**: tech looks up a job, work-order steps stream to display, voice-progresses through them, captures photo proof per step.
2. **Remote expert**: tech video-calls a senior specialist; specialist sees tech's POV, annotates the live view with arrows ("turn that bolt 1/8 left"), troubleshoots.
3. **Knowledge capture**: when a tech solves a new problem, the session is auto-recorded and added (with consent) to the knowledge base.

## 6. Safety, Privacy, and Ergonomics

Wearables introduce risks we manage:

- **Distraction**: a notification at the wrong moment causes injury. Policy: no notifications during active power-tool or lift operation; smartwatch detects activity and pauses.
- **Field of view**: head-mounted display must not occlude central vision; RealWear's offset boom complies.
- **Heat stress**: extra electronics on the head add ~50g and heat; technicians on outdoor work get lighter-weight Vuzix in summer.
- **Privacy**: cameras on glasses record what the tech sees, *including* coworkers and customers. We require:
  - Visible LED when recording.
  - Consent for customer-facing recording (signage at customer drop-off; verbal consent for remote-expert sessions).
  - Retention limits: raw POV video deleted after 30 days unless flagged for KB or QA.
- **Hearing protection**: hearables must meet workplace dB limits.
- **PDPL alignment**: video and voice captured at work is personal data; we register the processing purpose.

## 7. Rollout, Lifecycle, and TCO

**Phased rollout**:

```
Phase 1 (Q3): Pilot — 1 site, 5 techs, 90 days
Phase 2 (Q4): Expand to all Riyadh techs (~40 devices)
Phase 3 (Q1+1): All sites + mobile vans (~120 devices)
Phase 4 (Q2+1): SLIS-GMS customer offerings
```

**Lifecycle**:

| Stage | Years | Notes |
|---|---|---|
| Active | 0-3 | Primary deployment |
| Loaner pool | 3-4 | Repaired and rotated |
| Retire | 4 | Secure wipe, donate or recycle |

**TCO per device** (5-year, USD):

- Hardware: $2,500-3,500 (RealWear HMT-1Z1 ~$3,200)
- Software (Remote Assist + management): $30-60/month
- Repair / replacement reserve: 15% per year
- Training (per tech): one-time $200
- Total 3-year per device: ~$5,500
- Productivity offset: $7,000-9,000 (estimated, conservative)

## Three Use Cases

**Use Case A: Hard Diagnostic with Remote Expert.** Junior tech in Riyadh faces an obscure ECU error on a 2018 European SUV. Boom-mic call to senior in Dammam; senior watches POV, annotates harness in the live view, fix completed in 35 minutes vs. previous average 2 hours.

**Use Case B: Customer Walkaround Recording.** Customer reports vague noise; tech does a walkaround with smart glasses recording. Recording attached to work order; customer reviews and confirms scope before service starts. Disputes drop.

**Use Case C: Heat-Stress Alert.** July afternoon, a tech's smartwatch detects HR + skin-temp combination above threshold. Supervisor notified; tech rotated into A/C area for 20 minutes. No heat-illness incident, no productivity hit.

## Related Topics

- `theme_13_hardware_infrastructure/12_rugged_devices_for_field.md`
- `theme_13_hardware_infrastructure/13_loaner_device_pool_management.md`
- `theme_14_process_excellence/07_ar_vr_diagnosis_methodology.md`

## Sources

- RealWear product documentation
- TeamViewer Frontline white papers
- Microsoft Dynamics 365 Remote Assist docs
- 3M PELTOR product range
- ISO 45001 wearables guidance (informal)
- Saudi Labor Ministry workplace safety guidance

## Audiences

- Workshop operations leadership (primary)
- IT/MDM team
- Safety lead
- HR / privacy (PDPL processing register)
- Training & development
