# Theme 13.6 — IoT Sensor Catalogue

## Executive Summary

SalisAuto's IoT module (documented in `_TOPIC_FULL/22_emerging_technologies.md` Section 7) consumes events from a wide variety of physical sensors deployed across the dealership: temperature and humidity sensors guarding parts storage, vibration sensors monitoring compressors and lifts, energy meters feeding the sustainability dashboard, ALPR cameras at the entrance gate, weight sensors on technician trolleys, presence sensors on bay doors. This document is the catalogue: it lists the recommended SKUs by sensor class, the connectivity options (LoRaWAN, NB-IoT, WiFi, BLE, wired Modbus), the power options (battery, PoE, mains), the MQTT integration pattern, the edge-versus-cloud decision matrix and the typical deployment topology. The audience is the customer's facilities or workshop manager who is deciding whether to deploy IoT, the implementation partner who has to commission the sensors, and the SalisAuto integration engineer who configures the topic structure on the MQTT broker. The sensor catalogue is opinionated — it doesn't try to be exhaustive; it identifies the 20 sensor classes that deliver ROI and the SKUs to deploy in each.

## Table of Contents

1. The IoT Architecture & MQTT Topology
2. Sensor Class 1 — Environmental (Temperature, Humidity, Air Quality)
3. Sensor Class 2 — Vibration & Predictive Maintenance
4. Sensor Class 3 — Energy Monitoring
5. Sensor Class 4 — Occupancy & Door
6. Sensor Class 5 — ALPR & Vision
7. Sensor Class 6 — Asset Tracking (RTLS, BLE Beacons)
8. Connectivity Options — LoRaWAN, NB-IoT, WiFi, BLE, Wired
9. Power Strategy — Battery, PoE, Mains
10. Edge vs Cloud Processing
11. MQTT Topic Design & Security
12. Use Cases
13. Related Topics
14. Sources
15. Audiences

---

## 1. The IoT Architecture & MQTT Topology

### 1.1 The four-layer IoT stack

```
+---------------------------------------+
|  Layer 4 — SalisAuto Cloud            |
|  IoT Dashboard, Analytics, Alerts     |
+---------------+-----------------------+
                | TLS / MQTT-over-TLS
                |
+---------------v-----------------------+
|  Layer 3 — Site MQTT Broker (Edge)    |
|  Mosquitto 2.0 on Industrial PC       |
|  Local subscribers, local rules       |
+---------------+-----------------------+
                | LAN MQTT / LoRaWAN / etc
                |
+---------------v-----------------------+
|  Layer 2 — Gateway Layer              |
|  LoRaWAN gateway, BLE gateway,        |
|  Modbus-to-MQTT bridge                |
+---------------+-----------------------+
                | LoRaWAN / BLE / Modbus / wired
                |
+---------------v-----------------------+
|  Layer 1 — Sensors                    |
|  Temp/humidity, vibration, energy,    |
|  occupancy, vision, ...               |
+---------------------------------------+
```

### 1.2 The edge MQTT broker

Every SalisAuto IoT deployment includes a local Mosquitto 2.0 MQTT broker running on an Industrial PC (Advantech UNO-2271G or equivalent). The broker:
- Aggregates sensor events locally
- Performs simple local rules (e.g., "if temp > 35°C in parts room, send alert")
- Bridges relevant topics upstream to the SalisAuto cloud via MQTT-over-TLS
- Stores 7 days of local history for offline-resilience
- Runs on a UPS to survive brief power outages

This edge-local approach:
- Reduces cloud bandwidth (only relevant events go up; high-frequency raw data stays local)
- Reduces latency for local actions (the broker fires the alert without a cloud round-trip)
- Survives WAN outages (sensors continue to operate, local rules continue to fire)

### 1.3 The cloud bridge

The bridge from the edge broker to SalisAuto cloud uses MQTT v5 over TLS 1.3 with mutual authentication. The cloud broker is part of the SalisAuto IoT module documented in `_TOPIC_FULL/22_emerging_technologies.md` Section 7.

