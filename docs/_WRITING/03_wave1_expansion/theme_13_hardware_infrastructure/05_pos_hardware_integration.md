# Theme 13.5 — POS Hardware Integration

## Executive Summary

The Point-of-Sale layer is where SalisAuto's software meets two parallel sets of regulators: ZATCA (the Zakat, Tax and Customs Authority) for tax-invoice integrity, and SAMA / Saudi Payments / PCI SSC for card-present payment security. This document specifies the hardware integration for the POS stack: ZATCA-compliant receipt printers, Mada-certified PIN-pads, semi-integrated payment flows (which keep the PC out of PCI cardholder-data scope), cash drawers, signature pads and barcode scanners. It documents the integration patterns (HID for scanners, Ethernet ePOS-Print for printers, semi-integrated TCP/IP for PIN-pads), the certification dependencies (Mada certification, ZATCA Phase 2 onboarding, PCI ROC scope), and the operational realities (paper-jam recovery, PIN-pad firmware updates, certificate rotation). The audience is the IT lead implementing the cashier workstation, the compliance officer responsible for ZATCA Phase 2 readiness, and the QSA conducting the customer's annual PCI assessment. The POS hardware ecosystem is where physical reliability matters most — a frozen cashier workstation at 17:30 on a Thursday is a customer-experience disaster.

## Table of Contents

1. The POS Reference Architecture
2. ZATCA Phase 2 Receipt Printer Compliance
3. Mada Payment Hardware
4. PCI DSS Scope Reduction via Semi-Integration
5. Cash Drawer Integration
6. Barcode Scanner Integration
7. Signature Pad Integration
8. Stripe + PayPal Integration for Online Payments
9. Card-Present vs Card-Not-Present
10. Firmware, Cert Management & Operational Care
11. Use Cases
12. Related Topics
13. Sources
14. Audiences

---

## 1. The POS Reference Architecture

### 1.1 The cashier workstation as integration hub

```
   +-----------------------------------+
   |  Cashier PC (Win 11 Pro, VLAN 20) |
   |                                   |
   |  +-----------------------+        |
   |  | SalisAuto Cashier PWA |        |
   |  | (Microsoft Edge)      |        |
   |  +-----------------------+        |
   |        |        |        |        |
   |        |        |        |        |
   +--------|--------|--------|--------+
            |        |        |
       HID  |   ePOS |   TCP/IP semi-int
            |        |        |
   +--------v--+ +---v----+ +-v--------+
   | Zebra/    | | Epson  | | Ingenico/|
   | Honeywell | | TM-T88 | | PAX Mada |
   | Scanner   | | Printer| | PIN-pad  |
   +-----------+ +---+----+ +-----+----+
                     |            |
                     | kick-out   | acquirer
                     |            |
              +------v-----+ +----v------+
              | APG        | | Mada Net  |
              | Cash       | | (Saudi    |
              | Drawer     | | Payments) |
              +------------+ +-----------+
```

### 1.2 The four integration patterns

1. **HID (Human Interface Device)** — Scanners and most signature pads. The OS exposes them as keyboard-like input. The browser receives scan events as keystrokes (the SalisAuto PWA listens for them). Zero driver, zero crypto, zero PCI implication.
2. **Network printer with ePOS-Print** — Epson TM-T88VII-i. The PWA POSTs ePOS-Print XML to the printer's IP; the printer renders the receipt. Zero driver, no Windows print queue.
3. **USB / Network printer with driver** — Star TSP143 and the standard TM-T88VII. The OS hosts a printer driver; the browser prints via the standard print dialog (or via a local bridge service).
4. **Semi-integrated PIN-pad** — Ingenico, PAX. The PWA sends a payment-request message to the PIN-pad; the PIN-pad processes the transaction with the acquirer directly; the PIN-pad returns the result. The PWA never sees the PAN, the CVV, the track data or the PIN.

### 1.3 The VLAN segmentation

VLAN 20 (POS) contains:
- Cashier PCs
- Network printers (TM-T88VII-i)
- PIN-pads

VLAN 20 does **not** contain:
- Service-advisor PCs (separate VLAN 10)
- Workshop tablets (separate VLAN 40)
- Kiosks (separate VLAN 50, unless the kiosk accepts payment — see Section 4.3)

