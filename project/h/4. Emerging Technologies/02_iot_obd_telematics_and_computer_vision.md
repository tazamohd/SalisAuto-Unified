# IoT, OBD, Telematics, and Computer Vision

| | |
|---|---|
| **Audience** | Garage managers, fleet managers, technical and operations staff, implementation partners, safety officers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_ai_and_machine_learning.md`, `03_blockchain_ar_and_future_tech.md`, `../3. Advanced Functionalities/02_multi_branch_fleet_and_franchise.md`, `../6. Sustainability/02_green_workshop_practices_and_ev_readiness.md` |

## Summary

This document covers the layer that connects the physical workshop and the vehicle to SALIS AUTO: sensors on equipment and in rooms, diagnostic data from the car's OBD port, telematics feeds from connected vehicles and fleet platforms, cameras that inspect and identify, and edge devices that process locally. The Emerging Technologies modules require the PRO plan and OBD diagnostics require ENTERPRISE.

## The IoT stack

IoT in SALIS AUTO uses MQTT, a lightweight publish and subscribe protocol, in a four-layer stack.

| Layer | Component | Role |
|---|---|---|
| 1 | Sensors | Temperature, humidity, air quality, vibration, energy, occupancy and door, vision, asset tracking |
| 2 | Gateways | LoRaWAN gateway, Bluetooth gateway, Modbus-to-MQTT bridge |
| 3 | Site broker at the edge | Mosquitto 2.0 on an industrial PC; local rules, 7 days of local history, on a UPS |
| 4 | SALIS AUTO cloud | IoT Dashboard, analytics, alerts |

The edge broker aggregates events locally, fires simple rules without a cloud round-trip (for example, alert if the parts room exceeds 35°C), bridges only relevant topics upstream over MQTT v5 with TLS 1.3 and mutual authentication, and keeps working through a WAN outage. The hardware deep dive identifies about 20 sensor classes that deliver return on investment and recommends connectivity (LoRaWAN, NB-IoT, WiFi, Bluetooth, wired Modbus) and power (battery, PoE, mains) options per class.

## The IoT Dashboard

The IoT Dashboard at `/iot-dashboard` shows live gauges, historical charts, and red, yellow, and green threshold bands for each sensor, plus a summary, per-vehicle latest readings and anomalies, and an alert list that staff acknowledge or resolve. Sensor types in the brief include temperature, humidity, CO2, oil mist, noise (for occupational safety), pressure, and EV-charge power. Alerts go out by SMS and email. Typical uses:

- Guard parts storage against heat and humidity that spoil consumables.
- Watch compressor and lift vibration for predictive equipment maintenance.
- Meter energy per bay to feed the sustainability dashboard (Chapter 6).
- Detect bay occupancy to keep the Service Bay Monitor honest.
- Track tools and trolleys with Bluetooth beacons.

## OBD diagnostics

Diagnostics and OBD at `/diagnostics-obd` reads diagnostic trouble codes and live data from the vehicle's OBD-II port through a connected scanner. The codes feed the AI Service Advisor, which turns them into ranked recommendations, and Predictive Maintenance, which combines them with mileage and history. Predictive Diagnostics at `/predictive-diagnostics` and Vehicle Health Monitoring at `/vehicle-health-monitoring` extend the same data into forward-looking views. OBD scanners are managed as devices through Mobile Device Management.

## Telematics integration

Telematics Integration at `/telematics-integration` ingests live vehicle feeds and raises alerts that staff acknowledge and act on. The telematics strategy plan sets three integration tiers and a firm principle: SALIS AUTO integrates with telematics providers and does not build hardware.

| Tier | Timing in plan | Approach |
|---|---|---|
| 1 | Year 2 | Partner adapters for two providers, one Saudi-licensed fleet aggregator and one international such as Geotab or Samsara; read-only data |
| 2 | Year 3 | OEM connected-car APIs per popular Saudi nameplate with customer consent per VIN |
| 3 | Year 3 and later | Optional partner-supplied OBD-II dongle programme for non-connected vehicles |

The architecture abstracts providers behind a Vehicle Insights Service with a normalised event model (location, diagnostic code, odometer, fault) distributed to job cards, fleet billing, and owner alerts.

| Use case | Who benefits |
|---|---|
| Auto-fill VIN and mileage at check-in | Service advisor |
| Pre-arrival diagnostic codes for earlier estimates | Advisor and technician |
| Service-due alert that drafts a quote | Owner and customer |
| Fleet maintenance scheduling and cost-per-kilometre reporting | Fleet manager |
| Insurance evidence on mileage and usage | Insurance adjuster |
| Recall and technical bulletin matching from VIN | Owner and customer |
| Driver behaviour coaching, fleets only, with consent | Fleet manager |

Consent and PDPL govern all vehicle data, and data residency follows the in-Kingdom rule described in Chapter 7.

## Computer vision

Three camera-based features share the vision pipeline.

| Feature | Route | What it sees |
|---|---|---|
| Computer Vision QC | `/computer-vision-qc` | Tyre tread depth, brake pad wear, fluid levels, damage, corrosion; flags defects from inspection photos; 91% reported accuracy |
| Smart Damage Assessment | `/smart-damage-assessment` | Panel, damage type (scratch, dent, crack, corrosion), severity, area, cost estimate, PDF report |
| Licence Plate Recognition | `/license-plate` | Plate read at the gate to identify the customer and pull the appointment |

Security Cameras at `/security-cameras` integrate CCTV with motion alerts and link incidents to job cards. Drone Inspection, covered in the next document, feeds the same damage-detection model.

## Edge computing

Edge Computing at `/edge-computing` manages local devices that run inference on site so that QC inspection, plate recognition, OBD fault analysis, and voice transcription return in under 100 ms without a cloud dependency. Diagnostics for those devices are available on the same screen. Edge processing also reduces bandwidth and keeps high-frequency raw data local, which helps with data minimisation.

## The device estate

Mobile Device Management at `/mobile-device-management` provisions, enforces policy on, and inventories tablets, OBD scanners, barcode readers, kiosk terminals, and digital signage displays. The hardware playbook stresses that the browser-first pitch is true but that under-specified advisor PCs, unreliable WiFi, and jammed receipt printers cause most onboarding failures. Five hardware domains are covered: workstations, network, mobile devices, POS and payment hardware, and IoT sensors, each with KSA vendor recommendations and a calibration and maintenance schedule.

## Commissioning checklist

1. Confirm plan level: PRO for IoT and vision, ENTERPRISE for OBD diagnostics.
2. Size the network for photo and video upload from every bay.
3. Install the edge broker on an industrial PC with UPS before any sensor.
4. Name MQTT topics per site, area, and sensor, and secure the broker with certificates.
5. Enrol every tablet and scanner in MDM before handing it to staff.
6. Set threshold bands and alert recipients on the IoT Dashboard.
7. Run vision QC in parallel with manual checklists for the first month.

## Open items

- Which telematics partners are live today versus planned `[to confirm]`.
- Supported OBD-II scanner models `[to confirm]`.
- Whether edge devices are supplied by SALIS AUTO, the partner, or the customer `[to confirm]`.