---

## 2. Sensor Class 1 — Environmental (Temperature, Humidity, Air Quality)

### 2.1 The use case

- **Parts storage**: oils, fluids, electronics must stay within temperature and humidity ranges for warranty compliance. ZATCA does not regulate this but OEM warranty terms do.
- **Office / workshop**: HVAC efficiency monitoring; air quality (CO2, VOC) for staff wellbeing.
- **EV battery storage**: high-voltage battery storage requires controlled conditions per UN 38.3 transport guidelines.

### 2.2 SKU matrix

| SKU | Sensor | Connectivity | Battery life | KSA SAR | Notes |
|-----|--------|-------------|---------------|---------|-------|
| Milesight EM310-UDL | Temp + Humidity | LoRaWAN | 5y | 380-450 | Parts room baseline |
| Milesight EM320-TH | Temp + Humidity | LoRaWAN, larger battery | 10y | 480-560 | Long-life |
| Milesight EM500-CO2 | Temp + Humidity + CO2 | LoRaWAN | 5y | 720-820 | Office air quality |
| Sensirion SCD41 + custom enclosure | Temp + Humidity + CO2 | BLE / WiFi (DIY) | n/a (USB or PoE) | 280-380 | DIY option |
| HOBO MX2301 | Temp + Humidity | BLE | 3y | 480-560 | Onset HOBO range |
| Decentlab DL-PR26 | Temp + Pressure | LoRaWAN | 10y | 680-780 | Industrial-grade |
| TE 8800-0010 industrial | Temp probe | Modbus-RTU wired | mains | 280-380 | Wired option for compressor outlets |

### 2.3 Recommended deployment

A 40-bay dealership's environmental sensor pack:
- 8x Milesight EM310-UDL across the parts warehouse (1 per 100 sq m)
- 2x Milesight EM500-CO2 in the customer lobby and office
- 4x Milesight EM320-TH in EV battery storage (oversized longevity)
- 2x TE 8800-0010 on critical compressor outputs (wired)

Total hardware: ~SAR 8,000.

### 2.4 The alert logic

The edge MQTT broker subscribes to environmental topics and applies rules:
- Parts room temp > 30°C for 15 min → Manager alert (mobile push + email)
- Parts room humidity > 70% for 30 min → Workshop manager alert
- EV battery storage > 25°C or < 15°C → Service manager alert
- CO2 > 1000 ppm in office → HVAC team notification

Rules are configured in the IoT module's rules-builder UI.

---

## 3. Sensor Class 2 — Vibration & Predictive Maintenance

### 3.1 The use case

- **Compressors**: bearing wear, motor imbalance — detectable 6-12 weeks before failure via vibration FFT
- **Hoists / lifts**: hydraulic-system anomalies, screw-mechanism wear
- **Tyre balancers**: balance-arm wear, motor wear
- **HVAC compressors**: bearing wear, refrigerant-related anomalies
- **Generators**: bearing and combustion anomalies

Predictive maintenance via vibration is one of the highest-ROI IoT use cases. A compressor failure during peak hours costs 4-8 hours of lost workshop capacity; the warning lets the customer schedule replacement at low-impact times.

### 3.2 SKU matrix

| SKU | Sensor | Connectivity | Power | KSA SAR | Notes |
|-----|--------|-------------|-------|---------|-------|
| Banner Q45VR2 | 3-axis vibration | BLE | Battery (2y) | 1,800-2,100 | Industrial-grade |
| Banner DXM700 + Vibe-IQ | Multi-axis vibration + temperature | BLE + cellular | Battery / mains | 4,400-5,200 | Premium predictive maintenance kit |
| ABB Ability Smart Sensor | Vibration + temp + bearing health | BLE → gateway | Battery 3y | 1,200-1,400 | Common in industrial motors |
| Schaeffler OPTIME | Vibration + temp | LoRaWAN | 5y | 1,400-1,650 | Schaeffler bearing-health analytics |
| Yokogawa Sushi sensor | Vibration | LoRaWAN | 10y | 1,800-2,100 | Long-life industrial |
| Generic ICP/IEPE + Modbus PLC | Vibration + custom processing | Wired Modbus | Mains | 380-680 per channel | DIY for low-cost retrofitting |

