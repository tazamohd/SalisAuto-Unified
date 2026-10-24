# Theme 13.4 — KSA Hardware Vendor Recommendations

## Executive Summary

The KSA hardware distribution market is mature, well-supplied and competitive — but opaque to a foreign procurement team and challenging to navigate even for a KSA-native IT lead because it spans retail chains (Jarir, Extra, eXtra, B-tech), enterprise distributors (Almutlaq, Mannai ICT, STC Solutions), OEM-direct channels (Dell Saudi, HP Saudi) and specialist verticals (Zebra and Honeywell rugged via Almutlaq Information Technology, Epson via the local distributor network, IoT via M2M aggregators). This document maps the SalisAuto-recommended SKUs from `01_workstation_specifications.md` to the channels that stock them in KSA, with current Q2 2026 SAR pricing (ex-VAT), warranty terms, lead times, SLA characteristics, after-sales support quality and volume-pricing tiers. The audience is the customer's procurement lead who needs a defensible RFQ and the SalisAuto pre-sales engineer who needs to produce a BOM. Pricing is indicative — pricing changes quarterly with FX moves, OEM promotions and the SAR-Riyal pegged-to-USD dynamics. Always RFQ for project pricing above SAR 50,000 — the list-price differences are noise; the project-price differences are real.

## Table of Contents

1. The KSA Distribution Landscape
2. Retail Channels — Jarir, Extra, eXtra, B-tech
3. Enterprise Distributors — Almutlaq, Mannai ICT, STC Solutions
4. OEM-Direct — Dell, HP, Lenovo, Apple, Samsung
5. Specialist Verticals — Zebra, Honeywell, Epson, IoT Sensors
6. Workstation SKU Matrix with Pricing
7. Mobile & Tablet SKU Matrix
8. Peripheral SKU Matrix
9. Network SKU Matrix
10. Warranty & SLA Comparison
11. Volume Pricing Tiers
12. Use Cases
13. Related Topics
14. Sources
15. Audiences

---

## 1. The KSA Distribution Landscape

### 1.1 The four-channel model

| Channel | Strengths | Weaknesses | Typical use |
|---------|-----------|------------|-------------|
| Retail | Stock immediately, walk-in pick-up, consumer-friendly UX | Limited volume pricing, limited B2B SLA, weaker after-sales for projects | < 10 unit purchases, urgent replacements, small garages |
| Enterprise distribution | Volume pricing, project SLAs, custom configurations, financing | 1-4 week lead times, RFQ overhead | > 25 unit purchases, multi-site rollouts |
| OEM-direct | Best pricing on hero products, warranty bundling, SLA depth | Smaller catalogue, complex paperwork | Premium-tier workstations, ProSupport bundles |
| Specialist verticals | Domain expertise (rugged, IoT, POS), certification | Higher prices, longer lead, limited financing | Zebra, Honeywell, sensor procurement |

### 1.2 Procurement-aggregation services

The KSA market also supports procurement-aggregation services like Suplado and Aramex Procurement (project-based BOM execution). These take the customer's BOM, negotiate with multiple distributors and present a consolidated quote. Useful for customers without a dedicated procurement function.

### 1.3 The SalisAuto procurement-services offering

SalisAuto offers an optional managed-procurement service to its customers. The service:
- Aggregates demand across SalisAuto customers
- Holds master frame agreements with Almutlaq, Mannai ICT and STC Solutions
- Re-distributes negotiated savings to customers (typically 5-12% off project-quoted prices)
- Manages the BOM, delivery, installation coordination, asset-tagging and ZATCA-import paperwork

Adoption is voluntary; customers who prefer self-procurement get the same SKU and pricing guidance from this document.

---

## 2. Retail Channels — Jarir, Extra, eXtra, B-tech

### 2.1 Jarir Bookstore (jarir.com)

KSA's dominant tech retailer. Strong B2B division (Jarir Business). Branch network in every major KSA city. Strengths:
- Walk-in availability for most SKUs
- 30-day return policy on PCs, tablets, peripherals
- Jarir Business offers SAR 5,000+ project pricing with corporate billing
- Online catalogue with up-to-date pricing
- ZATCA-compliant tax invoice with QR

Weakness: limited B2B SLA, no on-site warranty management — customers handle warranty claims directly with OEM.

Best for: small garage equipping itself (under SAR 50,000 total spend), urgent replacements, peripheral top-ups.

