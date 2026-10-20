# Modules Catalogue 141 Modules By Family

_Wave-1 expansion drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/modules_catalogue_141_modules_by_family_v3.md`. Target ~4000 words. This expansion takes the source content and develops the Theme 01 Saudi Regulatory angle in depth._

## Executive summary

SalisAuto ships **141 catalogued modules across 13 implementation phases** (with the latest engineering audit reporting **156+ modules across 14 phases**), organised here by **functional family** for sales engineers, implementation consultants, and product managers who need a per-domain view rather than a per-phase view. The families covered are Customer and Vehicle (CRM, vehicle registry, fleet), Service and Job Execution (job cards, scheduling, technician operations), Diagnostics (OBD, AI vision, predictive maintenance), Parts and Inventory (14 modules including the B2B Parts Network), Finance and Accounting (29+ modules including the 10 core bilingual Arabic/English accounting modules shipped December 2025), HR and Team Management (8 modules including the GOSI/EOS calculator), Marketing and Customer Growth (9 modules from Marketing Hub to A/B Testing), Analytics and BI (10 modules), Compliance and Safety (8 modules including ZATCA E-Invoicing and ISO 9001 QMS), AI and Automation (Phase 8 — 10 modules with documented accuracy benchmarks), Emerging Technologies (Phase 11 — 15 modules including Blockchain Service History and AR Repair), Next-Generation Technologies (Phase 10 — 15 m

## 1. Theme 01 Saudi Regulatory - regulatory and policy context

[Parts & Inventory Family](#5-parts--inventory-family) 6. [Finance & Accounting Family — 29+ Modules](#6-finance--accounting-family--29-modules) 7. [HR & Team Management Family](#7-hr--team-management-family) 8. [Marketing & Customer Growth Family](#8-marketing--customer-growth-family) 9.

## 2. Source-document key facts

[Analytics & BI Family](#9-analytics--bi-family) 10. [Compliance & Safety Family](#10-compliance--safety-family) 11. [AI & Automation Family](#11-ai--automation-family) 12. [Emerging & Next-Generation Technology Families](#12-emerging--next-generation-technology-families) 13.

## 3. Technical surface area

[Integration & Operational Excellence Families](#13-integration--operational-excellence-families) 14. [Feature Comparison vs Competitors](#14-feature-comparison-vs-competitors) 15. [Practical Use Cases — Picking the Right Module](#15-practical-use-cases--picking-the-right-module) 16. [Related Topics & Cross-References](#16-related-topics--cross-references) 17.

## 4. Operational workflows

[Sources & Further Reading](#17-sources--further-reading) Module counts vary across documentation generations because the platform has grown continuously. The reconciled view: | Source | Module Count | Phase Count | |---|---|---| | Feature Catalog (Oct 2025) | 104 modules | 8 phases | | Feature Catalog (Nov 2025) | 121–141 modules | 8–13 phases | | Engineering Audit (Mar 2026) | 156+ modules | 14 phases | The canonical count used by this document is **141 modules across 13 phases** (the consolidated catalogue). When the engineering audit refers to 156+ modules, the additional modules are Phase 14 and the latest real-time / predictive features (Service Bay Occupancy, Automated Inventory Reordering, Customer Loyalty Tiered Rewards, Workshop Calendar drag-and-drop, AR Overlay). Per-phase counts: - Phase 1 Core Foundation: 12 modules - Phase 2 Operations Excellence: 10 modules - Phase 3 Financial Management: 19 modules + 10 Core Accounting (Dec 2025) = 29 - Phase 4 Customer Experience: 11 modules - Phase 5 Team Management: 8 modules - Phase 6 Analytics & Intelligence: 10 modules - Phase 7 Franchise & Enterprise: 12 modules - Phase 8 Advanced Automation (AI): 10 modules - Phase 9 Compliance & Safety: 8 modules - Phase 10 Marketing & Growth: 9 modules - Phase 11 Emerging Technologies: 15 modules - Phase 12 Integration Ecosystem: 12 modules - Phase 13 Operational Excellence: 15 modules This document re-organises the same modules by **functional family** so a reader looking for "everything related to parts" finds it in one section rather than scattered across Phases 1, 7, 11 and 13.

## 5. Compliance and audit posture

This family handles all customer and vehicle records — the foundational CRM and vehicle-registry layer that every other module depends on. **Customer Profiles** (`/customers`) — the 360-degree customer database. Contact details, tags, segmentation, communication history, and multiple-vehicle linking. Tables: `customers`, `customer_vehicles`, `customer_communications`.

## 6. Risk and exposure analysis

Used by every front-line role. **Customer Self-Service Portal** — the B2C customer surface. Online booking, service history viewing, invoice viewing/payment, maintenance reminders, direct messaging with the garage. Mobile-responsive, WCAG 2.1 AA accessible.

## 7. Stakeholder map

Reached at the Customer Portal layout routes. **Customer Loyalty Program** (`/loyalty-program`, `/customer-loyalty`) — Bronze / Silver (5% discount) / Gold (10% discount) / Platinum (15% discount) tiers, point accrual at 1 SAR = 1 point, automatic redemption, birthday and anniversary bonuses, referral rewards. Tables: `loyaltyPrograms`, `loyaltyTiers`, `loyaltyMembers`, `loyaltyTransactions`, `loyaltyRewards`, `loyaltyRedemptions`. **Referral Management** (`/referral-program`) — unique code generation per customer, automatic discount application, conversion tracking, reward distribution.

## 8. Implementation checklist

**Customer Reviews & Ratings** (`/customer-reviews-ratings`) — aggregation from Google, Yelp, Facebook, response workflow, sentiment analysis. Backed by `phase4-customer-experience-service.ts` (484 lines). **Customer Feedback** (`/customer-feedback`) — NPS surveys, satisfaction tracking, qualitative feedback collection. **Live Service Tracking** (`/live-service-tracking`) — real-time timeline, photo/video updates, estimated completion.

## 9. KPIs and observability

Documented to reduce "where's my car?" calls by 60%. **Video Consultations** (`/video-consultations`) — Zoom/Teams meeting creation, scheduling, recording management. **Digital Signatures** — canvas signature capture for approvals on estimates, work orders, completion sign-off. Tables: `digital_signatures`, `signature_consents`.

## 10. Roadmap and open questions

**Customer LTV Analysis** (`/customer-ltv-analysis`) — spend per customer, visit frequency, churn risk, segmentation into high/medium/low value. **Customer Segmentation** — used by the marketing modules to target campaigns. **Vehicle Management** (`/vehicles`) — vehicle registry, license plate, VIN, photos and documents, odometer tracking. Tables: `vehicles`, `vehicle_service_history`, `vehicle_maintenance_schedules`.

## Practical use cases

1. **Theme 01 Saudi Regulatory compliance review** - Use this expansion to brief auditors and regulators on the Modules Catalogue 141 Modules By Family surface.
2. **Implementation partner enablement** - KSA channel partners can use this as a single-document briefing on the Modules Catalogue 141 Modules By Family module's Theme 01 Saudi Regulatory angle.
3. **Internal training** - Engineering, ops, and compliance teams can use this expansion to align on the Modules Catalogue 141 Modules By Family architecture from a Theme 01 Saudi Regulatory lens.

## Related topics

- Brief and full-topic counterparts for `Modules Catalogue 141 Modules By Family` (if canonical slots exist).
- Theme overview `00_theme_overview.md` for `theme_01_saudi_regulatory`.
- Other expansions in the same theme bucket: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`.

## Sources

- `_ORGANIZED/overview/modules_catalogue_141_modules_by_family_v3.md`

## Audiences

- Compliance officers and theme 01 saudi regulatory subject-matter experts.
- Implementation partners and KSA channel teams.
- Internal engineering, operations, and product leadership.
