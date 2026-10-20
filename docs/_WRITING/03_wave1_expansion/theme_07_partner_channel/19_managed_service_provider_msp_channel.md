# Managed Service Provider (MSP) Channel — Multi-Customer Service Delivery from One Operator

> **Theme 7 sub-topic.** The Managed Service Provider channel is a distinct partner archetype that does not resell or implement SalisAuto in the conventional sense. An MSP operates SalisAuto on behalf of multiple end customers from a single shared operating platform — running the workshop management, parts logistics, customer-facing portal, and finance integration for a portfolio of small dealers and independent garages who lack the scale or skill to operate the platform themselves. The MSP collapses what would be many small-customer relationships into one operator relationship, with the MSP charging end customers a managed-service fee and SalisAuto licensing the underlying platform at a wholesale rate. This document codifies the MSP channel architecture: the tenancy model, the wholesale economics, the operational responsibilities, the data-isolation and confidentiality regime, the regulatory implications under ZATCA Phase 2 and PDPL, and the exit-and-substitution mechanics when an end customer outgrows the MSP relationship.

---

## Executive Summary

The MSP channel addresses a structural gap in the Saudi and GCC automotive aftermarket: small independent workshops and single-bay garages benefit enormously from professional workshop-management software but lack the technical capability to operate it themselves. The MSP channel resolves this by inserting a managed-service operator between SalisAuto and the small-customer market. The MSP licences SalisAuto at a wholesale rate (typically 35-55% of standard list price, varying by volume tier), operates the platform on behalf of 20-200 end customers, charges those end customers a managed-service fee (typically SAR 1,500-5,000 per month per end customer), and assumes operational responsibility for support, training, configuration changes, and platform updates. SalisAuto provides the platform, multi-tenant isolation infrastructure, MSP-specific operator tooling, and second-tier support to the MSP. The economic model is structurally attractive for all three parties — the MSP captures recurring service revenue with scale economics, the end customer accesses enterprise-grade software at a fraction of the unaided cost, and SalisAuto reaches a market segment otherwise inaccessible at direct CAC. The model requires careful design around data isolation, regulatory responsibility for ZATCA and PDPL, and the exit mechanics when an end customer outgrows the MSP relationship.

---

## Table of Contents

1. The MSP Channel Strategic Logic
2. Tenancy and Data-Isolation Architecture
3. Wholesale Economics and Pricing Tiers
4. Operational Responsibilities Matrix
5. Regulatory Treatment — ZATCA, PDPL, and SAMA Implications
6. Exit, Substitution, and Customer Portability
7. Use Cases — MSP Channel in Practice
8. Related Topics and Adjacent Documents
9. Sources
10. Audiences

---

## 1. The MSP Channel Strategic Logic

The unaddressed small-customer market in the Saudi automotive aftermarket is a structural growth opportunity that SalisAuto cannot economically capture through direct sales. Consider the unit economics of a 2-bay independent garage in a tier-3 Saudi city:

- Expected ARR contribution to SalisAuto direct: SAR 18-36K (basic Workshop plan)
- Direct CAC at SalisAuto's blended cost structure: SAR 25-40K
- Customer success cost over a 3-year LTV: SAR 30-50K
- Net contribution margin: structurally negative

The math forces SalisAuto direct sales to focus on workshops with 8+ bays or dealer networks with 5+ locations, leaving the ~40,000+ small independents unserved. The MSP channel reverses the economics:

```
MSP CHANNEL UNIT ECONOMICS — Illustrative

  End customer (small workshop):
    Pays MSP:                     SAR 3,500 / month  =  SAR 42,000 / year
    Receives:                     Operated platform + ongoing support

  MSP:
    Charges 100 end customers:    SAR 4.2M annual revenue
    Pays SalisAuto wholesale:     SAR 1.8M annual licence (43% of list)
    Operating costs (staff/ops):  SAR 1.4M annual
    Net MSP margin:               SAR 1.0M annual (~24%)

  SalisAuto:
    100 end customers via 1 MSP:  SAR 1.8M ARR, CAC ~ SAR 80K (one MSP)
    LTV/CAC ratio:                ~ 30× (vs ~ 0.5× via direct)
```

The leverage is structural: SalisAuto onboards one MSP at one CAC and accesses 100+ end customers; the MSP captures the per-customer service margin that direct sales cannot economically deliver; the end customer accesses a service they could not afford unaided. Three-way value capture is the hallmark of a healthy channel.

**MSP archetypes relevant to SalisAuto:**