### 3.3 Recommended deployment

A 40-bay dealership:
- 1x Banner DXM700 + Vibe-IQ on the main air compressor (the highest-impact failure mode)
- 4x Banner Q45VR2 on the 4 main lifts / hoists
- 2x Schaeffler OPTIME on tyre balancer motors
- 1x ABB Smart Sensor on HVAC compressor

Total: ~SAR 18,000.

### 3.4 The analytics

Vibration data is FFT-analysed at the edge or in the cloud. The relevant features:
- RMS vibration velocity (mm/s) — overall health indicator
- Peak frequencies — bearing-defect characteristic frequencies
- Trend over time — gradual increases predict failure

The SalisAuto IoT module visualises these as a "machine health score" (0-100) per asset, with thresholds and trending alerts.

---

## 4. Sensor Class 3 — Energy Monitoring

### 4.1 The use case

- **Sustainability dashboard**: KSA Vision 2030 sustainability commitments and SalisAuto's own ESG reporting need verifiable energy consumption data
- **Cost management**: identify high-consumption hours and equipment
- **Solar integration**: dealerships with solar PV need consumption-vs-generation tracking
- **OEM ESG audits**: Toyota Environmental Challenge 2050 requires dealer-level energy reporting

### 4.2 SKU matrix

| SKU | Type | Connectivity | KSA SAR | Notes |
|-----|------|-------------|---------|-------|
| Schneider PowerLogic PM8000 | Mains 3-phase meter | Modbus, Ethernet | 3,800-4,400 | Premium, switchboard-mount |
| Schneider PowerLogic PM2200 | Mains 3-phase meter | Modbus | 1,800-2,100 | Mid-tier |
| Eastron SDM630 | Mains 3-phase meter | Modbus RS-485 | 480-580 | Budget-friendly |
| Shelly EM Pro | Single-phase meter, WiFi | WiFi | 380-450 | Per-circuit DIY |
| Shelly 3EM | 3-phase meter, WiFi | WiFi | 580-680 | Per-circuit, retrofit |
| KMC EMTH-001 | Energy + harmonics + power-quality | BACnet / Modbus | 3,200-3,800 | Building-grade BMS-friendly |
| Veris H8035 | Branch-circuit monitoring (42 circuits) | Modbus | 8,400-9,800 | High-density monitoring |

### 4.3 Recommended deployment

A 40-bay dealership:
- 1x Schneider PM8000 at the main switchboard
- 4x Schneider PM2200 at sub-panels (workshop, parts, office, customer lobby)
- 2x Shelly 3EM at solar PV inverter outputs (if solar present)

Total: ~SAR 14,000.

### 4.4 The data flow

Energy meters typically expose Modbus RTU (RS-485) or Modbus TCP. A Modbus-to-MQTT bridge (industrial PC or specialised gateway like the WAGO 752-9301 or Industrial Shields M-Duino) polls the meters every 60 seconds and publishes to MQTT topics. The edge broker bridges relevant metrics to cloud:
- Total active power (kW)
- Power factor
- Energy consumed in last hour (kWh)
- Voltage / current per phase

The SalisAuto Sustainability Dashboard (documented in `_TOPIC_FULL/22_emerging_technologies.md` Section 10) consumes this stream.

---

## 5. Sensor Class 4 — Occupancy & Door

### 5.1 The use case

