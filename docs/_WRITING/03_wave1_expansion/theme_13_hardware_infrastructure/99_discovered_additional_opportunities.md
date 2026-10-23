# Theme 13.99 — Discovered Additional Hardware & Infrastructure Opportunities

## Executive Summary

During the production of the Theme 13 hardware playbook, additional infrastructure topics emerged that warrant their own dedicated documents in a future expansion cycle. Some are technical (UPS sizing, structured cabling, server-room build), some are operational (asset-tag standards, hardware inventory management), some are regulatory (CITC spectrum compliance, customs import paperwork), some are strategic (rugged-edge supplier consolidation, hardware-as-a-service models, end-of-life sustainability). This document captures 22 additional opportunities at a brief-stub level — enough to scope each as a future full document. The audience is the SalisAuto documentation planner, the customer success team identifying upsell opportunities, the procurement strategy lead and the implementation partner enrichment team. Each opportunity is sized (Small / Medium / Large), tagged by audience and labelled with rough word count. The discovery list is not exhaustive — it is a curated set of items that real customers have asked about and that the 7 core documents in this theme did not deeply cover.

## Table of Contents

1. UPS Sizing & Power Continuity Playbook
2. Structured Cabling Specifications
3. Server-Room & Equipment-Room Build Standards
4. Asset Tagging & Inventory Discipline
5. Customs, Import & ZATCA Hardware-Import Paperwork
6. CITC Spectrum & Radio-Equipment Approvals
7. Hardware-as-a-Service (HWaaS) Models
8. Rugged-Edge Supplier Consolidation
9. Field-Tech Service Vehicle Equipment Loadout
10. Cold-Storage Hardware for Parts (EV battery storage extension)
11. Workshop Air Compressors as Critical Infrastructure
12. Pneumatic & Hydraulic Tool Integration
13. CCTV, Video Storage & ONVIF Standards
14. Access Control & Card-Reader Integration
15. Solar PV & Energy-Storage Integration with SalisAuto
16. Fleet of Loaner Devices for Customer Handover Workflows
17. Battery-Swap & Charge-Bay Hardware (for EV technicians)
18. Wearable Tech for Technicians (smart helmets, AR glasses)
19. 3D Printers in the Workshop (rapid prototyping for trim parts)
20. Bay-Door & Garage-Door Automation
21. Welding & Body-Repair Equipment Calibration
22. Decommissioning, E-Waste & Asset-Disposal Workflows

---

## 1. UPS Sizing & Power Continuity Playbook

**Brief**: Sizing methodology for uninterruptible power supplies at each scale of deployment. APC Smart-UPS, Eaton 9PX, Vertiv Liebert ranges. Battery-runtime calculations. Power-distribution unit (PDU) selection. Diesel-generator integration for premium-tier deployments. Power quality monitoring (voltage sags, frequency drift). KSA-specific considerations (Saudi Electricity Company quality, frequent 60 Hz vs 50 Hz confusion, transformer derating in summer heat).

**Audience**: Customer IT lead, facilities lead, electrical contractor.

**Sizing**: Medium document, ~4,000 words.

---

## 2. Structured Cabling Specifications

**Brief**: Cat6 vs Cat6A vs Cat7 selection. Fibre-optic backbone for premium deployments. Cable-tray, conduit, J-hook design. TIA-568-C and ISO/IEC 11801 alignment. KSA-specific (UV-resistant outdoor cabling, conduit fill for Saudi building code). Patch-panel and rack standards. Cable testing and certification (Fluke DSX-8000). Documentation standards (cable maps, port-to-port mapping).

**Audience**: Implementation partner, electrical contractor, IT lead.

**Sizing**: Medium document, ~4,500 words.

---

## 3. Server-Room & Equipment-Room Build Standards

**Brief**: For customers with on-premise components (MQTT edge brokers, NVRs, MDM agent servers): room specifications including raised floor, in-row cooling, fire suppression (Novec 1230), access control, environment monitoring. Smaller alternative — a managed equipment closet for the smaller customer. Coordination with SalisAuto cloud-edge model.

**Audience**: Facilities, IT lead, CISO.

**Sizing**: Medium document, ~4,000 words.