- **Regional IT services firms** with workshop-segment client books (e.g., a Jeddah IT firm serving 80 small garages with bookkeeping and IT support, willing to add workshop-management as a third service line)
- **Industry-specialist MSPs** focused on a single vertical (e.g., a Khobar specialist serving 60 marine workshops with combined chandlery accounting and workshop management)
- **Buying-group operators** running shared services for member workshops (e.g., a body-shop buying-group with 40 member shops sharing back-office services)
- **OEM-affiliated service operators** running independent-dealer support services (e.g., a Tier-2 OEM dealer-services arm serving 35 sub-dealers)

Each archetype has distinct operational maturity, regulatory posture, and end-customer service expectations.

## 2. Tenancy and Data-Isolation Architecture

The MSP channel's most demanding technical requirement is data isolation. End customers' data — their customer records, invoices, parts inventory, VAT filings — must be strictly isolated from each other and from the MSP's own operational data. The architecture:

```
MSP MULTI-TENANT ARCHITECTURE

  ┌──────────────────────────────────────────────────────────┐
  │                  SalisAuto SaaS Platform                 │
  │                                                          │
  │  ┌──────────────────────────────────────────────────┐    │
  │  │           MSP Operator Tenant                    │    │
  │  │  (MSP staff log in here; orchestration data)     │    │
  │  └────────┬─────────────────────────────────────────┘    │
  │           │ admin authority                              │
  │  ┌────────▼─────────┐ ┌──────────────┐ ┌──────────────┐ │
  │  │ End Cust A       │ │ End Cust B   │ │ End Cust C   │ │
  │  │  (isolated)      │ │  (isolated)  │ │  (isolated)  │ │
  │  │  Own data        │ │  Own data    │ │  Own data    │ │
  │  │  Own ZATCA cert  │ │  Own ZATCA   │ │  Own ZATCA   │ │
  │  │  Own users       │ │  Own users   │ │  Own users   │ │
  │  └──────────────────┘ └──────────────┘ └──────────────┘ │
  │                                                          │
  │  (Each end-customer tenant is fully isolated; MSP        │
  │   operator tenant has scoped administrative access)      │
  └──────────────────────────────────────────────────────────┘
```

**Tenant-isolation principles:**

- Each end customer has a fully isolated tenant with own data schema, own user pool, own audit log, and own ZATCA certificate registration
- The MSP operator tenant has scoped administrative authority — visibility into end-customer tenants only for the specific service operations the end customer has authorised
- End-customer-to-end-customer data leakage is technically impossible (separate database schemas, cryptographically isolated storage, distinct encryption keys per tenant)
- The MSP staff who operate end-customer tenants do so via a managed-operations interface that records every access for audit
- End customers can request a full data export at any time without MSP intervention

**MSP operator tooling.** The platform provides MSP-specific tooling not available in standard tenants:

- Cross-tenant dashboard summarising operational status across all managed end-customer tenants (issues, performance, usage)
- Bulk operations panel for executing standardised changes across multiple tenants (e.g., applying a new VAT rate, updating a chart of accounts mapping)
- Managed service-level reporting (uptime, response times, resolution metrics) per end customer for service-level reporting
- White-label customisation per end customer (logo, customer-facing portal branding)
- End-customer onboarding workflow with templated setup paths

The tooling is what makes the MSP economically viable at 100+ end-customer scale — without bulk operations and cross-tenant orchestration, the MSP would need a service-staff headcount that consumes the wholesale margin.

## 3. Wholesale Economics and Pricing Tiers

The MSP wholesale pricing is volume-tiered to incentivise MSP scale-up:

| Tier | End-customer count | Wholesale discount | List equivalent |
|---|---|---|---|
| Bronze | 1-19 | 25% off list | 75% of list |
| Silver | 20-49 | 40% off list | 60% of list |
| Gold | 50-149 | 50% off list | 50% of list |
| Platinum | 150+ | 55% off list | 45% of list |

The discount is applied per end-customer subscription, so an MSP with 75 end customers operates at the Gold (50%) wholesale rate across all 75 subscriptions. The economics deliberately favour the MSP achieving meaningful scale — the largest discount step (15 percentage points, from Bronze 25% to Silver 40%) occurs at the 20-end-customer threshold, which is the operational point at which MSP staff utilisation begins to deliver real economies of scale.

**Minimum commitments.** MSPs commit annually to a forward end-customer count with a true-up at year end. A Silver-tier MSP committing to 30 end customers but delivering only 22 pays at the Bronze rate for the shortfall portion. Conversely, an MSP that exceeds their commitment receives the better tier rate retroactively for the excess.

**End-customer minimum spend.** Each end customer must be on at least the Starter plan (the entry plan, currently SAR 12K ARR list). This prevents the MSP from defeating the wholesale economics by stuffing the channel with paper-only end customers.