- **Bay occupancy**: is each service bay occupied? Drives the bay-allocation algorithm and capacity dashboard
- **Door sensors**: parts-room door open/closed (security + climate)
- **Customer-lobby presence**: how many customers are waiting?
- **Restroom presence**: simple availability indicator

### 5.2 SKU matrix

| SKU | Sensor type | Connectivity | Battery life | KSA SAR | Notes |
|-----|-------------|-------------|---------------|---------|-------|
| Milesight VS133 P-sensor | mmWave occupancy counter | LoRaWAN | mains/PoE | 1,400-1,650 | Anonymised counting |
| Milesight WS101 | Push-button + occupancy | LoRaWAN | 5y battery | 280-380 | Cheap occupancy |
| Decentlab DL-LP8P | Door open/close + temperature | LoRaWAN | 10y | 580-680 | Industrial door |
| Sonoff DW2-RF | Door magnetic | Zigbee | 1y battery | 80-120 | Consumer-grade, large fleets |
| Aqara P2 | Door magnetic | Zigbee/Matter | 2y | 120-180 | More reliable |
| Hikvision DS-PSC1-WM | PIR occupancy | Wired (Hikvision panel) | mains | 280-380 | Building-grade |
| Axis P8815-2 3D | LiDAR people counter | Wired Ethernet | PoE | 4,800-5,800 | Premium privacy-preserving counter |

### 5.3 Recommended deployment

A 40-bay dealership:
- 40x Milesight WS101 push-buttons (1 per bay, technician marks bay occupied when starting a job — supplemented by the SalisAuto work-order flow)
- 4x Decentlab DL-LP8P on parts-room, oil-store, EV-bay, IT-cupboard doors
- 1x Axis P8815-2 LiDAR people counter in the customer lobby (privacy-preserving — no images stored)

Total: ~SAR 18,000.

### 5.4 The integration with bay allocation

The occupancy signal feeds the SalisAuto bay-allocation algorithm. When a bay's WS101 reports occupied, the bay is removed from the available pool. When unoccupied, returned. This prevents double-booking and provides real-time capacity visibility.

---

## 6. Sensor Class 5 — ALPR & Vision

### 6.1 The use case

- **ALPR at entrance**: automatic customer recognition on arrival — opens the customer's record on the advisor's screen before they reach the desk
- **ALPR at exit**: verifies the right vehicle is leaving (anti-theft)
- **Inspection vision**: AI-assisted bodywork-damage detection from photos
- **Security CCTV**: standard surveillance, integrated with NVR

### 6.2 ALPR camera SKU matrix

| SKU | Type | Resolution | KSA SAR | Notes |
|-----|------|-----------|---------|-------|
| Hikvision DS-TCG225 | ALPR camera | 2 MP, ANPR-tuned | 2,800-3,400 | KSA plates well-supported |
| Dahua ITC237-PU1B-IRZ | ALPR camera | 2 MP, ANPR with IR | 2,400-2,900 | Alternative |
| Axis P3267-LVE | General + edge ALPR | 5 MP, weather rated | 6,800-7,800 | Premium, edge analytics |
| Bosch FlexiDome ALPR 7000i | ALPR camera | 2 MP | 8,400-9,800 | Premium |
| Genetec Sharp | ALPR-specific | varies | 12,000+ | Enterprise system |

### 6.3 The ALPR integration

The ALPR camera reads the plate, posts it to the edge MQTT topic:
```
salisauto/site/{site_id}/alpr/{camera_id}/event
{
  "plate": "ABC 1234",
  "confidence": 0.94,
  "image_url": "edge-storage://snap-2026-05-31T14:23:11.jpg",
  "direction": "entering"
}
```

The SalisAuto platform subscribes via the cloud bridge, looks up the plate in the customer database, raises a "vehicle arriving" event in the advisor's queue. The image is stored locally and uploaded to cloud only if the plate matches a customer (privacy-by-design).

### 6.4 The KSA plate format

