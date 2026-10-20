# SASO Quality Mark for SalisAuto / SLIS-GMS

## Executive Summary

The Saudi Standards, Metrology and Quality Organization (SASO) administers the Kingdom's product standards regime and operates the Saudi Quality Mark as the formal certification confirming that products meet applicable Saudi standards. For SalisAuto tenants, SASO touch-points are pervasive but indirect: the parts they resell carry SASO conformity requirements; the lubricants, tyres, batteries, and consumables on their counters bear SASO marks; the service tools and workshop equipment they procure have SASO certification implications; and certain service offerings (notably the periodic technical inspection on which Saudi vehicle registration depends) operate within a SASO-defined standards framework. The Quality Mark itself is the visible end-state of a structured certification programme involving factory assessment, product testing, surveillance, and the right to bear the mark. This document specifies the SASO regulatory regime as it touches the automotive aftermarket, the obligations on parts resellers, the SLIS-GMS module supporting certification-aware procurement and retail, and the practical workflows for tenants whose product lines fall under mandatory SASO scope.

## Table of Contents

- [1. SASO Mandate and the Standards Regime](#1-saso-mandate-and-the-standards-regime)
- [2. The Quality Mark Certification Programme](#2-the-quality-mark-certification-programme)
- [3. SABER and the Conformity Assessment Platform](#3-saber-and-the-conformity-assessment-platform)
- [4. Automotive Parts and the Mandatory Standards](#4-automotive-parts-and-the-mandatory-standards)
- [5. SLIS-GMS Certification-Aware Procurement and Retail](#5-slis-gms-certification-aware-procurement-and-retail)
- [6. Practical Use Cases](#6-practical-use-cases)
- [7. Surveillance, Enforcement, and Cross-Border Interactions](#7-surveillance-enforcement-and-cross-border-interactions)

## 1. SASO Mandate and the Standards Regime

### 1.1 The Authority

SASO derives its authority from the Royal Decree establishing the organisation and the supporting standardisation regulations. Its mandate covers standards development, conformity assessment, metrology (national measurement infrastructure), and the operation of national accreditation and certification systems. SASO works in coordination with international standards bodies (ISO, IEC) and with Gulf Standardisation Organisation (GSO), with many Saudi standards harmonised to GCC-level standards.

### 1.2 The Standards Hierarchy

Saudi standards fall into several layers: mandatory technical regulations (compulsory for the named product categories), voluntary standards (a baseline for industry good practice with adoption discretion), and reference standards (typically international standards adopted with a Saudi-specific preamble). For the automotive aftermarket, the mandatory layer includes critical safety items — tyres, brake friction materials, lighting, child restraint systems — while the voluntary layer includes general parts categories where the manufacturer's adherence to the standard is a quality signal but not an entry requirement.

### 1.3 The Product-Category Scope

The mandatory scope is documented in the SASO regulated-products list. The list evolves over time as new categories are brought into mandatory scope and as the conformity-assessment regime is refined. The SLIS-GMS parts catalogue maintains a per-category indicator of mandatory-scope status, surfacing the certification requirement to procurement and to retail.

### 1.4 The Quality Posture

The Quality Mark programme is one of SASO's quality-elevation levers — a voluntary certification offering manufacturers and traders a credibility advantage in the market. The Mark is recognised by procurement organisations, by consumer-facing marketing, and by government tenders that may give preference to certified suppliers. For SalisAuto tenants, the Mark on parts and consumables is a useful differentiator and a risk-reduction signal.

## 2. The Quality Mark Certification Programme

### 2.1 The Programme Structure

The Quality Mark programme is structured around three pillars: factory assessment (the manufacturer's quality system is examined and certified), product testing (samples are tested against the applicable standard at accredited laboratories), and surveillance (the certification is maintained through periodic audit and re-testing). Each pillar generates evidence that is held in the SASO certification system and is verifiable through the SASO portal.

### 2.2 The Application and Award

An applicant manufacturer (or, in some cases, an importer or trader) submits the certification application with the proposed product scope, the supporting documentation, and the application fee. SASO commissions the factory assessment and the product testing; on positive findings, the certification is awarded with a defined scope and validity period. The manufacturer is entitled to apply the Quality Mark to the in-scope products, subject to the surveillance requirements.

### 2.3 The Surveillance Cycle

The surveillance cycle includes annual or biennial factory re-audits, periodic product re-testing, and complaint-triggered investigation. Surveillance failures may result in scope reduction, suspension, or withdrawal of the Mark. The SLIS-GMS supplier evaluation module captures the certification scope and surveillance status of each supplier with a Quality Mark, surfacing changes to procurement before they become commercial issues.

### 2.4 The Mark Application and Verification

The Mark itself is a registered visual identifier applied to product packaging or to the product directly. Each Mark application includes the certificate reference allowing verification through the SASO portal. The SLIS-GMS receiving module captures the Mark reference at goods receipt for in-scope products and supports the periodic verification sweep against the SASO portal.

## 3. SABER and the Conformity Assessment Platform

### 3.1 The SABER Platform

SABER (Saudi Product Safety Programme) is the conformity-assessment platform for imported products entering the Kingdom. Importers register their products in SABER, obtain the Certificate of Conformity (CoC) and the Shipment Certificate of Conformity (SCoC) per shipment, and present the certificates at customs. SABER replaced an earlier paper-based regime and is the operational layer through which most SASO regulatory interaction occurs for the aftermarket.

### 3.2 The CoC and SCoC

The CoC validates that the product type meets the applicable standards and is registered for Kingdom entry. The SCoC validates that the specific shipment matches the CoC and includes the appropriate quantity, source, and documentation. The two certificates together gate customs release for in-scope products.

### 3.3 The IECEE and CB Scheme Interactions

For electrical and electronic products, SASO leverages the IECEE CB Scheme and similar international conformity-assessment frameworks. A CB Test Certificate from a recognised testing laboratory typically streamlines the SABER assessment. For automotive electrical parts (alternators, starters, electronic control modules) the interactions can be substantial; the SLIS-GMS supplier register captures the underlying certification context.

### 3.4 The Integration Posture

The SLIS-GMS procurement workflow integrates with SABER through the certificate reference capture at PO creation and at goods receipt. The certificate reference becomes part of the audit trail for the procured stock, supporting downstream queries from customers, regulators, or internal audit.

```
+--------------------------------------------------------------+
|              SASO / SABER Conformity Flow                    |
+--------------------------------------------------------------+
|                                                              |
|  Foreign manufacturer / global brand                         |
|         |                                                    |
|         v                                                    |
|  Type approval and product testing                           |
|         |                                                    |
|         v                                                    |
|  Certificate of Conformity (CoC) issued in SABER             |
|         |                                                    |
|         v                                                    |
|  Per-shipment: Shipment CoC (SCoC) issued in SABER           |
|         |                                                    |
|         v                                                    |
|  Customs presentation -> Kingdom entry                       |
|         |                                                    |
|         v                                                    |
|  Importer / distributor receives stock                       |
|         |                                                    |
|         v                                                    |
|  SLIS-GMS receiving: certificate references captured         |
|         |                                                    |
|         v                                                    |
|  Tenant procurement -> shelf -> retail / workshop fit        |
|                                                              |
+--------------------------------------------------------------+
```

## 4. Automotive Parts and the Mandatory Standards

### 4.1 Tyres

Passenger and commercial tyres are within mandatory SASO scope with prescribed standards covering dimensions, load-speed ratings, wet-grip performance, rolling resistance, and noise. The Saudi Tyre Energy Efficiency and Safety regulation extends the European model to the Kingdom. The SLIS-GMS tyre-fitment module captures the SASO compliance details at point of sale and surfaces the energy label to customers.

### 4.2 Brake Friction Materials

Brake pads and brake shoes are within mandatory SASO scope with performance and asbestos-free composition requirements. The SLIS-GMS parts catalogue flags the brake-friction category with the mandatory-scope indicator and rejects procurement of non-compliant alternatives.

### 4.3 Lighting and Reflectors

Vehicle external lighting (headlamps, signal lamps, position lamps, retro-reflectors) is within mandatory scope. Replacement bulbs and complete lamp assemblies require SASO conformity for retail. The SLIS-GMS lighting catalogue maintains the conformity-status indicator.

### 4.4 Lubricants and Fluids

Engine and transmission lubricants are within SASO mandatory scope with viscosity, performance-grade, and environmental-impact requirements. The SASO labelling regulation requires Arabic-language labelling with the prescribed information. The SLIS-GMS lubricant SKU master captures the conformity and the labelling status with the surveillance trail.

### 4.5 Batteries

Lead-acid and lithium-ion vehicle batteries are within mandatory scope with performance, safety, and end-of-life disposal requirements. The SLIS-GMS battery sales module captures the SASO-compliant label scan at point of sale and supports the end-of-life take-back administration linking to the Environment Authority's disposal regime.

### 4.6 Child Restraint Systems

Child seats fall within mandatory scope with safety standards aligned to UN/ECE R129 (i-Size) and earlier regulations. Where dealership service operations sell or fit child seats, the SLIS-GMS module enforces the conformity check at point of sale.

## 5. SLIS-GMS Certification-Aware Procurement and Retail

### 5.1 The Catalogue Indicator

The parts catalogue maintains, per SKU, the SASO scope indicator (mandatory / voluntary / out-of-scope), the underlying standard reference, and the certification status of the procured stock. The indicator drives downstream behaviour — procurement gating, sales information presentation, retail labelling enforcement.

### 5.2 The Supplier Evaluation Integration

Suppliers offering in-scope products are evaluated against their SABER certification status, their Quality Mark certifications (where claimed), their surveillance history, and their compliance posture. The supplier evaluation feeds the procurement decision and the periodic supplier review.

### 5.3 The Goods Receipt Validation

At goods receipt for in-scope items, the receiving operator validates the SABER certificate reference, the Quality Mark presence (where applicable), the labelling compliance, and the documentation completeness. Non-compliant receipts are quarantined pending supplier remediation or return.

### 5.4 The Sales-Time Information

At point of sale for in-scope items, the customer-facing display includes the certification status and any energy-label or safety-class information. The transactional record retains the certification reference for the sold item, supporting downstream warranty and traceability questions.

## 6. Practical Use Cases

**Use Case 1 — Tyre Energy-Label Roll-Out.** A SalisAuto tyre-specialist tenant deploys the SASO tyre energy-label workflow in the showroom. The SLIS-GMS tyre catalogue is updated with the per-SKU energy classification (rolling-resistance grade, wet-grip grade, noise rating). The customer-facing display surfaces the energy label at quote and at invoice. The fitment slip records the energy-class data with the customer's vehicle. The annual SASO surveillance visit examines the documented compliance and finds no deficiencies.

**Use Case 2 — Brake Pad Non-Compliance Discovery.** A procurement attempt for a discounted-price brake pad shipment surfaces a SABER lookup result indicating expired CoC for the supplier's product type. The SLIS-GMS procurement workflow blocks the purchase order; the procurement officer is alerted; the supplier is contacted; the supplier is unable to produce a current CoC. The PO is cancelled; an alternative supplier with current certification is engaged. The compliance posture is preserved against a near-miss that would have produced non-compliant stock on the shelf.

**Use Case 3 — Battery End-of-Life Take-Back at a Multi-Branch Operation.** A multi-branch dealership group operates the SLIS-GMS battery sales module across nine branches. The module enforces the SASO-compliant labelling check at point of sale and registers the end-of-life take-back commitment for each sold battery. The take-back operation collects and disposes the spent batteries through an Environment Authority-licensed downstream contractor. The annual reconciliation across branches presents an audit-ready picture of sales, take-backs, and disposal evidence.

## 7. Surveillance, Enforcement, and Cross-Border Interactions

### 7.1 The Surveillance Inspections

SASO inspections of the retail and wholesale market are routine. Inspectors examine shelf stock for labelling compliance, CoC documentation, expiry information (where applicable), and the absence of prohibited products. Non-compliance findings result in product confiscation, administrative penalties, and corrective-action orders. The SLIS-GMS module supports the inspection encounter by producing the certification trail for the in-scope products on demand.

### 7.2 The Cross-Border Coordination

SASO coordinates with the Saudi Customs Authority at the border for SABER-driven entry control and with GSO for GCC-harmonised standards administration. Cross-border shipments transiting GCC member states benefit from the harmonisation; non-harmonised products may require additional certification at the Saudi border. The SLIS-GMS import-planning workflow incorporates the cross-border posture.

### 7.3 The Counterfeit-Detection Dimension

SASO's enforcement programme intersects with the broader anti-counterfeit regime led by the Authority of Intellectual Property and the Customs Authority. Counterfeit automotive parts (brake pads, electrical components, lubricants in falsified packaging) are a recognised problem; SASO certification verification is a useful counterfeit-detection signal. The SLIS-GMS supplier on-boarding workflow includes the counterfeit-risk assessment with the SASO context.

### 7.4 The Future Evolution

The SASO regime is in continuous evolution. The SABER platform receives regular feature additions; the regulated-products list expands; the surveillance methodology evolves toward risk-based prioritisation. SalisAuto tracks the trajectory through quarterly regulatory review and incorporates new requirements into the product backlog.

| Product Category | Mandatory Scope | Standard Reference | SLIS-GMS Module |
|---|---|---|---|
| Passenger tyres | Yes | SASO 2856 family | Tyre catalogue + energy label |
| Brake friction | Yes | SASO 1903 family | Parts catalogue with friction class |
| Vehicle lighting | Yes | SASO 1810 family | Lighting catalogue with conformity |
| Engine oils | Yes | SASO 2526 family | Lubricant SKU with grade |
| Lead-acid batteries | Yes | SASO 2710 family | Battery sales + take-back |
| Child restraints | Yes | UN R129-aligned | Retail point-of-sale gate |
| General body panels | No (voluntary) | Internal QC reference | Catalogue voluntary indicator |
| Workshop tools | Selective | Per-class standards | Asset register and tool calibration |

## Related Topics

- ZATCA customs interactions for imported parts
- Environment Authority end-of-life regime
- Authority of Intellectual Property anti-counterfeit programme
- Supplier evaluation and on-boarding
- Retail point-of-sale compliance
- Workshop tools calibration and certification

## Sources

- SASO charter and implementing regulations
- SABER platform documentation
- SASO regulated-products list
- GSO standards reference set
- SASO Quality Mark scheme rules
- SASO inspector guidance documents

## Audiences

- Procurement directors and category managers
- Tenant retail operations and shelf compliance officers
- SalisAuto product team responsible for parts catalogue
- Tenant compliance officers
- Tyre and lubricant specialists
- Internal audit
