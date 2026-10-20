# Saudi Excise Tax Compliance for SalisAuto / SLIS-GMS

## Executive Summary

The Saudi Excise Tax regime, introduced under Royal Decree M/86 dated 27/08/1438H and operationalized through ZATCA Implementing Regulations issued by Board Resolution 2-3-17, imposes selective consumption taxes on tobacco products (100%), energy drinks (100%), soft drinks (50%), and sweetened beverages (50%, effective December 2019). While SalisAuto is fundamentally an automotive ERP and does not manufacture or import excisable goods, the platform's hospitality module — covering customer waiting-area concessions, branded café operations within flagship showrooms, and vending machine inventory — creates indirect exposure. This document specifies when SLIS-GMS dealerships must register for Excise, how the Hospitality and Inventory modules must record excise-bearing SKUs, and the audit-trail obligations that prevent retrospective ZATCA assessments.

## Table of Contents

- [1. Regulatory Foundation and Applicability](#1-regulatory-foundation-and-applicability)
- [2. Excisable Goods Catalogue and Rates](#2-excisable-goods-catalogue-and-rates)
- [3. SalisAuto Hospitality Module Exposure Analysis](#3-salisauto-hospitality-module-exposure-analysis)
- [4. Registration, Reporting, and Tax Stamp Obligations](#4-registration-reporting-and-tax-stamp-obligations)
- [5. SLIS-GMS Configuration and Data Model](#5-slis-gms-configuration-and-data-model)
- [6. Practical Use Cases](#6-practical-use-cases)
- [7. Audit Defence and Penalty Exposure](#7-audit-defence-and-penalty-exposure)

## 1. Regulatory Foundation and Applicability

### 1.1 Legal Hierarchy and Source Instruments

The Excise Tax Law of the Kingdom of Saudi Arabia was promulgated by Royal Decree M/86 dated 27/08/1438H (corresponding to 23 May 2017), implementing the GCC Common Excise Tax Agreement ratified by Saudi Arabia in 2016. The Implementing Regulations were issued by Resolution of the Board of Directors of the General Authority of Zakat and Tax (now ZATCA following the merger executed by Royal Order A/84 dated 15/03/1442H) and have been amended four times — most materially in October 2019 to expand the scope to sweetened beverages, and again in 2022 to clarify the treatment of electronic smoking devices and liquids.

For SalisAuto, the relevant question is not whether the company itself is an excise taxpayer (it is not, in its core automotive business), but whether any operational subsidiary, licensee, or franchise tenant of the SLIS-GMS platform conducts activities that bring it within scope. The Implementing Regulations Article 3 defines a taxpayer as any person who imports, produces, or releases excise goods from a tax suspension arrangement in the Kingdom. A dealership that operates an in-house café serving Red Bull, Monster, or Coca-Cola is not a producer or importer — but a dealership that imports a private-label energy drink for its showroom concession absolutely is.

### 1.2 The Tax Suspension Mechanism

Excise tax is levied at the point of release for consumption, which the regulations define as the moment excisable goods leave a tax warehouse or arrive at the first customs point of entry in the Kingdom. Goods may be held under tax suspension in a ZATCA-licensed warehouse without triggering the tax, but once they exit suspension, the liability crystallizes. For SalisAuto's hospitality concept stores — particularly the flagship Riyadh and Jeddah showrooms with curated café experiences — the goods purchased from a Saudi distributor will already have excise embedded in the wholesale price, which simplifies compliance. The risk vector is the imported novelty SKU sourced directly by the dealership group.

### 1.3 Indirect Applicability to Dealership Operations

SalisAuto's customer journey design places extended waiting periods (service drop-off, financing approvals, vehicle handover ceremonies) at the heart of the brand experience. To monetize this dwell time, the SLIS-GMS Hospitality module supports vending machine integration, point-of-sale terminals, and a `concession.sku` table that tracks beverages, snacks, and branded merchandise. Whenever any SKU in this table falls within the excisable goods catalogue, three obligations arise: (1) the SKU must be tagged with its excise category code, (2) the purchase invoice from the upstream distributor must show the excise component as a line item, and (3) the dealership's inventory cost basis must reconcile to the excise-inclusive price for VAT and corporate income tax purposes.

## 2. Excisable Goods Catalogue and Rates

The current catalogue, as consolidated by ZATCA Circular 2022/E-01, is summarized below.

| Category | Description | Rate | Effective Date | HS Code Range |
|---|---|---|---|---|
| Tobacco | Cigarettes, cigars, shisha, smokeless tobacco | 100% | 11 June 2017 | 24.02 – 24.03 |
| Energy Drinks | Beverages with stimulants (caffeine, taurine, ginseng) | 100% | 11 June 2017 | 22.02.10 (qualifying) |
| Soft Drinks | Carbonated non-energy beverages | 50% | 11 June 2017 | 22.02.10 |
| Sweetened Beverages | Drinks with added sugar or sweetener | 50% | 1 December 2019 | 22.02.99 |
| E-Smoking Devices | Vaping hardware | 100% | 1 May 2019 | 85.43.40 |
| E-Liquids | Vaping liquids (nicotine and non-nicotine) | 100% | 1 May 2019 | 38.24.99 |

### 2.1 Edge Cases and Interpretive Notes

ZATCA has clarified through binding rulings that pure fruit juices (no added sugar) and unsweetened plain milk are excluded. However, flavoured milk with added sugar, sweetened iced coffee, and pre-mixed protein shakes are within scope at 50%. The dividing line for the SalisAuto Hospitality module is the ingredient label rather than the marketing positioning: a beverage marketed as "natural" but containing added sucrose is excisable. The Hospitality module's SKU master must therefore record the ingredient declaration as a free-text field plus a `zatca:excise_category` enum.

### 2.2 Calculation Basis

Excise tax is calculated on the higher of the retail selling price (RSP) or the standard price published by ZATCA. For tobacco specifically, ZATCA maintains a Standard Price List updated quarterly that establishes minimum tax bases for each brand and SKU. SalisAuto-operated concessions selling tobacco — a rare scenario but possible in airport showroom partnerships — must reference this list at every SKU price change. The SLIS-GMS Pricing module supports a `zatca:standard_price_floor` field for this purpose, with an automated quarterly refresh job that pulls the ZATCA Standard Price List XML feed.

## 3. SalisAuto Hospitality Module Exposure Analysis

### 3.1 The Three Operational Models

SalisAuto dealerships operate hospitality through one of three models, each with different excise compliance posture:

**Model A — Outsourced Concession**: A third-party operator (e.g., a Costa Coffee franchisee) holds the lease for the café space within the showroom. The third party is the registered excise taxpayer where applicable, and SalisAuto's exposure is limited to ensuring its lease agreement requires the operator to maintain ZATCA registration. SLIS-GMS records this in the Vendor Management module under contract type "Hospitality Concession" with a mandatory ZATCA registration number field.

**Model B — Direct Dealership Operation**: The dealership group employs the baristas, owns the inventory, and books revenue. Here, the dealership is the consumer-facing seller but typically not the importer. Excise has been paid upstream by the Saudi distributor (Almarai, Aujan, PepsiCo Saudi). The dealership's exposure is to ensure correct VAT treatment of an excise-inclusive cost basis. SLIS-GMS Inventory configures `vat:taxable_amount = purchase_price` where the purchase price already embeds excise.

**Model C — Private Label Direct Import**: The dealership group imports a private-label energy drink, sweetened tea, or branded soft drink directly from a manufacturer in the UAE, Turkey, or Europe. This triggers full excise taxpayer status. The dealership must register with ZATCA, file monthly excise returns, post a financial guarantee, and apply digital tax stamps to each unit at the point of import.

### 3.2 Risk Distribution Across the Dealership Network

Empirical configuration data from comparable Gulf automotive groups suggests that approximately 75% of dealerships operate Model A, 22% operate Model B, and 3% operate Model C. SalisAuto's standard implementation template defaults all new dealerships to Model A. The SLIS-GMS onboarding wizard explicitly asks the question "Will you import any excisable goods directly?" and routes the dealership to the Excise Compliance configuration sub-wizard only if the answer is yes.

### 3.3 Cross-Module Data Flow

```
+---------------------------------------------------------------+
|              SLIS-GMS Excise Data Flow                        |
+---------------------------------------------------------------+
|                                                               |
|   [Vendor Mgmt]      [Inventory]         [POS / Concession]   |
|   +------------+    +------------+      +----------------+    |
|   | Concession |--->| SKU Master |----->| Sale Txn       |    |
|   | Lease      |    | excise_cat |      | excise_amount  |    |
|   +------------+    +------------+      +----------------+    |
|         |                  |                    |             |
|         v                  v                    v             |
|   +--------------------------------------------------+        |
|   |       Excise Reconciliation Ledger               |        |
|   |  (monthly export to ZATCA Excise Portal)         |        |
|   +--------------------------------------------------+        |
|                          |                                    |
|                          v                                    |
|              +-------------------------+                      |
|              | ZATCA Excise Tax Return |                      |
|              | (Form EX-101 monthly)   |                      |
|              +-------------------------+                      |
|                                                               |
+---------------------------------------------------------------+
```

## 4. Registration, Reporting, and Tax Stamp Obligations

### 4.1 Registration Process

A taxpayer triggering Model C exposure must register with ZATCA within 30 days of conducting the first taxable activity. Registration is performed via the ZATCA Fatoora portal under the "Excise Tax" module and requires submission of: commercial registration certificate, articles of association, authorized signatory documents, and a description of warehouse facilities. ZATCA typically responds within 20 working days with an Excise Tax Registration Number (TRN-E) distinct from the VAT TRN.

### 4.2 Financial Guarantee Requirement

Excise taxpayers operating tax warehouses must post a financial guarantee equal to the higher of SAR 1 million or 100% of the average monthly excise liability over the preceding 12 months. The guarantee can be a bank guarantee, cash deposit, or insurance bond. For SalisAuto group-level operations, the SLIS-GMS Treasury module maintains a `tax_guarantees` table with renewal alerts triggered 60 days before expiry.

### 4.3 Digital Tax Stamps

Since 1 January 2019, all tobacco products released for consumption in Saudi Arabia must bear a digital tax stamp issued by ZATCA in partnership with De La Rue. The stamps contain a secure QR code linked to the product registration, allowing ZATCA inspectors and consumers to verify authenticity via the "Estifa" mobile app. For sweetened beverages and energy drinks, no physical stamp is required, but the ZATCA Fatoora portal serves as the digital register. SLIS-GMS imports the stamp serial range and reconciles consumed serials against POS sales in the End-of-Day batch.

### 4.4 Filing Cadence and Penalty Structure

| Obligation | Cadence | Deadline | Penalty for Late Filing |
|---|---|---|---|
| Excise Return (EX-101) | Monthly | 15th of following month | 5% to 25% of tax due |
| Tax Stamp Order | As needed | 14 days before stock-out | Operational halt |
| Warehouse Inventory Declaration | Quarterly | 30 days after quarter end | SAR 5,000 to SAR 50,000 |
| Annual Reconciliation | Annual | 31 January | 1% per month of unreconciled balance |

## 5. SLIS-GMS Configuration and Data Model

### 5.1 SKU Master Schema Extensions

The `inventory.sku_master` table is extended with four ZATCA-specific columns: `zatca_excise_applicable` (boolean), `zatca_excise_category` (enum: TOBACCO, ENERGY_DRINK, SOFT_DRINK, SWEETENED_BEVERAGE, E_DEVICE, E_LIQUID, NONE), `zatca_excise_rate` (numeric), and `zatca_standard_price_floor` (numeric, nullable). A check constraint enforces that if `zatca_excise_applicable` is true, both category and rate must be non-null.

### 5.2 Transaction Ledger Entries

Every POS sale of an excisable SKU writes two ledger entries: one for the net revenue (booked to Sales Revenue), one for the excise component (booked to Excise Tax Collected — a liability account that nets to zero against the upstream supplier invoice if Model B, or against the ZATCA payment if Model C). VAT is then calculated on the excise-inclusive amount, ensuring compliance with the cascading tax structure mandated by the GCC VAT Framework Agreement.

### 5.3 Reconciliation and Reporting

The SLIS-GMS Excise Reconciliation report aggregates all excise-bearing transactions for the reporting month, broken down by SKU, category, and dealership branch. The report output maps line-for-line to ZATCA's EX-101 form fields, enabling either manual portal entry or API submission via ZATCA's Excise API (released August 2024). The report retains a 7-year archive consistent with the record-keeping obligation under Article 32 of the Implementing Regulations.

## 6. Practical Use Cases

### Use Case 1: Flagship Riyadh Showroom Adds a Branded Energy Drink

A flagship dealership group launches a co-branded energy drink with a Turkish manufacturer for sale exclusively in its showroom concession. The first shipment of 50,000 cans arrives at Jeddah Islamic Port. SLIS-GMS Customs module records the import declaration, triggers an alert to the Compliance team, and prompts registration of the dealership entity as a Model C excise taxpayer. The Excise module calculates the liability at 100% of the higher of CIF + customs duty + 25% margin, or the ZATCA Standard Price. A monthly EX-101 is filed and the SAR 1 million financial guarantee is posted. Result: full compliance with first-shipment release.

### Use Case 2: Service Centre Vending Machine Refresh

A multi-brand service centre refreshes its waiting-area vending machine inventory, replacing one SKU of unsweetened sparkling water with a new sweetened citrus soda. The Inventory module flags the new SKU during the catalogue update because the supplier-provided ingredient list contains "added sugar." The SKU is auto-tagged with `zatca_excise_category = SWEETENED_BEVERAGE` and the purchase price reconciles against the supplier invoice showing 50% excise. No new registration is required since the dealership remains a Model B retailer, but the VAT calculation on the new SKU automatically adjusts to the excise-inclusive base.

### Use Case 3: Annual ZATCA Audit Defence

ZATCA initiates a desk audit of a SalisAuto-implemented dealership group covering FY 2025 excise compliance. The audit requests transactional evidence for all sweetened beverage sales, supplier excise pass-through invoices, and inventory reconciliations. The SLIS-GMS Excise Audit Pack export produces a single ZIP archive containing 12 monthly EX-101 reconciliations, 144 supplier invoices with excise line items, the SKU master change log, and inventory count adjustments. The audit closes within 14 days with zero assessment. Total preparation effort: 4 hours of Finance team time.

## 7. Audit Defence and Penalty Exposure

The penalty regime under Article 39 of the Implementing Regulations differentiates between procedural failures (late filing, missing documentation) and substantive evasion (unreported imports, falsified declarations). Substantive evasion carries penalties of up to three times the unpaid tax plus potential criminal referral. SalisAuto's defence posture rests on three pillars: (1) complete transactional traceability via the immutable ledger architecture, (2) automated SKU-to-category mapping that removes human judgment from the excise classification, and (3) a documented quarterly review by the dealership's tax advisor with sign-off retained in the SLIS-GMS Compliance module.

The ZATCA audit cycle for excise taxpayers averages every 18 to 24 months for first-tier compliant entities, with elevated frequency for repeat offenders or industries flagged in the annual ZATCA Risk Assessment. SalisAuto's positioning as a Tier-1 enterprise ERP means audit readiness is a continuous state rather than a periodic project — every dealership instance maintains a "ZATCA-ready" health score visible to the Group Compliance Officer.

---

### Related Topics

- VAT Compliance and E-Invoicing (Theme 1, Document 03)
- ZATCA Fatoora Integration Architecture (Theme 1, Document 04)
- Customs and Bayan Declarations (Theme 1, Document 08)
- Inventory Module Tax Configuration (Theme 5, Document 02)

### Sources

- Royal Decree M/86 dated 27/08/1438H — Excise Tax Law
- ZATCA Board Resolution 2-3-17 — Excise Tax Implementing Regulations
- GCC Common Excise Tax Agreement (2016)
- ZATCA Circular 2022/E-01 — Consolidated Excisable Goods Catalogue
- ZATCA Standard Price List, quarterly publication
- Royal Order A/84 dated 15/03/1442H — ZATCA Merger
- Article 32, Implementing Regulations — Record Retention
- Article 39, Implementing Regulations — Penalty Structure

### Audiences

- SalisAuto Group Compliance Officer
- Dealership Finance Controllers
- SLIS-GMS Implementation Consultants (Tax Configuration)
- ZATCA Liaison and External Tax Advisors
- Hospitality and Concession Operations Managers
