# Theme 13.W2.5 — KSA Customs & Imports for Hardware

## Executive Summary

This document is the canonical reference for importing IT hardware into the Kingdom of Saudi Arabia for SalisAuto / SLIS-GMS deployments. It covers SABER product-conformity registration, ZATCA Customs (the merged customs and tax authority), the GCC Common Customs Law duty rates applicable to IT goods, the difference between mainland importation and free-zone (KAEC, Riyadh Integrated SEZ, Cloud Computing SEZ) treatment, the "dealer of record" decision (importer-of-record, named consignee, recipient-of-record), the SASO Conformity Certificate and the Mandatory Conformity Programme product scope, and the practical mechanics of moving hardware from a global supplier (Dell US, HP UK, Apple Ireland, Lenovo China, Cisco Netherlands) onto a Saudi customer's loading dock under VAT-compliant, customs-cleared paperwork. It enables procurement leaders to plan landed-cost-correct budgets, avoid border holds, and choose the right importation structure.

## Table of Contents

1. The KSA Import Landscape — Who Regulates What
2. The Hardware Categories & HS Code Map
3. SABER Conformity & SASO Standards
4. Customs Duty, VAT & Excise on IT Hardware
5. Mainland vs Free-Zone vs SEZ Importation
6. The Dealer-of-Record / Importer-of-Record Decision
7. The Practical Import Workflow
8. Vendor Matrix & Costs
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. The KSA Import Landscape — Who Regulates What

### 1.1 The five authorities

| Authority | Acronym | Role in hardware import |
|-----------|---------|--------------------------|
| Zakat, Tax and Customs Authority | ZATCA | Customs clearance, customs duty assessment, VAT collection at import |
| Saudi Standards, Metrology and Quality Organization | SASO | Sets product standards; runs the SABER conformity platform |
| Communications, Space and Technology Commission | CST | Type approval of wireless equipment (WiFi, Bluetooth, cellular) |
| Saudi Food and Drug Authority | SFDA | Medical-device IT (largely out of SalisAuto scope) |
| Saudi Data and Artificial Intelligence Authority | SDAIA | Cross-border data transfer policy (impacts cloud, not hardware) |

For SalisAuto's hardware scope (workstations, tablets, servers, network gear, peripherals), the operative trio is **ZATCA + SASO + CST**.

### 1.2 The "one window" view