KSA plates have a specific format (numerals 0-9 in Arabic-Indic, letters with limited Arabic-Latin equivalence). The cameras must be trained or configured for KSA plates — Hikvision and Dahua both have KSA-specific firmware. The implementation partner should test plate-read accuracy during commissioning (target > 92% accuracy in good light, > 78% at night).

### 6.5 The privacy and PDPL implications

Image storage of vehicles and plates is PII under KSA PDPL. The customer's privacy notice must inform customers that ALPR is in use. The retention policy:
- Plate-only event: 90 days (for customer-experience analytics)
- Image of vehicle: 7 days (for security incident investigation)
- Image of person: not captured (cameras are angled to capture plates, not occupants)

---

## 7. Sensor Class 6 — Asset Tracking (RTLS, BLE Beacons)

### 7.1 The use case

- **Tool tracking**: high-value tools (Snap-On, Hazet) tagged with BLE beacons; their location displayed on the workshop floor plan
- **Vehicle tracking in lot**: which customer car is parked in which slot
- **Loaner-car tracking**: where are the loaner cars now
- **Personnel safety**: optional, for lone-worker scenarios in the workshop

### 7.2 SKU matrix

| SKU | Type | Battery life | KSA SAR | Notes |
|-----|------|---------------|---------|-------|
| Kontakt.io Tough Beacon TB18 | BLE beacon | 5y | 80-110 | Tool tagging |
| Kontakt.io Asset Tag 2 | BLE tag with motion | 2-5y | 120-180 | Vehicle/asset tagging |
| Estimote Proximity Beacon | BLE beacon | 3-5y | 80-120 | Alternative |
| Apple AirTag (with iOS gateway) | BLE + UWB | 1y | 80-120 | Cheap, but limited UWB support |
| Quuppa Q17 locator | BLE/UWB locator | mains/PoE | 1,800-2,400 | Required for indoor positioning |
| BluePillar gateway | BLE gateway | mains | 480-680 | Aggregates BLE beacon advertisements |

### 7.3 The architecture

A typical workshop RTLS:
- 6-12 BLE gateways (Quuppa Q17 or BluePillar) mounted on workshop ceiling (one per ~150 sq m for sub-2m accuracy, every 50-80 sq m for sub-1m)
- 60-200 BLE beacons on tagged tools and vehicles
- Quuppa or HPE Aruba Meridian software for position calculation
- MQTT export to SalisAuto IoT for visualisation

### 7.4 The cost-benefit

RTLS is typically the highest-CAPEX IoT investment for a dealership (SAR 80,000-150,000 for a 40-bay workshop). ROI:
- Tool-search time reduced from ~5 min to ~30 sec per occurrence
- Tool-loss reduction (annual replacement spend drops ~40%)
- Insurance premium reduction (negotiable based on asset visibility)

Many customers defer RTLS until the high-impact tool-loss problem is documented.

---

## 8. Connectivity Options — LoRaWAN, NB-IoT, WiFi, BLE, Wired

### 8.1 The decision matrix

| Connectivity | Range | Bandwidth | Power | Best for |
|--------------|-------|-----------|-------|----------|
| LoRaWAN | Up to 10 km outdoor, 1-2 km indoor | Tiny (< 50 kbps) | Years on battery | Environmental, occupancy, low-frequency sensors |
| NB-IoT | Cellular coverage (KSA STC/Mobily) | Small (< 200 kbps) | Years on battery | Outdoor/distributed; no need for local gateway |
| WiFi | Building-wide (with APs) | High (Mbps) | Mains or short battery | Vision, high-bandwidth, mains-powered |
| BLE | ~30m line of sight | Small | Years on battery | Asset tracking, occupancy, beacons |
| Modbus RTU (RS-485) | 1 km wired | Low | Mains | Energy meters, industrial sensors |
| Modbus TCP / Ethernet | Building-wide | High | PoE/mains | Building-grade sensors |
| Zigbee | ~30m mesh | Low | Years on battery | Consumer-grade sensors |

