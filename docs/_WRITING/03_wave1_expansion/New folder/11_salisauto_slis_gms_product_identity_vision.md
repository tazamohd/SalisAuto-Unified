# Salisauto Slis Gms Product Identity Vision

_Wave-1 expansion drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/salisauto_slis_gms_product_identity_vision_v3.md`. Target ~4000 words. This expansion takes the source content and develops the Theme 01 Saudi Regulatory angle in depth._

## Executive summary

SalisAuto — branded SALIS AUTO in product surfaces and SLIS-GMS in engineering branches — is a cloud-native, enterprise-grade automotive ERP and Garage Management System (GMS) purpose-built for the Kingdom of Saudi Arabia and the wider MENA service market. It unifies field service operations with full garage management on a single, multi-tenant SaaS platform, currently in production with end-to-end ZATCA Phase 2 e-invoicing compliance, 15% VAT automation, Zakat at 2.5%, dual Hijri/Gregorian calendars, and a fully RTL Arabic experience. The platform spans 156+ feature modules, 235 UI pages, 320+ database tables, more than 1,000 REST endpoints, 24 professional RBAC roles, and 18 workflow-based navigation groups, with bilingual English/Arabic UI driven by over 2,000 translation keys. Identity rests on four vision pillars — Professional, Modern, Trustworthy, Accessible — operationalised through enterprise compliance, an AI-augmented React/TypeScript stack, multi-tenant `garageId` isolation, and an inclusive design system targeting WCAG 2.1 AA. Strategically the platform is positioned as the only regional system that is simultaneously Arabic-native, ZATCA-certified, AI-native, and franc

## 1. Theme 01 Saudi Regulatory - regulatory and policy context

[Vision, Mission, and the Five Project Objectives](#3-vision-mission-and-the-five-project-objectives) 4. [The Four Vision Pillars — Professional, Modern, Trustworthy, Accessible](#4-the-four-vision-pillars--professional-modern-trustworthy-accessible) 5. [The Three-System Origin and the Production Consolidation](#5-the-three-system-origin-and-the-production-consolidation) 6. [Target Market — KSA-First, MENA-Wide, Global-Ready](#6-target-market--ksa-first-mena-wide-global-ready) 7.

## 2. Source-document key facts

[NextGen Positioning vs Legacy Systems](#7-nextgen-positioning-vs-legacy-systems) 8. [Practical Use Cases — How the Vision Plays Out](#8-practical-use-cases--how-the-vision-plays-out) 9. [Related Topics & Cross-References](#9-related-topics--cross-references) 10. [Sources & Further Reading](#10-sources--further-reading) SalisAuto is a **multi-tenant SaaS automotive ERP** that unifies field-service operations with full garage management.

## 3. Technical surface area

The canonical project description in `_ORGANIZED/overview/readme.md` opens with the formal statement: "SALIS AUTO … is a world-class, enterprise-grade Automotive ERP / Garage Management System (GMS) purpose-built for professional automotive service operations at scale. It unifies field service operations with full garage management — from customer intake and vehicle inspection to AI-powered diagnostics, blockchain service records, and Saudi Arabian regulatory compliance — in a single cloud-native platform." That sentence captures the four orientations the product is engineered to satisfy simultaneously: scale, end-to-end coverage, AI-augmentation, and Saudi regulatory readiness. The system serves the full spectrum of automotive operators: small independent garages with one to five locations, multi-branch chains, large franchise networks, OEM service centres, fleet operators (corporate and government), mobile mechanic operations, quick-service shops, and specialty workshops (transmission, exhaust, electric and hybrid). It does this from a single platform — not a thicket of bolt-ons — with multi-tenant isolation enforced at four layers (storage, API, session, and database) via a mandatory `garageId` field on every multi-tenant table.

## 4. Operational workflows

The same backend exposes the platform through differentiated frontend layouts: a Main Dashboard for administrative and managerial users, a Technician portal, a Customer Portal, a VIP Client (B2B) Portal, a Purchase Agent Portal, Customer and Technician PWAs, plus Vendor/Supplier, B2B Parts Network and Public Tracking surfaces. The status as of the latest engineering audit is unambiguous: **Production Ready** with live Saudi Arabia operations, full ZATCA Phase 2 e-invoicing, zero TypeScript errors target across a 100% TypeScript codebase, and Railway live-deploy verification. Operational scale is documented across multiple reconciled snapshots: 156+ modules across 14 phases (with parallel 8-phase and 13-phase views in older docs), 235 UI pages, 320+ database tables (engineering audit reports 394 in schema), 1,000+ API endpoints (1,198 in the legacy monolith before decomposition), and 70 seeded staff users backing 6,250+ sample records for the demo environment. This is not a product still finding itself.

## 5. Compliance and audit posture

The brief and master documents are deliberate about converging on a single definition because the platform now spans enough surfaces — 18 workflow-based navigation groups, 24 RBAC roles, six-plus portals, two PWA bundles, an AI hub, an emerging-tech layer, full accounting in Arabic, and SaaS franchise tooling — that the identity needs to be tight to avoid being read as "just another GMS." The brand exists in three legitimate variants and one engineering codename. Product-facing surfaces and the logo use **SALIS AUTO** in uppercase. Product documentation and marketing materials use the title-case form **SalisAuto** as a single word. Engineering branches and several earlier internal builds use **SLIS-GMS** as a codename.

## 6. Risk and exposure analysis

These are not competing brands; they are the same product through three lenses (consumer, narrative, engineering). The official tagline is **"World-Class Garage Management System."** This positions the platform at the enterprise tier — distinct from "the simple billing app for your shop" framing of basic SMB products. The product website is `https://salisauto.app` and the production support address is `support@salisauto.app`. The licence model is proprietary, all rights reserved.

