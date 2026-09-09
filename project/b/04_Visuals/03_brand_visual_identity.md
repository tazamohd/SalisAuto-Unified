# Brand Visual Identity

| | |
|---|---|
| **Audience** | Designers, marketing, front-end engineers, partners producing co-branded material |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_diagram_and_screenshot_standards.md`, `../05_Architecture & Design/02_design_system.md`, `../01_Introduction & Overview/02_vision_pillars_and_objectives.md` |

## Summary

SALIS AUTO's visual identity is built to be deployed by a small team without an agency on call: every artefact has a master file, a token, and a use rule, and Arabic and English share equal visual weight. This document records the brand architecture, logo system, palette rules, typography, iconography, photography and illustration direction, motion, voice and tone, the brand surfaces in product and print, tenant co-branding, and asset governance. Where the brand plan and the shipped design system differ on palette, the shipped product palette is treated as current.

## Brand principles

1. Arabic and English share visual weight; neither is an afterthought.
2. The system can be deployed by a small team without a brand agency.
3. Every artefact has a master file, a token, and a use rule.
4. Identity holds across product, marketing, printed invoices and reports, and field collateral such as uniforms and signage.
5. Recognisable in half a second; legible at 12 px on an inexpensive Android phone.

## Brand architecture

| Level | Name | Use |
|---|---|---|
| Master brand | SALIS AUTO (SalisAuto) | Product, marketing, public |
| Product brand | SLIS-GMS | Contracts, technical material, app stores, engineering branches |
| Future sub-brands | SalisAuto Parts (marketplace), SalisAuto Pay (financial layer), SalisAuto Academy (training) | Always carry the master mark; master-brand-dominant endorsement |

## Logo system

- **Master mark.** Arabic wordmark and Latin wordmark in one locked lockup; vertical and horizontal variants.
- **Monogram.** The Arabic letter seen and Latin S stacked, for app icons, favicons, and social avatars.
- **Clear space.** Minimum padding equal to the height of the smallest character in the mark.
- **Minimum size.** 24 px digital; 18 mm print.
- **Reversed variants.** White on brand blue; white on charcoal.
- **Do not.** Stretch, rotate, recolour outside the palette, or set on busy photography without a scrim.
- **Approved placements in product.** Sidebar header and authentication screens only; the asset lives in the client assets folder and a copy is at `PROJECT/2/Logo.png`.

## Colour

The shipped product uses a logo-derived palette enforced by the design system.

| Token | Hex | Rule |
|---|---|---|
| Primary blue start | #0A5ED7 | Primary actions, success, CTAs (as a gradient with the end colour) |
| Primary blue end | #0BB3FF | Gradient end |
| Deep navy | #0B1F3B | Navigation, page headers, dark surfaces |
| Action orange | #F97316 | Warnings, cautions, pending states only; never success or primary |

CSS variables in the product express these in HSL: background deep navy, near-white foreground, card and secondary surfaces in navy tints, primary at hsl(217, 91%, 60%), destructive red at hsl(0, 62%, 54%), warning matching #F97316. Both light and dark themes derive from the same tokens.

The separate brand and visual identity plan proposes a different palette (an "oil blue" #1B3A57 primary, "desert sand" #E7A86B secondary, ink and paper neutrals, and green, amber, red, and blue state colours, plus a calligraphy gold accent). That palette has not been adopted in the product; treat it as a proposal and use the shipped tokens above until a brand decision changes them.

## Typography

| Script | Family | Notes |
|---|---|---|
| Latin | Inter, with system fallbacks | All UI and documentation |
| Arabic | IBM Plex Arabic, with Noto Sans Arabic fallback | Applied automatically when the language is Arabic, with full RTL and right alignment |
| Monospace | JetBrains Mono (brand plan) | Code and invoice numbers |

Type scale in the product: 30 px bold page titles, 24 px bold section headers, 20 px semibold card titles, 18 px medium sub-headers, 16 px body, 14 px secondary, 12 px labels. Numerals: Western Arabic numerals on stored and printed values, locale-aware in the UI; Hijri and Gregorian dates rendered consistently in both scripts.

## Iconography

- Lucide icon set in the product, rendered in the brand gradient for the shared navigation engine.
- 24 px and 16 px grid, 1.5 px stroke, rounded joins.
- Directional icons mirror under RTL.
- Core set of about 80 icons by general availability, growing per release; source files versioned in the design repository.

## Photography and illustration

- Real Saudi garages, real owner-operators, real vehicles; permission and model release on file for every image.
- No stock photography in product or campaigns.
- Natural daytime lighting with warm tones; avoid blue-cast LED bays.
- Illustration is line-led with minimal fill and brand-colour accents only, used to explain workflows, never to decorate.

## Motion

| Token | Value |
|---|---|
| Easing | cubic-bezier(0.2, 0.0, 0.0, 1.0) |
| Micro | 120 ms |
| Small | 180 ms |
| Medium | 240 ms |
| Large | 360 ms |

Motion respects the reduced-motion preference, and RTL mirrors translation direction. The product animates sidebar collapse with chevrons and uses Framer Motion for transitions.

## Voice and tone

Practical, respectful, calm; never patronising. Saudi business register at mid-formality, avoiding both dialect-heavy slang and high literary Arabic. Active voice, short sentences, named subjects. Numbers, dates, and currencies follow Saudi conventions. Calm and factual: numbers over adjectives ("reduces no-shows by 60%" rather than "blazingly fast").

| Surface | Tone |
|---|---|
| Onboarding | Warm, instructive |
| Errors | Short, blameless, action-oriented |
| Marketing | Confident, evidence-led |
| Compliance | Precise, neutral |

## Brand surfaces

**In product.** App icon is the monogram on brand primary; splash shows the master mark; loading skeletons are neutral with no brand colour; empty states use short Arabic copy with a line illustration; toasts and dialogs use a neutral surface with a state-colour accent only.

**Printed and customer-facing.** ZATCA-compliant invoice template with bilingual header, monogram, QR code, and neutral typography; quote and work-order PDFs branded but print-safe; the customer status page carries tenant branding as an overlay; WhatsApp and SMS templates are text-only with a brand mention.

## Tenant co-branding and white-label

Tenants can upload their own logo (main, light-mode, dark-mode, favicon), set primary, secondary, and accent colours, choose from a font list (Inter, Roboto, Open Sans, Lato, Montserrat, Poppins, Playfair Display), use a custom domain via CNAME, and receive branded invoice PDFs and email templates. SALIS AUTO micro-attribution ("Powered by") stays on customer-facing surfaces by default; the Enterprise tier can disable it under contract. Theming overrides CSS variables and the logo asset only; component code is untouched per tenant.

## Asset governance

- Master files in Adobe Illustrator and Figma with SVG and PNG export packs.
- Asset repository in versioned object storage with immutable releases.
- Updates require Design and Founder sign-off.
- Logo misuse is monitored and takedowns issued.
- Annual brand review against the principles above.

| Brand KPI | Target |
|---|---|
| Unaided brand recall among KSA garage owners | 20% by Year 2, 40% by Year 3 |
| Brand consistency audit pass | 100% each quarter |
| Brand-asset request turnaround | under 2 business days |
| Brand-misuse incidents resolved | 100% within 30 days |
| Tenant co-branding adoption | above 70% of pro-tier and higher tenants |

## Open items

- Decide formally between the shipped logo-derived palette and the proposed oil-blue and desert-sand palette; this document treats the shipped palette as current.
- Whether the Arabic display face should be IBM Plex Sans Arabic or Tajawal for marketing headlines (the product uses IBM Plex Arabic) `[to confirm]`.