**Term and notice.** MSP agreements are 24-month minimum with 12-month renewal cycles. Either party may terminate for cause on 30 days' notice; for convenience on 180 days' notice. The 180-day convenience-termination window is deliberately long to protect end customers from abrupt service disruption — see §6.

## 4. Operational Responsibilities Matrix

The split of operational responsibilities between SalisAuto, the MSP, and the end customer is published in the MSP Operational Responsibility Matrix:

| Responsibility | SalisAuto | MSP | End Customer |
|---|---|---|---|
| Platform availability (uptime, performance) | OWN | INFORM | n/a |
| Platform security (infra, identity, encryption) | OWN | COMPLY | n/a |
| Platform updates and feature releases | OWN | COMMUNICATE | RECEIVE |
| End-customer tenant configuration | SUPPORT | OWN | APPROVE |
| End-customer user provisioning | SUPPORT | OWN | n/a |
| End-customer training | RESOURCES | DELIVER | RECEIVE |
| End-customer first-tier support | n/a | OWN | RECEIVE |
| End-customer second-tier support | OWN (via MSP) | ESCALATE | n/a |
| End-customer data backup and retention | OWN | MONITOR | n/a |
| End-customer data export on demand | OWN | FACILITATE | INITIATE |
| ZATCA Phase 2 compliance | PLATFORM | OPERATE | LEGAL OWNER |
| PDPL data-controller obligations | PROCESSOR | PROCESSOR | CONTROLLER |
| Service-level reporting to end customer | TOOLING | DELIVER | RECEIVE |
| End-customer billing (managed-service fee) | n/a | OWN | PAY |
| SalisAuto wholesale billing | INVOICE | PAY | n/a |

The matrix is the contractual centrepiece — every gap, every ambiguous division of responsibility, is a future dispute waiting to materialise. The matrix is reviewed annually with the MSP and updated as platform capabilities or regulatory requirements evolve.

## 5. Regulatory Treatment — ZATCA, PDPL, and SAMA Implications

The regulatory treatment of MSP-channel customers is materially different from direct customers because the operator/end-customer split creates non-obvious data-controller questions.

**ZATCA Phase 2 (e-invoicing).** Each end customer remains the legal taxpayer with their own VAT registration. ZATCA Phase 2 obligations sit with the end customer, but operational execution flows through the MSP. Implementation requirements:

- Each end-customer tenant has its own ZATCA certificate registration
- Invoices are cryptographically signed against the end-customer's certificate, not the MSP's
- The MSP-operator interface allows MSP staff to manage submission but does not consolidate end-customer VAT data
- ZATCA audits of an end customer are responded to by the end customer (with MSP operational support)
- If the MSP makes a configuration error causing end-customer non-compliance, the end customer is exposed to ZATCA penalties; the MSP-end-customer contract typically includes indemnification

**PDPL (data protection).** Each end customer is the Data Controller for their own customer-personal-data; the MSP and SalisAuto are both Data Processors (a "subprocessor" relationship where the MSP is the primary processor and SalisAuto is the subprocessor). This requires:

