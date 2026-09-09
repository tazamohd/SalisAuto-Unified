# Brand Brief Template

| | |
|---|---|
| **Audience** | Marketing lead, product designer, agencies and freelancers, anyone producing branded assets |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_messaging_matrix_template.md`, `../Stage_N_Pitch_Video_Pack/03_production_checklist.md`, `/c/docs/_WRITING/_PROJECT_PLANS/21_brand_visual_identity_system.md`, `/c/docs/_WRITING/design/salisauto_design_brief_for_claude.md` |

## Summary
The brand brief is the one document an agency, freelancer, or new designer needs to produce on-brand work without a brand manager on call. It fixes architecture, positioning, pillars, logo rules, palette, typography, imagery, motion, and governance. The worked example is the SALIS AUTO brand as defined in the visual identity plan, with the fact-sheet palette as the current reference.

## Purpose and when to use
Write it in Stage F before any campaign, website, or print work. Attach it to every external creative brief. Review annually at the April brand audit and whenever a sub-brand is launched.

## Fill-in structure

| Section | What to capture |
|---|---|
| 1. Brand architecture | Master brand, product brand, sub-brands, endorsement model |
| 2. Positioning and pillars | One-line position; three to five pillars with the product rule each implies |
| 3. Logo system | Master mark, monogram, clear space, minimum size, reversed variant, do-nots |
| 4. Colour palette | Tokens, hex, use, accessibility check |
| 5. Typography | Arabic and Latin families for display and body; monospace; numeral rules |
| 6. Iconography and illustration | Grid, stroke, RTL mirroring, illustration style |
| 7. Photography | Subject, lighting, releases, stock policy |
| 8. Motion | Duration, easing, reduced-motion rule |
| 9. Surfaces | In-product, printed, tenant co-branding |
| 10. Governance | Master files, asset library, approval, KPIs |

## SALIS AUTO worked example

### 1. Brand architecture
- Master brand: SalisAuto (written SALIS AUTO in headings).
- Product brand: SLIS-GMS, used in contracts, technical material, app stores.
- Future sub-brands: SalisAuto Parts (marketplace), SalisAuto Pay (financial layer), SalisAuto Academy (training). Master-brand-dominant endorsement; sub-brands always carry the master mark.

### 2. Positioning and pillars
Tagline: "World-Class Garage Management System." Position: the Arabic-first, ZATCA-native operating system for the Saudi aftermarket.

| Pillar | Product rule it implies |
|---|---|
| Professional | Enterprise-grade compliance stack (ZATCA Phase 2, VAT 15%, Zakat 2.5%, GOSI, audit trails) |
| Modern | React 18 dark-first Design System v14.0.0, real-time updates, AI throughout |
| Trustworthy | Multi-tenant isolation, RBAC across 24 roles, SHA-256 blockchain service history, 5-year invoice archival |
| Accessible | Bilingual EN/AR with full RTL, Hijri and Gregorian, WCAG 2.1 AA, mobile-first PWA |

Brand-system principles: Arabic and English share visual weight; the system is deployable by a small team without an agency; every artefact has a master file, a token, and a use rule; recognisable in 0.5 seconds and legible at 12 px on an inexpensive Android.

### 3. Logo system
- Master mark: Arabic wordmark plus Latin wordmark in one locked lockup; vertical and horizontal variants.
- Monogram: stacked Arabic "س" and Latin "S" for app icons, favicons, social avatars.
- Clear space: the height of the smallest character in the master mark. Minimum size 24 px digital, 18 mm print.
- Reversed: white on brand blue, white on charcoal.
- Do not stretch, rotate, recolour outside the palette, or set on busy photography without a scrim.
- Approved in-product locations: sidebar header and auth screens (`client/src/assets/salis-auto-logo.png`).

### 4. Colour palette (authoritative: product fact sheet)
| Token | Hex | Use |
|---|---|---|
| brand/primary gradient | #0A5ED7 to #0BB3FF | Primary actions, success, brand surfaces |
| brand/navy | #0B1F3B | Navigation, dark surfaces |
| action/orange | #F97316 | Warnings and CTAs only |
| neutrals | Monochrome scale, dark-first | Text and surfaces |

Discrepancy note: the visual identity plan proposes an alternative palette ("oil blue" #1B3A57, "desert sand" #E7A86B, paper #F7F4EE, state colours). The logo-derived palette above is what the shipped product and fact sheet use; treat the plan palette as a proposal `[to confirm]`. All text and surface combinations must pass WCAG AA contrast.

### 5. Typography
- Arabic display and body: IBM Plex Sans Arabic or Tajawal.
- Latin display and body: Inter or IBM Plex Sans.
- Monospace: JetBrains Mono for code and invoice numbers.
- Numerals: Western Arabic numerals on stored and printed values; locale-aware in the UI.

### 6. Iconography and illustration
24 px and 16 px grids, 1.5 px stroke, rounded joins; directional icons mirrored under RTL; core set of 80 icons by GA. Illustration is line-led with minimal fill and brand-colour accents, used to explain workflows, never to decorate.

### 7. Photography
Real Saudi garages, real owner-operators, real vehicles, with model and location releases on file. No stock photography from Year 1 onward. Natural daytime warm lighting; avoid blue-cast LED bays.

### 8. Motion
Purposeful transitions on compositor-friendly properties; honour reduced-motion settings; durations and easing tokens live in the design system `[to confirm values]`.

### 9. Surfaces
In-product (dashboard, portals, PWA), printed (ZATCA invoices, customer reports), field collateral (uniforms, signage), and tenant co-branding where a garage's own logo appears alongside the master mark within set rules.

### 10. Governance
Master files versioned in the design repository; asset library with use rules; annual brand audit each April; brand KPIs tracked (unaided recall, consistency score across surfaces).

## Open items
- Resolve which palette is canonical for marketing surfaces versus in-product `[to confirm]`.
- Publish the motion tokens and reduced-motion rule from the design system `[to confirm]`.