The segmentation is the primary PCI scope-reduction mechanism. The firewall policy on VLAN 20:
- PIN-pads can talk to: their acquirer endpoints only
- Cashier PCs can talk to: SalisAuto cloud (`*.salisauto.com`), Microsoft 365 (corporate productivity), and the in-building PIN-pad/printer
- Network printers can talk to: cashier PCs only

This is the documented baseline; the customer's QSA reviews it during PCI ROC.

---

## 2. ZATCA Phase 2 Receipt Printer Compliance

### 2.1 The Phase 2 obligation

ZATCA's E-Invoicing programme has two phases:
- **Phase 1** (effective Dec 2021): All B2B and B2C invoices must be issued as structured electronic invoices (XML or PDF/A-3 with embedded XML).
- **Phase 2** (rolled out in waves through 2023-2025): Invoices must be cryptographically signed and either (a) for B2B: real-time cleared with ZATCA via the Fatoora API before issuance, or (b) for B2C: signed and reported to ZATCA within 24 hours.

All SalisAuto customers above SAR 3M annual turnover are in Phase 2 scope as of 2024-2025. The hardware (receipt printer) executes the printing; the platform (SalisAuto) generates the signed invoice.

### 2.2 The receipt content

A ZATCA Phase 2 simplified tax invoice (B2C printed receipt) must contain:
- Seller's name and VAT registration number
- Invoice issue date and time
- Total amount including VAT
- VAT amount
- A QR code containing TLV-encoded data (Tag-Length-Value):
  - Tag 1: Seller name
  - Tag 2: Seller VAT number
  - Tag 3: Invoice timestamp
  - Tag 4: Invoice total with VAT
  - Tag 5: VAT amount
  - Tag 6: Hash of XML invoice
  - Tag 7: ECDSA signature
  - Tag 8: ECDSA public key
  - Tag 9: ECDSA signature stamp

The QR code is a Base64-encoded TLV byte string, rendered as a QR-symbol on the receipt.

### 2.3 The receipt template

SalisAuto's Cashier PWA generates the receipt template:

```
+-----------------------------------+
|         [Customer Logo]           |
|                                   |
|     SHARQI MOTORS - JEDDAH        |
|     شركة شرقي للسيارات             |
|     VAT: 300xxxxxxxx              |
|     CR: 4030xxxxxxx                |
|-----------------------------------|
| Invoice #: INV-2026-05-31-08124   |
| Date: 2026-05-31 14:23:11         |
| Cashier: Ahmed M.                 |
|-----------------------------------|
| Service: Oil Change Premium       |
|   Parts                  120.00   |
|   Labour                  80.00   |
| Subtotal               200.00 SAR |
| VAT 15%                 30.00 SAR |
|-----------------------------------|
| TOTAL                  230.00 SAR |
|-----------------------------------|
| Paid by Mada **** 4523            |
| Auth: 234918                      |
|-----------------------------------|
|                                   |
|          [ZATCA QR Code]          |
|                                   |
| Thank you for visiting us!        |
| شكرا لزيارتكم                       |
+-----------------------------------+
```

### 2.4 Printer requirements

The Epson TM-T88VII and Star TSP143IIIU both support the QR-code printing required by ZATCA via standard ESC/POS commands:
- Epson: `GS ( k` family of commands for QR code rendering
- Star: `ESC GS y S2` for QR code

The QR code must be at least 25mm x 25mm to scan reliably from a customer's phone camera; the receipt template enforces this size.

### 2.5 Arabic character rendering

The Epson TM-T88VII includes an Arabic character set ROM (EPSON Arabic + Persian). The SalisAuto PWA sends UTF-8 encoded Arabic text via the ePOS-Print interface, which the printer firmware renders correctly with right-to-left direction. The Star TSP143 supports Arabic via a printer-firmware update available from Star's KSA distributor.

---

## 3. Mada Payment Hardware

### 3.1 The Mada certification ecosystem