### 2.2 Extra (extra.com)

KSA's electronics specialist. Branch network in major cities + Bahrain + Oman. Strengths:
- Aggressive promotional pricing on PCs and tablets, especially during Ramadan, Saudi National Day, Eid
- Extra Business division for corporate
- Tabby/Tamara BNPL for spread payment
- Strong on Samsung consumer-grade products

Weakness: limited rugged-tablet stock; not strong on enterprise networking.

Best for: bulk consumer-tier purchases (e.g., Samsung Galaxy Tab A9 for inspection use), display purchases.

### 2.3 eXtra (Carrefour Group)

KSA + Carrefour group. Limited tech depth — strongest on consumer electronics and white goods. Has tech sections but is not a primary B2B channel.

Best for: opportunistic spot-buys; not a primary B2B procurement channel.

### 2.4 B-tech (btech.com.sa)

Egyptian-origin retailer now strong in KSA. Strong on consumer Apple products and consumer tablets. Authorised Apple reseller status enables Apple Business Manager integration for ABM enrolment. Strengths:
- Apple-channel depth (iPad, MacBook)
- Apple Business Manager registration on bulk purchases
- 12/24-month interest-free financing on premium Apple products

Best for: Apple device procurement, especially when ABM zero-touch enrolment is required.

---

## 3. Enterprise Distributors — Almutlaq, Mannai ICT, STC Solutions

### 3.1 Almutlaq (Almutlaq Information Technology — AIT)

The dominant KSA enterprise IT distributor. Multi-brand: Dell, HP, Lenovo, Zebra, Honeywell, Cisco, Fortinet, VMware/Omnissa. Strengths:
- Deep channel: holds stock for most enterprise SKUs in Riyadh and Jeddah warehouses
- Project-pricing on RFQ within 3-5 days for standard items, 7-10 days for custom config
- 4-hour SLA Pro support packages for Dell and HP
- Frame agreements for multi-year customers (3-year price protection)
- ZATCA-compliant invoicing
- Bilingual (Arabic/English) account management

Weakness: pricing requires RFQ — no public catalogue.

Best for: workstations, networking equipment, specialist rugged hardware, Cisco/Fortinet SD-WAN.

Typical contact path: account manager assignment for customers with > SAR 250,000 annual spend; RFQ desk for ad-hoc.

### 3.2 Mannai ICT

Qatari-origin distributor with strong KSA presence. Multi-brand: Dell, HP, Lenovo, Cisco, Microsoft. Strengths:
- Competitive on Cisco networking
- Strong project-management services (installation included in quotes)
- Cross-GCC availability (useful for customers also operating in UAE, Qatar, Kuwait, Bahrain)
- Microsoft licensing distributor (M365, Intune)

Best for: multi-site GCC customers, Microsoft licensing alongside hardware.

### 3.3 STC Solutions (STC Business)

STC's B2B services arm. Multi-vendor with strong Cisco and Versa SD-WAN partnerships. Strengths:
- Bundled networking + connectivity (fibre + SD-WAN + equipment as a service)
- ManageEngine and OpManager bundling
- Direct integration with STC fibre orders
- Strong on managed-services models (capex avoidance)

Best for: customers wanting connectivity + edge equipment + management as a single managed service.

### 3.4 Mobily Business

Mobily's B2B arm. Similar profile to STC Solutions but with Mobily fibre and 5G underlying. Less hardware breadth than STC Solutions; very strong on mobile-broadband + IoT M2M SIMs.

Best for: 5G failover, M2M SIM procurement for IoT, mobile-broadband bundles.

---

## 4. OEM-Direct — Dell, HP, Lenovo, Apple, Samsung

### 4.1 Dell Saudi Arabia

Dell has direct KSA operations (Dell Technologies KSA). Strengths:
- Best pricing on Dell ProSupport bundles
- Configure-to-order with KSA warehouse fulfilment
- Direct enterprise account management for > SAR 1M annual customers
- ProDeploy services (factory imaging, asset tagging)

Path: dell-direct sales rep for large customers; via Almutlaq for smaller.

### 4.2 HP Saudi Arabia

HP has direct KSA operations (HP Inc. KSA). Similar profile to Dell. Strong on enterprise printing (HP LaserJet Pro for office, not service-bay).

### 4.3 Lenovo

Lenovo operates KSA primarily through Almutlaq and Mannai. Direct Lenovo Premier Support is available through these channels.

