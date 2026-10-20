# SAMA — Saudi Central Bank Requirements: Full Treatment

**Regulatory authority:** Saudi Central Bank (formerly Saudi Arabian Monetary Authority — SAMA), the Kingdom's central bank and integrated financial-sector regulator
**Primary instruments:** Central Bank Law (Royal Decree M/36 of 1442H, 2020 — renaming SAMA from Authority to Bank); Finance Companies Control Law (Royal Decree M/51 of 1433H, 2012); Cooperative Insurance Companies Control Law; SAMA Cyber Security Framework (May 2017); SAMA Regulatory Sandbox; SAMA Open Banking Framework; SAMA BNPL Rules (2023); SAMA Outsourcing Regulations
**Document audience:** Product leads on payments/financing/insurance features, compliance officers, sales engineers in embedded-finance conversations, legal counsel, CFOs
**Related canonical topic:** `_TOPIC_FULL/10_integrations.md`; `_TOPIC_FULL/16_accounting_and_finance.md`

---

## Executive Summary

SAMA regulates banking, payments, insurance, and the rapidly expanding regulated-fintech space. For a garage-ERP platform, SAMA enters scope through three doorways: **embedded consumer financing** for big-ticket repairs (paying off a SAR 12,000 transmission rebuild over six instalments), **BNPL (Buy Now Pay Later) integration** via Tabby, Tamara, and similar SAMA-licensed providers, and **insurance product distribution** (selling extended warranties, mechanical breakdown insurance, or referring claims to insurers). Each doorway carries different licensing implications. SAMA also operates an active **Regulatory Sandbox** that permits controlled testing of new products with a defined customer cap and a defined regulatory exemption window. SalisAuto's product surface — payment gateway integrations, BNPL widgets, insurance-network connectivity — is designed to keep the garage **outside** SAMA's direct supervision wherever possible by ensuring the financial activity is performed by a SAMA-licensed counterparty (Tabby, Tamara, the insurer) and SalisAuto/the garage acts only as a facilitator. This document maps the scope question precisely: when SAMA cares, when it does not, the licensing tiers that apply, the sandbox process for vendors who want to innovate, and the customer-fund protection and incident-notification regimes once a deployment is in scope. The cybersecurity overlay from the SAMA Cyber Security Framework, which substantially overlaps NCA-ECC for financial entities, is also covered.

---

## Table of Contents

1. SAMA in Context: Mandate, Modern Regulatory Posture
2. When SAMA Enters Scope of a SalisAuto Deployment — the Three Doorways
3. Embedded Consumer Financing for Big-Ticket Repairs
4. BNPL Integration: Tabby, Tamara, and the SAMA BNPL Rules
5. Insurance Distribution: Mechanical Breakdown Insurance and Extended Warranties
6. SAMA Licensing Tiers Relevant to SalisAuto
7. SAMA Regulatory Sandbox Process
8. The SAMA Cyber Security Framework and ECC Overlap
9. Customer-Fund Protection, AML, and Incident Notification
10. Practical Use Cases
11. Related Topics & Cross-References
12. Sources & Further Reading
13. Audiences

---

## 1. SAMA in Context: Mandate, Modern Regulatory Posture

SAMA was established in 1952. The 2020 Central Bank Law renamed it from the Saudi Arabian Monetary Authority to the Saudi Central Bank (preserving the SAMA acronym) and clarified its independent central-bank status. SAMA's regulated perimeter is broader than most central banks; it integrates:

- Monetary policy and reserve management.
- Banking supervision (commercial, Islamic, branches of foreign banks).
- Insurance supervision (including cooperative insurance, the dominant Saudi model).
- Finance-company licensing (consumer finance, real-estate finance, micro-finance, leasing).
- Payment services oversight (PSP licensing).
- Open banking — SAMA has published Account Information Service and Payment Initiation Service frameworks.
- BNPL — explicitly licensed and supervised since 2023.
- Money exchange and remittance services.

SAMA's modern posture, since approximately 2018, has been actively innovation-friendly: the Regulatory Sandbox launched in early 2018, the Open Banking framework went live in 2022, BNPL formal licensing was introduced in 2023 rather than treating BNPL as unregulated commerce. Vendors should therefore expect that emerging product types will be regulated rapidly and should design contracts and product flows assuming SAMA regulation will arrive.