Mada is KSA's national debit-card scheme operated by Saudi Payments. All in-country debit transactions route through Mada. POS terminals accepting Mada must:
- Be certified by Saudi Payments via the Mada Certification programme
- Be sold by a Mada-certified reseller
- Be tied to an acquirer (the merchant's bank — Al Rajhi, NCB/SNB, Riyad Bank, Banque Saudi Fransi)

The acquirer provides the terminal management system (TMS), the acquirer-specific parameters, the keys and the daily reconciliation. The merchant typically rents the PIN-pad from the acquirer for SAR 100-200/month bundled in their merchant agreement, or buys outright.

### 3.2 The certified terminal matrix

| SKU | Vendor | Supports | KSA SAR (purchase) | Notes |
|-----|--------|----------|---------------------|-------|
| Ingenico Lane/3000 | Worldline | Mada, Visa, Mastercard, AMEX | 2,200-2,500 | Wired Ethernet/USB; entry tier |
| Ingenico Lane/5000 | Worldline | Mada + contactless + tap-to-pay | 2,800-3,200 | Wired; recommended |
| Ingenico Move/5000 | Worldline | Mada + contactless | 3,200-3,600 | Wireless WiFi/BT, table-side |
| PAX A920 Pro | PAX Technology | Mada + STC Pay + mada pay + contactless | 3,400-3,800 | Android-based, screen, more flexible |
| PAX A920 Max | PAX Technology | Above + printer integrated | 3,800-4,200 | All-in-one |
| Verifone V200c | Verifone | Mada + contactless | 2,400-2,800 | Wired |
| Castles VEGA3000 | Castles | Mada + STC Pay | 2,800-3,200 | Less common in KSA |

### 3.3 The PAX A920 Pro Android advantage

The PAX A920 Pro is an Android-based PIN-pad with a 5.5" colour touchscreen. It supports:
- Native Mada card
- STC Pay (QR-based)
- mada pay (NFC mobile)
- Apple Pay / Google Pay
- WeChat Pay
- Receipt printing on integrated printer (A920 Max)

This is the recommended tier for customers with diverse payment-method needs. The semi-integration is via PAX's Android SDK or a TCP/IP socket interface.

### 3.4 The acquirer-merchant relationship

The customer's merchant agreement specifies:
- Acquirer (the bank)
- MCC (merchant category code, typically 7549 for automotive services or 5511 for new auto dealer)
- Merchant Discount Rate (MDR) — typically 0.85-1.5% for Mada, higher for international cards
- Settlement timing (T+1 or T+2)
- Terminal rental or purchase
- TMS access for the customer to view transactions

SalisAuto's documentation doesn't include the merchant agreement; the customer signs it directly with their acquirer.

---

## 4. PCI DSS Scope Reduction via Semi-Integration

### 4.1 The semi-integration architecture

```
   Cashier PWA                    PIN-pad                Acquirer
       |                            |                        |
       |--- Payment request ------->|                        |
       |    {amount: 230.00,        |                        |
       |     currency: SAR,         |                        |
       |     ref: INV-2026-...}     |                        |
       |                            |--- Authorise --------->|
       |                            |    {pan, pin, etc}     |
       |                            |<-- Approve -------------|
       |                            |    {auth, ARN, masked}|
       |<-- Result -----------------|                        |
       |    {approved: true,        |                        |
       |     auth: 234918,          |                        |
       |     ARN: 12345678,         |                        |
       |     masked_pan: ****4523}  |                        |
       |                            |                        |
   Print receipt with auth ref
```

The cashier PWA sees the result (approved, auth code, masked PAN, ARN) — never the cardholder data (PAN, CVV, PIN, track data).

### 4.2 The PCI scope distinction

Under PCI DSS v4.0:
- **Cardholder Data Environment (CDE)** — the PIN-pad and the link to the acquirer. The PIN-pad is PCI-PTS approved by the vendor; the link uses TLS to the acquirer.
- **Connected to CDE** — the cashier PC and the VLAN 20 segment. These are in scope for "connected systems" controls but NOT for cardholder data controls (encryption at rest, tokenisation, etc.).
- **Out of scope** — everything else (service advisor PCs, tablets, signage, IoT). These are network-segmented from the CDE.

The scope reduction is real: a customer running semi-integrated payments typically has a 6-9 endpoint CDE (the cashier PCs + PIN-pads), versus 40+ endpoints if a poorly-architected integrated payment flow exposed PAN to the cashier PC.

### 4.3 The PCI SAQ assessment

Most SalisAuto customers qualify for PCI SAQ B-IP (small merchants using standalone IP-connected PIN-pads) or SAQ C-VT (virtual terminal, for the rare browser-only payment scenarios). The SAQ scope:
- SAQ B-IP: ~50 controls, completable by the customer with light SalisAuto assistance
- SAQ C-VT: ~95 controls, requires more attention
- SAQ A: ~25 controls, applicable for hosted payment-page flows (Stripe Hosted Checkout)
- ROC (Report on Compliance): for Level 1 merchants > 6M card transactions/year — requires a QSA

SalisAuto provides a SAQ guidance pack to each customer; the customer's compliance officer signs the SAQ.

### 4.4 The "no-store, no-process, no-transmit" model

The SalisAuto Cashier PWA explicitly:
- Does not store cardholder data (no fields in the database hold PAN, CVV, PIN, track data)
- Does not process cardholder data (the PIN-pad processes; the PWA receives only results)
- Does not transmit cardholder data (no API request from PWA contains cardholder data)

This is documented in the PCI scope statement provided to each customer's QSA.

---

## 5. Cash Drawer Integration

### 5.1 The kick-out signal

The cash drawer is a passive device — it opens when it receives an electrical pulse (the "kick-out" signal) from the receipt printer. The integration:

```
Cashier PWA: print receipt + open drawer
       ↓
PWA sends ePOS-Print XML with kick-out flag
       ↓
Printer prints receipt
       ↓
Printer sends kick-out pulse via RJ-12 jack
       ↓
Drawer solenoid releases lock
       ↓
Drawer opens
```

### 5.2 The "open drawer only on cash" policy

The cashier PWA only triggers kick-out for cash transactions or change-due scenarios. Card transactions print the receipt without opening the drawer. This:
- Reduces the number of drawer-open events (security)
- Speeds up card-transaction throughput
- Aligns with the customer's cash-handling policy

### 5.3 The drawer-open audit log

Premium-tier cash drawers (APG VB554 with drawer-open sensor) report drawer-open events back to the cashier PC via USB. The PWA logs every drawer-open event with timestamp, cashier ID, and the triggering transaction. If a drawer opens outside an authorised transaction (manual override using the physical key), the PWA emits an alert (visible to the manager dashboard).

### 5.4 End-of-day reconciliation

The cashier PWA produces an end-of-day cash-reconciliation report:
- Opening float
- Cash sales count + total
- Card sales count + total
- Refunds count + total
- Drawer-open events count
- Expected closing cash
- Actual closing cash (cashier counts and enters)
- Variance

Variance > SAR 50 triggers a manager-review workflow.

---

## 6. Barcode Scanner Integration

### 6.1 The HID model

Barcode scanners present to the OS as HID keyboards. The user "scans" by pulling the trigger; the scanner sends keystrokes representing the barcode value, typically followed by Enter. The PWA captures these keystrokes via standard browser event listeners.

This is zero-configuration: no driver, no SDK, no certification. Plug the scanner into USB, and it works.

### 6.2 The PWA's scanning UX

The SalisAuto Cashier PWA, Parts PWA and Service Advisor PWA all support scan-to-search:
- A "Scan" field is visible in the relevant context
- Focus auto-returns to the scan field after each entry
- The scan event triggers a lookup (parts catalogue, work-order ID, customer property tag)
- Audio feedback (beep) on successful scan
- Visual feedback (highlight) on the matched record

### 6.3 The Bluetooth pairing model

Cordless scanners (Zebra DS2278, Honeywell Xenon 1952g) pair to a charging cradle, which connects to the PC via USB-HID. From the PC's perspective, the cradle IS the scanner — Bluetooth is invisible.

This avoids the failure mode where direct Bluetooth pairing to the PC drops mid-shift and the PC becomes the troubleshooting target. The cradle is the integration point; the scanner roams.

### 6.4 The QR-from-phone use case

Customers approach the cashier with QR codes on their phone screens (e.g., a SalisAuto booking confirmation QR, an STC Pay QR for payment). The Honeywell Voyager 1450g and Zebra DS2208 are both 2D imagers — they scan QR codes from phone screens reliably, including the dimmer screens common after a few hours of phone use.

---

## 7. Signature Pad Integration

### 7.1 The bridge service

Signature pads (Topaz, Wacom) require a small Windows-side bridge service that exposes the USB-HID device to the browser via a localhost WebSocket. The bridge is the SalisAuto SignaturePad bridge:
- Distributed as an MSI installer via Intune
- Auto-starts as a Windows service
- Listens on `ws://localhost:8421`
- The SalisAuto PWA opens a WebSocket to localhost:8421 and receives signature stroke data

### 7.2 The signature capture flow

```
PWA: customer needs to sign work-order acceptance
       ↓
PWA opens WS to localhost:8421
       ↓
Bridge ensures pad is awake and active
       ↓
PWA renders signature box on screen
       ↓
Customer signs on pad
       ↓
Bridge streams stroke data to PWA in real-time
       ↓
PWA renders strokes in browser canvas
       ↓
Customer presses Done
       ↓
PWA saves signature as PNG and SVG; uploads to platform
```

### 7.3 The legal weight of the signature

The signature captured on a Topaz SigGem or Wacom STU-540 is biometrically richer than a paper signature (pen pressure, timing, speed). KSA's Electronic Transactions Law (Royal Decree M/8, 2007) and subsequent amendments recognise such electronic signatures as legally binding for civil contracts including service-acceptance work-orders.

The signature is stored:
- Inline in the work-order PDF (visual representation)
- As a SHA-256 hash bound to the document content (tamper-evident)
- As biometric metadata in the audit log (pressure, timing — accessible only to the customer's authorised compliance staff)

---

## 8. Stripe + PayPal Integration for Online Payments

### 8.1 The use case

Card-not-present transactions occur via:
- The Customer Portal (customer pays for a service online before arrival)
- The Online Booking flow (deposit to secure a slot)
- Email-payment-link (the cashier emails the customer a Stripe-hosted link for late payment)

For these flows, no in-building PIN-pad is involved. The integration is with Stripe (with Mada support for KSA customers) or PayPal (for international customers).

### 8.2 The Stripe Hosted Checkout flow

The SalisAuto platform redirects the customer to a Stripe-hosted checkout page. The customer enters card details on Stripe's domain. The customer is redirected back to SalisAuto with a payment confirmation. The cardholder data never enters SalisAuto's domain or SalisAuto's network.

This is the **SAQ A** scope reduction — the platform qualifies for the simplest PCI questionnaire because no cardholder data touches its infrastructure.

Details are in `_TOPIC_FULL/10_integrations.md` Section 6 (Stripe).

### 8.3 The Mada-via-Stripe path

Stripe supports Mada as a payment method for KSA customers. The Mada acceptance flow is identical to the Visa/Mastercard flow from the SalisAuto perspective — Stripe handles the Mada-specific routing internally.

### 8.4 PayPal for international

PayPal is used for cross-border customers (UAE, Bahrain, Kuwait, Oman, international fleet customers). Integration via PayPal Orders v2 API as documented in `_TOPIC_FULL/10_integrations.md` Section 7.

### 8.5 The payment-method matrix

| Method | Channel | Hardware | Use case |
|--------|---------|----------|----------|
| Mada (card present) | Mada PIN-pad | Ingenico Lane/5000 | In-branch cashier |
| Mada (card not present, in-branch) | Stripe Hosted | none (browser) | Customer Portal sign-in then pay |
| Visa/MC (card present) | Mada PIN-pad | Same | In-branch cashier |
| Visa/MC (online) | Stripe Hosted | none | Online booking |
| STC Pay (QR scan) | PAX A920 Pro screen QR | PAX A920 Pro | In-branch |
| STC Pay (web) | STC Pay web checkout | none | Online |
| Apple Pay / Google Pay | NFC PIN-pad | Lane/5000 + | In-branch contactless |
| Apple Pay / Google Pay (online) | Stripe Apple Pay | none | Customer Portal |
| Cash | Cash drawer | APG VB554 | In-branch |
| Bank transfer | Manual reconciliation | none | B2B parts orders |

---

## 9. Card-Present vs Card-Not-Present

### 9.1 The MDR differential

MDR (merchant discount rate) varies by channel:
- Card-present Mada: 0.85-1.15%
- Card-not-present Mada: 1.15-1.45%
- Card-present Visa/Mastercard: 1.25-1.65%
- Card-not-present Visa/Mastercard: 1.85-2.25%
- STC Pay: ~0.75%

For a typical dealership, card-present transactions dominate (in-branch service payments). Online card-not-present is significant for booking deposits but a smaller share of total volume.

### 9.2 The chargeback exposure

Card-not-present transactions have a higher chargeback rate (~2x card-present typically). The SalisAuto platform implements chargeback-defence controls:
- Mandatory CVV (Stripe enforces)
- 3-D Secure 2.0 (Mada, Visa Secure, Mastercard ID Check)
- Address verification (where applicable)
- Saved payment-method tokenisation (returning customers)
- Webhook-driven dispute notification

Details in `_TOPIC_FULL/10_integrations.md`.

---

## 10. Firmware, Cert Management & Operational Care

### 10.1 The PIN-pad firmware cycle

PIN-pad vendors push firmware updates 2-4 times per year:
- Security patches (cardholder-data protection)
- Acquirer protocol updates
- New payment method support (e.g., adding mada pay)
- Bug fixes

The acquirer pushes firmware via the TMS overnight. Customer IT is informed but typically does not need to act. The customer's compliance officer should track firmware versions for PCI evidence.

### 10.2 The acquirer certificate rotation

PIN-pads hold cryptographic certificates issued by the acquirer. These rotate (typically annually). The acquirer pushes new certificates via TMS; the PIN-pad applies them automatically. A failed rotation (cert expires before new one applies) takes the PIN-pad offline. Recovery: the acquirer's support team pushes a manual cert.

The customer's compliance officer should have the acquirer's 24/7 support number on the cashier wall.

### 10.3 The receipt-printer maintenance

- Paper-roll change: every 2-3 days at busy dealerships, every 5-7 at quiet
- Print-head clean: monthly with the manufacturer's cleaning swab (alcohol-based, lint-free)
- Auto-cutter clean: quarterly (dust accumulation can jam the cutter)
- Print-head replacement: ~5 years MTBF (2 million print cuts on the TM-T88VII)

The cashier PWA includes a "printer test" tool that prints a calibration page on demand.

### 10.4 The signature-pad care

- Screen wipe: daily (anti-bacterial wipe, no alcohol — alcohol can damage the LCD coating)
- Stylus tether: check weekly (lost stylus = lost productivity)
- USB cable check: monthly (cable wear is the #1 failure mode)
- Surface protection: optional clear film overlay for high-traffic dealerships

---

## 11. Use Cases

### 11.1 Use Case — ZATCA Phase 2 onboarding

A 12-bay dealership in Riyadh is in Wave 7 of ZATCA Phase 2 onboarding (effective Q1 2024). The customer's compliance officer registers with ZATCA via the Fatoora portal, generates the customer's CSID (Cryptographic Stamp Identifier), uploads it to the SalisAuto Phase 2 configuration UI. The Cashier PWA begins issuing signed invoices automatically. The Epson TM-T88VII receipt printer prints the QR code; the customer's phone scans it; the ZATCA mobile app confirms validity. Onboarding completed in 4 hours.

### 11.2 Use Case — PCI ROC scope reduction

A multi-site fleet operator initially scoped for PCI ROC with 60 endpoints. After implementing the semi-integrated payment architecture per this document, the QSA's revised scope drops to 12 endpoints (3 cashier PCs + 3 PIN-pads + 3 network printers per site, * 4 sites — but only the cashier PCs and PIN-pads are CDE, the printers are connected-to-CDE). QSA-confirmed scope reduction saves SAR 120,000 in audit + remediation cost in year 1.

### 11.3 Use Case — STC Pay rollout via PAX A920 Pro

A Riyadh dealership upgrades from Ingenico Lane/5000 to PAX A920 Pro to add native STC Pay support. The cashier PWA's payment-method picker now includes "STC Pay" as a button; selecting it sends the request to the PAX A920, which displays an STC Pay QR on its screen. The customer scans with their STC Pay app and approves. Within 3 months, STC Pay represents 23% of all in-branch payments.

### 11.4 Use Case — Receipt printer fails mid-transaction

A cashier mid-receipt at 16:45 on a Thursday. The TM-T88VII jams. The cashier PWA's printer-status indicator turns red. The cashier opens the printer, clears the jam, replaces the paper roll, presses "Reprint last receipt". The transaction is unchanged (the payment was authorised before the print failed); the customer receives a properly printed and ZATCA-compliant receipt 90 seconds after the jam. Throughput impact: minor; customer-experience impact: minor.

### 11.5 Use Case — Bluetooth scanner pairing drops

A parts-counter Zebra DS2278 stops responding mid-morning. Diagnostic: the cradle's USB cable was knocked loose during cleaning. The parts assistant re-seats the USB cable; the cradle restores; the scanner re-pairs to its cradle automatically (saved Bluetooth pairing); operations resume within 2 minutes. The PC's view of the scanner never changed — the cradle was the integration point throughout.

---

## 12. Related Topics

- `00_theme_overview.md` — hardware playbook framing
- `01_workstation_specifications.md` — cashier PC and peripheral specs
- `02_network_connectivity.md` — VLAN 20 PCI segmentation
- `03_mobile_device_management.md` — cashier PC enrolment in Intune
- `04_ksa_hardware_vendor_recommendations.md` — KSA channel for POS hardware
- `_TOPIC_FULL/10_integrations.md` — Stripe, PayPal integration depth
- `_TOPIC_FULL/12_compliance_and_regulations.md` — ZATCA, PCI, PDPL
- `_ORGANIZED/financial/zatca_e_invoicing.md` — ZATCA implementation detail
- `_ORGANIZED/security_compliance/pci_dss_scope.md` — PCI ROC support
- Theme 1 — Saudi Regulatory — ZATCA and SAMA depth

---

## 13. Sources

- ZATCA E-Invoicing Phase 2 technical guidelines v3.2 (ZATCA, 2024)
- ZATCA Fatoora API reference (ZATCA, 2024)
- ZATCA simplified tax invoice QR-code specification (ZATCA, 2024)
- Saudi Payments Mada Acceptance Programme (Saudi Payments, 2024)
- Saudi Payments Mada-Certified Terminal Directory (2025)
- Ingenico Lane/3000 / Lane/5000 / Move/5000 product documentation (Worldline, 2024)
- PAX A920 Pro Android POS technical reference (PAX Technology, 2024)
- Epson TM-T88VII / TM-T88VII-i technical reference (Epson, 2024)
- Epson ePOS-Print API Specification v1.x (Epson, 2024)
- Star TSP143IIIU technical reference (Star Micronics, 2024)
- APG VB320/VB554 cash drawer integration guide (APG Cash Drawer, 2024)
- Topaz signature pad SDK documentation (Topaz Systems, 2024)
- Wacom STU-540 SDK reference (Wacom, 2024)
- PCI DSS v4.0 Requirements and Security Assessment Procedures (PCI SSC, 2022)
- PCI DSS v4.0 Self-Assessment Questionnaire B-IP (PCI SSC, 2022)
- PCI PTS POI v6 (PCI SSC, 2023)
- KSA Electronic Transactions Law, Royal Decree M/8 (2007, amendments)
- Stripe Mada documentation (Stripe, 2025)

---

## 14. Audiences

- **Customer Compliance Officer** — ZATCA Phase 2, PCI SAQ owner
- **Customer IT Lead** — cashier PC and PIN-pad operational management
- **Customer CFO / Finance Lead** — acquirer relationship, MDR negotiation
- **SalisAuto Implementation Engineer** — POS configuration and certification
- **QSA (external)** — PCI ROC scope review
- **Cashier / Finance staff** — operational use
- **Procurement Lead** — Mada-certified terminal procurement via acquirer
