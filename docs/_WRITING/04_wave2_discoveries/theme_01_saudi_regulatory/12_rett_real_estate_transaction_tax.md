# Real Estate Transaction Tax (RETT) for SalisAuto / SLIS-GMS

## Executive Summary

The Real Estate Transaction Tax (RETT) was introduced by Royal Order A/84 dated 14/02/1442H (corresponding to 2 October 2020) and operationalized by Cabinet Decision 84/1442H, replacing the previous treatment of real estate transactions under the 15% VAT regime. The RETT applies at a flat 5% rate on the consideration paid in any disposal of real estate within the Kingdom, with limited statutory exemptions. For SalisAuto's automotive ERP platform, RETT enters the data model in three operational contexts: (1) dealership groups acquiring or disposing of showroom and service centre property, (2) customer-financed vehicle purchases secured against mortgaged real estate, and (3) related-party reorganizations where service centre land is transferred between affiliated entities. This document codifies the rules, exemptions, and SLIS-GMS configuration required for compliant booking.

## Table of Contents

- [1. Regulatory Foundation and Scope](#1-regulatory-foundation-and-scope)
- [2. Taxable Transactions and Statutory Exemptions](#2-taxable-transactions-and-statutory-exemptions)
- [3. SalisAuto Operational Exposure](#3-salisauto-operational-exposure)
- [4. Customer-Side Implications: Property-Secured Vehicle Financing](#4-customer-side-implications-property-secured-vehicle-financing)
- [5. SLIS-GMS Module Configuration](#5-slis-gms-module-configuration)
- [6. Practical Use Cases](#6-practical-use-cases)
- [7. Compliance Workflow and Documentation](#7-compliance-workflow-and-documentation)

## 1. Regulatory Foundation and Scope

### 1.1 Constitutional Basis and Legislative Stack

Royal Order A/84 dated 14/02/1442H established the legal basis for separating real estate disposals from the VAT regime in response to feedback from the construction and real estate sectors that the 15% VAT rate (which had increased from 5% to 15% effective 1 July 2020 under Royal Decree A/638) was suppressing transaction volume. The replacement regime, RETT at 5%, applies to the disposal — not the rental, not the lease, not the mortgage — of any "real estate" as defined under Saudi civil law. The Implementing Regulations were issued by Ministerial Decision 712 dated 15/02/1442H and have been amended through Circular 7/2023 to clarify the treatment of off-plan sales and Build-Own-Operate-Transfer arrangements.

The legislative timing matters because real estate transactions executed before 4 October 2020 fall under the original 5%/15% VAT regime, with the rate depending on the contract signature date relative to the 1 July 2020 VAT rate increase. SalisAuto's Property Module must retain the contract execution date as immutable history because future RETT audits may reach back as far as the seven-year statute of limitations permits.

### 1.2 Authority and Administration

ZATCA administers RETT under the same institutional umbrella as VAT and Excise. The RETT module within the ZATCA portal is integrated with the Ministry of Justice's electronic deed registration system (Najiz), creating a closed-loop where no real estate deed can be registered without prior RETT clearance. This integration means that any SalisAuto dealership planning a property acquisition must complete the RETT declaration and pay the tax through the ZATCA portal before the Najiz deed registration window opens. Attempting to bypass this sequence results in the deed transaction being placed in a holding queue.

### 1.3 The Definition of "Real Estate"

The Implementing Regulations adopt a broad definition encompassing: (a) land, whether developed or vacant, (b) buildings of all types including industrial, commercial, residential, and mixed-use, (c) usufruct rights including 99-year leasehold typical of King Abdullah Economic City and similar long-term arrangements, (d) musataha rights (the Saudi equivalent of a development lease), and (e) any fixture permanently attached to land or buildings. For SalisAuto, this means that not only the freehold purchase of a service centre plot but also the acquisition of a 50-year musataha right over a showroom location triggers RETT. The 5% applies to the total consideration including any premium or key money.

## 2. Taxable Transactions and Statutory Exemptions

### 2.1 The Default Position

Every disposal of real estate is taxable unless an explicit exemption applies. Disposal is interpreted broadly: outright sale, transfer for any consideration, exchange (where each side is taxable), gift to a non-relative, and contribution to a company in exchange for shares. Crucially, the absence of monetary consideration does not avoid the tax — ZATCA assesses the fair market value of the property and applies 5% to that value. The Implementing Regulations Article 4 provides the methodology for fair market value determination, prioritizing comparable transaction evidence and falling back to an independent valuation by a Taqeem-licensed valuer.

### 2.2 Statutory Exemptions Catalogue

| Exemption | Source | Scope | SalisAuto Relevance |
|---|---|---|---|
| Inheritance transfers | Art. 3(a) | Transfer by death | Low — owner succession scenarios |
| Gifts between spouses or to 2nd-degree relatives | Art. 3(b) | Defined family circle | Low — family-owned dealership succession |
| Contributions to a public company on IPO | Art. 3(c) | Pre-IPO restructure | Medium — group restructuring before listing |
| Compulsory acquisition by government | Art. 3(d) | Eminent domain | Low — Vision 2030 land takings |
| Religious endowment (Waqf) contributions | Art. 3(e) | Charitable transfer | Low |
| First-home buyer (residential ≤ SAR 1m) | Art. 5 | Citizen primary residence | Customer-side (not dealership) |
| Internal group reorganization | Art. 3(f) | 100% common ownership for ≥ 2 years | High — corporate restructuring |
| Real estate funds (REITs) qualifying transfers | Art. 3(g) | Licensed REIT structures | Medium — sale-leaseback structures |

### 2.3 The Group Reorganization Exemption — Article 3(f)

The most strategically relevant exemption for a multi-entity dealership group is the internal reorganization relief. Where real estate is transferred between two entities under 100% common ownership and that common ownership has subsisted for at least the two years preceding the transfer, RETT is not levied. The exemption is forfeit if the common ownership is broken within five years following the transfer — a clawback provision that requires SalisAuto's Corporate Records module to monitor ownership continuity for the full five-year tail. Documentation requirements include the audited ownership structure on the transfer date, a signed declaration by the legal representative, and prior notification to ZATCA at least 30 days before the transfer.

### 2.4 The Off-Plan Sale Treatment

For dealership groups developing purpose-built facilities (a common pattern in Vision 2030 logistics zones), off-plan purchases trigger RETT at the time of the down payment, not at delivery. Circular 7/2023 clarified that subsequent milestone payments are not separately taxable — the 5% has been crystallized on the full contract value at the first payment event. The SLIS-GMS Property Acquisition module records this as a single RETT event with a milestone payment schedule decoupled for cash flow forecasting.

## 3. SalisAuto Operational Exposure

### 3.1 Dealership Property Acquisitions

The most direct exposure is when a dealership group acquires a service centre site, a showroom plot, or an administrative headquarters building. The SLIS-GMS Real Estate Acquisition workflow captures the seller's identity, the consideration, the Najiz deed reference, and the RETT payment confirmation. Standard practice is for the buyer to absorb the RETT cost (notwithstanding that the law technically obligates the seller as the disposer — market convention has shifted the economic burden to the buyer in most transactions). For accounting purposes under IFRS 16 and the Saudi equivalent, the RETT is capitalized as a directly attributable acquisition cost rather than expensed.

### 3.2 Sale-Leaseback Transactions

A growing strategy for dealership groups is sale-leaseback of property to either a related-party real estate vehicle, a third-party REIT, or a private real estate fund. The sale leg triggers RETT at 5% of the consideration. The subsequent leaseback is a service supply subject to 15% VAT on the rent. Unless the sale qualifies under the Article 3(g) REIT exemption, the transaction economics must absorb a 5% friction cost. SalisAuto's Treasury module models this friction explicitly in the sale-leaseback business case template.

### 3.3 Cross-Border Real Estate Considerations

When a foreign-owned dealership group acquires Saudi real estate, the acquisition is subject to the Foreign Ownership Law restrictions overseen by the Ministry of Investment. Once the foreign ownership license is in place, RETT applies identically — there is no foreign investor uplift or relief. Conversely, when Saudi real estate is sold to a foreign entity, RETT remains 5% and the seller is responsible for ensuring withholding obligations under any applicable Double Tax Treaty are correctly applied to the gain (separate from RETT).

```
+-------------------------------------------------------------+
|        SalisAuto Real Estate Transaction Compliance         |
+-------------------------------------------------------------+
|                                                             |
|   [Deal Initiation]                                         |
|        |                                                    |
|        v                                                    |
|   [Exemption Screen] -- Yes -> [Document Exemption]         |
|        |                              |                     |
|        | No                           v                     |
|        v                       [Notify ZATCA 30d prior]     |
|   [Calculate Consideration]                                 |
|        |                                                    |
|        v                                                    |
|   [ZATCA Portal: RETT Declaration]                          |
|        |                                                    |
|        v                                                    |
|   [Pay 5% RETT] ---> [ZATCA Clearance Certificate]          |
|                                |                            |
|                                v                            |
|                       [Najiz Deed Registration]             |
|                                |                            |
|                                v                            |
|                       [SLIS-GMS Asset Register Update]      |
|                                                             |
+-------------------------------------------------------------+
```

## 4. Customer-Side Implications: Property-Secured Vehicle Financing

### 4.1 The Property-Backed Auto Loan Product

Several Saudi banks offer auto financing products where the borrower pledges residential real estate as collateral to secure a higher loan-to-value or longer tenor than a standard auto loan would permit. The mortgage registration itself does not trigger RETT because mortgaging is not a disposal — RETT is reserved for transfers of ownership. However, if the borrower defaults and the lender exercises its security to take title to the property, that enforcement transfer is a disposal subject to RETT at 5% of the fair market value as of the enforcement date.

### 4.2 SLIS-GMS Disclosure Obligations

When a SalisAuto-implemented dealership originates a vehicle financing application linked to a property pledge, the SLIS-GMS Financing module must disclose to the customer in the credit application that any future enforcement of the property security will trigger RETT and that this cost is allocable per the security agreement. The standard disclosure language is approved by the Saudi Central Bank (SAMA) under its Consumer Protection Principles and is rendered in both Arabic and English in the financing summary screen.

### 4.3 Refinancing Treatment

When a customer refinances a property-secured auto loan with a different bank, the substitution of lender on the mortgage register is not a disposal and does not trigger RETT. The SLIS-GMS Loan Servicing module marks the refinancing as a "Security Substitution" event with no tax flag. However, if the refinancing involves a top-up where the customer takes equity out of the property to fund the new vehicle, the equity extraction itself is non-taxable but the lender may require updated valuation evidence.

## 5. SLIS-GMS Module Configuration

### 5.1 Property Asset Register

The `assets.real_estate` table is the master register for all property held by the dealership group. Key columns include `najiz_deed_reference`, `acquisition_date`, `acquisition_consideration`, `rett_paid_amount`, `rett_exemption_code` (nullable), `current_book_value`, and `disposal_date` (nullable). A check constraint requires that exactly one of `rett_paid_amount` and `rett_exemption_code` is non-null for every record.

### 5.2 Workflow Engine Integration

The Property Acquisition workflow is wired into the SLIS-GMS BPMN engine with mandatory steps: legal due diligence, exemption screening, ZATCA RETT declaration, ZATCA payment, ZATCA clearance certificate upload, Najiz deed registration, and asset register update. The workflow cannot advance past the ZATCA payment step without an uploaded payment receipt referencing the RETT declaration ID, enforced by a system validation rule.

### 5.3 Reporting and Disclosure

The SLIS-GMS Compliance Dashboard surfaces three RETT KPIs: total RETT paid in the rolling 12 months, count of exempt transactions with active clawback monitoring, and days remaining until the longest-tail clawback window closes. The Annual Financial Statements module produces the related-party transaction disclosure required by IAS 24, with explicit identification of any group reorganization transfers that relied on Article 3(f).

## 6. Practical Use Cases

### Use Case 1: New Service Centre Plot Acquisition in Riyadh

A SalisAuto-implemented dealership group acquires a 12,000 square metre service centre plot in the Northern Industrial Area of Riyadh for SAR 48 million. The seller is a private real estate developer with no group affiliation, so no exemption applies. The SLIS-GMS Property Acquisition workflow auto-calculates RETT at SAR 2.4 million, prepares the ZATCA declaration, and routes for CFO approval. Payment is executed, the ZATCA clearance certificate is uploaded, and the Najiz deed registration completes within 5 business days. The full RETT amount is capitalized to the asset's cost basis for depreciation purposes.

### Use Case 2: Group Reorganization Pre-IPO

In preparation for an IPO on Tadawul, a SalisAuto-implemented dealership group consolidates three operational entities under a single holding company. The transfer includes four pieces of real estate (two showrooms and two service centres) with aggregate fair market value of SAR 220 million. The SLIS-GMS Restructuring workflow validates that 100% common ownership has subsisted for over two years across all entities, prepares the Article 3(f) exemption notification to ZATCA, and submits 35 days ahead of the transfer date. ZATCA acknowledges the exemption claim. The Corporate Records module is configured with a five-year clawback watchdog that will alert if any ownership change is recorded before the clawback period expires.

### Use Case 3: Sale-Leaseback to a Real Estate Fund

A dealership group sells its Jeddah flagship showroom to an Islamic real estate fund for SAR 150 million and immediately leases it back on a 15-year term at SAR 12 million per year. The sale leg triggers RETT at SAR 7.5 million. The lease leg generates VAT at 15% on the rent (SAR 1.8 million annually). The SLIS-GMS Treasury module models the transaction net of all tax friction, producing an after-tax cash uplift figure for the Board's investment committee. The asset is derecognized from the Property Register and a right-of-use asset is established under IFRS 16.

## 7. Compliance Workflow and Documentation

The end-to-end compliance workflow comprises pre-transaction screening, declaration filing, payment, clearance, deed registration, and post-transaction archival. The pre-transaction screening tests for any exemption claim and triggers the appropriate notification path. The declaration filing populates ZATCA's RETT form with parties, property details, consideration, and supporting documents (Najiz title certificate, purchase contract, valuation report if required). Payment is executed via SADAD with a unique reference linked back to the declaration. Clearance issues automatically once payment is reconciled.

Documentation retention is governed by Article 27 of the Implementing Regulations, requiring all RETT records to be preserved for ten years following the transaction. The SLIS-GMS Document Vault enforces this retention policy with cryptographic time-stamping per the Saudi Electronic Transactions Law (Royal Decree M/8 of 1428H), ensuring evidentiary admissibility in any future audit or dispute.

---

### Related Topics

- VAT Compliance and the 15% Rate Increase (Theme 1, Document 03)
- Najiz Court and Notary Integration (Theme 1, Document 09)
- Foreign Ownership and Ministry of Investment Licensing (Theme 1, Document 06)
- Property Module Asset Register (Theme 5, Document 06)

### Sources

- Royal Order A/84 dated 14/02/1442H — RETT Establishment
- Cabinet Decision 84/1442H — RETT Authorization
- Ministerial Decision 712 dated 15/02/1442H — Implementing Regulations
- ZATCA Circular 7/2023 — Off-Plan and BOOT Treatment
- Royal Decree A/638 — VAT Rate Increase to 15%
- Royal Decree M/8 of 1428H — Electronic Transactions Law
- Article 27, RETT Implementing Regulations — Record Retention
- Article 3(f), Implementing Regulations — Group Reorganization Relief

### Audiences

- SalisAuto Group Treasury and CFO
- Dealership Property Acquisition Teams
- SLIS-GMS Implementation Consultants (Property Module)
- External Tax Counsel and Taqeem-Licensed Valuers
- IPO Preparation Working Group
