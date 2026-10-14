# Salis platform — target architecture

**Status:** NORMATIVE · **Owner:** Solution architect · **Scope:** TARGET — everything in this document is intended, not built, unless it links to evidence

This document is the master architecture of **Salis, the platform** — the multi-company, multi-participant automotive business network that SALIS AUTO is intended to grow into. Nothing below is a claim about the implementation. What exists today is described, in the present tense and with evidence, in [the master architecture](MASTER_ARCHITECTURE.md); the honest mapping between the two is in [§15](#15-where-the-current-repository-stands). A reader who plans against a component in this document without checking that mapping has been misled by the document, not by their own carelessness.

## 1. What Salis is

Salis is a multi-company and multi-participant digital automotive business platform that connects individuals, professionals and businesses through specialized business systems, shared enterprise systems, trusted digital identities, verified commercial relationships, and secure end-to-end transactions.

Salis is not only a garage-management system, a collection of separate business applications, a marketplace, an ERP, a CRM, or a B2B network. It combines all of these into one connected platform. The core vision:

> Operate your business inside Salis. Discover and serve customers through Salis. Connect with every relevant business partner through Salis. Complete the entire transaction digitally inside Salis.

The full strategic definition is in [§16](#16-final-strategic-definition). The ten rules every design decision is held to are in [§14](#14-core-architecture-rules).

## 2. Participants

Salis supports three principal participant groups.

| Group | Examples |
|---|---|
| **Individuals** | Vehicle owner, customer, driver, family member, consumer, buyer, person requesting service |
| **Professionals** | Mechanic, technician, diagnostic specialist, inspector, mobile mechanic, electrician, painter, body technician, service adviser |
| **Businesses** | Garage, service center, spare-parts retailer, wholesaler, distributor, fleet company, insurer or insurance-related participant, logistics provider, towing/recovery provider, rental company, dealership, inspection center |

Every pairing interacts through Salis as the trusted digital channel:

```
INDIVIDUAL   ↔ BUSINESS
PROFESSIONAL ↔ BUSINESS
BUSINESS     ↔ BUSINESS
INDIVIDUAL   ↔ PROFESSIONAL
```

## 3. The universal party model

The master data model is based on a generic **Party**. A party is a person or an organization, and a person or company may hold multiple roles at once.

```mermaid
graph TD
    PARTY[PARTY]
    PARTY --> PERSON[PERSON]
    PARTY --> ORG[ORGANIZATION]
    PERSON --> P1[Customer]
    PERSON --> P2[Vehicle owner]
    PERSON --> P3[Driver]
    PERSON --> P4[Mechanic / Technician]
    PERSON --> P5[Employee]
    PERSON --> P6[Business representative]
    ORG --> O1[Garage]
    ORG --> O2[Supplier]
    ORG --> O3[Fleet company]
    ORG --> O4[Insurance business]
    ORG --> O5[Logistics provider]
    ORG --> O6[Rental company]
    ORG --> O7[Dealer]
    ORG --> O8[Other automotive business]
```

### 3.1 One Salis person identity

A person does not become a new individual record every time they interact with another Salis company. One person — one platform identity — many roles and many relationships:

```
Ahmed — SALIS PERSON
├── Individual customer
├── Vehicle owner
├── Driver at ABC Fleet
├── Customer of Garage A
├── Customer of Garage B
└── Future business owner
```

The platform identity is shared. Private business relationships are not.

### 3.2 Business-owned customer relationships

One Salis person can be a customer of many businesses, and **every company controls its own relationship**. Each company maintains its own CRM notes, customer category, discounts, prices, credit, loyalty, communication, invoices, internal notes, service history, payment status and marketing preferences — private to that company. This is Rule 6 in [§14](#14-core-architecture-rules): the identity is shared; each business relationship is privately owned.

### 3.3 Individual registration

An individual can register directly with Salis: create an account, verify mobile or email, become a Salis person, add vehicles, search the network, choose a provider, request service. An individual may manage their profile and vehicles, search businesses, request quotations, book services, approve estimates, monitor repair, receive documents, pay, receive invoices, track deliveries, communicate, rate businesses, manage warranties and review service history.

### 3.4 Customers created by a business

Customers do not always register themselves first. A garage, supplier, fleet company or any other business must be able to create its own customer:

```
Business creates customer
        ↓
Phone/email entered
        ↓
Salis checks identity
        ↓
Existing Salis person?
   ├── Yes → link relationship
   └── No  → create invited/unclaimed person
                   ↓
             Customer may later activate the account
```

This avoids duplicate identities while letting businesses work normally.

### 3.5 Identity resolution

Salis must not accumulate `Ahmed #1 … Ahmed #4`. Identity matching uses controlled mechanisms only: verified mobile number, verified email, Salis person ID, account invitations, account claiming, identity-linking workflows, and national identifiers only when legally required and appropriate. **Identity matching must never cause one business to gain unauthorized access to another company's customer data.**

## 4. Vehicle identity

The vehicle is a first-class Salis entity — VIN, make, model, year, owner relationships, driver relationships — and participates in relationships with owners, fleets, garages, insurers, parts suppliers, technicians and logistics providers. The vehicle therefore builds a controlled digital lifecycle that outlives any single business relationship.

## 5. Customer consent and data sharing

Salis is a connected network, so ordinary RBAC is not enough. The platform supports **customer data consent**: a customer can authorize Garage B to access their vehicle identity, relevant maintenance history, insurance document and inspection record — but Garage B does not automatically see another garage's private CRM notes or special pricing, unrelated financial records, or private customer information. Consent is granted per scope, per recipient, and is revocable.

## 6. Business onboarding, verification and trust

### 6.1 Registration by business type

Every business registers according to its actual business type — garage/service center, spare-parts retailer, spare-parts wholesaler, distributor, fleet business, insurance-related business, logistics provider, towing provider, rental business, dealer, or other. The selection determines onboarding, regulatory requirements, data requested, system provisioning, permissions and the network relationships available to it.

### 6.2 Mandatory commercial verification

A business does not become a trusted active Salis business because someone typed a company name. For Saudi businesses, Salis verifies official commercial identity against the Ministry of Commerce commercial-register inquiry service (search by establishment name or unified national number), through an approved government/API integration channel where available rather than manually typed information. The verification record carries: commercial registration / unified national number, official legal name, commercial entity type, registration status, registered activities, verification date, and verification source.

### 6.3 VAT verification is separate

ZATCA provides an official VAT-registration verification service (search by VAT account number, VAT certificate number, or CR national number). Salis records VAT verification separately from commercial verification: VAT registration number, VAT status, VAT verification date, verification source.

**VAT verified is not the same as business verified.** The two states are independent:

| Dimension | States |
|---|---|
| Business | Verified · Pending · Suspended · Expired · Unverified |
| VAT | Verified registered · Verified not registered · Pending · Not applicable where legally appropriate |

### 6.4 Activity and sector verification

The selected business type is validated against officially registered commercial activities where possible — a "Garage" whose government activity is *vehicle repair / maintenance* is compatible; an "Insurance provider" whose registered activity is *general trading* requires review and additional authorization. Some sectors (insurance, financing, regulated inspection, regulated transport, other licensed sectors) require verification beyond the commercial registration. The full equation:

```
Business identity + Commercial activity + Sector authorization + Tax status
        = Verified Salis Business
```

### 6.5 Authorized representative

Salis also establishes that the person registering the company is authorized to represent it. The onboarding sequence:

```
Business registration → Government business verification → Representative identity
→ Representative authorization → Sector verification → Workspace activation
```

### 6.6 Organization Verification & Trust as a platform capability

Verification is a platform service, not a one-time form field (Rule 7). A dedicated capability — **Organization Verification & Trust** — owns commercial-registration verification, the unified national number, tax verification, legal-name verification, business-activity verification, sector licenses, representative verification, verification status, re-verification, verification history, suspension state and trust indicators.

### 6.7 Periodic re-verification

Commercial information changes, so verification is periodic: a verified business is re-checked against government data, kept verified when nothing changed, and reviewed or restricted when it did.

## 7. Discovery, public profiles and the marketplace layer

Every verified business has a Salis public profile — verified legal business, trading name, branches, location, opening hours, supported vehicle brands, services, technician capability, ratings, available appointments, insurance relationships, fleet relationships, payment options, delivery options, certifications. The profile is the customer's discovery point.

Customers search Salis by need — repair, maintenance, spare part, mobile mechanic, diagnostic specialist, towing, tires, inspection, delivery, insurance-related service — and Salis returns businesses or professionals capable of providing it. Discovery is **capability-based**, not a basic directory: search eventually weighs service offered, vehicle make and model, location and distance, availability and appointment slots, technician specialization, pricing and quotations, ratings, certifications, verified-business status, fleet agreements, insurance relationships, SLA and delivery availability.

## 8. Relationships, contracts and connected records

### 8.1 Party relationship

The narrow concept of a business-to-business relationship is replaced by the generic **PartyRelationship**: `Party A ↔ Relationship ↔ Party B`. It covers, among others: Customer↔Garage, Customer↔Parts Store, Customer↔Technician, Driver↔Fleet, Mechanic↔Garage, Garage↔Supplier, Garage↔Fleet, Garage↔Insurer, Supplier↔Distributor, Supplier↔Logistics, Fleet↔Insurance.

### 8.2 Relationship creation requires consent

Discovery alone exposes no customer data. A relationship is created only through a request-and-consent flow: the customer discovers a garage, requests service, grants permission — and only then does the garage's CRM receive a customer relationship.

### 8.3 Contracts are first-class network objects

A network contract (e.g. Fleet Company ↔ Service Contract ↔ Garage) may define labor rate, parts discount, SLA, authorized branches, authorized vehicles, payment terms, credit, approval limit, warranty, billing, and required documents.

### 8.4 Connected but separately owned records

Salis never solves cross-company collaboration by merging private records (Rule 4). The garage's `PO-200` and the supplier's `SO-800` are two records, each owned by its party; Salis owns the trusted link between them. Business-to-business flows — Garage↔Supplier, Garage↔Fleet, Garage↔Insurance, Supplier↔Distributor, Supplier↔Logistics, Fleet↔Insurance and the rest — must not require WhatsApp, spreadsheets, manual calls and disconnected PDFs when Salis can digitize them.

### 8.5 The Service Journey

A universal **Service Journey** connects the customer experience across systems without taking ownership from any of them:

```
Customer → Vehicle → SERVICE JOURNEY SJ-001
   ├── Fleet maintenance request
   ├── GMS work order
   ├── Insurance claim
   ├── Parts RFQ
   ├── Garage PO
   ├── Supplier SO
   ├── Logistics delivery
   ├── Invoice
   └── Settlement
```

## 9. Specialized business systems

Each specialized system serves its own industry internally and participates in the Salis Relationship & Transaction Network externally. Every capability has exactly one authoritative owner (Rule 3).

| System | Owns |
|---|---|
| **GMS** | Appointments, check-in, inspections, estimates, approvals, job cards, diagnosis, work orders, labor, workshop progress, QC, vehicle handover, garage service history. GMS is a system under Salis; Salis itself is not GMS (Rule 1). |
| **Spare Parts** | Catalog, parts identity, cross references, supplier stock, store stock, pricing, wholesale, retail, sales, returns, warranties, inventory, supplier operations, distributor operations. |
| **Fleet** | Fleet organization, operational vehicles, drivers, maintenance policy, maintenance requests, vehicle service history, fleet cost, authorizations, fleet contracts; later fuel, telematics, tires, utilization, compliance. |
| **Insurance** | Claim, claim status, accident evidence, assessment, authorization, supplement, repair approval, coverage, approved labor, approved parts, settlement status. Insurance does not belong to Accounting. |
| **Mechanics & Technicians** | Professional profile, skills, certifications, technical specialty, professional history, workshop experience, job performance, training, ratings, availability, assignments, future opportunities, mobile work, professional marketplace. HR owns the employment relationship; the professional system owns the profession. |
| **Logistics** (future) | Shipping, driver assignment, routing, tracking, delivery, proof of delivery, returns, COD, reverse logistics, SLA, provider performance. Initial use: parts order → delivery required → Salis logistics network → available provider → pickup → tracking → proof of delivery. |
| **Future systems** | Rental, towing, dealership, inspection, tires, roadside assistance, automotive training, others. |

## 10. Shared enterprise systems

Salis provides reusable enterprise systems shared across business types, each with per-company data isolation: CRM, ERP, HR & Payroll, Call Center, Document Management, Marketing, Analytics/BI, Workflow, Approvals, Customer Service, Knowledge Base.

### 10.1 ERP breakdown

ERP is explicitly divided:

| Module | Owns |
|---|---|
| Finance & Accounting | Chart of accounts, journals, GL, AP, AR, financial statements |
| Sales & Billing | Quotations, invoices, credit notes, receipts |
| Procurement | Requisitions, RFQ, approvals, purchase orders, supplier bills |
| Inventory & Warehousing | Stock, warehouses, receipts, issues, transfers, valuation |
| Treasury | Cash, bank, collections, payments, reconciliation |
| Tax & Compliance | VAT, ZATCA, e-invoicing |
| Budgeting & Cost Control | Budget, actual, variance, job cost, department cost |
| Fixed Assets | Asset register, depreciation, disposal |
| Expenses | Expenses, reimbursements, petty cash |
| Commercial Management | Supplier accounts, customer accounts, credit, payment terms |
| Management Reporting | P&L, balance sheet, cash flow, profitability |

### 10.2 Procurement has three separate meanings

1. **ERP procurement** — internal company purchasing.
2. **Spare Parts operations** — selling and managing the parts business.
3. **Salis network procurement** — connecting buyers to suppliers: garage → request parts → Salis network → suppliers → quotes → compare → approve → PO ↔ Sales Order.

### 10.3 Digital procurement agent

Some garages and parts stores have no procurement employee. Salis eventually provides a procurement assistant: a technician requests a part; Salis identifies the requirement, finds suppliers, requests quotes, compares price, availability, brand, warranty, delivery, supplier rating and payment terms, recommends, routes to authorized approval, orders, and tracks delivery. AI assists; the company remains in control.

## 11. Workspace provisioning

After successful onboarding and verification, Salis provisions the systems appropriate to the business type:

| Business type | Provisioned |
|---|---|
| Garage | GMS, CRM, ERP baseline, HR baseline, Documents, Call Center, Network |
| Spare parts business | Spare Parts, Inventory, CRM, ERP, Procurement, Network |
| Fleet | Fleet, CRM, ERP, Documents, Network |
| Insurance | Insurance, CRM, ERP, Documents, Network |
| Logistics (future) | Logistics, Fleet subset, CRM, ERP, HR, Network |

A company is not permanently restricted to one business type: where appropriate, multiple specialized systems (e.g. garage + spare-parts store + fleet) can be activated within the same organization.

## 12. The baseline

The current baseline stays focused (Rule 8: limited baseline functionality must never create limited architecture).

| Area | Baseline scope |
|---|---|
| GMS | **Complete** garage operating lifecycle |
| Spare Parts | Garage-serving parts lifecycle only |
| Fleet | Fleet-to-garage relationship only |
| Insurance | Insured repair process only |
| Mechanics | Workshop technician operations only |
| ERP | Only required finance, inventory, procurement and billing |
| CRM | Required customer lifecycle |
| Call Center / Documents / HR | Enough to complete the operating cycle |

The baseline also includes the consumer (B2C) side: individual registration, customer login, profile, vehicles, business discovery, garage profiles and search, booking, service request, estimate approval, repair tracking, communication, invoice, payment, service history. And it includes business onboarding now: business type selection → CR / unified national number → government verification → legal identity → VAT verification where applicable → representative verification → business activity validation → workspace creation → relevant systems provisioned.

## 13. What must be designed now

Even where not implemented immediately, these concepts are architected now so the baseline cannot paint the platform into a corner: Party; Person; Organization; BusinessType; Professional profile; Vehicle; PartyRelationship; CustomerRelationship; BusinessRelationship; ServiceJourney; NetworkContract; OrganizationVerification; consent; cross-company visibility; business public profile; service capability; discovery; system entitlement; subscription; verification history.

### The master architecture, as layers

```mermaid
graph TD
    SALIS[SALIS] --> PEOPLE[People]
    SALIS --> PROF[Professionals]
    SALIS --> BIZ[Businesses]
    PEOPLE --> IDM
    PROF --> IDM
    BIZ --> IDM
    IDM[Identity & Party Management<br/>Person · Organization · Vehicle]
    IDM --> TRUST[Verification & Trust Layer<br/>Business verification · Tax · Licenses · Consent]
    TRUST --> DISC[Discovery & Experience Layer<br/>Search · Marketplace · Booking · Portal · Quotes]
    DISC --> SPEC[Specialized Business Systems<br/>GMS · Parts · Fleet · Insurance · Mechanics · Logistics]
    SPEC --> SHARED[Shared Enterprise Systems<br/>CRM · ERP · HR · Call Center · Docs · Marketing · BI]
    SHARED --> NET[Relationship & Transaction Network<br/>Relationships · Contracts · RFQ · Orders · Claims<br/>Deliveries · Invoices · Payments · Settlements · Messages]
    NET --> FOUND[Salis Platform Foundation<br/>Identity infrastructure · Organizations · Permissions · Security<br/>Subscriptions · Workflow · Events · APIs · Integrations<br/>Notifications · Audit · Localization · Master data<br/>Observability · Governance]
```

## 14. Core architecture rules

| # | Rule |
|---|---|
| 1 | Salis is the parent platform. GMS is only one specialized system. |
| 2 | Every specialized system operates its own business and connects that business to customers and related businesses. |
| 3 | Every business capability has one authoritative owner. |
| 4 | Cross-company records remain separately owned but digitally linked. |
| 5 | Platform identity does not mean shared private business data. |
| 6 | A person's Salis identity is shared; each business relationship is privately owned. |
| 7 | Business verification is a platform service, not a one-time form field. |
| 8 | Limited baseline functionality must never create limited architecture. |
| 9 | Capabilities are designed before screens. |
| 10 | Reuse working functionality; do not rebuild simply to rename domains. |

## 15. Where the current repository stands

This section is the bridge between this TARGET document and reality; everything stated here links to evidence rather than asserting it.

What exists today is **SALIS AUTO** — a multi-tenant workshop management system, described with evidence in [the master architecture](MASTER_ARCHITECTURE.md) and [the executive summary](../01_EXECUTIVE_STRATEGY/EXECUTIVE_SUMMARY.md). In this document's terms, it is the **GMS specialized system plus the garage-serving baseline slices** of Spare Parts, Fleet, Insurance, Mechanics, ERP, CRM and the shared systems — operated for many garages under one deployment, with tenant isolation enforced by row-level security ([tenant isolation](../19_SECURITY/TENANT_ISOLATION.md)) and a shared contract as the boundary of record. The implemented entities are in the [entity catalogue](../13_DATA_MODELING/ENTITY_CATALOG.md); the implemented capabilities are in [`project-control/CAPABILITY_REGISTRY.json`](../../project-control/CAPABILITY_REGISTRY.json).

What the platform vision adds, none of which should be assumed to exist until the generated documentation says so:

| Target capability | This document | Closest current ground |
|---|---|---|
| Universal Party / shared person identity across companies | §3 | Customers are per-organization rows today; there is no cross-tenant person identity, and the RLS model deliberately prevents one ([tenant isolation](../19_SECURITY/TENANT_ISOLATION.md)) |
| Vehicle as a platform-level entity | §4 | Vehicles exist per organization ([entity catalogue](../13_DATA_MODELING/ENTITY_CATALOG.md)) |
| Customer consent and cross-company data sharing | §5 | No consent model; isolation is absolute by design |
| Organization Verification & Trust (CR, VAT, activity, sector, representative) | §6 | Organizations register without government verification |
| Discovery, public business profiles, marketplace | §7 | No public discovery surface in the product; the marketing site is separate |
| PartyRelationship / NetworkContract / linked cross-company records | §8 | Suppliers, insurers and fleet counterparties are records *inside* a garage's tenant, not parties on a network |
| Service Journey spanning systems and companies | §8.5 | Job-card lifecycle exists within one organization |
| Multi-system workspace provisioning by business type | §11 | One product surface; roles and permissions within it ([RBAC matrix](../19_SECURITY/RBAC_MATRIX.md)) |

Rule 10 applies in both directions: the platform is reached by extending what works — the tenancy model, the contract seam, the gates — not by rebuilding it under new names. Any first implementation step toward this target (e.g. a `Party` abstraction or a verification service) must land as an ADR in [architecture decisions](../31_ARCHITECTURE_DECISIONS/README.md) before it lands as schema.

## 16. Final strategic definition

Salis is a verified multi-party automotive business platform where individuals, professionals and businesses can create trusted identities, operate through specialized and shared systems, discover relevant counterparties, establish controlled relationships, execute contracts and complete connected transactions digitally.

Individuals can register directly, manage their vehicles, discover verified businesses and professionals, request services, compare offers, approve work, track fulfillment, communicate, pay and maintain their service history.

Businesses register according to their business type, undergo commercial and tax verification using authoritative government sources where applicable, receive the relevant Salis business systems, manage their own customers and internal operations, and connect securely with customers, suppliers, fleets, insurers, technicians, logistics companies and other business partners.

Each participant retains ownership of its private business records, while Salis securely links related transactions through relationships, contracts, permissions and shared service journeys.

The current baseline delivers complete GMS operations together with the garage-serving portions of Spare Parts, Fleet, Insurance, Mechanics & Technicians, ERP, CRM and the required shared systems, while also establishing individual customer registration, business onboarding and verification, discovery, relationships and the foundation of the Salis Business Network.

**Build only what is needed now — but build every capability as part of the platform Salis is intended to become.**
