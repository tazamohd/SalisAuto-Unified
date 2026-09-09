# Contract Templates Overview

| | |
|---|---|
| **Audience** | General Counsel, founder, GTM lead, procurement and function leads, Head of People, investors' counsel |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_ip_strategy.md`, `03_trademark_and_brand_protection.md`, `../04_Investor_and_Legal_Documents/`, `../09_Security_Compliance_and_Governance/`, `../10_Customer_Support_and_Experience/` |

## Summary

SALIS AUTO maintains a standard contract library so that every customer, vendor, employee, investor and partner relationship starts from a reviewed, versioned template rather than a one-off draft. This overview lists the five template families, what each template must contain, the tier-based SLA terms that customer paper references, who may sign what, and how long records are kept. Templates are reviewed annually by the General Counsel; the executed copies live in the contract lifecycle management (CLM) system.

## 1. The five template families

| Family | Templates |
|---|---|
| Customer | Master Services Agreement (MSA); Order form; Pilot agreement; Data Processing Addendum (DPA), PDPL-compliant; SLA per tier; Customer reference and case-study consent |
| Vendor | Procurement MSA; NDA (mutual or one-way); Vendor-side DPA; Statement of Work (SOW) |
| People | Offer letter (KSA labour-law compliant); Employment contract (open-ended or fixed-term); IP assignment; Confidentiality; Equity grant agreement; Probation review form; Termination letter with rights notice |
| Investor | SAFE or convertible note (pre-seed); Series subscription agreement (seed onward); Shareholders' agreement; Side letters; Information rights agreement; Board observer letter |
| Partnership | Reseller agreement; Trusted accountant programme agreement; Channel referral agreement; Co-marketing agreement |

## 2. Customer paper: what the MSA and DPA must cover

The MSA is the umbrella; order forms attach tier, seats, term and price; the DPA and SLA are schedules.

| Clause area | Requirement |
|---|---|
| Tenancy and data ownership | Customer owns its garage data; SALIS AUTO processes it within its `garageId`-isolated tenant; export on termination |
| Data protection | PDPL roles (controller and processor), Saudi data residency, sub-processor list, breach notification timelines, retention and deletion |
| E-invoicing | ZATCA Phase 2 obligations, the customer's responsibility for master data accuracy, 5-year invoice archival on the platform |
| Service levels | Reference to the tier SLA schedule (section 3) |
| Fees and tax | Monthly or annual billing; VAT 15% shown separately; setup fees for configuration, data migration and training |
| Term and termination | Auto-renewal, notice periods, suspension for non-payment, data return window |
| Liability | Cap tied to fees paid; carve-outs for confidentiality and data-protection breaches |
| Governing law | Saudi law and courts unless negotiated for enterprise or cross-border accounts |

The pilot agreement is a short-form MSA for time-boxed trials with a conversion clause; the reference consent template is what allows a garage's name, logo and results to appear in case studies.

## 3. SLA schedule by tier

| Term | Basic | Standard | Premium |
|---|---|---|---|
| Monthly uptime commitment | 99.5% | 99.9% | 99.95% |
| Maximum monthly downtime | about 3.6 hours | about 43 minutes | about 22 minutes |
| Service credit on breach | 5% of monthly fee | 10% | 15% |
| P1 response (production SLA) | 24 hours | 8 hours | 2 hours |
| P2 response | 48 hours | 24 hours | 8 hours |
| P3 and P4 response | 5 business days | 3 business days | 1 business day |

Notes for drafters:

- The sales and legal template variant carries faster targets (Severity 1: Basic 2 hours in business hours, Standard 1 hour 24/7, Premium 30 minutes 24/7). The production SLA effective 1 April 2026 is the binding one; the template numbers are a discrepancy to reconcile before the next template revision.
- Uptime is calculated as (total minutes minus downtime minutes) divided by total minutes; announced maintenance windows are excluded.
- P1 means a complete outage or critical functionality unavailable to all users (platform down, authentication failure, database unavailable).
- Performance commitments: 95th-percentile API response under 500 ms, 99th-percentile database query under 2 s, sync latency at most 5 s, infrastructure provisioned with 30% headroom.
- Enterprise and franchise accounts negotiate custom terms on top of Premium: dedicated customer success manager, quarterly account reviews, white-label deployment.

## 4. People, investor and partnership paper

People templates must comply with Saudi labour law and support Nitaqat and GOSI reporting; the IP assignment and confidentiality documents are signed at hire, never afterwards. Equity grants reference the ESOP plan and the cap table of record.

Investor templates follow the standard progression: SAFE or convertible at pre-seed, a series subscription agreement plus shareholders' agreement from seed, with side letters, information rights and board observer letters as negotiated. The shareholders' agreement is where the right of first refusal and observer rights assumed by the succession plan must appear.

Partnership templates cover the reseller and referral channels and the trusted accountant programme. Each defines territory, margin or referral fee, brand-use rules (see `03_trademark_and_brand_protection.md`), and data-handling limits.

## 5. Signing authority and execution

| Contract | Signatory |
|---|---|
| Any contract above SAR 100K | CEO |
| Customer contracts up to SAR 100K | GTM lead |
| Vendor contracts up to SAR 50K | Function lead |
| People contracts | CEO until a Head of People is hired |
| Customer contracts above SAR 1M during founder absence | Acting CEO with board notification |

All signatures go through an e-signature platform and the executed copy is archived in the CLM. No contract is valid on a verbal or chat approval.

## 6. Records retention

| Record | Retention |
|---|---|
| Corporate documents | Permanent |
| Contracts | 10 years after termination |
| Financial and tax records | 10 years (KSA minimum) |
| ZATCA invoice archive | 10 years (the product itself guarantees 5-year tenant archival; corporate retention is longer) |
| HR records | 7 years after termination |
| General correspondence | 3 years |
| Marketing assets | Until superseded |

## 7. Template governance

1. General Counsel owns the library and reviews every template annually.
2. Any deviation from a template on a live deal is logged as a negotiated exception with the reason.
3. Exceptions that recur three times become a template change.
4. Template versions are numbered; the order form states which MSA and SLA versions apply.

## Open items

- Reconcile the two sets of support response targets (production SLA versus sales template) and retire one `[to confirm]`.
- Confirm the CLM and e-signature platforms in use.
- Confirm the Saudi data-residency wording in the DPA against the current hosting region `[to confirm]`.
- Add a Kiosk and Customer Portal end-user terms template for garage customers using tenant-branded portals.