### 8.2 The LoRaWAN gateway recommendation

For a typical dealership deploying environmental and occupancy sensors, a single LoRaWAN gateway covers the site:
- Milesight UG65 indoor LoRaWAN gateway — SAR 1,800-2,200, supports up to 2000 nodes, Ethernet + WiFi + 4G optional
- The Things Industries TTIG — SAR 980-1,200, smaller (~500 nodes)

The gateway publishes received packets to the edge MQTT broker via MQTT-over-TLS, decoded by the LoRaWAN Network Server (ChirpStack running on the same Industrial PC).

### 8.3 The NB-IoT alternative

NB-IoT (Narrowband IoT) uses STC/Mobily/Zain cellular infrastructure. Each sensor has an M2M SIM. Advantages:
- No on-site gateway needed
- Cellular operator handles coverage
- Suitable for sites with poor LoRaWAN propagation

Disadvantages:
- Per-sensor SIM cost (~SAR 5-15/month per sensor)
- Operator-dependency for connectivity uptime
- Less suitable for high-density deployments (cost compounds)

Best use case: a small remote site (1-3 sensors) where a LoRaWAN gateway is overkill.

---

## 9. Power Strategy — Battery, PoE, Mains

### 9.1 The power decision

| Power source | Sensor lifespan | Operational care |
|--------------|------------------|------------------|
| Battery (replaceable AA / CR123A) | 2-5 years | Inventory of batteries; quarterly low-battery report; replacement workflow |
| Battery (sealed lithium) | 5-10 years | Sensor replaced at battery end-of-life |
| PoE | Indefinite | Higher CAPEX (PoE switch); cabling cost |
| Mains | Indefinite | Cabling cost; building permission |
| Solar + small battery | Indefinite | Outdoor only; sun-exposure verification |

### 9.2 The low-battery reporting

LoRaWAN sensors include battery-state in their uplink. The edge MQTT broker exposes a topic `sensors/+/+/battery` that the IoT module aggregates. The dashboard:
- Green > 30%
- Amber 10-30%
- Red < 10% (replacement required this month)

Quarterly battery-replacement campaign: the customer's facilities lead receives a list of sensors with < 30% battery; the implementation partner's field engineer or the customer's own technician swaps batteries during a scheduled site visit.

### 9.3 The PoE option for high-traffic sensors

For vision-based sensors (LiDAR people counters, ALPR cameras), PoE is the right choice — mains-class power, structured-cabling deployment, integrated with the building's IT cabling.

### 9.4 The mains option

For switchboard-mounted energy meters (PM8000, PM2200), mains-powered is the only option — the meter requires 3-phase power for measurement.

---

## 10. Edge vs Cloud Processing

### 10.1 The decision matrix

| Processing type | Edge | Cloud |
|----------------|------|-------|
| Threshold alerts (temp > 30°C) | Yes — fast, no WAN dependency | No |
| FFT analysis for vibration | Yes — high data volume | Optional cloud sync of summary metrics |
| Computer vision (damage detection) | Optional — depends on hardware | Yes — best model accuracy |
| Aggregation / downsampling | Yes | n/a |
| Cross-site analytics | No | Yes |
| Long-term storage | Local 7-30 days | Yes (years) |
| ML model training | No | Yes |

### 10.2 The edge processing stack

The Industrial PC (Advantech UNO-2271G, Intel x86 quad-core, 8 GB RAM, 256 GB SSD, dual GbE, fanless, KSA SAR 6,800-7,800) runs:
- Ubuntu 22.04 LTS
- Mosquitto 2.0 MQTT broker
- ChirpStack LoRaWAN Network Server
- Node-RED or n8n for visual rule-building
- Docker for deploying SalisAuto edge agents
- Time-series database (InfluxDB) for local history

### 10.3 The cloud processing