- Data Processing Agreements (DPAs) between end customer and MSP, MSP and SalisAuto
- Cross-border-transfer compliance for any non-Saudi processing (SalisAuto's data residency commitments accommodate this)
- Data Subject Rights handling — end customer responsible legally, MSP responsible operationally
- Breach notification chain: SalisAuto → MSP → end customer with defined timing under PDPL

**SAMA implications (where end customer is regulated).** Some MSP end customers may be SAMA-regulated entities (e.g., a vehicle-finance arm of a small dealer; an auto-insurance servicing operation). Where SAMA-regulated end customers are in scope, the MSP and SalisAuto must comply with SAMA Cybersecurity Framework subcontracting and oversight requirements, which materially constrain how the MSP can operate.

**Anti-money-laundering and KYC.** The MSP must perform KYC on each end customer (customer identification, beneficial ownership, sanctions screening). SalisAuto provides the wholesale platform but does not directly KYC the end customers; the MSP indemnifies SalisAuto for any KYC failures.

## 6. Exit, Substitution, and Customer Portability

The most contentious MSP-channel design question is what happens when an end customer wants to exit the MSP. The end customer may want to:

- Take their data and exit SalisAuto entirely (full exit)
- Switch from the MSP to a direct relationship with SalisAuto (graduation)
- Switch from one MSP to another MSP (substitution)
- Continue with the MSP but on different commercial terms (renegotiation)

```
END-CUSTOMER EXIT PATHS

  END CUSTOMER STATUS
                                                          
  ┌──────────────────────┐
  │ Operating under MSP  │
  └──────────┬───────────┘
             │
             ├──► Full Exit
             │    • Data export (30 days notice, MSP facilitates)
             │    • End-customer-controlled  
             │    • SalisAuto + MSP cease processing
             │
             ├──► Graduation to Direct SalisAuto
             │    • End-customer becomes direct SalisAuto customer
             │    • Tenant migrates from MSP-managed to standard
             │    • MSP receives bounty (% of first-year direct ARR)
             │
             ├──► Substitution to Another MSP
             │    • New MSP must be SalisAuto-authorised
             │    • Tenant operating-control transfers
             │    • Original MSP receives transition payment
             │
             └──► Renegotiation
                  • End-customer + MSP rework commercial terms
                  • SalisAuto wholesale unchanged
```

**Portability guarantees.** SalisAuto commits in the MSP agreement that end customers retain absolute rights to their data and can exit any time. This guarantee is critical to MSP-channel credibility — without it, end customers (or their counsel) would refuse to enter MSP-mediated relationships. The MSP cannot lock the end customer in via SalisAuto.

**Graduation economics.** When an end customer graduates to direct SalisAuto, the MSP receives a "graduation bounty" — typically 25% of the end customer's first-year direct ARR with SalisAuto, paid quarterly. The bounty offsets the MSP's loss of recurring service revenue and ensures the MSP's incentive remains aligned with end-customer growth rather than with hoarding small customers.

**Substitution mechanics.** When an end customer substitutes one MSP for another, the operating-control of the tenant transfers cleanly through SalisAuto's MSP-management interface. The original MSP receives a one-time transition payment equal to 3 months of managed-service fees as compensation for transition cost and lost contract value.

## 7. Use Cases — MSP Channel in Practice

**Use case 1 — A Jeddah IT services firm becomes a Silver-tier MSP.** A Jeddah-based IT services firm with 60 existing small-workshop clients (accounting, IT support, payroll) signs up as a SalisAuto MSP. They start at the Bronze tier with 8 of their existing clients pilot-migrated to SalisAuto. Over 14 months, they progress 32 of their 60 clients onto SalisAuto and achieve Silver tier (40% wholesale discount). Their managed-service revenue grows by SAR 1.3M annually; their MSP-channel margin is approximately 22%; SalisAuto captures SAR 800K of ARR from a customer segment they could not have reached economically through direct sales.

**Use case 2 — An end customer graduates from MSP to direct.** A 4-bay workshop in Riyadh that started as a small client of a Gold-tier MSP grows to 16 bays across three locations. The customer's needs outgrow the managed-service offering — they want their own IT staff, direct API access for custom integrations, and a direct support relationship. They graduate to direct SalisAuto, becoming a SAR 240K ARR direct customer. The Gold-tier MSP receives a SAR 60K graduation bounty paid over the next 12 months, and the MSP's relationship with SalisAuto is reinforced rather than damaged by the customer's progression.

**Use case 3 — Regulatory event tests the operational responsibility matrix.** A ZATCA Phase 2 audit selects three end customers operated by the same MSP for review. The MSP-operator interface allows the MSP to quickly produce the audit-pack data for each end customer; the MSP coordinates the response with each customer's accountant. One audit finds a minor configuration error caused by an MSP setup mistake; the MSP remediates and absorbs the SAR 22K penalty under the indemnification clause. The episode validates the operational responsibility matrix and surfaces three configuration-quality improvements that SalisAuto then incorporates into the MSP onboarding playbook.

## 8. Related Topics and Adjacent Documents

- `16_implementation_partner_certification.md` — MSP staff certification requirements (MSPs require Functional and Technical certifications for end-customer operations).
- `17_partner_demand_generation.md` — MSP-led demand gen targeting small-customer segment.
- `theme_01_saudi_regulatory/01_nca_ccc_cloud_cybersecurity_controls.md` — Cloud cybersecurity controls applicable to MSP operations.
- `theme_08_multi_country/02_per_country_legal_entities.md` — Country-level MSP arrangements where SalisAuto is in multiple jurisdictions.

## 9. Sources

- Microsoft CSP (Cloud Solution Provider) programme documentation — closest analogue MSP-channel framework.
- ConnectWise and Datto MSP business model literature.
- ZATCA Phase 2 e-invoicing implementation guidance.
- SDAIA PDPL processor and subprocessor guidance.
- SAMA Cybersecurity Framework subcontracting requirements.

## 10. Audiences

| Audience | Why they read this |
|---|---|
| Channel leadership | MSP-channel strategic logic and economics |
| Product leadership | Multi-tenant isolation and MSP-operator tooling roadmap |
| Legal and compliance | Operational responsibility matrix and regulatory treatment |
| Finance | Wholesale economics, tier mechanics, and revenue recognition |
| Customer success | Graduation paths and end-customer portability |
| Prospective MSPs | Wholesale economics and certification requirements |
| End-customer counsel | Data-portability guarantees and exit mechanics |
