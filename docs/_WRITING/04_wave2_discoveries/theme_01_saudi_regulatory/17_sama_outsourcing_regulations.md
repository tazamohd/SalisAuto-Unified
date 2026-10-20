# SAMA Outsourcing Regulations for SalisAuto / SLIS-GMS

## Executive Summary

The Saudi Central Bank (SAMA) Rules on Outsourcing, issued under SAMA Circular 381000064902 dated 25/05/1438H and updated through the 2023 Consolidated Outsourcing Framework, regulate any arrangement under which a SAMA-licensed financial institution depends on a third party for a material function. SalisAuto's strategic adjacency to the financial services sector — through BNPL integrations with Tamara and Tabby, embedded financing partnerships with bank-owned auto finance subsidiaries, and the prospective issuance of SLIS-GMS dealer-floorplan financing modules — places the platform squarely within the SAMA outsourcing perimeter when its customers are SAMA-licensed. This document specifies the licensee notification obligations, the sub-outsourcing chain disclosure requirements, the material outsourcing thresholds, the cloud-specific overlay, and the SLIS-GMS contractual configuration needed to support customer compliance with SAMA outsourcing rules.

## Table of Contents

- [1. Regulatory Foundation and the SAMA Outsourcing Perimeter](#1-regulatory-foundation-and-the-sama-outsourcing-perimeter)
- [2. Materiality Determination and Notification Triggers](#2-materiality-determination-and-notification-triggers)
- [3. Sub-Outsourcing Chains and Cascade Disclosure](#3-sub-outsourcing-chains-and-cascade-disclosure)
- [4. Contractual Requirements and SAMA Audit Rights](#4-contractual-requirements-and-sama-audit-rights)
- [5. SLIS-GMS and the BNPL/Embedded Finance Adjacency](#5-slis-gms-and-the-bnplembedded-finance-adjacency)
- [6. Practical Use Cases](#6-practical-use-cases)
- [7. Exit Management and Business Continuity](#7-exit-management-and-business-continuity)

## 1. Regulatory Foundation and the SAMA Outsourcing Perimeter

### 1.1 Statutory Authority

SAMA derives its outsourcing authority from the Banking Control Law (Royal Decree M/5 dated 22/02/1386H), the Finance Companies Control Law (Royal Decree M/51 dated 13/08/1433H), and the Insurance Companies Control Law (Royal Decree M/32 dated 02/06/1424H). The Outsourcing Rules apply to all entities licensed under these laws — commercial banks, finance companies (including auto finance, real estate finance, consumer finance, and SME finance), insurance companies, payment service providers regulated under the Payment Services Law (Royal Decree M/24 dated 25/04/1441H), and the emerging open banking participants regulated under SAMA's 2022 Open Banking Framework.

### 1.2 Scope Definition

Outsourcing is defined as any arrangement under which a SAMA-licensed entity engages a third party to perform a function that the licensee could otherwise perform itself or that forms part of its regulated activity. The definition is intentionally broad. It captures cloud hosting, software-as-a-service applications, payment processing, customer-facing communications, credit scoring services, fraud monitoring, and document storage — any of which can be operationally critical to the regulated entity's continued conduct of its licensed business.

### 1.3 The 2023 Consolidated Framework

SAMA's 2023 Consolidated Outsourcing Framework replaced and supplemented the 2017 base circular with three principal additions: explicit treatment of cloud outsourcing parallel to the NCA Cloud Cybersecurity Controls, expanded sub-outsourcing disclosure requirements covering the full vendor chain to the fourth tier, and a materiality matrix providing quantitative and qualitative thresholds for the material outsourcing classification. The 2023 framework also formalized the SAMA Outsourcing Register, an internal SAMA database to which licensees must submit standardized notifications and from which SAMA derives its sectoral exposure analysis.

### 1.4 The SalisAuto Position

SalisAuto is not itself SAMA-licensed. Its position in the outsourcing perimeter is as a service provider to SAMA-licensed customers and partners. The applicable obligations flow from the licensee's regulatory duty to manage its outsourcing relationships with SAMA-compliant contractual and operational controls. SalisAuto's commercial readiness for SAMA-licensed customers depends on its ability to provide the contractual hooks, audit access, exit cooperation, and disclosure transparency that the licensee requires to satisfy its own SAMA obligations.

## 2. Materiality Determination and Notification Triggers

### 2.1 The Material Outsourcing Test

The 2023 Framework defines material outsourcing through a combined quantitative and qualitative test. Quantitative thresholds include: outsourced function processes more than 5% of the licensee's customer base, processes transactions exceeding SAR 50 million annually, or affects more than 10% of the licensee's operational expenditure. Qualitative factors include: the function is customer-facing, the function affects regulatory reporting, the function involves access to material confidential customer data, or the function is non-substitutable in the short term.

| Materiality Factor | Threshold | SLIS-GMS Relevance |
|---|---|---|
| Customer base coverage | >5% of licensee customers | High — SLIS-GMS would cover auto finance customers via dealer integration |
| Transaction volume | >SAR 50M annually | High — auto finance origination volumes routinely exceed |
| Operational expenditure | >10% of licensee opex | Medium — depends on licensee scale |
| Customer-facing flag | Any customer interaction | High — SLIS-GMS handles customer engagement |
| Regulatory reporting flag | Any reporting input | Medium — depends on integration depth |
| Confidential data flag | Material customer data | High — vehicle, financial, identity data |
| Substitutability | Short-term replaceable | Low — auto finance ERP integration is sticky |

### 2.2 Notification Obligations

Material outsourcing arrangements require pre-execution notification to SAMA. The notification is filed through the SAMA RegNet portal at least 60 days before the outsourcing commences. The notification package includes the service description, the third party's identity and corporate background, the risk assessment performed by the licensee, the proposed contractual terms (with specific attention to SAMA-mandated clauses), the data residency arrangements, the exit management plan, and the materiality determination supporting documentation. SAMA does not "approve" the outsourcing in a binding sense but may direct that the arrangement be modified or terminated if it presents unacceptable risk.

### 2.3 Non-Material Notification

Non-material outsourcing does not require pre-execution notification but must be entered on the licensee's internal outsourcing register and reported to SAMA in the quarterly returns. The internal register must include the same elements as the material notification but in a lighter-touch format. SAMA reviews aggregate non-material exposures during supervisory examinations and may direct re-classification of an arrangement as material upon review.

### 2.4 SalisAuto's Notification Support

SLIS-GMS provides a Customer Compliance Pack to SAMA-licensed customers covering the standardized inputs to a material outsourcing notification. The pack includes the platform service description in SAMA-prescribed format, the SLIS-GMS corporate background and ownership disclosure, the relevant ISO 27001 / SOC 2 attestations, the Saudi data residency confirmation, the sub-outsourcing disclosure list, and the exit management procedure. The pack is updated on a rolling 6-month cycle and version-controlled for audit traceability.

## 3. Sub-Outsourcing Chains and Cascade Disclosure

### 3.1 The Sub-Outsourcing Disclosure Principle

The 2023 Framework's most operationally consequential addition is the expanded sub-outsourcing disclosure requirement. A licensee that outsources to a primary vendor must obtain and disclose to SAMA the full sub-outsourcing chain to four tiers. The principle is that risk does not stop at the contractual counterparty; it cascades through the supply chain to the ultimate service performer. A licensee using a SaaS provider that runs on AWS that uses an undisclosed sub-processor for log analytics has a four-tier chain that must be transparent.

### 3.2 The Cascade Mechanism

The cascade mechanism is operationalized through contractual flow-down. The primary contract between licensee and primary vendor must require the primary vendor to disclose its sub-outsourcing arrangements and to require equivalent disclosure from its own sub-contractors. The contractual obligation flows down the chain by reference. The licensee receives consolidated disclosure through its primary vendor, who is responsible for collating the underlying disclosures.

### 3.3 SLIS-GMS Sub-Outsourcing Inventory

SLIS-GMS as a primary vendor in a SAMA outsourcing chain must maintain a detailed sub-outsourcing inventory covering: cloud infrastructure (AWS Saudi Region, Microsoft Azure UAE Region for limited disaster recovery), telecommunications channels (Twilio, WhatsApp Business via Meta's Saudi partner, voice carriers), authentication and identity services (Nafath, Absher, Yakeen), payment integrations (HyperPay, PayTabs, the Saudi Payments network), document management (the SLIS document repository on AWS S3), analytics (the internal analytics stack, no external analytics vendor), and customer support tools (the customer support platform, hosted in Saudi). The inventory is published to SAMA-licensed customers under NDA as part of the Customer Compliance Pack.

### 3.4 Material Change Notification

Changes to the sub-outsourcing chain that affect materiality classification trigger notification obligations. Adding a sub-processor that handles material customer data, changing the geographic location of data processing, or replacing a critical sub-vendor with another are all material changes. SLIS-GMS commits in its standard SAMA customer terms to provide 60 days advance notice of material sub-outsourcing changes, enabling the customer to perform its own SAMA notification.

```
+--------------------------------------------------------------+
|          SAMA Sub-Outsourcing Cascade (4-Tier View)          |
+--------------------------------------------------------------+
|                                                              |
|   [SAMA Licensee — Auto Finance Co.]                         |
|              |                                               |
|              | Primary Outsourcing                           |
|              v                                               |
|   [Tier 1: SalisAuto SLIS-GMS]                               |
|              |                                               |
|              +--> [Tier 2: AWS Saudi Region]                 |
|              |        |                                      |
|              |        +--> [Tier 3: AWS Sub-processors]      |
|              |                |                              |
|              |                +--> [Tier 4: Hardware OEMs]   |
|              |                                               |
|              +--> [Tier 2: Twilio (SMS)]                     |
|              |        |                                      |
|              |        +--> [Tier 3: STC/Mobily/Zain]         |
|              |                                               |
|              +--> [Tier 2: Yakeen (KYC)]                     |
|                       |                                      |
|                       +--> [Tier 3: SaudiNIC]                |
|                                                              |
|   Each tier requires disclosure to the SAMA Licensee         |
|   under flow-down contractual obligations.                   |
|                                                              |
+--------------------------------------------------------------+
```

## 4. Contractual Requirements and SAMA Audit Rights

### 4.1 Mandatory Contractual Clauses

The 2023 Framework prescribes a minimum set of clauses that every material outsourcing contract must contain. These clauses are non-waivable from the SAMA licensee's perspective and a service provider that refuses to accept them is operationally unable to serve SAMA-licensed customers. The mandatory clauses cover: SAMA's right to audit the service provider, SAMA's right to receive information about the service relationship on demand, the service provider's confidentiality obligation, the service provider's data residency commitment, the licensee's right to terminate without cause subject to defined notice, the exit cooperation commitment, the sub-outsourcing flow-down, and the indemnity for breach of regulatory obligations.

### 4.2 SAMA Direct Audit Right

The SAMA direct audit right is the most operationally significant mandatory clause. SAMA may, with notice, conduct an audit of the service provider's compliance with the contractual obligations and the underlying regulatory standards. The audit may cover technical security, operational resilience, data handling, sub-outsourcing management, and incident response. The service provider must cooperate without imposing access conditions inconsistent with SAMA's regulatory function. SAMA audits are infrequent but consequential.

### 4.3 The SalisAuto Master Services Agreement Template

SalisAuto's Master Services Agreement for SAMA-licensed customers incorporates the mandatory clauses by reference to a SAMA Compliance Addendum. The Addendum is updated as SAMA's framework evolves and is pre-approved by SAMA-experienced legal counsel. Negotiation cycles for SAMA customers are materially accelerated because the contractual disputes are confined to commercial terms; the regulatory clauses are non-negotiable on both sides.

### 4.4 Right to Information and Inspection

The right to information and inspection extends beyond formal audit and includes ongoing transparency obligations. SLIS-GMS provides SAMA-licensed customers with: quarterly service performance reports, monthly availability and incident summaries, immediate incident notification, annual security posture attestations, and on-demand documentation extracts to support the customer's own SAMA reporting. The information flow is bidirectional in the sense that the customer's SAMA reporting requirements inform the service provider's reporting cadence.

## 5. SLIS-GMS and the BNPL/Embedded Finance Adjacency

### 5.1 Tamara and Tabby Integration Architecture

Tamara and Tabby are SAMA-licensed Buy Now Pay Later providers under the Consumer Finance Companies regulation. Integration of these BNPL options into the SLIS-GMS checkout flow for parts, accessories, and service work creates a SAMA-relevant outsourcing relationship from each BNPL provider's perspective. SalisAuto becomes a sub-processor in the BNPL provider's data flow when transaction context, customer identity, and product details are passed to support the credit decision. Each BNPL provider conducts its own SAMA notification covering the SLIS-GMS dependency.

### 5.2 Embedded Auto Finance Integration

Auto finance partnerships with bank-owned subsidiaries (Riyad Bank's auto finance arm, Saudi British Bank's vehicle finance line, the Aljazira Capital auto finance product, and others) involve deeper integration than BNPL because the finance application originates within the dealership workflow and the full credit decision is made over data passing through SLIS-GMS. The auto finance subsidiary's SAMA notification treats SLIS-GMS as a material outsourcing dependency. The SLIS-GMS contractual configuration must therefore include the SAMA mandatory clauses by default for auto finance integration customers.

### 5.3 The Prospective SLIS-GMS Floorplan Module

SalisAuto's roadmap includes a SLIS-GMS Floorplan Financing module enabling dealership inventory financing facilitated through partnerships with finance companies. If implemented as an arrangement structure (SalisAuto facilitates between dealership and finance company), the regulated entity remains the finance company and SLIS-GMS remains an outsourced service provider. If implemented as a balance-sheet structure (SalisAuto extends credit directly), SalisAuto becomes a SAMA-licensable entity in its own right and the entire SAMA regulatory framework applies directly. The strategic decision between these structures is consequential and the current roadmap assumes the arrangement structure.

### 5.4 PSP Embedded Payment Flows

Embedded payment flows via HyperPay and PayTabs (both PSP-licensed under SAMA) treat SLIS-GMS as an outsourcing dependency from the PSP perspective. The PSP's own SAMA notification covers the SLIS-GMS dependency. SLIS-GMS contractual posture with the PSP includes the mandatory clauses extended to support PSP-specific regulatory obligations including PCI DSS adjacency, payment data minimization, and the SAMA Payment Services dispute resolution participation.

## 6. Practical Use Cases

### Use Case 1: New Auto Finance Bank Customer Onboarding

A Tier 1 Saudi bank's auto finance subsidiary signs to deploy SLIS-GMS across its network of partner dealerships. The bank's compliance function performs an outsourcing risk assessment, determines the engagement is material on multiple thresholds (transaction volume, customer-facing, confidential data), and prepares the SAMA notification. SLIS-GMS provides the Customer Compliance Pack covering the platform description, sub-outsourcing inventory, security attestations, and the SAMA Compliance Addendum to the Master Services Agreement. The notification is filed 75 days before go-live. SAMA acknowledges receipt with no objections. The implementation proceeds on schedule.

### Use Case 2: Sub-Processor Substitution Notification

SalisAuto decides to migrate a portion of disaster recovery infrastructure from one cloud sub-processor to a different sub-processor offering better Saudi-region edge presence. The migration constitutes a material sub-outsourcing change because it affects the geographic processing of customer data. SalisAuto issues 60-day advance notification to all SAMA-licensed customers via the Customer Compliance Portal. Two customers request additional due diligence including a technical briefing and updated security attestations. The briefings are conducted, the materials are provided, and the customers file their own SAMA sub-outsourcing change notifications. The migration completes on schedule with no customer raising objection.

### Use Case 3: SAMA Direct Audit of SalisAuto

SAMA exercises its direct audit right against SalisAuto in connection with a routine supervisory review of a major customer. The audit covers Saudi data residency confirmation, sub-processor management, incident response capability, and exit cooperation procedures. SAMA's lead audit officer and two technical specialists conduct on-site review at SalisAuto's Riyadh facility over three days, interviewing the CISO, the Cloud Operations lead, the Legal and Compliance head, and the Customer Success team. The audit closes with two minor recommendations regarding documentation completeness; no material findings are issued. The audit report is shared with the triggering customer in summary form.

## 7. Exit Management and Business Continuity

### 7.1 The Exit Cooperation Commitment

The exit cooperation commitment requires the service provider to support a structured transition of the outsourced function back to the licensee or to a successor provider on termination. The commitment binds beyond commercial termination — even where the contract ends through SalisAuto's election or insolvency, the exit cooperation obligation continues for a defined transition period. The transition includes data extraction in standard formats, knowledge transfer to successor personnel, parallel operation during cutover, and post-cutover support.

### 7.2 The Exit Plan Document

Each SAMA-licensed customer has an Exit Plan document maintained by the customer with SLIS-GMS input. The Exit Plan covers the trigger scenarios that would initiate exit, the successor options available, the data extraction procedure, the timeline for transition, the cost framework for exit support, and the residual obligations surviving exit. SAMA reviews Exit Plans during supervisory examinations as evidence of the licensee's resilience to vendor disruption.

### 7.3 Business Continuity Coordination

Business continuity coordination is required between the service provider's BCP and the licensee's BCP. SLIS-GMS publishes its BCP summary to SAMA-licensed customers covering: recovery time objectives (RTO 4 hours for Tier 1 services), recovery point objectives (RPO 15 minutes for transactional data), failover infrastructure (active-passive across two Saudi availability zones), and pandemic-and-physical-disruption contingencies. The customer's BCP incorporates the SLIS-GMS commitments and identifies the residual risk for which the licensee is independently responsible.

### 7.4 Sanctions for Inadequate Exit Provisioning

SAMA sanctions for inadequate exit provisioning have escalated in the 2023-2024 enforcement period. Licensees identified as having vendor concentrations without adequate exit plans have been issued formal supervisory letters with capital surcharge implications. The downstream effect is that licensees increasingly require contractually robust exit commitments from their service providers and increasingly penalize providers that resist these commitments through commercial pressure or formal procurement deselection.

---

### Related Topics

- SAMA Cybersecurity Framework (Theme 1, Document 03)
- NCA Cloud Cybersecurity Controls (Theme 1, Document 01)
- BNPL Integration with Tamara and Tabby (Theme 5, Document 04)
- Embedded Auto Finance Architecture (Theme 5, Document 05)
- SAMA Open Banking Framework (Theme 5, Document 06)
- Yakeen Identity Verification (Theme 1, Document 18)

### Sources

- Royal Decree M/5 dated 22/02/1386H — Banking Control Law
- Royal Decree M/51 dated 13/08/1433H — Finance Companies Control Law
- Royal Decree M/32 dated 02/06/1424H — Insurance Companies Control Law
- Royal Decree M/24 dated 25/04/1441H — Payment Services Law
- SAMA Circular 381000064902 dated 25/05/1438H — Rules on Outsourcing (2017 Base)
- SAMA Consolidated Outsourcing Framework 2023
- SAMA Cloud Computing Regulatory Framework 2020
- SAMA Open Banking Framework 2022
- SAMA Cybersecurity Framework 2017 (Updated 2022)

### Audiences

- SalisAuto Executive Committee
- SalisAuto Legal and Compliance Department
- SLIS-GMS Customer Success — Financial Sector
- SAMA-Licensed Customer Compliance Functions
- Master Services Agreement Negotiators
- SAMA Examination Coordination Personnel