ZATCA operates the FASAH single-window platform (https://www.fasah.sa/) which integrates:

- Customs declaration submission
- SASO SABER conformity check
- CST type-approval check (for wireless)
- VAT calculation and payment
- Duty calculation and payment
- Permit/restriction checks (e.g., encryption restrictions)

A clean import declaration on FASAH typically clears in 4-24 hours. A declaration with conformity, type-approval or HS-code issues can sit for 7-21 days.

### 1.3 The "no SABER, no entry" reality

Since 2020, any product subject to the SASO Mandatory Conformity Programme requires a SABER Certificate of Conformity on the import declaration. No certificate = the shipment is held at the border. The SABER scope covers essentially all consumer-class electronics and most commercial IT goods. Section 3 lists the categories in scope.

---

## 2. The Hardware Categories & HS Code Map

### 2.1 The HS code map for SalisAuto categories

The Harmonised System (HS) code determines the customs duty rate, the conformity scope and the type-approval scope. The Gulf Common Customs Tariff aligns with the WCO HS — the KSA reads HS-8 (8-digit) for tariff classification.

| Hardware category | HS-8 code | Description | Customs duty |
|-------------------|-----------|-------------|--------------|
| Desktop PC (workstation) | 8471.41.00 | Automatic data processing machine, comprising in same housing | 5% |
| Laptop / notebook | 8471.30.00 | Portable ADP machines, weight ≤ 10 kg | 5% (often 0% under WTO ITA) |
| Tablet computer | 8471.30.00 | Same | 5% (often 0% under WTO ITA) |
| Computer monitor (LCD) | 8528.52.00 | Monitors capable of connecting to ADP | 5% |
| Touchscreen / Kiosk display | 8528.52.00 | Same | 5% |
| Server | 8471.50.00 | Processing units | 5% (often 0% under WTO ITA) |
| Network switch | 8517.62.00 | Machines for reception/conversion/transmission of data | 5% (0% under ITA) |
| Network router | 8517.62.00 | Same | 5% (0% under ITA) |
| Wireless access point | 8517.62.00 | Same | 5% (0% under ITA) |
| Firewall appliance | 8517.62.00 | Same | 5% (0% under ITA) |
| Receipt printer | 8443.32.00 | Other printers capable of connecting to ADP | 5% |
| Label printer | 8443.32.00 | Same | 5% |
| Barcode scanner | 8471.90.00 | Other units of ADP machines | 5% (0% under ITA) |
| Signature pad | 8471.60.00 | Input or output units | 5% (0% under ITA) |
| Cash drawer | 8472.90.00 | Other office machines | 5% |
| Point-of-sale terminal | 8470.50.00 | Cash registers | 5% |
| UPS (online or line-interactive) | 8504.40.40 | Static converters — UPS | 5% |
| Battery for UPS (VRLA) | 8507.20.00 | Lead-acid accumulators, other | 5% |
| Battery for UPS (Lithium-Ion) | 8507.60.00 | Lithium-ion accumulators | 5% |
| Patch cable / structured cabling | 8544.42.00 | Electric conductors with connectors | 5% |
| Fibre optic cable | 8544.70.00 | Optical fibre cable | 5% |
| Rack / enclosure | 7326.90.00 | Other steel articles | 5% |
| PDU | 8536.69.00 | Plugs and sockets | 5% |
| Receipt paper | 4811.59.00 | Coated paper | 5% |
| RFID tag (passive) | 8523.52.00 | Smart cards | 5% |

### 2.2 The ITA "0%" caveat

The WTO Information Technology Agreement (ITA) provides for 0% duty on a specific list of IT goods. KSA is an ITA signatory and applies 0% to most IT goods in HS chapters 8471 and 8517, but in practice:

- **Customs systems** sometimes default to 5% on ITA-eligible goods unless the declarant claims the ITA exemption with the right code
- **Distributors** sometimes include 5% in their quoted landed cost as a conservative assumption
- **In-house procurement** can claim the ITA exemption and save 5% on most workstations, servers and networking gear

This is real money. On a SAR 250,000 server-and-network refresh, the difference between 5% and 0% is SAR 12,500. The procurement lead should ensure the import declaration claims the ITA exemption where applicable.

### 2.3 Special cases

- **Drones / UAVs** — separate permit from CST + Defence. Out of SalisAuto scope but a common adjacent procurement.
- **Encryption hardware** (high-grade VPN concentrators, HSMs) — additional dual-use export-control scrutiny at origin (US BIS, EU dual-use) and import permit at KSA destination.
- **Refurbished IT** — Saudi has historically restricted used-IT imports; in 2024 ZATCA published a framework permitting refurbished imports with manufacturer-certified refurbished status. Practical guidance: confirm with the freight forwarder before shipping refurbished gear.
- **Free samples / demonstration units** — temporary-admission via the ATA Carnet system (Saudi joined in 2024) allows demonstration equipment to enter for up to 6 months without duty/VAT.

---

## 3. SABER Conformity & SASO Standards

### 3.1 The SABER platform

SABER (https://saber.sa/) is SASO's online portal for product conformity. The workflow:

1. The importer (or their dealer) registers each product Model (manufacturer + model number + technical specs) once
2. SASO assesses whether the model is in the Mandatory Conformity Programme scope
3. If in scope, the importer engages a SASO-Approved Conformity Assessment Body (CAB) to issue a Product Certificate of Conformity (PCoC)
4. For each shipment, the importer requests a Shipment Certificate of Conformity (SCoC) referencing the PCoC
5. The SCoC is presented at customs at import

PCoC validity: 1 year, renewable. SCoC validity: per shipment.

### 3.2 The IT hardware in-scope list (current)

| Category | In Mandatory Conformity scope? |
|----------|--------------------------------|
| Desktop PC | Yes |
| Laptop | Yes |
| Tablet | Yes |
| Monitor | Yes |
| Server | Yes |
| Network switch / router | Yes |
| Wireless access point | Yes (+ CST type approval) |
| Firewall | Yes |
| Receipt printer | Yes |
| Scanner | Yes |
| UPS | Yes (Low Voltage Equipment standard) |
| Battery | Yes (separate scope) |
| Structured cabling | Sometimes (CPR-class cable) |
| Rack | No (steel article) |
| Patch cord | Typically no |
| Receipt paper | No |

### 3.3 The cost & timing

| Item | Cost (KSA SAR) | Timing |
|------|----------------|--------|
| Product Certificate of Conformity (PCoC) per model | 350-1,200 | 5-15 business days |
| Shipment Certificate of Conformity (SCoC) per shipment | 80-280 | 1-3 business days |
| Type-approval (CST) for wireless | 800-3,500 | 10-30 business days |
| Testing (if no manufacturer test reports accepted) | 5,000-25,000 | 4-8 weeks |

The CAB accepts manufacturer test reports (IEC, EN, FCC, UL) from accredited labs as the basis for the PCoC — full retesting is rare for branded products from major manufacturers.

### 3.4 The approved CABs

Several CABs operate in KSA — the dominant names:

- TUV Rheinland Saudi Arabia
- Intertek Saudi Arabia
- Bureau Veritas Saudi Arabia
- SGS Saudi Arabia
- DEKRA Saudi Arabia

A SalisAuto procurement standard is to pre-register frequently imported models (Dell OptiPlex 7020, Dell Latitude 5450, Apple iPad Air, Samsung Galaxy Tab Active5 Pro, Epson TM-T88VII, Honeywell Voyager 1450g, APC Smart-UPS SMC1000I) on standing PCoCs maintained by the distributor — so each shipment only needs an SCoC.

### 3.5 The CST type-approval

Any product with a wireless radio (WiFi, Bluetooth, cellular, RFID, NFC > certain thresholds) requires CST type approval in addition to SABER. The CST portal (https://www.cst.gov.sa/) processes the application. The manufacturer is typically the applicant via their KSA representative.

---

## 4. Customs Duty, VAT & Excise on IT Hardware

### 4.1 The CIF-based duty calculation

KSA assesses customs duty on the CIF value — Cost + Insurance + Freight — at the border. The formula:

```
Customs Duty = CIF × Duty Rate (typically 0% or 5%)
VAT base = CIF + Customs Duty
VAT = VAT base × 15%
Total landed cost = CIF + Customs Duty + VAT + Clearance fees + Logistics
```

### 4.2 Worked example — a USD 100,000 Dell server shipment

| Item | Value (USD) | Value (SAR) |
|------|-------------|-------------|
| FOB cost from Dell Ireland | 100,000 | 375,000 |
| Freight (air) | 4,500 | 16,875 |
| Insurance | 800 | 3,000 |
| **CIF value** | **105,300** | **394,875** |
| Customs duty (5%) | 5,265 | 19,744 |
| Customs duty (0%, ITA-eligible) | 0 | 0 |
| VAT base (with 5% duty) | 110,565 | 414,619 |
| VAT (15%) | 16,585 | 62,193 |
| VAT base (with 0% duty) | 105,300 | 394,875 |
| VAT (15%) | 15,795 | 59,231 |

Note: 5% customs duty costs the buyer SAR 19,744 + SAR 2,962 in cascading VAT = SAR 22,706 difference vs claiming the 0% ITA rate.

### 4.3 The recoverable VAT story

The 15% VAT charged at import is **recoverable as input VAT** by the registered Saudi importer through the normal VAT return — net cost of VAT to a VAT-registered business is therefore zero (over the cash-flow timing). For a non-VAT-registered importer (rare for SalisAuto customers) the VAT is a real cost.

Cash-flow impact: the VAT is paid at import, the input-VAT claim happens in the next monthly VAT return (filing 15th-25th of the following month, refund typically 30-60 days). For a SAR 60,000 import-VAT payment, the cash float is ~60-90 days.

### 4.4 The Customs Clearance fee

In addition to duty and VAT, the customs broker charges a clearance fee:

| Service | Typical SAR |
|---------|-------------|
| Customs declaration | 180-380 per declaration |
| HS classification consultancy | 220-650 per shipment |
| SABER coordination | 280-450 per shipment |
| Inspection facilitation (if pulled for inspection) | 450-1,200 |
| Storage at customs (per day after free period) | 80-250 |

The free period at Riyadh / Jeddah / Dammam customs is typically 5-7 days; after that, demurrage clocks tick.

### 4.5 No excise on IT hardware

Saudi's Excise Tax (currently on tobacco, sweetened beverages, energy drinks at 50-100%) does not apply to IT hardware.

---

## 5. Mainland vs Free-Zone vs SEZ Importation

### 5.1 The four landing zones

KSA offers four distinct importation regimes:

| Regime | Description | Customs treatment | When to use |
|--------|-------------|-------------------|-------------|
| **Mainland** | Direct import to a Saudi mainland address | Full customs duty + VAT at entry | Goods being consumed in KSA |
| **Bonded warehouse** | Goods held under customs control without duty/VAT until release | Duty/VAT deferred | Inventory holding before re-distribution |
| **Free Zone (e.g. KAEC)** | Goods enter a designated zone duty-free | No duty/VAT while inside zone | Re-export to GCC or further |
| **Special Economic Zone (SEZ)** | Designated SEZ (CCSEZ for cloud, Riyadh ISEZ, Jazan, Ras Al-Khair) | 5% corporate tax, customs incentives | Long-term operations under SEZ entity |

### 5.2 The KSA SEZs and their relevance

In 2023 Saudi launched 4 SEZs with specific industrial focus:

- **Cloud Computing Special Economic Zone (CCSEZ)** — King Abdulaziz City for Science and Technology (KACST) Riyadh — specifically for cloud-computing equipment and data centres
- **Riyadh Integrated SEZ (RISEZ)** — near Riyadh, multi-sector
- **Jazan SEZ** — heavy industry / port
- **Ras Al-Khair SEZ** — heavy industry / metals
- **King Abdullah Economic City (KAEC)** — Jeddah port-adjacent, multi-sector

For SalisAuto customers, the **CCSEZ** is the only directly relevant SEZ — and only for those building cloud / data-centre operations.

### 5.3 The free-zone calculation

A customer planning to import 200 workstations + 50 monitors + 30 tablets + miscellaneous for a single deployment is best served by direct mainland import. The cost of using a free-zone (warehousing fees, double handling) exceeds the customs deferral benefit for a single-shot deployment.

A regional integrator / distributor handling 5,000+ units/year is better served by a bonded warehouse — they pay duty/VAT only as units are released to end customers, optimising cash flow.

### 5.4 The temporary admission route

For demonstration, exhibition or testing equipment that will return to origin within 6 months, the **ATA Carnet** (Saudi joined the ATA Convention in 2024) allows entry without duty/VAT. The importer posts a security bond against duty; bond is released when the equipment exits KSA. Use case: SalisAuto regional roadshow demonstrating new POS kits at customer sites.

---

## 6. The Dealer-of-Record / Importer-of-Record Decision

### 6.1 The three buyer-side patterns

When SalisAuto customers procure hardware they typically use one of three patterns:

**Pattern A — Buy from a Saudi distributor (recommended default)**

| Aspect | Detail |
|--------|--------|
| Customer's contracting party | Saudi-registered distributor (Almoayyed, Naizak, Cablecom, etc.) |
| Importer of record | The distributor |
| Conformity, customs | Handled by distributor |
| Invoice received | Saudi VAT invoice, ZATCA-compliant |
| Customer cash-flow | No import-VAT float — VAT charged on the invoice |
| Pricing | 8-18% over global list, "Saudi-landed" price |
| Risk | Distributor handles regulatory risk |
| Best for | Most customers, all small/medium deployments |

**Pattern B — Buy direct from manufacturer / overseas distributor**

| Aspect | Detail |
|--------|--------|
| Customer's contracting party | Dell USA / HP UK / Apple Ireland / Lenovo Singapore |
| Importer of record | The customer itself |
| Conformity, customs | Handled by customer (or their broker) |
| Invoice received | Foreign invoice, no Saudi VAT |
| Customer cash-flow | Pays VAT at import, recovers via VAT return |
| Pricing | Global list, but adds duty + freight + broker + SABER + VAT |
| Risk | Customer carries regulatory risk |
| Best for | Very large deployments where the global-list discount > Saudi-list discount |

**Pattern C — Hybrid (CIF-direct with local clearance partner)**

| Aspect | Detail |
|--------|--------|
| Contracting party | Foreign supplier |
| Importer of record | A Saudi customs broker engaged on a service basis |
| Conformity, customs | Broker handles SABER + clearance; customer reimburses |
| Invoice received | Foreign invoice + Saudi-VAT clearance services invoice |
| Customer cash-flow | Imports VAT-paid at clearance; recovers via VAT return |
| Pricing | Foreign list + broker fee 1.5-3% |
| Risk | Customer carries product risk; broker carries clearance risk |
| Best for | Large multi-site deployments with strong central procurement |

### 6.2 The "Saudi entity" requirement

For Pattern A, the distributor must be a Saudi-licensed entity with a Commercial Registration (CR) and ZATCA VAT registration.

For Pattern B, the importing customer must be a Saudi-licensed entity. Foreign customers without a Saudi entity cannot generally be the importer of record except via specific structures (a Saudi branch, a Free Zone entity).

For Pattern C, the broker is a Saudi-licensed entity acting as agent for the foreign supplier.

### 6.3 The economic break-even

The break-even between Pattern A (Saudi distributor markup ~12%) and Pattern B (global list + 5% duty + clearance + freight, total ~10-14% over global list) is approximately:

- Below SAR 500,000 single deployment — Pattern A wins on simplicity and price-parity
- SAR 500,000 - 2,000,000 — Pattern A or C, depending on customer's procurement maturity
- Above SAR 2,000,000 — Pattern B or C wins, with a 4-8% landed-cost saving

### 6.4 The SalisAuto recommendation

The default SalisAuto recommendation is **Pattern A** for the vast majority of customers — the regulatory risk transfer is worth the markup, and the implementation timeline is significantly shorter. Pattern B is recommended only for customers with multi-million-SAR annual hardware spend and an experienced procurement function.

---

## 7. The Practical Import Workflow

### 7.1 Pre-shipment checklist (the importer's responsibility)

Before the supplier ships, confirm:

- [ ] HS-code classification confirmed and aligned with supplier's invoice description
- [ ] PCoC exists for every product model in the shipment (or arrange one)
- [ ] CST type-approval exists for any wireless product (or arrange)
- [ ] Importer is registered in FASAH with valid ZATCA VAT number
- [ ] Customs broker engaged and has Power of Attorney for declaration
- [ ] Sufficient ITA-exemption documentation prepared (where applicable)
- [ ] Freight booked (Air via SV-Cargo, Emirates SkyCargo, Qatar Cargo for tight timelines; Sea via Hapag-Lloyd, CMA CGM, MSC for cost-sensitive bulk)
- [ ] Insurance arranged for CIF value (typical 0.3-0.7% of value)
- [ ] Delivery address and consignee confirmed on shipping documents

### 7.2 The document set

The supplier issues, and the freight forwarder collects, the canonical document set:

| Document | Source | Purpose |
|----------|--------|---------|
| Commercial Invoice | Supplier | Customs value, HS codes |
| Packing List | Supplier | Cartons, weights, dimensions |
| Bill of Lading (B/L) — sea OR Air Waybill (AWB) — air | Carrier | Title to goods |
| Certificate of Origin | Chamber of Commerce at origin | Determines preferential duty (FTA) |
| SABER SCoC | KSA importer via SABER | Conformity |
| Manufacturer's Test Reports | Supplier | Backup for SABER |
| Insurance Certificate | Insurer | CIF basis |
| Importer's Power of Attorney | Importer | Customs broker authority |
| Letter of Indemnity (rarely) | Importer | Where original B/L delayed |

### 7.3 The FASAH declaration

The customs broker logs into FASAH (https://www.fasah.sa) and:

1. Creates the import declaration with shipment number from B/L or AWB
2. Enters HS codes, quantities, values from the commercial invoice
3. Uploads the document set
4. Selects the SABER SCoC for each product line
5. Indicates ITA-exemption claims where applicable
6. Submits

ZATCA's system:

- Auto-validates HS codes and conformity references
- Calculates duty and VAT
- Returns a Payment Reference Number (SADAD)
- The broker pays via SADAD (bank transfer)
- ZATCA issues the customs release

### 7.4 The release & last-mile

Once released, the goods are moved from the customs warehouse to the customer's delivery address by:

- The freight forwarder's bonded trucking service (for direct delivery)
- A separate last-mile carrier (Aramex, SMSA, DHL Express) for distributed delivery

Receipt at site: the customer's receiving clerk checks against the packing list, opens cartons, and registers each item in the Asset Module (see `04_asset_tagging_lifecycle.md`).

### 7.5 Typical timeline (air freight)

| Day | Step |
|-----|------|
| 0 | Supplier ships from origin (Dell Ireland, Apple Cork, etc.) |
| 1-2 | Transit to Saudi (DHL / FedEx) or 3-5 days via consolidated air |
| 3-4 | Arrival at KKIA Riyadh / KAIA Jeddah / DMM Dammam customs |
| 4-6 | Declaration filed, payment made, conformity verified, release |
| 6-7 | Delivery to customer site |

Typical end-to-end: 5-10 days for direct freight. Sea freight is 25-45 days end-to-end but at 25-40% of the air-freight cost.

---

## 8. Vendor Matrix & Costs

### 8.1 The freight forwarder matrix

| Forwarder | KSA presence | Strengths | Indicative pricing |
|-----------|--------------|-----------|---------------------|
| DHL Global Forwarding | Riyadh, Jeddah, Dammam | Air freight + clearance bundled | Air USD 5-9/kg ex-Europe |
| FedEx Trade Networks | Riyadh, Jeddah | Express + clearance | USD 6-10/kg ex-US |
| Aramex | All KSA major cities | Strong in-country distribution + clearance | USD 4-7/kg ex-Asia |
| Kuehne+Nagel | Riyadh, Jeddah, Dammam | Project freight + sea | Sea USD 1,800-2,800 per 20-ft container ex-Europe |
| DB Schenker | Riyadh, Jeddah | Sea/air combo | USD 2,000-3,200 per 20-ft container |
| Bahri | Saudi national carrier | Project cargo | Specialized |

### 8.2 The KSA distributor matrix (Pattern A)

| Distributor | Geographic coverage | Strongest categories | Margin over global list |
|-------------|---------------------|----------------------|--------------------------|
| Almoayyed Computers | Eastern Province + Riyadh | Dell, HP, Lenovo, Cisco | 10-15% |
| Naizak Global Engineering | Riyadh + Jeddah | Multi-brand servers, networking | 12-18% |
| Cablecom Saudi | Riyadh | Panduit, SYSTIMAX cabling | 12-16% |
| Redington Saudi | All KSA | Apple, Samsung, broad consumer + commercial | 8-14% |
| ESC ITS | Riyadh + Jeddah | CommScope, AV/IT | 10-15% |
| GBM Saudi Arabia | Riyadh + Jeddah | IBM, Lenovo, Cisco | 14-20% |

### 8.3 The customs broker matrix

| Broker | Coverage | Specialty | Per-declaration fee |
|--------|----------|-----------|----------------------|
| Khimji Ramdas Saudi | All ports | IT goods, electronics | 250-450 |
| Almajdouie | All ports | Project cargo, oversize | 350-600 |
| Bahri Logistics | All ports | Project + general | 300-500 |
| Local independents (varies) | Single-port | Cost-effective | 180-300 |

### 8.4 Landed-cost calculator worksheet

A typical SalisAuto procurement worksheet for a 25-bay deployment landed cost:

| Line | Items | Unit cost USD (FOB) | Qty | Total USD |
|------|-------|---------------------|-----|-----------|
| Dell OptiPlex 7020 | Workstation | 750 | 30 | 22,500 |
| Dell P2422H 24" | Monitor | 195 | 35 | 6,825 |
| Samsung Tab Active5 Pro | Tablet | 580 | 12 | 6,960 |
| Honeywell Voyager 1450g | Scanner | 145 | 8 | 1,160 |
| Epson TM-T88VII | Printer | 380 | 8 | 3,040 |
| APC SMC1000I | UPS | 320 | 14 | 4,480 |
| Cisco Catalyst 9300 | Switch | 4,200 | 2 | 8,400 |
| FortiGate 100F | Firewall | 2,400 | 1 | 2,400 |
| Aruba AP-635 | AP | 580 | 6 | 3,480 |
| **FOB total** | | | | **59,245** |
| Freight + Insurance (~7%) | | | | 4,150 |
| **CIF** | | | | **63,395** |
| Customs duty (ITA-claimed avg ~1.5%) | | | | 950 |
| VAT (15% of CIF + duty) | | | | 9,652 |
| Clearance fees | | | | 800 |
| **Total landed USD** | | | | **74,797** |
| **Total landed SAR** | | | | **~280,500** |

Vs. Pattern A Saudi-list (with distributor ~13% markup): ~SAR 295,000. The Pattern B advantage is ~SAR 14,500 (~5%) — typically not worth the operational lift for a single deployment, but compounds across multi-site rollouts.

---

## 9. Use Cases

### 9.1 Use Case — Pattern A for a 25-bay dealership

A Toyota dealer in Jeddah procured all hardware for a new build through Almoayyed Computers under Pattern A. The PO was issued in February 2026 for ~SAR 295,000 net (ex-VAT). Delivery happened in two tranches over 4 weeks — Almoayyed managed all SABER, CST, customs, and the workstations arrived at site VAT-invoiced and ready to deploy. The customer's IT team did zero customs work. The dealer-of-record margin paid was estimated SAR 35-40k vs theoretical Pattern B, judged worth it for the elimination of regulatory risk.

### 9.2 Use Case — Pattern B for a fleet operator's regional refresh

A fleet operator running 8 sites placed a USD 980,000 hardware order direct with Dell EMEA in 2025 for refresh of workstations and servers across all sites. The customer engaged DHL Global Forwarding for shipping and Khimji Ramdas as customs broker. ITA exemption claimed on workstations and servers. Total customs duty paid: USD 4,800 (vs USD 49,000 at full 5%). VAT recovered through monthly returns. Landed cost ~6% below the equivalent Pattern A quote — SAR 220,000 saving on a ~SAR 4M total spend.

### 9.3 Use Case — SABER hold on a non-registered model

A SalisAuto customer ordered a niche industrial tablet (a Getac model not previously imported by their distributor) direct from a UK reseller in late 2024. The tablet arrived at Jeddah Port without a PCoC. Customs held the shipment 14 days while a CAB (Bureau Veritas) issued a one-off PCoC at SAR 4,200 + SCoC SAR 280. Demurrage of SAR 2,400 accrued. Total avoidable cost: ~SAR 6,900. Lesson institutionalised: any non-standard model is pre-cleared on PCoC before order placement.

### 9.4 Use Case — ATA Carnet for demonstration kit

The SalisAuto Saudi sales team imported a demonstration POS-and-tablet kit from the UAE for a 6-week roadshow under ATA Carnet in 2025. Total value USD 28,000. Carnet bond posted USD 4,200 (covered by AAA Saudi Arabia). Carnet stamped at entry and exit; bond released within 14 days of re-export. Duty/VAT avoided: USD 4,200. Net cost of carnet: USD 350 in administration.

### 9.5 Use Case — ITA exemption capture

A multi-site dealer group's CFO discovered, during a 2025 VAT-and-customs review, that the previous 18 months of distributor invoices had all been priced including 5% customs duty on workstations and servers — items eligible for 0% under ITA. After negotiation with the distributor, future invoices reflect the 0% claim. Annualised saving across their refresh budget: ~SAR 38,000.

---

## 10. Related Topics

- `01_workstation_specifications.md` — the goods being imported
- `01_ups_power_protection.md` — UPS imports with battery scope
- `02_structured_cabling.md` — cabling-material imports
- `03_server_room_design.md` — server-room hardware imports
- `04_asset_tagging_lifecycle.md` — receiving and onboarding imported goods
- `_TOPIC_FULL/12_compliance_and_regulations.md` — ZATCA VAT and PDPL framework
- `_ORGANIZED/operations/procurement_playbook.md` — broader procurement context

---

## 11. Sources

- ZATCA Customs Procedures Manual (ZATCA, 2024)
- ZATCA VAT Implementing Regulations (ZATCA, 2024)
- GCC Common Customs Law (GCC Secretariat, 2003, amended 2024)
- WTO Information Technology Agreement and Expansion (WTO, 1996 / 2015)
- SASO Mandatory Conformity Programme Scope List (SASO, 2024)
- SABER Platform User Guide (SASO, 2024)
- CST Type Approval Procedures (CST, 2024)
- KSA SEZ Authority — Cloud Computing SEZ Investor Guide (ECZA, 2024)
- King Abdullah Economic City Free Zone Investor Guide (KAEC, 2024)
- ATA Carnet — Saudi accession announcement (Saudi Chambers, 2024)
- Saudi Logistics Hub National Strategy (Ministry of Transport and Logistics, 2024)
- FASAH Single Window User Manual (ZATCA, 2024)
- World Bank Doing Business 2020 — Trading Across Borders Saudi Arabia chapter (World Bank, 2020)

---

## 12. Audiences

- **SalisAuto Procurement Lead** — designs and runs the import strategy
- **Customer CFO** — approves landed-cost budgets and recovers import VAT
- **Customer IT Procurement** — drives Pattern A/B/C decisions
- **Implementation Partner** — coordinates Pattern A imports through distributors
- **Customs Broker** — runs FASAH declarations
- **Freight Forwarder** — moves goods to KSA
- **Distributor (Almoayyed, Naizak, etc.)** — handles Pattern A end-to-end
- **Compliance Officer** — ensures SABER, CST, ITA paperwork is correct
- **Auditor** — verifies duty/VAT classification correctness on review
- **CEO of multi-site customer** — chooses between simplicity (Pattern A) and savings (Pattern B)
