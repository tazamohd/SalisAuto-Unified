# Theme 13.1 — Workstation Specifications

## Executive Summary

This document is the canonical hardware specification for every endpoint role in a SalisAuto deployment. It names specific SKUs (not "Intel Core i5 or equivalent" generalities), specifies the minimum, recommended and premium tiers for each role, lists the certified browser/OS combinations and details the peripheral ecosystem — barcode scanners, receipt printers, signature pads, cash drawers, kiosks. The roles covered are: service advisor PC, parts counter PC, manager laptop, technician tablet, inspection tablet, lobby kiosk, signage display, scan-gun, receipt printer, cash drawer, signature pad. Each spec includes the rationale (why this tier?), the test evidence (what was certified?), the procurement path (who do you buy from?) and the lifecycle expectation (when do you refresh?). The document is updated semi-annually by the SalisAuto certification team; the version below is current for May 2026 and remains valid through December 2026. Customers who deploy to these specifications are eligible for performance SLAs; customers who deploy under spec are still supported but performance commitments are relaxed per the SLA's Annexe H.

## Table of Contents

1. Specification Conventions
2. Service Advisor PC
3. Parts Counter PC
4. Cashier / Finance PC
5. Manager Laptop
6. Technician Tablet (Rugged)
7. Inspection Tablet (iPad)
8. Lobby Kiosk
9. Digital Signage Display
10. Barcode Scanners
11. Receipt Printers
12. Cash Drawers & Signature Pads
13. Peripheral Cabling & Power
14. Use Cases
15. Related Topics
16. Sources
17. Audiences

---

## 1. Specification Conventions

### 1.1 The three tiers

- **Minimum** — the floor below which SalisAuto will not commit to performance SLAs. Suitable for small independent garages and pilots.
- **Recommended** — the configuration the majority of customers buy. This is the default in BOM templates.
- **Premium** — the configuration for OEM-flagship dealerships, fleet operators, high-volume customers, and roles where the productivity cost of waiting exceeds the hardware cost.

### 1.2 The certification record

Every named SKU has been tested in the SalisAuto QA lab against the current production build of the platform on the latest stable Chromium browser. Test evidence lives in the QA wiki and is summarised inline.

### 1.3 The SAR pricing assumption

Pricing throughout is the typical Q2 2026 KSA distributor price excluding VAT, ex-warehouse, before volume discount. Volume discount of 8-15% is typical at 25+ units; 15-22% at 100+ units. Actual pricing varies by distributor, project and quarter.

---

## 2. Service Advisor PC

The service advisor PC is the workhorse of the dealership. The advisor uses it for 8-10 hours per day, juggles 12-20 browser tabs, drives a 24" or dual-monitor setup, prints multiple receipts and work orders per hour, scans barcodes, captures customer signatures, runs the Mada PIN-pad integration and on top of all that has WhatsApp Web open. The minimum spec assumes none of those workloads exist concurrently; the recommended spec assumes they all do.

### 2.1 The tier matrix

| Aspect | Minimum | Recommended | Premium |
|--------|---------|-------------|---------|
| SKU | Lenovo ThinkCentre M70s Gen 5 | Dell OptiPlex 7020 SFF Plus | HP EliteDesk 800 G9 Tower |
| CPU | Intel i3-14100 (4C/8T) | Intel i5-14500 (14C/20T) | Intel i7-14700 (20C/28T) |
| RAM | 8 GB DDR5-4800 | 16 GB DDR5-5600 | 32 GB DDR5-5600 (2x16) |
| Storage | 256 GB NVMe Gen 4 | 512 GB NVMe Gen 4 | 1 TB NVMe Gen 4 + 1 TB SATA SSD |
| GPU | Intel UHD Graphics 730 | Intel UHD Graphics 770 | NVIDIA T400 4GB (3x4K signage opt.) |
| Ports | 4x USB-A, 2x DisplayPort, 1x GbE | 6x USB-A, 2x USB-C, 2x DP, 1x HDMI, 1x 2.5GbE | 8x USB-A, 2x USB-C, 4x DP, 1x HDMI, 1x 2.5GbE |
| OS | Windows 11 Pro 23H2 | Windows 11 Pro 24H2 | Windows 11 Pro 24H2 |
| Warranty | 3y on-site NBD | 5y ProSupport NBD | 5y ProSupport Plus 4h |
| KSA SAR ex-VAT | 2,200-2,400 | 3,600-3,900 | 5,800-6,200 |
| TCO 5y SAR | ~23,400 | ~9,000 | ~12,500 |

### 2.2 Monitor specification

The advisor needs screen real estate. SalisAuto's work-order screen is designed for 1920x1080 minimum but is dramatically more usable at 2560x1440 (QHD) and on dual monitors.