Events flagged as relevant by the edge broker are bridged to the cloud broker. The cloud IoT module:
- Stores all events in TimescaleDB for analytics
- Runs ML models for predictive maintenance (vibration FFT → failure-prediction)
- Aggregates across sites for chain-level KPIs (e.g., "average parts-room temp across 4 sites")
- Triggers user-facing notifications via the integrations layer (Twilio SMS, Gmail email, SalisAuto in-platform notification)

---

## 11. MQTT Topic Design & Security

### 11.1 The topic hierarchy

SalisAuto's MQTT topic convention:

```
salisauto/{tenant}/site/{site_id}/sensor/{class}/{instance}/{measurement}
salisauto/{tenant}/site/{site_id}/sensor/env/parts-room-01/temperature
salisauto/{tenant}/site/{site_id}/sensor/env/parts-room-01/humidity
salisauto/{tenant}/site/{site_id}/sensor/vibration/compressor-1/rms
salisauto/{tenant}/site/{site_id}/alpr/entrance-cam/event
salisauto/{tenant}/site/{site_id}/energy/main/active_power
salisauto/{tenant}/site/{site_id}/door/parts-room/state
```

This hierarchy supports:
- Per-tenant isolation (the tenant is in the topic; ACLs enforce isolation)
- Per-site filtering (a customer with 4 sites can subscribe to all sites or one)
- Per-class subscription (the workshop manager subscribes to vibration; the facilities lead to energy)
- Wildcards for dashboarding (`+/+/sensor/env/+/temperature`)

### 11.2 The QoS and retention

| Topic | QoS | Retained |
|-------|-----|----------|
| Sensor measurements | 1 (at-least-once) | Yes — last value retained |
| Alert events | 2 (exactly-once) | No |
| Health/heartbeat | 1 | Yes |
| Commands (sensor config push) | 2 | No |

### 11.3 The security model

- TLS 1.3 required for all MQTT (port 8883 standard)
- Mutual TLS (mTLS) for the edge broker → cloud broker bridge
- Per-sensor authentication: each sensor has a unique credential (LoRaWAN AppKey, or MQTT username/password) provisioned at commissioning
- ACLs enforce that a sensor can publish only to its own topic and cannot subscribe to broker-wide
- The customer's MQTT credentials are stored in a Vault-backed secrets manager
- Sensor decommissioning revokes credentials immediately

### 11.4 The PDPL considerations

Some IoT data is PII:
- ALPR plate captures (link to customer)
- Occupancy / presence (link to staff or customer behaviour)
- Tool tracking (link to technician)

The customer's privacy notice covers this; the SalisAuto IoT module supports per-tenant data-retention policies and right-to-erasure requests.

---

## 12. Use Cases

### 12.1 Use Case — Compressor predictive maintenance

A 40-bay dealership in Riyadh installs a Banner DXM700 + Vibe-IQ on the workshop's main air compressor. The vibration RMS trends upward over 8 weeks. The IoT dashboard flags "machine health score 62/100, trending down". The facilities manager investigates; the compressor's bearing is starting to fail. Replacement is scheduled during the Friday-Saturday weekend at low impact. No unplanned downtime; estimated avoided cost SAR 35,000 (lost workshop capacity + emergency-replacement premium).

### 12.2 Use Case — Parts-room climate alert

A dealership in Jeddah's parts room AC fails overnight on a 42°C day. The Milesight EM310-UDL temperature sensor in the room exceeds 35°C at 06:30. The edge MQTT broker fires the rule; the facilities manager receives an SMS via the SalisAuto IoT module's integration with Twilio. AC is restarted by 07:15. Parts-warranty exposure averted.

### 12.3 Use Case — ALPR-driven customer recognition

A regular customer arrives at the dealership in his car with plate ABC-1234. The Hikvision DS-TCG225 at the entrance reads the plate, posts to MQTT. The cloud IoT bridge looks up the plate in the customer database; the customer is in the system. The advisor's screen pops up a "vehicle arriving" notification with the customer's record, last service date, current bookings. The advisor greets the customer by name as he walks up. Customer impression: meaningfully elevated.