## 2. When SAMA Enters Scope of a SalisAuto Deployment — the Three Doorways

The triage question is: who carries the money risk and the regulated activity? If the answer is the garage or SalisAuto itself, SAMA is in direct scope; if the answer is a SAMA-licensed third party and SalisAuto is a facilitator, SAMA scope is indirect and lighter.

| Activity | Who is regulated by SAMA? | SalisAuto's posture |
|----------|--------------------------|---------------------|
| Customer pays by card via Mada/Visa/Mastercard at point of sale | The payment gateway (SAMA-licensed PSP) | Out of direct scope; integrate via the PSP's API |
| Garage offers in-house "split into 3 payments" instalment plan, taking the consumer-credit risk | The garage (potentially needs a Finance Company license under the Finance Companies Control Law) | High SAMA scope; flag |
| Customer uses Tabby/Tamara at checkout, the BNPL takes the credit risk | Tabby/Tamara (SAMA-licensed BNPL) | Indirect; integrate via the BNPL's API; SalisAuto exposes consent + transaction routing |
| Garage sells an extended-warranty product on behalf of an insurer | The insurer (SAMA-licensed); the garage may need to be a registered insurance distributor | Moderate; verify garage's distribution authorization |
| Garage refers claims to insurer and processes claim repair | The insurer | Out of direct scope for the garage; insurance-claim workflow integrates via insurer API |
| Garage operates a "garage card" — a closed-loop store credit balance | Depending on volume, may trigger SAMA prepaid-payment rules | Flag; assess threshold |

The strongest design heuristic: ensure SAMA-regulated activity is performed by SAMA-licensed counterparties, and SalisAuto's role is integration and audit trail. This keeps SMB garages outside direct SAMA supervision and concentrates the regulatory weight where the licenses already exist.

## 3. Embedded Consumer Financing for Big-Ticket Repairs

Major repairs — engine rebuild, transmission overhaul, paintwork after collision — can run SAR 8,000 to SAR 30,000. Customers often cannot pay upfront. There are three product designs the garage can offer:

**Design A — Refer to a SAMA-licensed Finance Company.** The garage's invoice is settled in full immediately by the Finance Company (e.g., Quara Finance, Al Yusr, BUPA-paid medical-financing analogs); the customer enters a credit relationship with the Finance Company on its standard product. This is the lowest-risk design for the garage and for SalisAuto. The integration is a referral handshake — push the customer + invoice metadata to the Finance Company's onboarding API; receive a credit decision; on approval, the Finance Company pays the garage and the customer signs a financing agreement.

**Design B — BNPL via Tabby or Tamara.** Same structure as Design A but shorter-tenor (typically 4 instalments over 4 months). Covered separately in Section 4.

**Design C — In-house instalment.** The garage takes the customer's credit risk directly. Under the Finance Companies Control Law and SAMA's interpretation, this is a regulated finance activity if (a) it is offered regularly, (b) it involves an explicit credit charge or markup-as-interest, and (c) the volume crosses a de minimis threshold. The garage would need a Finance Company license. The license requirements (minimum capital, governance, reporting) are far beyond a typical SMB garage. **SalisAuto recommends against Design C** in product configuration and documentation, while preserving the technical ability for a garage that holds its own license to operate it.

The product configuration for embedded financing therefore prioritizes Design A and Design B as the supported flows. The "Financing" payment method in the invoicing module surfaces only SAMA-licensed counterparties; any in-house instalment plan requires explicit configuration with a confirmation that the garage holds the required SAMA license.

## 4. BNPL Integration: Tabby, Tamara, and the SAMA BNPL Rules

In 2023, SAMA published explicit BNPL rules. BNPL providers must be SAMA-licensed; the rules set out:

- Maximum credit amount per consumer (currently SAR 5,000 to SAR 30,000 depending on tier).
- Maximum tenor (typically up to 12 months for licensed BNPL; 4-payment plans being the default).
- Credit-bureau reporting (BNPL providers report to SIMAH).
- Fee disclosure and price transparency.
- Customer protection — dispute, refund, late-fee caps.
- Cybersecurity and AML obligations.

