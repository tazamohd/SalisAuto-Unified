# Compliance Bundle Overview

| | |
|---|---|
| **Audience** | Compliance officers, procurement, legal counsel, executives |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_zatca_vat_and_zakat_compliance.md`, `03_pdpl_data_protection.md`, `04_labour_law_gosi_and_nitaqat.md` |

## Summary

SALIS AUTO was built for Saudi regulation rather than adapted to it. This overview maps the obligations that apply, distinguishes ours from our tenants', and says where each is addressed.

## The regulatory map

| Body or framework | Obligation | Applies to |
|---|---|---|
| Tax and customs authority | E-invoicing under Phase 2, VAT at 15 percent, Zakat at 2.5 percent, five-year invoice retention | Both. Tenants issue the invoices; we provide the compliant mechanism |
| Personal Data Protection Law | Lawful basis, consent, subject rights, retention limits, breach notification | Both. We process on tenants' behalf; tenants control their customers' data |
| National cybersecurity controls | Governance, defence, resilience, third-party risk | Primarily us, as the platform operator |
| AI ethics principles | Human oversight, transparency, fairness, accountability | Us, for the intelligence layer |
| Central bank | Payments regulation | Us and our payment partners |
| Commerce ministry | Consumer protection: clear pricing, estimates, complaint handling | Tenants, supported by the estimate and approval workflow |
| Municipal authority | Premises licensing | Tenants |
| Labour and social development | Employment law, contracts, wages, end of service | Both, separately |
| Social insurance | Registration and contributions | Both, separately |
| Saudization framework | National employment ratios | Both, separately |
| Trade single window | Customs and import processes | Tenants importing parts |

## Ours versus theirs

The distinction matters in a procurement conversation and is frequently muddled.

**Our obligations** concern operating a multi-tenant platform: securing it, protecting the personal data we process, governing the intelligence layer, and meeting our own tax and employment duties as a company.

**Our tenants' obligations** concern running a garage: issuing compliant invoices, protecting their customers' data, licensing their premises, and employing people lawfully.

**Where they meet** is the mechanism. A tenant must issue a compliant invoice; we must make that possible, correct, and auditable. A tenant must honour a data subject's request; we must give them the means to.

## How the platform addresses each

| Obligation | Mechanism |
|---|---|
| E-invoicing | Validation, code generation, and clearance submission built into the invoicing flow, with correction rather than deletion |
| VAT | Calculated per line automatically at 15 percent; registration number held per tenant |
| Zakat | Supported in the accounting module |
| Records retention | Five-year invoice archival; immutable audit trail; hash-chained service history |
| Personal data | Consent capture, subject access and deletion handling, documented retention, minimisation in processing |
| Security controls | Access control, encryption, logging, monitoring, third-party review, mapped to the national essential controls |
| AI governance | Internal framework aligned to the national principles, with human decision points designed into features |
| Consumer protection | Estimate and approval workflow, so work proceeds only on approved lines, with a documented trail |
| Employment | Contracts, wages, leave, end of service, social insurance, and ratio tracking in the people modules |

## Using this pack in an evaluation

| Question you were asked | Read |
|---|---|
| "Are you compliant with e-invoicing?" | The tax document |
| "How do you handle personal data?" | The data protection document |
| "What about our employment obligations?" | The labour document |
| "Can we see your agreements?" | The templates index |
| "What security certifications do you hold?" | The security specification in the pack `f`, and note that certification status is point-in-time |

## What this pack does not do

It does not constitute legal advice. It does not discharge a tenant's obligations. It does not assert certification status, which changes and is stated separately. And it does not replace verification: regulation in this area moves, particularly on e-invoicing phases, so any statement here should be checked against current published guidance before being relied on in a contract or a filing.

## Open items

- Current certification and attestation status `[to confirm]`.
- Confirm which regulators the company itself is directly registered with, as distinct from those affecting tenants `[to confirm]`.
- Confirm the date of the most recent regulatory review of this pack `[to confirm]`.
