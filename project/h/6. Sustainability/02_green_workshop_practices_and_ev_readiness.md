# Green Workshop Practices and EV Readiness

| | |
|---|---|
| **Audience** | Garage and workshop managers, EV service managers, safety officers, HR managers, implementation partners |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_esg_and_vision_2030_alignment.md`, `../4. Emerging Technologies/02_iot_obd_telematics_and_computer_vision.md`, `../3. Advanced Functionalities/01_hr_payroll_and_technician_management.md`, `../4. Emerging Technologies/03_blockchain_ar_and_future_tech.md` |

## Summary

A garage's environmental footprint comes from paper, energy, waste oil and fluids, tyres, batteries, and end-of-life electronics. Its next big change is the electric vehicle. This document describes the practical green measures the platform supports and then explains the EV service configuration: high-voltage safety enforced in the job card, certification gating, battery diagnostics, charging integration, software updates, and the modules and fields that activate for an EV workshop.

## Paper-light operations

The simplest green gain is also the biggest operational one. Digital job cards, e-signatures on check-in and estimate approval, digital walk-around photos in place of paper damage sheets, ZATCA e-invoices delivered by email, WhatsApp, or the portal, and PDF receipts remove most printing. The ESG plan quantifies paper saved per customer from year two as an educational metric. Remaining print, such as the tax invoice with QR code at the counter or a gate pass, should use the recommended receipt printers documented in the hardware playbook.

## Energy and equipment monitoring

| Feature | What it measures |
|---|---|
| Sustainable Energy Monitoring at `/sustainable-energy-monitoring` | Solar generation, EV-charge consumption, LED lighting tracking, HVAC efficiency, carbon footprint per vehicle serviced |
| IoT energy sensors (Chapter 4) | Energy per bay, compressor and lift duty cycles |
| IoT environmental sensors | Temperature, humidity, CO2, oil mist, noise for occupational safety |
| Equipment calibration and maintenance schedule | Keeps lifts, compressors, and diagnostic tools efficient and safe |

Vibration and energy data feed predictive equipment maintenance, so a compressor is serviced before it wastes power or fails on a busy day.

## Waste and hazardous materials

The Compliance report category includes environmental reports on waste tracking and recycling. Workshops should record used oil, coolant, brake fluid, tyres, and lead-acid or lithium batteries as tracked waste streams and keep collection certificates. The hardware playbook adds IT e-waste: the KSA National Environment Strategy and the draft e-waste regulation require disposal through licensed processors, and disposal certificates should be retained for seven years. Recommended hardware is EPEAT Silver at minimum and ENERGY STAR compliant, and manufacturer take-back schemes are available in the Kingdom.

## Why EV readiness matters now

The EV vertical playbook describes a Saudi market of about 350 EV service centres serving roughly 85,000 EVs in 2025, projected to reach about 2,800 centres and 1.2 million EVs by 2030 as Lucid manufactures in the Kingdom, BYD's network scales, the PIF-backed Ceer brand reaches production, and Vision 2030 targets 30% of Riyadh's vehicles being electric by 2030. EV servicing differs from combustion servicing in four ways: high-voltage safety, OEM-locked diagnostics, software-update workflows, and battery diagnostics with no combustion equivalent.

## High-voltage safety enforced in the workflow

The HV Safety Module is enabled at tenant provisioning for the EV configuration and cannot be disabled by the workshop. Any job card line flagged as high-voltage work passes through gates.

| Gate | What must be recorded |
|---|---|
| Pre-work | Technician HV certification active and unexpired; PPE inspection log with dated Class 0 gloves, face shield, dielectric mat; lockout device serial; supervisor sign-off |
| Lockout-tagout | Vehicle off and key secured with photo; HV service plug pulled and tagged with photo; 0 V verified at the disconnect with a calibrated meter, photo and timestamp; wait period of 5 minutes or the OEM-specified longer period, enforced by a timer |
| During work | Time in and out at each HV touch point; mandatory supervisor presence above a risk threshold |
| Restoration | Reverse lockout with verification at each step; torque checks, connectors, and covers documented with photos before re-energising |
| Audit trail | Every step timestamped with technician ID, photos, and supervisor sign-off as the evidence pack for safety inspections, OEM audits, and incident investigation |

## Certification gating

Certification records in the HR module carry issuing authority, number, issue and expiry dates, and scope. Each service operation lists required certifications, and a job line requiring HV work cannot be assigned to a technician without them. Reminders fire at 90, 60, 30, and 7 days before expiry to the technician and the HR Manager, and an expired certification disqualifies the technician immediately with no override. The playbook describes a general HV certification, OEM-specific tiers such as Tesla Approved Technician levels, Lucid Service Technician modules, and BYD partner certification, and specialised certifications for battery pack rebuild, HV cable repair, motor rebuild, and regenerative braking. Integration with OEM training portals can update status automatically.

## Battery diagnostics, software, and range

The EV configuration captures battery state-of-health at every intake, tracks firmware version and over-the-air recall status, checks for software updates and recalls at every visit, and triggers range tests at scheduled intervals or on customer concern. Custom fields include battery pack ID, chemistry (LFP, NMC, NCA), voltage class (400 V or 800 V), capacity in kWh, current state-of-health percentage, firmware version, OEM service-mode authorisation, HV-work-required per job line, assigned HV-certified technician, and linked lockout evidence photos.

## Charging infrastructure

EV centres usually run charge points for vehicles in service and as a billable service. The integration captures charge-point status (available, in use, fault), session data (vehicle, energy delivered, duration, cost), and revenue where charging is billable, and the sustainability report converts energy delivered into carbon savings versus combustion equivalents. Named integration partners in the playbook include ChargePoint, Wallbox, ABB, and Tritium.

## The EV configuration profile

The EV vertical activates roughly 45 to 55 modules: all standard modules plus the EV-specific set (HV Safety, Certification Tracking, Battery Diagnostic Workflow, OEM Diagnostic Integration per enabled OEM, Charging Integration, Software Update Tracking, OTA Recall Management, Range Testing, an EV customer portal variant, an EV-tuned AI Service Advisor, AR service bay for HV component visualisation, and Blockchain Service History for traceability of HV work). Recommended additions include Loyalty, Marketing Hub, Video Consultations, Loaner Vehicles, Sustainability Reporting, and EV-tuned Predictive Maintenance.

| Default EV dashboard | Purpose |
|---|---|
| HV Work Compliance | Audit view of every gate |
| Technician Certification Status | Who can do what, and when it expires |
| Battery Health Fleet View | State-of-health across vehicles |
| OTA Update Status | Pending and completed updates |
| Range Test Tracker | Test history per vehicle |
| Charging Revenue | Sessions and billing |
| EV Vehicle Mix | Models and chemistries in the customer base |
| Warranty Claim Pipeline | Claims by status |

## Getting an existing garage EV-ready

1. Certify at least two technicians in general HV safety before accepting EV work.
2. Enable the EV configuration and confirm the HV Safety Module is active on job cards.
3. Buy and register PPE with serial numbers so the pre-work gate can check them.
4. Segregate an HV work zone and record it as a bay resource.
5. Connect charge points and set billing rules.
6. Add battery and firmware custom fields to intake so every EV visit captures state-of-health.

## Open items

- Which OEM diagnostic integrations are contractually available in Saudi Arabia today `[to confirm]`.
- Whether the sustainability report's carbon conversion factors are configurable per tenant `[to confirm]`.
- Typical EV configuration deal sizes quoted in the playbook are sales guidance and not pricing `[to confirm]`.