### 4.4 Apple via authorised resellers

Apple has no direct retail or sales presence in KSA. Channel:
- **iSeller** — Apple Premier Partner, strongest Apple Business Manager support
- **Almutlaq Apple Premium Reseller** — bundled with their broader enterprise offering
- **Jarir** (Apple authorised) — good for small-volume retail
- **B-tech** (Apple authorised) — good consumer-volume

Best for ABM zero-touch enrolment: iSeller or Almutlaq.

### 4.5 Samsung Saudi

Samsung has direct B2B operations including Samsung Knox enrolment support. Direct channel for:
- Galaxy Tab Active5 / Active5 Pro Enterprise Edition
- Samsung Knox Manage licensing
- Samsung commercial displays (BE-series, QM-series)

Path: Samsung Business account manager for projects > SAR 100,000.

---

## 5. Specialist Verticals — Zebra, Honeywell, Epson, IoT Sensors

### 5.1 Zebra Technologies KSA

Zebra is sold in KSA via:
- Almutlaq Information Technology (primary channel)
- Specialised resellers (Saudi Business Machines, RFID-KSA for RFID-specific projects)

Pricing requires RFQ; volume-pricing kicks in at 25+ units. Best for scanners (DS2208, DS2278, DS3608-ER), mobile computers (TC22, TC58), label printers (ZD421, ZQ511).

### 5.2 Honeywell Productivity Solutions

Honeywell in KSA via:
- Almutlaq AIT
- Aspire Saudi (Honeywell certified partner)

Strong on Voyager 1450g, Xenon 1952g, EDA51 / EDA52 mobile computers. Honeywell OneCare service contracts available.

### 5.3 Epson POS

Epson has KSA distribution via:
- AMICO Saudi Arabia (primary Epson distributor)
- Almutlaq AIT
- Jarir (retail)

TM-T88VII receipt printers, TM-T20IIIM (entry receipt), label printers (LW-Z710 Industrial).

### 5.4 Star Micronics

Star is the alternative to Epson. KSA distribution via Almutlaq and the IT-POS specialists. Cheaper than Epson for entry-tier (TSP143IIIU), comparable at the higher tiers.

### 5.5 IoT Sensors & MQTT Gateways

IoT-specific distribution in KSA:
- **Avnet KSA** — Milesight, Advantech, Banner, broad M2M portfolio
- **Arrow Electronics** — Industrial PCs, sensor modules, edge appliances
- **Smart M2M** (KSA-local) — focused on LoRaWAN, NB-IoT sensors with Mobily/STC SIM bundling
- **Schneider Electric KSA** — for industrial automation crossovers (compressor monitoring, energy)

Pricing for IoT is project-based; sensor unit costs are usually < SAR 500 but installation services and gateway costs dominate.

---

## 6. Workstation SKU Matrix with Pricing

Pricing below is Q2 2026 KSA distributor list (ex-VAT, ex-warehouse). Project pricing at 25+ units typically 10-15% lower; at 100+ units 15-22% lower.

| SKU | Channel | List SAR | Lead time | Warranty included |
|-----|---------|----------|-----------|-------------------|
| Lenovo ThinkCentre M70s Gen 5 (i3/8/256) | Almutlaq, Mannai | 2,200-2,400 | 5 days | 3y on-site |
| Lenovo ThinkCentre M70s Gen 5 (i5/16/512) | Almutlaq, Mannai | 3,200-3,500 | 7 days | 3y on-site |
| Dell OptiPlex 7020 SFF Plus (i5/16/512) | Almutlaq, Dell Direct | 3,600-3,900 | 7 days | 5y ProSupport NBD |
| Dell OptiPlex 7020 SFF Plus (i5/32/1TB) | Almutlaq, Dell Direct | 4,800-5,200 | 7 days | 5y ProSupport NBD |
| HP EliteDesk 800 G9 Tower (i7/32/1TB) | Almutlaq, HP Direct | 5,800-6,200 | 10 days | 5y ProSupport Plus 4h |
| Dell P2225H 22" monitor | Almutlaq, Jarir | 580-650 | 2 days | 3y |
| Dell P2422H 24" monitor | Almutlaq, Jarir | 850-950 | 2 days | 3y |
| Dell U2724D 27" QHD monitor | Almutlaq | 1,400-1,580 | 5 days | 3y |
| Ergotron LX desk-mount monitor arm | Almutlaq, Jarir | 480-580 | 3 days | 10y |
| APC Back-UPS BX1100C-MS UPS | Jarir, Almutlaq | 580-680 | 2 days | 3y |
| Dell Latitude 5450 14" (Recommended) | Almutlaq, Dell Direct | 6,200-6,800 | 7 days | 5y ProSupport Plus |
| Lenovo ThinkPad E16 Gen 2 | Almutlaq, Mannai | 3,800-4,200 | 5 days | 3y on-site |
| Apple MacBook Pro 14" M4 Pro (24/1TB) | iSeller, Almutlaq Apple | 11,500-12,500 | 5 days | 1y + AppleCare+ 3y option |
| Dell Thunderbolt WD22TB4 dock | Almutlaq, Dell Direct | 1,200-1,400 | 5 days | 3y |
| CalDigit TS4 Thunderbolt 4 dock | iSeller | 1,400-1,600 | 7 days | 2y |