---

## 4. Asset Tagging & Inventory Discipline

**Brief**: Asset-tag taxonomy (location + role + sequence + barcode/QR). Brother label printers vs metal-engraved tags. RFID asset tags for high-value items. CMDB integration (ServiceNow Asset Management, Jira Insight, Zendesk Assets). Lifecycle states (in-stock, deployed, in-repair, retired, disposed). Reconciliation cadence (annual physical, quarterly sampling).

**Audience**: IT operations, procurement, CFO.

**Sizing**: Small-Medium document, ~3,500 words.

---

## 5. Customs, Import & ZATCA Hardware-Import Paperwork

**Brief**: For customers importing hardware (especially specialist diagnostic, rugged tablets, IoT sensors) outside the KSA channel. Saudi Customs (Customs Code 8471 for computers, 8517 for routers, 9031 for measuring instruments). VAT calculation on import. SABER conformity (Saudi Product Safety Programme) — what's exempt, what requires SASO certificate. SFDA for medical-adjacent equipment. Common pitfalls (refurbished hardware blocked, grey-market warranty void).

**Audience**: Procurement, finance, compliance.

**Sizing**: Medium document, ~4,000 words.

---

## 6. CITC Spectrum & Radio-Equipment Approvals

**Brief**: KSA's Communications, Space and Technology Commission (CITC) regulates radio equipment. WiFi 6E spectrum (6 GHz) approval timeline. LoRaWAN frequency allocations (EU868 vs US915 — KSA uses an EU-aligned 868 MHz). BLE 2.4 GHz. 5G mmWave deployment status. Equipment with built-in cellular requires CITC type-approval. Practical: most enterprise hardware is CITC-pre-approved; consumer hardware from grey-market sometimes isn't.

**Audience**: IT lead, procurement, compliance.

**Sizing**: Small document, ~3,000 words.

---

## 7. Hardware-as-a-Service (HWaaS) Models

**Brief**: Avoiding CapEx via Hardware-as-a-Service. Dell PC-as-a-Service, HP DaaS, STC Solutions managed-equipment offerings, Lenovo TruScale. The cash-flow case, the operational case (refresh-cycles handled, replacement-on-failure included). Trade-offs (lock-in, total cost over 5 years vs purchase). KSA tax treatment of operating-lease equipment.

**Audience**: CFO, IT lead, CEO.

**Sizing**: Medium document, ~4,000 words.

---

## 8. Rugged-Edge Supplier Consolidation

**Brief**: For multi-site customers, rationalising the rugged-tablet supplier (Samsung Active5 vs Panasonic Toughbook vs Zebra ET6x) into a single supplier across all sites. The TCO advantages of single-supplier (common training, spare parts, MDM profile). The risks (single-supplier disruption). Decision framework. Migration approach for a customer with mixed legacy.

**Audience**: IT lead, COO, procurement.

**Sizing**: Small document, ~3,000 words.

---

## 9. Field-Tech Service Vehicle Equipment Loadout

**Brief**: For customers offering mobile service (technician visits customer site for minor repairs, breakdown calls): standard equipment loadout per service vehicle. Vehicle-mount rugged tablet, mobile-broadband router, Bluetooth scanner, mobile receipt printer, OBD scanner, tool kit. Power management (inverter from vehicle battery, solar trickle, secondary battery). Vehicle telematics integration into SalisAuto via the Telematics module.

**Audience**: Operations director, mobile-service manager.

**Sizing**: Medium document, ~4,000 words.

---

## 10. Cold-Storage Hardware for Parts (EV battery storage extension)

**Brief**: EV battery storage requirements (climate-controlled, fire-suppressed, access-controlled). The specific hardware for EV-bay setup: industrial AC unit, gas-detection sensors, dry-pipe sprinkler, isolation switch. EV-specific tools (high-voltage insulating gloves, voltage detector, isolation tester). KSA's EV-readiness regulation (in development per Vision 2030). OEM-specific requirements (e.g., Hyundai Ioniq, Lucid Air, Tesla — different battery types and protocols).

**Audience**: Workshop manager, facilities, OEM compliance.

**Sizing**: Medium-Large document, ~5,000 words.

---

