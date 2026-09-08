# Brand Identity System

| | |
|---|---|
| **Audience** | Design, marketing, product, front-end engineers, print vendors |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [02_brand_voice_and_messaging.md](02_brand_voice_and_messaging.md), [03_naming_and_trademark.md](03_naming_and_trademark.md), [../08_Product_or_Service_Development/03_engineering_handbook_summary.md](../08_Product_or_Service_Development/03_engineering_handbook_summary.md), <../../Lettered_Project_Structure/F Branding and Positioning/> |

## Summary

This document describes the SALIS AUTO visual identity: the principles, architecture, logo, palette, typography, iconography, photography, motion and the surfaces the brand appears on. The sources contain two palettes, one in the brand plan and one in the shipped design system; this document states which governs where. It is the reference for anyone producing a customer-facing artefact.

## Brand principles

1. Arabic and English share visual weight; neither is an afterthought.
2. The system can be deployed by a small team without a brand agency on call.
3. Every artefact has a master file, a token and a use rule.
4. Identity holds across in-product, marketing, printed invoices and customer reports, and field collateral such as uniforms and signage.
5. Recognisable in half a second; legible at 12 px on an inexpensive Android phone.

The vision pillars (Professional, Modern, Trustworthy, Accessible) translate into hard rules: enterprise-grade compliance visible in the product, a dark-first modern design system, trust signals such as audit trails and tenant isolation, and bilingual accessible interfaces to WCAG 2.1 AA.

## Brand architecture

| Level | Name | Use |
|---|---|---|
| Master brand | SALIS AUTO (SalisAuto in product documentation) | Product, marketing, customer-facing surfaces |
| Product brand | SLIS-GMS | Contracts, technical material, engineering branches, app stores |
| Future sub-brands | SalisAuto Parts (marketplace), SalisAuto Pay (financial layer), SalisAuto Academy (training) | Endorsed: sub-brands always carry the master mark |

The endorsement model is master-brand-dominant.

## Logo system

- **Master mark.** Arabic wordmark plus Latin wordmark in one locked lockup, with vertical and horizontal variants.
- **Monogram.** The Arabic letter "س" stacked with "S" for app icons, favicons and social avatars.
- **Clear space.** Minimum padding equal to the height of the smallest character in the master mark.
- **Minimum size.** 24 px digital, 18 mm print.
- **Reversed variant.** White on brand blue; white on charcoal.
- **Do not** stretch, rotate, recolour outside the palette, or set on busy photography without a scrim.
- **Approved in-product locations.** Sidebar header and authentication screens only, from the logo asset in the client bundle.

## Colour: two palettes and which governs

The shipped Design System v14.0.0 and the commercial fact sheet use a strict logo-derived palette. The brand plan in the planning library proposes a different "oil blue and desert sand" palette. The design-system palette is what customers see and governs product and current marketing; the brand-plan palette is recorded as a proposal.

**Design System v14.0.0 (governing).**

| Token | Hex | Rule |
|---|---|---|
| Primary blue gradient | #0A5ED7 to #0BB3FF | Primary actions, success states, main CTAs |
| Deep navy | #0B1F3B | Navigation, page headers, dark surfaces |
| Action orange | #F97316 | Warnings, cautions, pending states only; never success or primary |
| Destructive | hsl(0, 62%, 54%) | Destructive actions |

The theme is dark-first and monochrome with brand accents. CSS variables declare background, foreground, card, primary, secondary, muted, accent, border and warning tokens in HSL; white-label tenants override them at the root via a tenant theme loader without touching component code.

**Brand plan proposal (not shipped).** Oil blue #1B3A57 primary, desert sand #E7A86B accent, ink #1A1F26, paper #F7F4EE, state colours for success, warning, danger and info, and a sparingly used calligraphy gold. Sources differ; the design-system palette is treated as authoritative.

## Typography

| Script | Display and body | Fallbacks |
|---|---|---|
| Latin | Inter | System sans stack |
| Arabic | IBM Plex Sans Arabic (Tajawal named as an alternative in the brand plan) | Noto Sans Arabic |
| Monospace | JetBrains Mono for code and invoice numbers | — |

The product type scale has seven blessed steps: 30 px bold page titles, 24 px bold section headers, 20 px semibold card titles, 18 px medium sub-headers, 16 px body, 14 px secondary, 12 px labels. Spacing follows a 4 px base scale (16 px standard card padding, 24 px section padding). Under Arabic, the document switches to right-to-left with mirrored layouts and flipped directional icons. Western Arabic numerals are used on stored and printed values, locale-aware in the UI; Hijri and Gregorian dates are shown together where customary.

## Iconography, photography, illustration and motion

- **Icons.** 24 px and 16 px grid, 1.5 px stroke, rounded joins; directional icons mirrored under RTL; a core set of 80 icons at GA, growing per release; sources versioned in the design repository.
- **Photography.** Real Saudi garages, owner-operators and vehicles with releases on file; no stock photography from Year 1; natural daytime warm lighting, avoiding blue-cast LED bays.
- **Illustration.** Line-led, minimal fill, brand-colour accents only; used to explain workflows, never to decorate.
- **Motion.** Easing cubic-bezier(0.2, 0, 0, 1); durations 120 ms micro, 180 ms small, 240 ms medium, 360 ms large; respects reduced-motion preferences; mirrors direction under RTL.

## Surfaces

| Surface | Treatment |
|---|---|
| App icon and splash | Monogram on brand primary; master mark on paper |
| Loading skeletons and toasts | Neutral, state colour accent only |
| Empty states | Short Arabic copy plus a line illustration |
| Invoice template (ZATCA-compliant) | Bilingual header, monogram, QR code, neutral typography |
| Quote and work-order PDFs | Branded but print-safe and neutral |
| Customer status page | Branded with the tenant's overlay |
| WhatsApp and SMS templates | Text only with a brand mention |

Tenants can upload their own logo; a small SLIS-GMS footer attribution is preserved on customer-facing surfaces and can be disabled under an Enterprise contract.

## Asset governance and KPIs

Master files live in Illustrator and Figma with SVG and PNG export packs in a versioned, immutable asset store. Updates need Design plus founder sign-off. Logo misuse is monitored and takedowns issued. An annual brand audit (April) checks every surface against the principles above. The design system itself is measured by WCAG 2.1 AA contrast verification on dark navy, keyboard focus rings, ARIA labels on icon-only buttons and skip links.

## Open items

- Retire or formally adopt the brand-plan palette so that only one palette is documented `[to confirm]`.
- Confirm whether Tajawal is used anywhere or IBM Plex Arabic is the sole Arabic family.
- Brand KPIs are referenced in the brand plan but not listed in the excerpt available; record them `[to confirm]`.