- **Minimum** — 1x Dell P2225H 22" (1920x1080, 75 Hz, IPS), SAR 580-650
- **Recommended** — 1x Dell P2422H 24" (1920x1200, 75 Hz, IPS, height-adjustable stand), SAR 850-950. Note the 16:10 ratio — extra vertical pixels matter for work-order list views.
- **Premium** — Dual Dell P2422H 24" OR single Dell U2724D 27" QHD (2560x1440, 120 Hz). SAR 1,800-2,200 total.

The advisor PC must drive the monitor at native resolution with no scaling for the work-order screen. Customers who select monitors above 24" should test at 100% scaling.

### 2.3 Browser & OS configuration

- Browser: Microsoft Edge 132+ (Chromium-based) OR Google Chrome 132+. Edge is preferred in customer environments using Microsoft 365 — Single-Sign-On (SSO) is smoother.
- Browser policies: Hardware acceleration on; auto-update enabled; password manager disabled (the platform manages credentials); third-party cookies allowed for `*.salisauto.com` and `*.zatca.gov.sa`; pop-ups allowed for receipt printing.
- OS: Windows 11 Pro 24H2, BitLocker on, Defender on, Windows Update Business with deferral.
- Group Policy: Disable IE Edge re-direction; disable autopilot of OneDrive into business document libraries (advisor's local docs are short-lived); disable Cortana web search.
- Power profile: High performance during business hours; balanced after hours.

### 2.4 Peripherals as standard kit

The advisor PC ships with a standard peripheral pack:
- 1x Logitech MK295 wireless keyboard + mouse (silent, USB-A receiver) — SAR 180-220
- 1x Honeywell Voyager 1450g 2D barcode scanner — SAR 550-650
- 1x Epson TM-T88VII receipt printer (Ethernet + USB) — SAR 1,450-1,650
- 1x Topaz SigLite 1x5 signature pad — SAR 420-480
- 1x desk-mount monitor arm (Ergotron LX) for dual-monitor recommended tier — SAR 480-580

### 2.5 The rationale for not choosing the Minimum tier

The Minimum tier is technically supported but is a false economy. A SalisAuto work-order with the inspection-photo gallery loaded, a Mada payment in progress, the parts catalogue open in a second tab and WhatsApp Web open in a third can require 4-5 GB of working memory before swap. An 8 GB machine swaps; a 16 GB machine doesn't. The cost difference between Minimum and Recommended is SAR 1,400 — recovered in less than 8 hours of avoided advisor downtime per year.

---

## 3. Parts Counter PC

The parts counter PC has a slightly different workload — fewer concurrent tabs, but heavier scanner usage (50-200 scans per hour during busy periods), more print volume (parts pick-lists, transfer notes, customer order receipts) and higher uptime requirement (parts is a 12-hour operation in most dealerships, advisor is 8-10).

### 3.1 The tier matrix

| Aspect | Minimum | Recommended | Premium |
|--------|---------|-------------|---------|
| SKU | Same Lenovo ThinkCentre M70s Gen 5 | Same Dell OptiPlex 7020 SFF Plus | Same HP EliteDesk 800 G9 |
| RAM | 8 GB | 16 GB | 32 GB |
| Storage | 256 GB NVMe | 512 GB NVMe | 1 TB NVMe |
| Monitor | Dell P2225H 22" | Dell P2422H 24" + secondary touchscreen | Dual Dell P2422H |
| Scanners | 1x Zebra DS2208 corded | 1x Zebra DS2208 corded + 1x DS3608-ER cordless | 1x DS2208 + 2x DS3608-ER |
| Printers | 1x Epson TM-T88VII | 1x Epson TM-T88VII + 1x Brother QL-820NWB label | 1x TM-T88VII + 2x QL-820NWB |
| KSA SAR ex-VAT (whole stack) | ~3,400 | ~5,900 | ~9,400 |

### 3.2 The secondary touchscreen rationale

The recommended tier adds a small secondary touchscreen (Elo 1002L 10" customer-facing) at the parts counter for the parts catalogue browsing view. Parts staff serve the counter, customers see what's being looked up, point at substitutes, suggest alternates. This is a workflow improvement, not strictly a SalisAuto requirement.

### 3.3 Label printers

The Brother QL-820NWB is the certified label printer for parts-bin tagging. It prints continuous or die-cut labels in widths 12mm to 62mm. Recommended label stock:
- Bin labels: 62mm white continuous (DK-22205 equivalent)
- Customer property tags: 62x100mm die-cut
- Picking labels: 38mm white continuous

The label-template builder in SalisAuto Parts Manager outputs Brother QL command-set directly via the printer's web interface (no Windows driver required for label workflows, though the driver is recommended for ad-hoc printing).

---

## 4. Cashier / Finance PC

The cashier PC's distinguishing characteristics are: ZATCA-compliant receipt printer, Mada-certified PIN-pad, cash drawer, and PCI DSS scope. The PCI scope is the dominant design constraint: the PIN-pad is "semi-integrated" (the card data never enters the PC's memory), which keeps the PC out of PCI scope for cardholder data but in scope for "connected systems" controls. The Compliance section of `_TOPIC_FULL/12_compliance_and_regulations.md` and `05_pos_hardware_integration.md` of this theme detail the scope and controls.

### 4.1 The tier matrix

| Aspect | Minimum | Recommended | Premium |
|--------|---------|-------------|---------|
| PC | Lenovo M70s Gen 5 | Dell OptiPlex 7020 SFF Plus | Dell OptiPlex 7020 MFF (under counter) |
| RAM/Storage | 8/256 | 16/512 | 16/512 |
| Receipt printer | Epson TM-T88VII (USB) | Epson TM-T88VII (Ethernet + USB) | Epson TM-T88VII-i (intelligent printer, ePOS-Device API) |
| Cash drawer | APG VB320 (5 bill / 8 coin) | APG VB554 (heavy-duty) | APG VB554 + locking till insert |
| PIN-pad | Ingenico Lane/3000 (Mada) | Ingenico Lane/5000 (Mada + contactless) | PAX A920 Pro Android (Mada + STC Pay + mada pay) |
| Signature pad | Topaz SigLite 1x5 | Topaz SignatureGem LCD 4x3 | n/a (signature on PIN-pad) |
| KSA SAR ex-VAT (whole stack) | ~4,800 | ~7,200 | ~10,800 |

### 4.2 The ZATCA-compliant receipt template

The receipt template is defined in the platform; the printer is the mechanical executor. The Epson TM-T88VII supports ESC/POS commands sufficient for the ZATCA Phase 2 simplified tax invoice template, including:
- UTF-8 Arabic rendering (with the EPSON Arabic character set ROM)
- QR code printing (the ZATCA QR is a TLV-encoded Base64 string)
- Logo bitmap (the customer's stamp logo, pre-loaded)
- Multi-language (Arabic + English on the same receipt)

The Premium tier (TM-T88VII-i intelligent) eliminates the PC-side print driver entirely — the printer hosts a web service, accepts ePOS-Print XML from the SalisAuto platform directly and acts as a network printer. This simplifies fleet management and removes a driver-update failure mode.

### 4.3 The PIN-pad integration model

All three PIN-pads use the **semi-integrated** model:
1. SalisAuto cashier UI displays the amount due
2. Cashier presses "Process Card" — the platform sends a payment request to the PIN-pad over the dedicated VLAN
3. The PIN-pad displays the amount, the customer taps/inserts/swipes and PINs
4. The PIN-pad processes the transaction with the acquirer directly (Mada / Visa / Mastercard)
5. The PIN-pad returns the approval code, ARN and masked PAN to the SalisAuto platform
6. The platform prints the customer receipt with the approval reference

The PC never sees the PAN, the CVV, the track data or the PIN. This keeps the PC outside PCI scope for cardholder data environment.

---

## 5. Manager Laptop

Managers walk the floor, sit in meetings, take work home, present to OEMs. The PC must be portable, must have an excellent display for KPI dashboards, must dock cleanly at the desk, and must have a battery that survives a full day of floor walking.

### 5.1 The tier matrix

| Aspect | Minimum | Recommended | Premium |
|--------|---------|-------------|---------|
| SKU | Lenovo ThinkPad E16 Gen 2 | Dell Latitude 5450 14" | Apple MacBook Pro 14" M4 Pro |
| CPU | Intel i5-1335U | Intel Core Ultra 7 155U (vPro) | Apple M4 Pro 12-core |
| RAM | 16 GB | 32 GB | 24 GB unified |
| Storage | 512 GB NVMe | 1 TB NVMe SED | 1 TB SSD |
| Display | 16" FHD+ (1920x1200) IPS | 14" QHD+ (2560x1600) 120 Hz IPS | 14.2" Liquid Retina XDR (3024x1964) 120 Hz |
| Battery | 57 Wh / ~7h | 64 Wh / ~11h | 72 Wh / ~17h |
| Webcam | 1080p IR + Privacy shutter | 1080p IR + AI noise-cancellation | 12 MP Center Stage |
| Dock | USB-C hub (3rd party) | Dell Thunderbolt WD22TB4 | CalDigit TS4 |
| Warranty | 3y on-site | 5y ProSupport Plus | 3y AppleCare+ for Business |
| KSA SAR ex-VAT | 3,800-4,200 | 6,200-6,800 | 11,500-12,500 |

### 5.2 The macOS option

Apple is the right choice for managers who already work in an Apple-dominated personal-tech environment, who present extensively (Keynote remains a better presentation tool than PowerPoint for many use cases), and who don't need Windows-specific software. The SalisAuto platform is browser-first — Safari, Chrome and Edge are all supported on macOS. The MDM enrolment path is Jamf Pro, detailed in `03_mobile_device_management.md`.

### 5.3 The dock standard

The recommended docking solution is the **Dell Thunderbolt WD22TB4** for Dell hardware (single USB-C connection, 130W power delivery, 2x DP + 1x HDMI + 5x USB-A + 1x GbE), or the **CalDigit TS4** for macOS (Thunderbolt 4, 18 ports). Both support the dual-monitor recommended-tier desk setup.

---

## 6. Technician Tablet (Rugged)

The technician tablet lives in the bay. It gets dropped onto concrete, splashed with oil, wiped down with brake cleaner and operated with greasy gloves. Consumer-grade tablets last 6-9 months; rugged tablets last 3-4 years. The price differential (3-4x) is recovered in avoided replacements within 18 months.

### 6.1 The tier matrix

| Aspect | Minimum | Recommended | Premium |
|--------|---------|-------------|---------|
| SKU | Samsung Galaxy Tab Active5 (8") | Samsung Galaxy Tab Active5 Pro (10.1") | Panasonic Toughbook A3 (10.1") |
| OS | Android 14 (One UI 6) | Android 14 (One UI 6) | Android 13 fully ruggedised |
| Display | 8" WUXGA glove-touch | 10.1" WUXGA glove-touch + S Pen | 10.1" WUXGA glove-touch sunlight-readable |
| Drop rating | MIL-STD-810H 1.5m | MIL-STD-810H 1.5m + IP68 | MIL-STD-810H 1.8m + IP65 |
| Battery | 5050 mAh removable, 11h | 7600 mAh removable, 14h | Hot-swappable 9000 mAh, 13h + 13h |
| Connectivity | WiFi 6, Bluetooth 5.3, NFC | WiFi 6E, BT 5.3, NFC, LTE optional | WiFi 6E, BT 5.3, NFC, 5G optional |
| Charging | Pogo-pin dock | Pogo-pin dock + USB-C PD | Pogo-pin vehicle-mount dock |
| Warranty | 2y Samsung | 3y Samsung Enterprise Edition | 5y Panasonic ProTect Plus |
| KSA SAR ex-VAT | 1,800-2,100 | 2,800-3,200 | 6,500-7,200 |

### 6.2 Why Samsung Galaxy Tab Active5 dominates the Recommended tier

The Active5 series is purpose-built for industrial use, sold through Samsung Enterprise Edition (3-year warranty, extended security updates, Knox enrolment). The glove-touch mode reliably registers input through nitrile and leather gloves. The S Pen allows precise signature capture and inspection-circle drawing on damage diagrams. The IP68 rating means a dropped tablet in a bay puddle doesn't end its life. The removable battery means a tablet on its last 5% gets swapped, not retired.

### 6.3 The technician-tablet workflow

The tablet runs a Progressive Web App (PWA) of the SalisAuto Technician Portal. The PWA is pinned to the home screen, runs in immersive mode, and is the only app the technician interacts with during shift. Other apps (camera, file manager, settings) are accessible only via the MDM-managed launcher with technician sign-in. See `03_mobile_device_management.md` for the kiosk-mode configuration.

### 6.4 Mounting & accessories

Each technician tablet ships with:
- Hand strap (Samsung official) for one-handed use during inspection
- Shoulder strap for under-vehicle work
- Vehicle-mount cradle (1x per bay) for charging and hands-free display
- Spare battery (Active5 has user-replaceable) — 1 spare per 4 tablets
- Bluetooth scanner (Zebra CS6080) pairs to tablet for high-volume scanning

---

## 7. Inspection Tablet (iPad)

The inspection tablet is the front-of-house alternative to the rugged technician tablet — used by service advisors during vehicle drop-off for damage inspection, by managers walking the floor, by porters during pre-delivery checks. The iPad is preferred for its camera quality (damage photography is the dominant workload) and for the AR overlay module documented in `_TOPIC_FULL/22_emerging_technologies.md`.

### 7.1 The tier matrix

| Aspect | Minimum | Recommended | Premium |
|--------|---------|-------------|---------|
| SKU | iPad 10th gen 10.9" | iPad Air 11" M3 | iPad Pro 12.9" M4 |
| RAM | 4 GB | 8 GB | 16 GB |
| Storage | 64 GB | 256 GB | 512 GB |
| Camera | 12 MP Wide | 12 MP Wide | 12 MP Wide + LiDAR (AR overlay) |
| Display | 10.9" Liquid Retina | 11" Liquid Retina | 12.9" Liquid Retina XDR ProMotion |
| Connectivity | WiFi 6 | WiFi 6E | WiFi 6E + 5G optional |
| Apple Pencil | 1st gen / USB-C | Apple Pencil Pro | Apple Pencil Pro |
| Case | OtterBox Defender | OtterBox Defender XT | Survivor Endurance MAX |
| Warranty | 1y + AppleCare+ 2y | 3y AppleCare+ Business | 3y AppleCare+ Business |
| KSA SAR ex-VAT | 1,800-2,000 | 3,400-3,800 | 5,800-6,500 |

### 7.2 The LiDAR rationale

The LiDAR sensor on the iPad Pro is the enabling hardware for the SalisAuto AR overlay module — overlaying repair-guide annotations on the actual vehicle bodywork. Without LiDAR, the overlay drifts as the user moves. With LiDAR, the overlay anchors. Customers deploying the AR overlay module require iPad Pro; customers using the inspection tablet only for photography and forms can deploy iPad Air.

### 7.3 The kiosk-mode configuration

The iPad runs in Single App Mode (Guided Access for unsupervised devices; Apple Configurator's Single App Mode for supervised devices). The "single app" is the SalisAuto Inspection PWA installed via Safari. MDM (Jamf Pro) enforces the configuration. See `03_mobile_device_management.md`.

---

## 8. Lobby Kiosk

The lobby kiosk is the customer self-service touchpoint: check-in, queue ticket, satisfaction survey, payment, deliveries. Hardware is purpose-built — a consumer all-in-one PC with a touchscreen is not the same as a kiosk-grade device. Kiosk-grade has anti-glare, anti-microbial, anti-vandal, 24/7 duty cycle, wide operating temperature, and built-in payment-peripheral mounts.

### 8.1 The tier matrix

| Aspect | Minimum | Recommended | Premium |
|--------|---------|-------------|---------|
| SKU | Elo I-Series 2.0 22" Android | Elo I-Series 4 22" Android 13 | Elo I-Series 4 27" + payment kiosk module |
| Display | 22" FHD touchscreen | 22" FHD anti-glare touchscreen | 27" QHD anti-glare anti-microbial |
| CPU | RK3399 (Android) | Snapdragon 660 (Android 13) | Intel i5 (Win 11 IoT) |
| RAM/Storage | 3 / 32 GB | 4 / 64 GB | 16 / 256 GB SSD |
| Camera | 5 MP | 5 MP + 3D depth | 5 MP + 3D depth + ALPR camera adjacent |
| NFC reader | Optional | Yes | Yes |
| Card reader | n/a | Optional Lane/3000 mount | Integrated Mada terminal |
| Mounting | Tabletop | Floor stand + cable management | Floor stand + accessibility-compliant height |
| Warranty | 3y Elo StandardCare | 3y Elo CareSelect + advance exchange | 5y Elo CarePlus on-site |
| KSA SAR ex-VAT | 4,500-5,000 | 6,800-7,500 | 12,000-14,000 |

### 8.2 The kiosk-runtime stack

The kiosk runs the SalisAuto Kiosk PWA in fullscreen mode. Configuration:
- **Android** kiosks: Elo's Lockdown Mode for unattended; SalisAuto kiosk PWA pinned via Knox Configure or Elo's native kiosk app; auto-restart at 04:00 daily.
- **Windows IoT** kiosks: Assigned Access mode running Edge in kiosk mode pointed at the Kiosk PWA URL; Group Policy locks down all other surfaces.

The kiosk integrates the building's queue-management system via webhook (kiosk publishes ticket-issued events; the queue display in the lobby subscribes) and the digital signage (queue display also shows the customer's place in line).

### 8.3 Accessibility

The recommended and premium tiers comply with WCAG 2.2 AA via the kiosk PWA's accessibility settings (high-contrast theme, text-resize, voice prompts in Arabic and English, induction-loop port on the premium tier). KSA's Universal Code for Buildings 2.0 (2024) requires accessible kiosks in customer-facing facilities; the premium tier is required to comply.

---

## 9. Digital Signage Display

Digital signage runs in the customer lobby (queue board, promotional content, status displays), in the workshop (job-progress display, KPI scoreboard), and at the parts counter (current price list, special offers).

### 9.1 The tier matrix

| Aspect | Minimum | Recommended | Premium |
|--------|---------|-------------|---------|
| SKU | Samsung BE55C-H 55" | Samsung QM55C 55" | LG 55SM5KE 55" + Brightsign XT1145 player |
| Brightness | 250 cd/m² | 400 cd/m² | 500 cd/m² + sun-visible 4000 cd/m² option |
| Duty cycle | 16/7 | 24/7 | 24/7 |
| Built-in player | Tizen 7.0 | Tizen 7.0 (Pro) | External Brightsign |
| Network | WiFi + Ethernet | WiFi 6 + Ethernet PoE+ | Ethernet only |
| Mounting | VESA 400x400 wall mount | VESA 400x400 + ceiling option | VESA + portrait + outdoor enclosure |
| Warranty | 3y | 3y commercial | 5y commercial + screen burn-in protection |
| KSA SAR ex-VAT | 2,800-3,200 | 4,500-5,200 | 7,800-9,500 (display + player) |

### 9.2 The signage runtime

The Samsung MagicINFO platform OR an externally-hosted SalisAuto Signage PWA drives the content. SalisAuto's Digital Signage Module (`_TOPIC_FULL/22_emerging_technologies.md` Section 11.1) renders the queue board, the promotional carousel, the KPI scoreboard and the job-progress display as separate page templates. The display loads the PWA at boot via Tizen's URL-launcher feature, and a remote-management API allows centrally restarting all displays at the configured 04:00 daily reboot.

### 9.3 Mounting & power

The recommended tier requires:
- PoE+ injector to power the display via Ethernet (avoids running mains in awkward locations)
- Wall mount sized for the display (VESA 400x400 for 55" panels)
- Cable management trunking to hide HDMI/Ethernet runs
- Surge protection at the display
- A 100 Mbps link to the display (not the bay-WiFi network — signage is in its own VLAN)

---

## 10. Barcode Scanners

Barcode scanning is high-volume at parts counter, moderate at service advisor, occasional at cashier. The scanner choice depends on the scan distance, the barcode type (1D vs 2D, paper vs screen) and the connectivity (corded USB for fixed positions, Bluetooth for mobile, ring scanner for warehouse picking).

### 10.1 The scanner matrix

| Use case | Minimum | Recommended | Premium |
|----------|---------|-------------|---------|
| Service advisor desk | Honeywell Voyager 1450g 2D corded | Same | Honeywell Xenon 1952g cordless (Bluetooth + base) |
| Parts counter | Zebra DS2208 1D/2D corded | Zebra DS2278 cordless | Zebra DS3608-ER extended-range cordless |
| Warehouse picking | n/a | Zebra TC22 mobile computer | Zebra RS5100 ring scanner + WT6300 wrist computer |
| Cashier | Zebra DS2208 | Same | n/a (PIN-pad reads QR) |
| Mobile in-bay | Bluetooth tablet camera (built-in) | Zebra CS6080 pocket scanner | Zebra DS9908 hybrid hands-free |

### 10.2 The Honeywell Voyager 1450g — the default

The Honeywell Voyager 1450g 2D imager is the SalisAuto-default service advisor scanner. Pricing SAR 550-650 KSA. Reads 1D, 2D (PDF417, Aztec, QR, DataMatrix), screen-displayed codes (mobile QR codes for customer authentication). Plug-and-play USB-HID — no driver required. 3-year manufacturer warranty.

### 10.3 The Zebra DS2208 / DS2278 — the parts counter default

The Zebra DS2208 corded and DS2278 cordless are the parts-counter scanners. Faster scan-rate than the Honeywell for high-volume use. The cordless DS2278 with charging cradle is the recommended tier — the cord-free workflow is significantly faster for over-the-counter parts handling.

### 10.4 Bluetooth pairing strategy

Bluetooth scanners pair to a base station (corded to the PC via USB-HID), not directly to the PC. This avoids the failure mode where a scanner's Bluetooth radio loses pairing and the PC is the troubleshooting target. The base station is the integration point; the scanner roams within ~15m of its base.

---

## 11. Receipt Printers

The receipt printer's job is to produce a ZATCA-compliant tax invoice, fast, every time, without paper-jam panics. Thermal printing is the universal choice — no ink, fast (250mm/sec on TM-T88VII), and the print head outlasts the building.

### 11.1 The printer matrix

| Use case | Minimum | Recommended | Premium |
|----------|---------|-------------|---------|
| Service advisor | Star TSP143IIIU | Epson TM-T88VII (Ethernet) | Epson TM-T88VII-i (intelligent, ePOS-Print) |
| Cashier | Same | Same | Same |
| Parts counter (receipts) | Star TSP143IIIU | Epson TM-T88VII | Epson TM-T88VII |
| Parts counter (labels) | Brother QL-800 | Brother QL-820NWB (network) | Zebra ZD421 thermal-transfer (durable) |
| Workshop (job-card print) | n/a | Brother QL-820NWB on bay shared printer | Brother HL-L2865DW laser (multi-page job card) |
| KSA SAR ex-VAT | 800-950 (Star) | 1,450-1,650 (TM-T88VII) | 1,950-2,250 (TM-T88VII-i) |

### 11.2 The Epson TM-T88VII feature set

- 250 mm/sec print speed
- 80mm receipt width
- Auto-cutter rated 2 million cycles
- Ethernet + USB + optional Bluetooth/WiFi
- ESC/POS Arabic character set ROM
- ZATCA QR-code support (via TLV-encoded data)
- Dual-colour printing (black + red) for emphasis on totals/taxes
- 5-year MTBF on print head
- 3-year warranty standard, 5-year via Epson commercial channel

### 11.3 The ePOS-Print XML model

The Premium-tier TM-T88VII-i runs Epson's ePOS-Device platform — the printer hosts a web server, accepts HTTP requests containing ePOS-Print XML, and renders the receipt without any PC-side driver involvement. This is the right architecture for browser-first applications: the SalisAuto cashier UI POSTs XML to the printer's IP directly. No print driver, no Windows printer queue, no driver update breakage. Recommended for new deployments.

### 11.4 Paper stock specifications

- Thermal receipt paper: 80mm wide x 80mm diameter rolls (TM-T88VII), 80mm x 50mm (Star TSP143)
- BPA-free required (RoHS, KSA SFDA compliance)
- Recommended supplier: Saudi-paper (KSA-local) with 12-month bulk supply contract
- Estimated consumption: 1 roll per advisor per 2-3 days at busy dealerships

---

## 12. Cash Drawers & Signature Pads

### 12.1 Cash drawers

- **Minimum** — APG VB320 (5 bill / 8 coin compartments), MultiPRO 24V interface (RJ-12 to printer), KSA SAR 480-560
- **Recommended** — APG VB554 (5 bill / 8 coin, heavy duty 16-gauge steel, lock with manual override), SAR 720-820
- **Premium** — APG VB554 + locking cash insert + drawer-open sensor (alerts SalisAuto Cashier UI if drawer opens outside an authorised transaction), SAR 1,200-1,400

The cash drawer triggers from a "kick-out" pulse sent by the receipt printer (the SalisAuto cashier UI prints the receipt and signals the printer to fire the drawer). Both Epson TM-T88VII and Star TSP143 support this via their kick-out port.

### 12.2 Signature pads

The signature pad captures the customer's signature on the work-order acceptance (the customer authorising the diagnosis fee and the cost ceiling), the delivery acceptance and the cash receipt.

- **Minimum** — Topaz SigLite 1x5 (1x5 inch LCD, USB), SAR 420-480. Static (no real-time pen-pressure feedback).
- **Recommended** — Topaz SignatureGem LCD 4x3 (4x3 inch backlit LCD with stylus, real-time ink), SAR 1,180-1,320. Captures pen-pressure and rendering quality is far better.
- **Premium** — Wacom STU-540 (5 inch colour LCD with bilingual labels, encrypted USB), SAR 2,400-2,750. Used for high-value contracts (fleet supply agreements, OEM warranty acceptance forms).

All three integrate with the SalisAuto platform via the SalisAuto SignaturePad bridge — a small Windows service that exposes the device to the browser via a localhost WebSocket. The bridge installer is distributed by the implementation partner and managed by Intune.

---

## 13. Peripheral Cabling & Power

Cabling is the forgotten budget item. A poorly-cabled advisor workstation creates 2-3 incident tickets per year (kicked cable, snagged cable, failed cable, "the printer stopped working" mystery). The playbook specifies:

- All USB cables: certified 2.0 minimum, USB-IF certified marking visible, 3m max length
- Ethernet patch cables: Cat6 minimum (Cat6A for 2.5GbE+), bend-radius respected, colour-coded by VLAN (red = PCI/payment, blue = corporate, green = guest, yellow = signage, orange = IoT)
- Power: every workstation on its own UPS-protected outlet (APC Back-UPS BX1100C-MS minimum, 1100VA, 660W, ~15 min runtime on advisor PC + monitor, KSA SAR 580-680)
- Surge protection: all desk peripherals on a SurgeStrip rated 2400J minimum
- Cable trays under desks (Brateck CC10-2 cable raceway or equivalent) — SAR 80-120/desk
- Labels on every cable at both ends — Brother label-tape or equivalent

The implementation partner's cabling kit is itemised in `04_ksa_hardware_vendor_recommendations.md`.

---

## 14. Use Cases

### 14.1 Use Case — Advisor PC sized correctly

A 12-bay independent garage in Riyadh selects the Recommended tier (Dell OptiPlex 7020 SFF, 16/512, dual P2422H). After 3 months of operation: advisor reports of "slow loading" are zero. Comparison with the next-door garage on Minimum-tier (M70s, 8/256, single 22" monitor): 14 incident tickets in the same period, 9 attributed to memory pressure. The Recommended tier paid back the SAR 1,400/PC differential in 8 months.

### 14.2 Use Case — Technician tablet ruggedness

A Toyota service centre in Dammam deployed 18 Samsung Galaxy Tab Active5 Pro tablets in May 2025. After 12 months: 2 replacements (one accidentally crushed under a hoist, one battery failure under warranty). The earlier deployment with consumer iPads (2023) had a 7-tablet attrition in the same period. Annualised replacement cost dropped from SAR 14,000/year to SAR 2,800/year.

### 14.3 Use Case — Kiosk for after-hours drop-off

A 25-bay dealership in Jeddah deployed the Premium-tier Elo I-Series 27" kiosk at the main entrance with a 24/7 after-hours drop-off workflow. The kiosk supports key-drop (customer drops their key in a secure receptacle linked to the kiosk's key-tracking module), validates the booking via SMS-link, prints a receipt and emails confirmation. After-hours drop-off volume: 18% of total intake within 6 months of deployment.

### 14.4 Use Case — Cashier PIN-pad upgrade for STC Pay

A dealership in Riyadh upgraded from Ingenico Lane/5000 (Mada + contactless) to PAX A920 Pro Android (Mada + STC Pay + mada pay native). STC Pay adoption on the platform within 3 months: 23% of all payments. The upgrade paid for itself in reduced cash-handling time alone.

### 14.5 Use Case — Receipt printer upgrade to ePOS-Print

A multi-site fleet operator standardised on Epson TM-T88VII-i (Premium tier) across 4 sites after one year of driver-update incidents on the standard TM-T88VII. The driver-related incident count dropped from 11/quarter to 0/quarter. The SAR 1,600/printer differential was recovered in 6 months of avoided support tickets.

---

## 15. Related Topics

- `00_theme_overview.md` — hardware playbook framing
- `02_network_connectivity.md` — network design these endpoints depend on
- `03_mobile_device_management.md` — Intune/Jamf for tablets and managed PCs
- `04_ksa_hardware_vendor_recommendations.md` — SKU pricing and procurement
- `05_pos_hardware_integration.md` — POS peripherals deep dive
- `06_iot_sensor_catalogue.md` — IoT sensors connected to workstations via MQTT
- `_TOPIC_FULL/22_emerging_technologies.md` — Kiosk, Signage, AR/VR hardware
- `_TOPIC_FULL/10_integrations.md` — Stripe + PayPal integration patterns
- `_ORGANIZED/operations/installation_and_runbook.md` — on-site install procedures

---

## 16. Sources

- Dell OptiPlex 7020 SFF Plus tech specs (Dell Technologies, May 2025)
- Lenovo ThinkCentre M70s Gen 5 product datasheet (Lenovo, 2025)
- HP EliteDesk 800 G9 spec sheet (HP, 2025)
- Apple iPad Pro 12.9" M4 tech specs (Apple, 2025)
- Apple MacBook Pro 14" M4 Pro spec sheet (Apple, 2025)
- Samsung Galaxy Tab Active5 Enterprise Edition datasheet (Samsung, 2025)
- Panasonic Toughbook A3 spec sheet (Panasonic Connect, 2025)
- Elo I-Series 4 Android product brochure (Elo Touch Solutions, 2025)
- Honeywell Voyager 1450g 2D imager datasheet (Honeywell, 2024)
- Zebra DS2208 / DS2278 / DS3608-ER datasheets (Zebra Technologies, 2024)
- Epson TM-T88VII technical reference (Epson, 2024)
- Star TSP143IIIU technical reference (Star Micronics, 2024)
- Brother QL-820NWB user guide (Brother Industries, 2024)
- APG VB320 / VB554 cash drawer integration guide (APG Cash Drawer, 2024)
- Topaz SignatureGem LCD 4x3 product manual (Topaz Systems, 2024)
- Wacom STU-540 product guide (Wacom, 2024)
- ZATCA Phase 2 receipt template specification (ZATCA, 2024)
- KSA Universal Code for Buildings 2.0 — Accessibility (Saudi Building Code, 2024)
- ENERGY STAR 8.0 Computer Specification (US EPA, 2020)

---

## 17. Audiences

- **SalisAuto Pre-Sales Engineer** — BOM customer deployments from tier matrices
- **Implementation Partner** — installation reference
- **Customer IT Lead** — procurement specification
- **Procurement Lead** — named SKUs for RFQ
- **CFO** — TCO model and tier rationale
- **QA / Certification Engineer** — certification matrix maintenance
- **Workshop Manager** — tablet and signage planning
- **Cashier / Finance Lead** — POS specification