## 11. Workshop Air Compressors as Critical Infrastructure

**Brief**: Air compressor sizing per bay count, air-line distribution, dryers, oilers. Common SKUs (Atlas Copco GA series, Kaeser CSD series, Ingersoll Rand R series). Vibration monitoring integration (cross-reference `06_iot_sensor_catalogue.md`). Energy consumption (compressors are 25-40% of workshop electricity). Redundancy strategy (n+1 sizing, backup compressor for single-source-of-failure mitigation).

**Audience**: Workshop manager, facilities, energy manager.

**Sizing**: Medium document, ~4,000 words.

---

## 12. Pneumatic & Hydraulic Tool Integration

**Brief**: Air-tool catalogue and integration with the work-order workflow. Torque-verified pneumatic wrenches (Atlas Copco TenSor with torque-record output to MQTT). Hydraulic press monitoring. Tool tracking and usage attribution to specific jobs. Maintenance schedules per tool class (cross-reference `07_equipment_calibration_maintenance.md`).

**Audience**: Workshop manager, technicians, quality.

**Sizing**: Medium document, ~3,500 words.

---

## 13. CCTV, Video Storage & ONVIF Standards

**Brief**: Workshop security CCTV beyond ALPR. NVR (Network Video Recorder) sizing. ONVIF Profile S/T/M compatibility for vendor-mixing. Storage retention (30-90 days workshop, longer for cashier overhead). Integration with SalisAuto Security Camera module (`_TOPIC_FULL/22_emerging_technologies.md` Section 11.3). Privacy and PDPL considerations. Recommended SKUs (Hikvision, Dahua, Axis).

**Audience**: Facilities, CISO, operations.

**Sizing**: Medium document, ~4,500 words.

---

## 14. Access Control & Card-Reader Integration

**Brief**: Building access control — staff entry, parts-room access, server-room access. Card readers (HID Multiclass SE, ZKTeco, Suprema). Mobile-credential (Apple Wallet, Google Wallet). Integration with SalisAuto user provisioning (when a staff member is terminated, their physical access is revoked simultaneously). Visitor management for OEM auditors, customer visitors.

**Audience**: Facilities, HR, CISO.

**Sizing**: Medium document, ~4,000 words.

---

## 15. Solar PV & Energy-Storage Integration with SalisAuto

**Brief**: Rooftop solar PV sizing for a dealership (typical 100-400 kWp). Inverter selection (SMA, Huawei FusionSolar, SolarEdge). Battery energy storage (BESS) for evening peak shaving. Integration with the Sustainability Dashboard. KSA solar regulations (NREP, SREB). Return-on-investment modelling. Coordination with the energy-monitoring sensors documented in `06_iot_sensor_catalogue.md`.

**Audience**: Facilities, sustainability lead, CFO.

**Sizing**: Medium-Large document, ~5,000 words.

---

## 16. Fleet of Loaner Devices for Customer Handover Workflows

**Brief**: For customers who provide loaner-car services, the loaner cars themselves may carry SalisAuto-connected devices: a loaner-specific tablet, a key-tracking device, telematics for usage monitoring, return-condition documentation. Specific hardware loadout. Integration with the loaner-management module (in SalisAuto). Insurance integration for loaner usage.

**Audience**: Operations, customer-service, insurance.

**Sizing**: Small document, ~3,000 words.

---

## 17. Battery-Swap & Charge-Bay Hardware (for EV technicians)

**Brief**: EV-bay specific charging hardware. Level-2 AC chargers (Schneider EVlink, ABB Terra) and DC fast-chargers (Tritium, ABB) for testing and validation. Integration with energy-monitoring. Safety equipment (Class-0 gloves, voltage detectors). Battery thermal management during charging in KSA summer (the 50°C+ ambient is a stressor).

**Audience**: Workshop manager, EV technician lead.

**Sizing**: Medium document, ~4,000 words.

---

## 18. Wearable Tech for Technicians (smart helmets, AR glasses)

**Brief**: RealWear HMT-1 smart helmets for hands-free instruction display. Microsoft HoloLens 2 for AR repair guidance (cross-reference `_TOPIC_FULL/22_emerging_technologies.md` Section 2 AR Repair Guide). Hearing-protection-with-comms. Smartwatches for technician notifications. Integration with the Technician Portal PWA. ROI and adoption analysis.