### 12.4 Use Case — Energy-monitoring drives solar payback

A premium dealership in Riyadh has a 100-kWp rooftop solar PV installed. The Shelly 3EM at the inverter measures generation; the Schneider PM8000 measures total consumption. The SalisAuto Sustainability Dashboard shows a 28% energy offset from solar over the first quarter. The CFO uses the data for the ESG report and to justify a second 50-kWp expansion.

### 12.5 Use Case — Door sensor catches after-hours access

A Decentlab DL-LP8P on the parts-room door detects an open event at 03:42 on a Tuesday. No after-hours work is scheduled. The IoT rule sends a security alert to the dealership manager and the security guard. Investigation: a cleaner accidentally left the door open after the evening clean. No theft; the procedure for door-closure on exit is reinforced and the incident is logged.

---

## 13. Related Topics

- `00_theme_overview.md` — hardware playbook framing
- `02_network_connectivity.md` — VLAN 60 for IoT, MQTT-over-TLS
- `04_ksa_hardware_vendor_recommendations.md` — KSA channel for sensors
- `07_equipment_calibration_maintenance.md` — calibration sensors specifically
- `_TOPIC_FULL/22_emerging_technologies.md` — Section 7 IoT integration master
- `_TOPIC_FULL/22_emerging_technologies.md` — Section 10 sustainability dashboard
- `_TOPIC_FULL/06_architecture.md` — cloud-side IoT module
- `_TOPIC_FULL/10_integrations.md` — Twilio for SMS alerts
- `_TOPIC_FULL/12_compliance_and_regulations.md` — PDPL for IoT PII

---

## 14. Sources

- Milesight EM310-UDL / EM320-TH / EM500-CO2 datasheets (Milesight, 2024)
- Banner Q45VR2 / DXM700 + Vibe-IQ documentation (Banner Engineering, 2024)
- ABB Ability Smart Sensor product brief (ABB, 2024)
- Schaeffler OPTIME product manual (Schaeffler, 2024)
- Schneider PowerLogic PM8000 / PM2200 reference (Schneider Electric, 2024)
- Eastron SDM630 manual (Eastron, 2024)
- Shelly 3EM / EM Pro datasheet (Allterco, 2024)
- Decentlab DL-LP8P / DL-PR26 reference (Decentlab, 2024)
- Hikvision DS-TCG225 / DS-TCG405 ANPR reference (Hikvision, 2024)
- Dahua ITC237-PU1B-IRZ ANPR reference (Dahua, 2024)
- Axis P8815-2 3D People Counter datasheet (Axis, 2024)
- Kontakt.io Tough Beacon TB18 specification (Kontakt.io, 2024)
- Quuppa Q17 locator reference (Quuppa, 2024)
- Milesight UG65 LoRaWAN gateway datasheet (Milesight, 2024)
- Mosquitto 2.0 documentation (Eclipse, 2024)
- ChirpStack open-source LoRaWAN Network Server (ChirpStack, 2024)
- MQTT v5 specification (OASIS, 2019)
- TimescaleDB documentation (Timescale, 2024)
- KSA PDPL Implementing Regulations (SDAIA, 2023)
- LoRaWAN Specification 1.0.4 (LoRa Alliance, 2024)

---

## 15. Audiences

- **Workshop Manager / Facilities Lead** — primary owner of IoT deployments
- **Customer IT Lead** — network and MQTT topology
- **CISO / DPO** — privacy and security of IoT
- **CFO** — energy data drives sustainability reporting and CapEx
- **SalisAuto Integration Engineer** — MQTT topic design and bridge
- **Implementation Partner** — sensor commissioning and battery management
- **Sustainability Lead** — energy monitoring data consumer
- **OEM Compliance Auditor** — verification of climate-controlled parts storage
