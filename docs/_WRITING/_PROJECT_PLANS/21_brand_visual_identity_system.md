# 21 — Brand & Visual Identity System

## 1. Brand-system principles

1. Arabic and English share visual weight; neither is an afterthought.
2. The system is built to be deployed by a small team without a brand agency on call.
3. Every artefact has a master file, a token, and a use rule.
4. Identity holds across in-product, marketing, packaging (printed invoices, branded customer reports), and field collateral (uniforms, signage).
5. Recognizable in 0.5 seconds; legible at 12 px on an inexpensive Android.

## 2. Brand architecture

- **Master brand:** SalisAuto
- **Product brand:** SLIS-GMS (used inside contracts, technical material, app stores)
- **Sub-brands (future):** SalisAuto Parts (marketplace), SalisAuto Pay (financial layer), SalisAuto Academy (training)
- **Endorsement model:** master-brand-dominant; sub-brands always carry the master mark

## 3. Logo system

- **Master mark.** Arabic wordmark + Latin wordmark in a single locked lockup; vertical and horizontal variants.
- **Monogram.** Single-letter "س" + "S" stacked for app icons, favicons, social avatars.
- **Clear space.** Minimum padding equal to the height of the master mark's smallest character.
- **Minimum size.** 24 px digital; 18 mm print.
- **Reversed variant.** White on brand-blue, white on charcoal.
- **Do-nots:** stretch, rotate, recolor outside the palette, set on busy photography without a scrim.

## 4. Color palette

| Token | Use | Hex | Notes |
|---|---|---|---|
| brand/primary | Primary CTA, brand surfaces | #1B3A57 | "Oil blue" |
| brand/secondary | Accent | #E7A86B | "Desert sand" |
| neutral/ink | Body text | #1A1F26 | |
| neutral/paper | Surface | #F7F4EE | |
| state/success | Confirmation | #2A8A3E | |
| state/warning | Caution | #C28B00 | |
| state/danger | Destructive | #B23A48 | |
| state/info | Informational | #2C6BB0 | |
| accent/calligraphy | Hero accents only | #C9A86A | Used sparingly |

WCAG AA contrast verified across all combinations of text and surface.

## 5. Typography

- **Arabic display:** "IBM Plex Sans Arabic" or "Tajawal" (heading + display)
- **Arabic body:** matching family at body weight
- **Latin display:** "Inter" (or "IBM Plex Sans") at heading weight
- **Latin body:** matching family at body weight
- **Monospace:** "JetBrains Mono" for code / invoice numbers
- **Hijri / Gregorian numerals:** consistent across both scripts; Western Arabic numerals on stored / printed values, locale-aware in UI

Type scale (rem-based) and line-height rules documented in `_design_system/typography.md`.

## 6. Iconography

- 24 px and 16 px grid; 1.5 px stroke; rounded joins
- Directional icons mirrored under RTL
- A core set of 80 icons by GA, growing per release
- Photoshop / Illustrator / Figma source files versioned in the design repo

## 7. Photography & illustration direction

- Photography: real Saudi garages, real owner-operators, real vehicles; permission and model release on file for every image
- No stock photos in product or campaigns from Y1 onward
- Lighting: natural daytime, warm tones; avoid blue-cast LED bays
- Illustration: line-led, minimal fill, brand-color accents only; used to explain workflows, never to decorate

## 8. Motion

- Easing token: cubic-bezier(0.2, 0.0, 0.0, 1.0)
- Durations: micro 120 ms, small 180 ms, medium 240 ms, large 360 ms
- Motion respects `prefers-reduced-motion`
- RTL motion mirrors translation direction

## 9. Voice & tone

- Practical, respectful, calm; never patronising
- Saudi business register; mid-formality
- Avoids dialect-heavy slang and high MSA poetry alike
- Active voice; short sentences; named subjects
- Numbers, dates, and currencies follow Saudi conventions
- Tone modulates by surface:
  - Onboarding: warm, instructive
  - Errors: short, blameless, action-oriented
  - Marketing: confident, evidence-led
  - Compliance: precise, neutral

Sample do / don't pairs documented in `_brand/voice.md`.

## 10. In-product brand surfaces

- App icon: monogram on brand-primary
- Splash: master mark on paper
- Loading skeletons: neutral, no brand color
- Empty states: short Arabic copy + line-illustration matched to brand palette
- Toasts and dialogs: neutral surface, state color accent only

## 11. Printed / customer-facing brand surfaces

- Invoice template (ZATCA-compliant) — bilingual header, monogram, QR code, neutral typography
- Quote and work-order PDFs — branded but neutral; print-safe
- Customer status page (web) — branded with tenant branding overlay
- WhatsApp / SMS templates — text only with brand mention

## 12. Tenant co-branding

- Tenants can upload their own logo
- SLIS-GMS micro-attribution preserved (small footer mark) on customer-facing surfaces
- Enterprise tier can disable micro-attribution under contract

## 13. Asset governance

- Master files: Adobe Illustrator + Figma + svg + png export packs
- Asset repo: object-storage versioned; immutable releases
- Updates require Design + Founder sign-off
- Logo abuse monitored; takedowns issued for misuse
- Annual brand review against principles in §1

## 14. Brand KPIs

| KPI | Target |
|---|---|
| Brand recall (unaided, KSA garage owners surveyed) | 20% by Y2, 40% by Y3 |
| Brand consistency audit pass | 100% per quarter |
| Brand-asset request turnaround | < 2 business days |
| Brand-misuse incidents resolved | 100% within 30 days |
| Tenant co-branding adoption | > 70% of Pro+ tenants |