**Audience**: Workshop manager, technician lead, innovation team.

**Sizing**: Medium document, ~4,500 words.

---

## 19. 3D Printers in the Workshop (rapid prototyping for trim parts)

**Brief**: Use cases for 3D printing in a workshop: replacement trim clips, custom brackets, prototyping. Recommended SKUs (Bambu Lab P1S, Prusa MK4, Formlabs Form 4 for resin). Filament/resin storage and safety. Integration with parts catalogue (a printed part is an inventory item; the platform tracks its cost). OEM warranty implications.

**Audience**: Workshop manager, parts manager, innovation team.

**Sizing**: Small document, ~3,000 words.

---

## 20. Bay-Door & Garage-Door Automation

**Brief**: Motorised bay doors with sensor integration. Automatic opening when an authorised vehicle approaches (via ALPR), automatic closing for climate control. Hörmann, ASSA ABLOY, Doorking automation. Integration with the SalisAuto bay-allocation module (when bay is occupied + door closed, register fully-engaged state). Safety interlocks.

**Audience**: Facilities, operations, OEM (premium dealerships).

**Sizing**: Small-Medium document, ~3,500 words.

---

## 21. Welding & Body-Repair Equipment Calibration

**Brief**: For dealerships with body-repair (collision) workshops: spot-welder calibration (Spanesi, Car-O-Liner), MIG/MAG welder calibration, body-frame alignment systems (Celette, Spanesi). OEM-specific requirements for structural repair (Toyota's specific welder spec, Mercedes-Benz's specific). Cross-reference `07_equipment_calibration_maintenance.md`.

**Audience**: Body-shop manager, quality, OEM compliance.

**Sizing**: Medium document, ~4,000 words.

---

## 22. Decommissioning, E-Waste & Asset-Disposal Workflows

**Brief**: End-to-end decommissioning workflow for retired hardware. NIST SP 800-88 Rev 1 data sanitisation. KSA e-waste regulation (MEWA draft). Saudi Investment Recycling Company (SIRC) and Tadweer partnership. Asset-register update. Sanitisation certificate generation. Trade-in vs resale vs recycling decision matrix. Apple Trade In, Dell Asset Resale.

**Audience**: CISO, IT operations, sustainability lead.

**Sizing**: Medium document, ~3,500 words.

---

## Summary of Discovery

22 additional opportunities identified, with aggregate target word count of approximately **88,000 words** across the future expansion. Prioritisation recommended:

**High priority** (customer demand high, content not yet covered in master docs):
- #1 UPS Sizing
- #2 Structured Cabling
- #5 Customs & Imports
- #7 Hardware-as-a-Service
- #10 EV Cold-Storage
- #13 CCTV & Video
- #22 Decommissioning Workflow

**Medium priority** (specialist customer segments):
- #9 Mobile Service Vehicle
- #11 Air Compressors
- #14 Access Control
- #15 Solar PV Integration
- #21 Body-Shop Calibration

**Lower priority** (smaller customer subset or future-state):
- #6 CITC Spectrum
- #8 Rugged-Edge Consolidation
- #12 Pneumatic/Hydraulic Tools
- #16 Loaner Devices
- #17 Battery-Swap / Charge-Bay
- #18 Wearable Tech
- #19 3D Printers
- #20 Bay-Door Automation

**Quick-win small docs** (high value-to-effort):
- #4 Asset Tagging
- #3 Server-Room Build

---

## Related Topics

- All seven core Theme 13 documents
- `_TOPIC_FULL/22_emerging_technologies.md` (master tech catalogue)
- `_TOPIC_FULL/10_integrations.md` (integration patterns)
- Theme 14 — Process Excellence
- Theme 15 — Documentation & KM

---

## Audiences

- **SalisAuto Documentation Planner** — sequencing future expansion cycles
- **Customer Success Team** — upsell discovery
- **Procurement Strategy Lead** — vendor relationship planning
- **Implementation Partner Enablement Team** — service-offering expansion
- **CTO / Product Lead** — feature roadmap input
