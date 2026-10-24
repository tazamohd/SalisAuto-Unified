# SFDA Oversight of Garage Concessions for SalisAuto / SLIS-GMS

## Executive Summary

The Saudi Food and Drug Authority (SFDA) is the Kingdom's regulator covering food safety, pharmaceutical and medical-device oversight, cosmetics, pesticide products, and a broad set of consumer-protection responsibilities. For SalisAuto tenants whose premises operate customer-facing waiting areas with food and beverage concessions, vending machines, coffee bars, or co-located convenience retail, the SFDA touch is direct and operational. Dealerships have moved decisively toward hospitality-style customer experience — full-service coffee bars, sandwich and snack concessions, branded retail of consumable products, vending of basic refreshments — and each of these consumer-facing concessions falls within SFDA's food-safety jurisdiction. This document specifies the SFDA framework as it applies to dealership-adjacent food and beverage operations, the licensing and operational obligations, the SLIS-GMS concession-management module supporting tenants with co-located food operations, and the practical workflows for waiting-area concessions and vending administration.

## Table of Contents

- [1. SFDA Mandate and the Food-Safety Regime](#1-sfda-mandate-and-the-food-safety-regime)
- [2. Concession Categories at Dealership Premises](#2-concession-categories-at-dealership-premises)
- [3. Licensing and Establishment Requirements](#3-licensing-and-establishment-requirements)
- [4. Operational Hygiene and Food-Handler Competence](#4-operational-hygiene-and-food-handler-competence)
- [5. SLIS-GMS Concession Management Module](#5-slis-gms-concession-management-module)
- [6. Practical Use Cases](#6-practical-use-cases)
- [7. Inspections, Recalls, and the Broader SFDA Context](#7-inspections-recalls-and-the-broader-sfda-context)

## 1. SFDA Mandate and the Food-Safety Regime

### 1.1 The SFDA Authority

SFDA derives its authority from the Royal Decree establishing the Authority and the supporting food-safety, drug-safety, medical-device, and cosmetics regulations. Its mandate covers product registration, import control, manufacturing oversight, distribution control, retail-level food-safety enforcement, post-market surveillance, and consumer-complaint administration.

### 1.2 The Food-Safety Pillar

The food-safety pillar is the relevant context for dealership concessions. It covers food establishments (manufacturing, distribution, retail, hospitality), food products (registered formulations, imported items, fresh products), food handlers (the personnel preparing and serving food), and food premises (the physical infrastructure and its operational discipline). Each pillar contributes obligations that the dealership concession operator must satisfy.

### 1.3 The Coordination with Municipality

SFDA coordinates closely with Municipality (Amanah / Baladiya) which holds the establishment-licensing authority for retail food premises. The integration is structured so that the establishment licence is issued by Municipality with SFDA technical requirements embedded, and ongoing SFDA inspections are conducted with Municipality awareness. The dealership operator engages both authorities; the SLIS-GMS concession module tracks both interaction streams.

### 1.4 The Risk-Based Approach

SFDA operates a risk-based oversight approach with higher-risk operations (full-service food preparation with hot-holding, cold chain dependencies, raw-ingredient handling) under more intensive inspection cadence than lower-risk operations (pre-packaged retail, vending of sealed beverages). The dealership concession typically falls in the moderate-risk band; the SLIS-GMS module reflects the band-appropriate workflow intensity.

## 2. Concession Categories at Dealership Premises

### 2.1 Full-Service Coffee Bar

Many dealerships operate a full-service coffee bar staffed by a barista, offering espresso-based beverages, infusions, and a limited pastry selection. The category requires food-establishment licensing, food-handler certification of the barista staff, supplier validation for the coffee and pastry inputs, and the standard hygiene and pest-control discipline. The SLIS-GMS concession module models the coffee bar as a self-contained sub-establishment.

### 2.2 Sandwich and Snack Concession

Some premises host a sandwich or wrap concession either branded (a franchise of a recognised quick-service operator) or operated directly. The category includes higher-risk preparation activities (raw ingredient handling, cold-chain management, hot-holding) and accordingly requires the more intensive licensing and operational regime.

### 2.3 Vending Machines

Vending machines (beverage vending, packaged snack vending, hot-beverage vending) are common in dealership waiting areas and workshop reception zones. Vending operations fall under SFDA scope with specific provisions for the vending operator's establishment licence, the machine-stocking discipline, and the product-recall execution.

### 2.4 Pre-Packaged Retail Convenience

A retail rack offering pre-packaged confectionary, bottled water, energy drinks, or convenience consumables falls under SFDA scope but with lighter operational requirements than prepared-food operations. The SLIS-GMS module supports this category with the supplier validation and the periodic inventory review.

### 2.5 Co-Located Third-Party Operator

In larger flagship premises, a third-party hospitality operator may run the food and beverage operation under a concession agreement. The third-party operator carries its own SFDA establishment licence and operational obligations; the dealership's interest is contractual rather than directly regulatory, but the dealership remains responsible for the integrated premises operation.

## 3. Licensing and Establishment Requirements

### 3.1 The Establishment Licence

The establishment licence — issued by Municipality with SFDA technical conditions — is the operational precondition for the food concession. The licence is specific to the licensed scope (the prepared-product categories, the operating hours, the seating capacity where applicable). The SLIS-GMS module retains the licence reference with the validity and the scope conditions.

### 3.2 The Premises Conditions

The premises must satisfy prescribed conditions: separation between food and non-food zones, the cold-chain infrastructure with the prescribed temperature ranges, the hot-holding infrastructure, the hand-washing provision, the cleaning and sanitisation provisions, the pest control regime, the waste handling, the water-source verification, and the ventilation.

### 3.3 The Supplier Validation

The food supplier must be SFDA-validated: registered as a food establishment in its own right, providing products that are themselves SFDA-registered where applicable, and operating an audit-traceable supply chain. The SLIS-GMS module retains the supplier dossier with the validation evidence.

### 3.4 The Documentation Discipline

The operator must retain documentation supporting the licence, the supplier dossiers, the food-handler certifications, the periodic inspection results, the cleaning logs, the temperature monitoring logs, the pest-control records, and the incident records. The SLIS-GMS module's document store organises the documentation for both day-to-day operations and inspection encounters.

## 4. Operational Hygiene and Food-Handler Competence

### 4.1 The Food-Handler Certification

Every operator handling food must hold the prescribed food-handler certification. The certification is obtained through approved training providers, includes the health-status verification (typical screening for transmissible conditions), and is renewable on a defined cadence. The SLIS-GMS HR module captures food-handler certification as a competence record with the renewal alerts.

### 4.2 The Daily Hygiene Discipline

Daily operations follow the prescribed hygiene discipline: hand-washing at defined moments, glove use for direct-contact handling, illness-exclusion for unwell operators, uniform and hair-cover discipline, and the cleaning and sanitisation of food-contact surfaces. The SLIS-GMS operations workflow generates the daily compliance log with operator sign-off.

### 4.3 The Temperature Monitoring

Cold-chain and hot-holding temperatures are monitored continuously or at defined intervals depending on the operation. The monitoring data is retained as compliance evidence and is reviewed for trend deviation. The SLIS-GMS module integrates with thermometer infrastructure where available and supports manual reading capture where not.

### 4.4 The Cleaning and Sanitation

The cleaning and sanitation regime covers equipment cleaning, surface sanitation, deep-cleaning cycles, and pest-control coordination. The regime is documented with the cleaning agent specifications, the application methods, the validation evidence (where applicable, the swab-test results), and the responsibility matrix.

```
+--------------------------------------------------------------+
|          Concession Compliance Discipline Stack              |
+--------------------------------------------------------------+
|                                                              |
|  ESTABLISHMENT                                               |
|       Licence (Municipality + SFDA)                          |
|       Premises conditions                                    |
|       Supplier dossiers                                      |
|              |                                               |
|              v                                               |
|  PEOPLE                                                      |
|       Food-handler certification                             |
|       Health-status verification                             |
|       Refresher training                                     |
|              |                                               |
|              v                                               |
|  PRODUCTS                                                    |
|       SFDA-registered where applicable                       |
|       Cold-chain and shelf-life integrity                    |
|       Allergen disclosure                                    |
|              |                                               |
|              v                                               |
|  OPERATIONS                                                  |
|       Daily hygiene log                                      |
|       Temperature monitoring                                 |
|       Cleaning and sanitisation                              |
|       Pest control                                           |
|              |                                               |
|              v                                               |
|  INCIDENT AND RECALL                                         |
|       Customer-complaint workflow                            |
|       Recall execution                                       |
|       Inspector encounter                                    |
|                                                              |
+--------------------------------------------------------------+
```

## 5. SLIS-GMS Concession Management Module

### 5.1 The Module Scope

The concession management module integrates: the establishment register (one or more concessions per premises), the licence register, the supplier dossiers, the food-handler competence register, the daily operations log, the temperature monitoring record, the cleaning record, the pest-control record, the customer-complaint log, the incident register, and the inspector-encounter history.

### 5.2 The Daily Operations Generation

The daily operations workflow generates the pre-opening checklist (temperature verification, surface sanitation, supply verification, staff readiness), the in-shift compliance points, and the post-closing checklist (cleaning completion, temperature verification, waste handling). Each step is captured with operator identification and timestamp.

### 5.3 The Supplier and Recall Integration

The supplier register integrates with the SFDA recall notification system: when a supplier's product is the subject of a recall, the module immediately identifies the affected concession inventory, supports the rapid withdrawal, and produces the recall-execution evidence for the regulator.

### 5.4 The Inspection Encounter Workflow

The SFDA inspection workflow supports the encounter: the inspector identification capture, the inspection-scope recording, the on-demand evidence production, the finding capture with prescribed remediation, and the closure tracking. The complete encounter history is the basis for the operator's compliance posture review.

## 6. Practical Use Cases

**Use Case 1 — Coffee Bar Opening at a Flagship Showroom.** A new flagship showroom in Riyadh integrates a full-service coffee bar in the customer waiting area. The SLIS-GMS module supports the opening preparation: the supplier dossier on-boarding for the coffee, milk, and pastry suppliers; the barista food-handler certification capture; the equipment register with the espresso machine, the milk refrigeration, and the display cases; the daily operations checklist generation; and the inspector-readiness packet. The operation opens with full compliance and passes the SFDA opening-period inspection with no findings.

**Use Case 2 — Vending Machine Recall Execution.** A national beverage supplier issues a SFDA-coordinated recall on a specific lot of bottled drink due to packaging-integrity finding. The SLIS-GMS module identifies the dealership group's six vending machines that received the affected lot, generates the technician dispatch to remove the affected product, captures the removal with quantity reconciliation, and produces the recall-execution evidence packet. The complete execution closes within 18 hours of the recall notification; the regulator's confirmation is captured in the audit trail.

**Use Case 3 — Workshop Reception Snack Rack at a Multi-Branch Operation.** A multi-branch dealership group introduces a pre-packaged snack rack in each branch's workshop reception. The SLIS-GMS module supports the standardised on-boarding: the supplier dossier validation, the per-branch establishment-scope confirmation with Municipality, the inventory rotation regime with the shelf-life monitoring, and the periodic compliance review. The standardised approach reduces the per-branch on-boarding effort from 14 days to 4 days.

## 7. Inspections, Recalls, and the Broader SFDA Context

### 7.1 The Inspection Regime

SFDA inspections of food establishments are routine and risk-based. Inspector findings range from minor advisory observations through corrective-action orders to immediate-closure orders for severe deficiencies. Repeat findings or aggravated circumstances can result in administrative penalties and licence consequences. The SLIS-GMS encounter workflow supports the inspection through on-demand evidence production.

### 7.2 The Recall Administration

SFDA-coordinated recalls cover food, beverages, pharmaceuticals, medical devices, and cosmetics. The dealership-concession exposure is principally on the food and beverage side. The SLIS-GMS recall workflow integrates with the SFDA notification system and supports the rapid withdrawal execution across affected premises.

### 7.3 The Broader SFDA Context for the Dealership

Beyond the concession context, SFDA's broader scope touches the dealership in less direct ways: certain consumables sold through the parts counter (cabin filters with antimicrobial claims, surface-treatment products with cosmetic claims) may have SFDA registration implications; certain workplace first-aid stocking has SFDA product-registration aspects. The SLIS-GMS supplier register flags these adjacent scope items for periodic review.

### 7.4 The Customer Experience Investment

The integrated dealership customer experience increasingly leans on hospitality investments. SFDA compliance is the operational discipline that protects the customer-experience investment from food-safety incidents and the reputational consequences. The SLIS-GMS concession module is structured to make the compliance discipline frictionless rather than burdensome, supporting the experience-investment thesis.

| Compliance Element | Cadence | Owner | SLIS-GMS Support |
|---|---|---|---|
| Establishment licence renewal | Annual | Concession Manager | Licence register |
| Food-handler certification | Per cycle | HR | Competence register |
| Daily hygiene log | Daily | Operator | Operations workflow |
| Temperature monitoring | Continuous/Hourly | Operator | Monitoring record |
| Cleaning and sanitisation | Per cycle | Operator | Cleaning record |
| Pest control | Monthly | Facilities | Pest-control record |
| Supplier dossier review | Annual | Procurement | Supplier register |
| Recall execution | Per recall | Concession Manager | Recall workflow |
| Inspector encounter | Per visit | Concession Manager | Encounter workflow |

## Related Topics

- Municipality licensing coordination
- HR competence and certification tracking
- Customer experience design at dealership premises
- Supplier evaluation and on-boarding
- Incident reporting and investigation
- Recall execution and traceability

## Sources

- SFDA Establishment Law and implementing regulations
- SFDA food-safety operational guidance
- Municipality establishment-licensing framework
- Vision 2030 customer-experience investment commentary
- GCC-harmonised food-safety standards
- SFDA inspector guidance documents

## Audiences

- Tenant concession managers
- Customer experience and hospitality operations leads
- HR responsible for food-handler certification
- SalisAuto product team responsible for concession modules
- Tenant compliance officers
- Internal audit