### 6.1 The 40-bay dealership workstation BOM

A typical workstation BOM, recommended tier:

```
25x Dell OptiPlex 7020 SFF Plus (i5/16/512)      25 * 3,800 = 95,000
25x Dell P2422H 24" monitor                      25 *   900 = 22,500
25x APC Back-UPS BX1100C-MS                      25 *   620 = 15,500
4x Dell Latitude 5450 (manager laptops)           4 * 6,500 = 26,000
2x Apple iPad Pro 12.9" M4 (mgr floor-walk)       2 * 6,000 = 12,000
4x Dell Thunderbolt WD22TB4 dock                  4 * 1,300 =  5,200
Logitech MK295 wireless KB+mouse (x29)           29 *   200 =  5,800
                                                  ----------
Workstation BOM subtotal (list):                            182,000 SAR
Less project-pricing 12%:                                   -21,840
                                                  ----------
Workstation BOM net:                                        160,160 SAR
```

---

## 7. Mobile & Tablet SKU Matrix

| SKU | Channel | List SAR | Lead time | Warranty |
|-----|---------|----------|-----------|----------|
| Samsung Galaxy Tab Active5 (8") | Samsung Saudi, Almutlaq | 1,800-2,100 | 7 days | 2y Samsung |
| Samsung Galaxy Tab Active5 Pro (10.1") Enterprise Edition | Samsung Saudi, Almutlaq | 2,800-3,200 | 10 days | 3y Samsung Enterprise |
| Panasonic Toughbook A3 (10.1") | Aspire Saudi, Almutlaq | 6,500-7,200 | 14 days | 3y standard + Toughbook ProTect option |
| Apple iPad 10th gen 10.9" 64GB WiFi | Jarir, B-tech | 1,800-2,000 | 1 day | 1y standard |
| Apple iPad Air 11" M3 256GB WiFi | iSeller, Jarir | 3,400-3,800 | 5 days | 1y standard, AppleCare+ +700 SAR/2y |
| Apple iPad Pro 12.9" M4 256GB WiFi | iSeller, Jarir | 5,800-6,500 | 5 days | 1y standard, AppleCare+ +900 SAR/2y |
| Apple Pencil Pro | iSeller | 580-650 | 1 day | 1y |
| Zebra TC22 mobile computer (BTscan + WiFi6) | Almutlaq AIT | 4,800-5,500 | 14 days | 1y standard, Zebra OneCare optional |
| Zebra TC58 enterprise mobile computer | Almutlaq AIT | 6,800-7,800 | 21 days | 1y standard |
| OtterBox Defender case for iPad Pro 12.9" | iSeller, Jarir | 380-450 | 2 days | 1y limited |
| Apple Vehicle-mount cradle (3rd party) | Generic via Amazon/Souq | 280-380 | 5 days | n/a |

### 7.1 Samsung Knox Enterprise Edition

Samsung Saudi offers the Galaxy Tab Active5 Pro in "Enterprise Edition" with:
- 3-year warranty (vs 2-year standard)
- Extended security updates (5 years vs 3 years)
- Knox Suite licence bundled (1 year)
- KME zero-touch enrolment pre-configured
- Bulk-order vehicle-mount accessory bundle option

The Enterprise Edition adds ~SAR 200/tablet but is the right purchase path for any deployment > 10 tablets.

---

## 8. Peripheral SKU Matrix

| SKU | Channel | List SAR | Lead time | Warranty |
|-----|---------|----------|-----------|----------|
| Honeywell Voyager 1450g 2D corded | Almutlaq AIT | 550-650 | 7 days | 3y |
| Honeywell Xenon 1952g cordless | Almutlaq AIT | 1,400-1,650 | 10 days | 3y |
| Zebra DS2208 1D/2D corded | Almutlaq AIT | 580-680 | 7 days | 3y |
| Zebra DS2278 1D/2D cordless | Almutlaq AIT | 1,200-1,400 | 7 days | 3y |
| Zebra DS3608-ER extended-range cordless | Almutlaq AIT | 1,800-2,100 | 14 days | 3y |
| Zebra CS6080 pocket Bluetooth scanner | Almutlaq AIT | 1,400-1,600 | 14 days | 3y |
| Epson TM-T88VII (Ethernet) receipt printer | AMICO, Almutlaq | 1,450-1,650 | 5 days | 3y |
| Epson TM-T88VII-i intelligent printer | AMICO | 1,950-2,250 | 7 days | 3y |
| Star TSP143IIIU receipt printer | Jarir, Almutlaq | 800-950 | 2 days | 2y |
| Brother QL-820NWB label printer | Jarir, Almutlaq | 880-1,050 | 3 days | 2y |
| Brother HL-L2865DW laser printer | Jarir, Extra | 720-850 | 1 day | 2y |
| APG VB320 cash drawer | Almutlaq POS | 480-560 | 7 days | 3y |
| APG VB554 heavy-duty cash drawer | Almutlaq POS | 720-820 | 7 days | 3y |
| Topaz SigLite 1x5 signature pad | Aspire Saudi | 420-480 | 10 days | 2y |
| Topaz SignatureGem LCD 4x3 | Aspire Saudi | 1,180-1,320 | 10 days | 2y |
| Wacom STU-540 signature pad | Aspire Saudi | 2,400-2,750 | 14 days | 2y |
| Ingenico Lane/3000 Mada PIN-pad | Mada-certified resellers | 2,200-2,500 | 7 days | 2y + acquirer SLA |
| Ingenico Lane/5000 PIN-pad | Mada-certified resellers | 2,800-3,200 | 10 days | 2y + acquirer SLA |
| PAX A920 Pro Android PIN-pad | Mada-certified resellers | 3,400-3,800 | 14 days | 2y + acquirer SLA |
| Logitech MK295 wireless KB+mouse | Jarir, Extra | 180-220 | 1 day | 2y |

---

## 9. Network SKU Matrix

| SKU | Channel | List SAR | Lead time | Warranty |
|-----|---------|----------|-----------|----------|
| Teltonika RUTX50 industrial 5G router | Avnet KSA | 3,200-3,800 | 7 days | 2y |
| Cisco RV340 dual-WAN router | Almutlaq, Cisco partners | 1,400-1,800 | 5 days | LLW |
| Fortinet FortiGate 60F NGFW + SD-WAN | Almutlaq | 8,000-10,000 | 7 days | 1y bundled, FortiCare optional |
| Fortinet FortiGate 100F | Almutlaq | 22,000-26,000 | 10 days | 1y bundled, FortiCare optional |
| Cisco Meraki MX67 | Cisco partners | 6,500-8,000 | 7 days | LLW (Lifetime Limited) |
| Cisco Meraki MX85 | Cisco partners | 18,000-22,000 | 14 days | LLW |
| Cisco Catalyst CBS350-48FP PoE+ switch | Almutlaq, Cisco partners | 7,200-8,200 | 10 days | LLW |
| Aruba CX 6200F 48G PoE+ switch | Almutlaq | 9,500-11,000 | 14 days | LLW |
| Ubiquiti U6-Lite WiFi 6 AP | Almutlaq, generic | 380-450 | 5 days | 1y |
| Ubiquiti U6-LR WiFi 6 long-range AP | Almutlaq, generic | 580-680 | 5 days | 1y |
| Aruba Instant On AP25 WiFi 6 | Almutlaq | 720-820 | 7 days | 2y |
| Aruba AP-505 enterprise WiFi 6 | Almutlaq | 1,400-1,600 | 14 days | 1y bundled, AOS-CX support |
| Aruba AP-655 WiFi 6E | Almutlaq | 2,400-2,800 | 14 days | 1y bundled |
| Cisco Meraki MR57 WiFi 6E | Cisco partners | 3,200-3,800 | 14 days | LLW |
| Cradlepoint AER2200 LTE/5G modem | Avnet KSA | 4,800-5,800 | 14 days | 2y |
| Ekahau Sidekick 2 site-survey kit | Avnet KSA | n/a (rental) | 5 days | n/a |

---

## 10. Warranty & SLA Comparison

### 10.1 The warranty tier model

Warranty tiers across vendors map roughly to:

| Vendor terminology | Approx equivalent SLA | KSA cost premium |
|--------------------|----------------------|-------------------|
| Dell ProSupport NBD | Next Business Day on-site | included in base |
| Dell ProSupport Plus 4-hour | 4-hour on-site response | +30-40% |
| HP CarePack 3y NBD | Next Business Day | included |
| HP CarePack 4-hour 24x7 | 4-hour 24/7 | +35-45% |
| Lenovo Premier Support 5y | NBD on-site | +20-25% |
| Apple AppleCare+ Business | 3y, replacement, 2 incidents | +SAR 700-900/device |
| Samsung Enterprise Edition | 3y standard | +SAR 150-250/device |
| Zebra OneCare Essential | 3-5y, swap-out | +20-30% |
| Epson 3y to 5y extension | NBD swap | +SAR 300-500 |

### 10.2 The 4-hour on-site reality

A "4-hour on-site" SLA in KSA is real in Riyadh, Jeddah, Dammam, Khobar — the OEMs and the distributors maintain spares depots in those cities. Outside those cities, "4-hour" usually means "best-effort, 4 hours from arrival in your city". For a customer with a Buraidah dealership, the 4-hour SLA is functionally a same-day SLA with NBD parts delivery.

### 10.3 The swap-out vs repair model

For high-impact roles (advisor PC, cashier PC, kiosk), swap-out is the right SLA — the failed device is replaced from a depot stock, the failed device is later repaired off-site. For lower-impact roles (manager laptop, signage display), repair-onsite is acceptable.

Almutlaq and Mannai ICT both offer **managed-spare-pools** for large customers: the customer pays an annual fee for the distributor to hold a spare-pool (typically 5% of the deployed fleet) on shelf in Riyadh, with same-day swap-out for any failure.

---

## 11. Volume Pricing Tiers

### 11.1 The standard tiers

| Volume tier | Typical discount off list |
|-------------|---------------------------|
| 1-9 units | List price (0%) |
| 10-24 units | 5-8% |
| 25-49 units | 8-12% |
| 50-99 units | 12-18% |
| 100-249 units | 18-25% |
| 250-499 units | 25-32% |
| 500+ units | RFQ; can reach 35%+ on commodity PCs |

Discounts are deeper on commodity workstations (OptiPlex, ThinkCentre), shallower on specialist hardware (Zebra ruggedized, Samsung Enterprise tablets), and shallowest on Apple (5-10% even at high volume).

### 11.2 Frame agreements

A multi-year frame agreement with Almutlaq, Mannai or STC Solutions delivers:
- Volume-tier pricing applied to the *committed* volume across the agreement, not per-order
- Price-protection: price can fall but cannot rise during the term
- Configuration-protection: SKUs are locked for the term even if OEM EoLs the model
- Dedicated account-manager and a designated escalation path

A 3-year frame agreement for the 40-bay dealership's expected refresh-cycle spend (say SAR 250,000/year) typically wins 18-22% additional discount versus per-order pricing.

### 11.3 The SalisAuto procurement-aggregation route

For customers electing the SalisAuto procurement service:
- SalisAuto aggregates demand across all customers on the service
- SalisAuto's frame agreement reaches the 500+ unit tier on hero SKUs (OptiPlex, ThinkCentre)
- The aggregated discount is shared with the customer (typically 10-15% net savings vs the customer's solo-procurement pricing)

---

## 12. Use Cases

### 12.1 Use Case — Small garage, Jarir-only procurement

A 4-bay independent garage in Tabuk wants to deploy SalisAuto with the Minimum tier. The customer's owner walks into a Jarir Bookstore and buys 2 Lenovo ThinkCentre M70s (i3/8/256, SAR 2,300 each), 2 Dell P2225H 22" monitors (SAR 600 each), 2 Honeywell Voyager 1450g scanners (SAR 580 each), 1 Star TSP143IIIU receipt printer (SAR 850), 4 Samsung Galaxy Tab A9+ consumer tablets (SAR 800 each for inspection use). Total SAR 12,160 including ZATCA-compliant invoice. Deployed within 2 hours of purchase.

### 12.2 Use Case — Dealership 40-bay, Almutlaq frame agreement

A new Toyota dealership in Riyadh signs a 3-year frame agreement with Almutlaq AIT covering its expected hardware refresh + expansion. Year 1 BOM: SAR 412,000 list price. Negotiated frame-agreement discount: 18%. Net spend SAR 338,000. 5-year ProSupport bundled. Quarterly invoicing. Dedicated account manager. Spares pool of 4 OptiPlex + 2 monitors held on-shelf at Almutlaq Riyadh warehouse.

### 12.3 Use Case — Apple-only fleet via iSeller

A flagship Lexus dealership wants 12 iPad Pro 12.9" M4 for AR overlay + 4 MacBook Pro 14" M4 Pro for managers + 6 Meta Quest 3 for VR showroom. iSeller handles the Apple piece (16 devices, all pre-enrolled in customer's ABM tenancy for zero-touch enrolment); separate procurement of the Meta Quest 3 via Apex Computing (KSA Meta partner). iSeller delivers in 5 business days. Total Apple SAR 168,000 with 8% volume discount. Total Meta SAR 16,800.

### 12.4 Use Case — Multi-site fleet via Mannai

A fleet operator with 4 sites (Riyadh, Jeddah, Dammam, Khobar) signs with Mannai ICT for a consolidated 200-PC, 80-tablet, 40-peripheral deployment. Mannai provides project management including site survey coordination, staged delivery to each site on agreed dates, installation oversight via subcontracted local technicians, and post-installation handover documentation. Total SAR 1.1M with 22% volume discount on the workstation hero SKUs and 15% on the tablet bundle.

### 12.5 Use Case — IoT sensor pack via Avnet

A premium dealership in Riyadh deploys the full IoT sensor pack documented in `06_iot_sensor_catalogue.md`: 20x Milesight EM310 environment sensors, 12x Banner Q45VR2 vibration sensors, 1x Advantech UNO-2271G MQTT gateway, 4x Schneider PM8000 energy meters. Avnet KSA handles the project as a 6-month roll-out with sensor commissioning included. Total SAR 84,000 for hardware + SAR 28,000 for installation services + 12-month support bundle.

---

## 13. Related Topics

- `00_theme_overview.md` — hardware playbook framing
- `01_workstation_specifications.md` — SKU specs referenced in this matrix
- `02_network_connectivity.md` — network SKUs referenced
- `03_mobile_device_management.md` — channel selection for ABM/KME zero-touch
- `05_pos_hardware_integration.md` — POS-specific SKU detail
- `06_iot_sensor_catalogue.md` — IoT-specific SKU detail
- `_TOPIC_FULL/12_compliance_and_regulations.md` — ZATCA invoice requirements on procurement
- `_ORGANIZED/operations/procurement.md` — internal procurement workflow

---

## 14. Sources

- Jarir Business catalogue (Jarir Marketing Co., Q2 2026)
- Extra business pricing inquiries (Extra Stores, Q2 2026)
- Almutlaq AIT enterprise catalogue (Almutlaq Information Technology, Q1 2026)
- Mannai ICT KSA catalogue (Mannai Corporation, Q1 2026)
- STC Solutions enterprise services (STC Business, 2025)
- Dell Technologies KSA price list (Dell Technologies, Q2 2026)
- HP Inc. KSA partner price list (HP Saudi Arabia, Q2 2026)
- Apple KSA reseller list (Apple Inc., 2025)
- iSeller Apple Business catalogue (iSeller, 2025)
- Samsung Saudi Enterprise pricing inquiry (Samsung Electronics Saudi, Q1 2026)
- Zebra Saudi distribution pricing (Almutlaq AIT, Q1 2026)
- AMICO Epson distributor pricing (AMICO Saudi, Q1 2026)
- Avnet KSA IoT distribution catalogue (Avnet, 2025)
- Mada POS Vendor Directory (Saudi Payments, 2025)
- ZATCA invoice schema (ZATCA, 2024)

---

## 15. Audiences

- **Procurement Lead** — primary user of this matrix
- **CFO** — capex planning
- **Customer IT Lead** — vendor coordination
- **SalisAuto Pre-Sales Engineer** — BOM production for proposals
- **SalisAuto Customer Success Manager** — frame-agreement renewal coordination
- **Implementation Partner** — multi-vendor delivery coordination
- **Customer Operations Manager** — lead-time planning for site openings