Tabby, Tamara, and a small number of others are licensed. From a SalisAuto integration perspective, BNPL widgets at checkout:

- Pre-qualify the customer (lightweight credit check at the BNPL).
- Display the instalment schedule transparently before purchase.
- On approval, settle the invoice with the garage immediately.
- Carry the credit risk for the BNPL provider thereafter.
- Trigger audit and notification events back into SalisAuto for ledger reconciliation.

SalisAuto's BNPL integration architecture:

```
[ Customer at checkout ]
        |
        v
[ SalisAuto invoice ]
        |
        v
[ Select BNPL option ]
        |
        v
[ Redirect to Tabby/Tamara checkout ]
        |
        v
[ BNPL pre-qualifies, customer approves ]
        |
        v
[ BNPL pays garage; settlement webhook to SalisAuto ]
        |
        v
[ SalisAuto marks invoice as paid; ledger entry created ]
```

The integration includes:

- Idempotent settlement processing.
- Refund-handling (garage initiates refund; BNPL adjusts customer's schedule).
- Dispute-handling (BNPL notifies SalisAuto of dispute; garage workflow to provide evidence).
- Reconciliation reports against BNPL settlement statements.

PDPL implications: the BNPL becomes an independent Controller for credit-related personal data passed to it; SalisAuto's data-sharing agreement with the BNPL flows down consent terms.

## 5. Insurance Distribution: Mechanical Breakdown Insurance and Extended Warranties

Cooperative insurance is the dominant Saudi insurance model and SAMA-supervised. Two product families intersect with SalisAuto:

**Mechanical Breakdown Insurance (MBI)** — a product covering unexpected mechanical failures outside the manufacturer's warranty. SAMA-supervised insurers offer MBI; garages distribute it as part of the service-write-up flow. Distribution requires the garage to be a registered insurance-distribution intermediary or to operate under an insurer's tied-agent arrangement.

**Extended Warranties** — a product extending the manufacturer's warranty in time or scope. Subject to similar SAMA oversight when the underlying is an insurance contract; if the underlying is a service-contract backed by a guarantor that is not an insurer, the analysis is different (and the product may fall outside SAMA into MoCI consumer-protection scope).

SalisAuto's "Insurance & Warranty" module supports:

- Capturing the distribution arrangement at the garage level (insurer, product, commission, distribution authorization).
- Quoting and binding via insurer API where available.
- Recording the customer's policy attached to the vehicle record.
- Renewal alerts as policies approach expiry.
- Claim initiation back to the insurer.
- Commission reconciliation against insurer statements.

For SAMA compliance, the module:

- Requires confirmation that the garage holds the appropriate insurance-distribution authorization (a configuration field surfaced at setup; the data is captured but the garage attests its truth).
- Records the bound policy reference and the SAMA-supervised insurer.
- Surfaces the SAMA-required customer disclosures (policy terms, exclusions, premium, complaints channel).

## 6. SAMA Licensing Tiers Relevant to SalisAuto

For reference, the licensing tiers a garage might encounter:

| License | Activity | Capital threshold (indicative) | When relevant |
|---------|----------|--------------------------------|---------------|
| Finance Company License (Consumer Finance) | Origination of consumer credit | SAR 100 million minimum capital (Finance Companies Control Law) | Garage offers in-house instalments at scale |
| BNPL License | BNPL specifically | Lower threshold than full Finance Company; SAMA tiered | Provider only; garages are integrators |
| Insurance Distribution Authorization | Acting as an insurance broker/agent | Variable | Garage sells MBI, extended warranties |
| Payment Service Provider License | Acquiring, processing payments | Significant capital + governance | Provider only; garages are merchants |
| Money Exchange License | FX, remittance | Not relevant for typical garage | N/A |

SalisAuto's product surface is designed so that the garage never needs a Finance Company or PSP license through normal usage; integrations route financial activity to licensed counterparties.

## 7. SAMA Regulatory Sandbox Process

If SalisAuto wishes to pilot a financial-services innovation that does not yet fit into an existing license category (e.g., a novel mileage-based-instalment product), SAMA's Regulatory Sandbox is the path. The process:

**Step 1 — Application.** Submit a detailed application describing the product, the customer segment, the regulatory exemption sought, the test plan, the customer-protection measures, the exit plan.

**Step 2 — Initial review.** SAMA evaluates against criteria including: innovativeness, customer benefit, readiness, risk to the financial system.

**Step 3 — Authorization.** If accepted, SAMA issues a sandbox authorization for a defined period (typically 12 months) with a defined customer cap (e.g., 5,000 customers) and a defined product cap (e.g., SAR 5 million in cumulative exposure).

**Step 4 — Test operation.** The product operates under the authorization with regular reporting to SAMA.

**Step 5 — Exit decision.** At the end of the period, SAMA decides: license the product, request modifications, or wind it down.

For SalisAuto, the sandbox is a strategic option for innovations like:

- Mileage-based insurance products (premium calculated on actual mileage).
- Pay-per-use maintenance subscriptions.
- Closed-loop garage credit programs.

The sandbox application and the operational reporting are owned by the SalisAuto Compliance team in collaboration with the product team.

## 8. The SAMA Cyber Security Framework and ECC Overlap

SAMA's Cyber Security Framework was published in May 2017 (version 1.0) and remains the authoritative cyber framework for SAMA-regulated entities. It predates NCA-ECC and has its own structure: four cyber-security maturity levels (Initial, Repeatable, Defined, Managed) across four domains (Cyber Security Leadership and Governance, Cyber Security Risk Management and Compliance, Cyber Security Operations and Technology, Third Party Cyber Security). Many controls overlap with NCA-ECC.

For SalisAuto, where the customer is a SAMA-regulated entity (e.g., the insurer in an MBI deployment), the customer will issue a SAMA-style supplier questionnaire. SalisAuto's response cross-maps NCA-ECC compliance to the SAMA framework, with specific articulation of:

- The Cyber Security Maturity Level achieved (target: Managed / Level 4 in scope for the financial-deployment context).
- The cyber-incident notification process aligned with SAMA's expectation of "immediate" notification for material incidents.
- The third-party (vendor) cyber-security posture, since SalisAuto is itself a third party from the regulated entity's perspective.

A cross-reference document maps every NCA-ECC sub-control to its SAMA-framework counterpart; the mapping is maintained by the Compliance team.

## 9. Customer-Fund Protection, AML, and Incident Notification

Three operational regimes apply once SAMA is in scope:

**Customer-Fund Protection.** Customer funds must be segregated from operational funds; held in escrow with a Saudi bank. For BNPL and Finance Companies, this is the licensee's obligation, not the garage's. SalisAuto's product flow ensures that customer payments (settlement, refunds, deposits) are routed through licensed channels and not held in the garage's own non-segregated accounts.

**AML / CTF.** Anti-Money-Laundering Law (Royal Decree M/20 of 1438H) and the Counter-Terrorism Financing Law apply economy-wide. Cash transactions above SAR 60,000 require KYC. Garages that take payment in cash at this threshold must verify customer identity (National ID / Iqama / Passport) and retain records. SalisAuto's invoicing module flags cash transactions above the threshold and requires identity capture before invoice closure.

**Incident Notification.** SAMA expects immediate notification for material cyber and operational incidents at regulated entities. Where SalisAuto serves a regulated customer and an incident affects the customer's regulated activity, SalisAuto's incident-response runbook engages the customer's incident channel within an aggressive timeline (target: 4 hours for confirmed material incidents).

## 10. Practical Use Cases

**Use Case 1 — A garage onboards Tabby BNPL.**

The garage owner enables Tabby in the SalisAuto BNPL configuration screen. SalisAuto pre-fills the Tabby onboarding API call with garage details (CR, contact, settlement bank account); Tabby returns the merchant ID and integration credentials. The next invoice over SAR 500 offers Tabby as a payment method at checkout. A customer takes the option; Tabby pre-qualifies in 60 seconds; the garage is paid same-day; the customer pays Tabby over 4 instalments. The garage never holds the credit risk and never triggers SAMA Finance Company scope.

**Use Case 2 — A garage attempts to offer an in-house instalment plan.**

The HR-screen wizard asks for the financing source. The garage owner selects "in-house". SalisAuto presents a Compliance Warning: "Offering in-house consumer financing in the Kingdom requires a SAMA Finance Company License. Confirm your license number to proceed, or use a SAMA-licensed Finance Company or BNPL." The garage owner does not hold a license; the workflow falls back to recommending Tabby/Tamara/Quara. The garage adopts a referral arrangement with Quara Finance.

**Use Case 3 — A dispute on a BNPL transaction.**

The customer disputes a SAR 1,200 brake-pad invoice paid via Tabby. Tabby notifies SalisAuto via webhook. SalisAuto routes the dispute to the garage's dispute queue. The garage uploads evidence — service order, customer signature on hand-over, photos of the removed parts. Evidence is forwarded to Tabby. Tabby resolves in the garage's favor within 7 days. The customer's Tabby schedule is unchanged; the SalisAuto record is updated.

**Use Case 4 — An MBI policy is bound at a service write-up.**

A returning customer's manufacturer warranty has just expired. At write-up, SalisAuto presents an MBI offer from the configured insurer with a 30-second binding flow. The customer accepts. The premium is added to the service invoice; the policy is bound via the insurer API; the customer receives the policy document by email and SMS. The garage records the bound policy on the vehicle record; commission is added to the next insurer-statement reconciliation.

**Use Case 5 — Sandbox application for a mileage-based subscription.**

SalisAuto's product team conceives a "Pay-Per-Mile Maintenance" subscription. The Compliance team confirms the product structure crosses into Finance Company / insurance territory. Rather than seek a full license, SalisAuto applies to the SAMA Regulatory Sandbox with a 5,000-customer pilot over 12 months, restricted to one garage network, with full customer disclosure and an exit plan. Sandbox authorization is received; the pilot operates with quarterly reporting; at month 12, SAMA grants a tailored licensing pathway.

## 11. Related Topics & Cross-References

**Within this theme:**
- `01_pdpl_personal_data_protection.md` — financial data is sensitive; consent and TOMs apply.
- `03_nca_ecc_cybersecurity_controls.md` — SAMA Framework overlaps with ECC.
- `07_moci_consumer_protection.md` — refund/return rules intersect with BNPL dispute handling.

**Canonical topic files:**
- `_TOPIC_FULL/10_integrations.md` — Tabby, Tamara, payment gateway integrations.
- `_TOPIC_FULL/16_accounting_and_finance.md` — ledger, reconciliation, settlement.
- `_TOPIC_FULL/21_customer_experience_features.md` — insurance and warranty surface.

**Sources in `_ORGANIZED/`:**
- `business/financials_and_gtm.md` — revenue model considerations for embedded finance.
- `api/integrations_and_partners.md`.

## 12. Sources & Further Reading

- **Central Bank Law** — Royal Decree M/36 of 2/4/1442H (2020).
- **Finance Companies Control Law** — Royal Decree M/51 of 13/8/1433H (2012); Implementing Regulations.
- **Cooperative Insurance Companies Control Law** — Royal Decree M/32 of 2/6/1424H.
- **SAMA Cyber Security Framework v1.0** (May 2017).
- **SAMA BNPL Rules** (2023).
- **SAMA Open Banking Framework** (2022).
- **SAMA Regulatory Sandbox** documentation, sama.gov.sa.
- **AML Law** — Royal Decree M/20 of 1438H.
- **CTF Law** — Royal Decree M/16 of 1438H.
- SalisAuto internal: `10_integrations.md`, `16_accounting_and_finance.md`.

## 13. Audiences

- **Product leads** for financing, BNPL, insurance, and payments features.
- **CFOs and finance directors** at customer organizations.
- **Compliance officers** assessing SAMA scope.
- **Legal counsel** drafting financing and insurance distribution agreements.
- **Sales engineers** in embedded-finance conversations.
- **BNPL and insurance partner integration teams** at counterparties.
- **Account managers** at garage chains evaluating financing options.
- **Executive sponsors** considering sandbox applications for innovative products.