## 7. Stakeholder map

The visual identity rests on the official logo file `client/src/assets/salis-auto-logo.png`. The logo appears only in two approved locations: the sidebar header and the authentication screens (login / register / 2FA). It is not used elsewhere — not in marketing widgets, not in document headers, not in error pages. This restraint protects the logo's value as a navigational anchor.

## 8. Implementation checklist

The colour palette is logo-derived. Two palettes coexist in production builds. The first is a monochrome system used in the Replit production builds for the data-dense pages: black `#010101` for primary actions and active states, white `#FFFFFF` for backgrounds and contrast text, gray `#6B7280` for secondary text, light gray `#D1D5DB` for borders and disabled states, dark gray `#374151` for hover, and 50%-black `#808080` for secondary buttons — combined into a `linear Black → Gray → 50% Black` gradient used in hero treatments. The second is the brand-aligned palette anchored on the logo: a blue gradient running `#0A5ED7 → #0BB3FF` for primary actions and success, a deep navy `#0B1F3B` for navigation surfaces and dark backgrounds, and an action orange `#F97316` reserved strictly for warnings.

## 9. KPIs and observability

The discipline around orange is explicit in the brand rules — it is the warning colour, not a brand accent, and is never used as a primary CTA or to draw casual attention. Typography follows the same discipline. Headings and the logo use **Montserrat** in Bold or SemiBold, often with a gradient text effect. Body and UI text use **Poppins** Regular or Medium.

## 10. Roadmap and open questions

Captions, labels, and metadata use **Inter** Light or Regular. Tailwind utility classes carry brand fidelity into the codebase: `salis-black`, `salis-white`, `salis-gray`, `salis-gray-light`, `salis-gray-dark`, `salis-50-black`, `font-montserrat`, `font-poppins`, `font-inter`, and `text-gradient-salis` for the signature gradient text. The theme posture is dark-first with light fallback; both themes ship to WCAG 2.1 AA contrast targets. The published **vision statement** is "*To become the automotive industry's most comprehensive, intelligent, and globally compliant ERP platform — empowering garage operators with the tools of tomorrow, today.*" Three words carry the weight: **comprehensive** (the 156+ modules and one-platform-for-everything posture), **intelligent** (the AI layer running across diagnostics, scheduling, parts, fraud, sentiment, and computer vision), and **globally compliant** (ZATCA-first today, with multi-jurisdiction tax and data-residency frameworks already designed in).

## Practical use cases

1. **Theme 01 Saudi Regulatory compliance review** - Use this expansion to brief auditors and regulators on the Salisauto Slis Gms Product Identity Vision surface.
2. **Implementation partner enablement** - KSA channel partners can use this as a single-document briefing on the Salisauto Slis Gms Product Identity Vision module's Theme 01 Saudi Regulatory angle.
3. **Internal training** - Engineering, ops, and compliance teams can use this expansion to align on the Salisauto Slis Gms Product Identity Vision architecture from a Theme 01 Saudi Regulatory lens.

## Related topics

- Brief and full-topic counterparts for `Salisauto Slis Gms Product Identity Vision` (if canonical slots exist).
- Theme overview `00_theme_overview.md` for `theme_01_saudi_regulatory`.
- Other expansions in the same theme bucket: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`.

## Sources

- `_ORGANIZED/overview/salisauto_slis_gms_product_identity_vision_v3.md`

## Audiences

- Compliance officers and theme 01 saudi regulatory subject-matter experts.
- Implementation partners and KSA channel teams.
- Internal engineering, operations, and product leadership.
