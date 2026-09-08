# Stage F Checklist — Branding and Positioning

| | |
|---|---|
| **Audience** | Marketing Lead, Product Designer, Founder/CEO |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `02_stage_worksheet.md`, `../K Sales and Marketing/01_stage_checklist.md`, `../../Complete_Project_Business_Development/06_Branding_and_Identity_Development`, `../../05_Product_Architecture_and_Design` |

## Summary
The brand gate checks that the company can be recognized in half a second, read at small sizes on an inexpensive Android phone, and written for by anyone on the team without a single editor as bottleneck. Arabic and English must share visual weight; neither may be an afterthought.

## Entry criteria
- Stage B competitor position and Stage C expansion sequence are signed.
- A product designer fluent in Arabic is available, in-house or contracted.
- Trademark search from Stage E is complete.

## Deliverables checklist

| # | Deliverable | Owner role | Exit criteria | Evidence required | Gate | Status |
|---|---|---|---|---|---|---|
| F1 | Brand architecture | Marketing Lead | Master brand, product brand, and future sub-brands with endorsement rule | Architecture page | Gate | |
| F2 | Positioning statement | Founder/CEO | One sentence naming audience, category, differentiator, and proof | Statement with per-competitor lines | Gate | |
| F3 | Logo system | Product Designer | Master lockup, monogram, reversed variant, clear space, minimum sizes, do-nots | Logo sheet with source files | Gate | |
| F4 | Colour palette tokens | Product Designer | Every colour has a token, a use rule, and verified AA contrast | Token table | Gate | |
| F5 | Typography system | Product Designer | Arabic and Latin display and body pairings, monospace, numeral rules | Type page | Gate | |
| F6 | Iconography rules | Product Designer | Grid, stroke, RTL mirroring rule, core set size | Icon sheet | | |
| F7 | Voice and tone manual | Marketing Lead | Voice principles fixed; tone modulated per surface with do/don't pairs in Arabic and English | Voice manual | Gate | |
| F8 | Asset placement rules | Product Designer | Approved locations for logo in product and print | Rules page | | |
| F9 | Brand audit cadence | Marketing Lead | Annual audit date and checklist | Calendar entry | | |
| F10 | Design-system linkage | Tech Lead | Tokens map to the product design-system version | Mapping note | Gate | |

## Exit gate
All Gate rows Done and F4 tokens are the same values used by the product design system. A brand that differs between the website and the app fails the gate.

## Sign-off

| Role | Name | Date | Decision |
|---|---|---|---|
| Founder/CEO | | | Approve / Revise |
| Marketing Lead | | | |
| Product Designer | | | |

## Worked example: how SALIS AUTO passed this gate

| Row | What SALIS AUTO recorded |
|---|---|
| F1 | Master brand SALIS AUTO; product brand SLIS-GMS in contracts, technical material, and engineering branches; future sub-brands for parts marketplace, payments, and academy carry the master mark |
| F2 | The only regional platform that is Arabic-native, ZATCA-certified out of the box, AI-native, and multi-tenant franchise-ready |
| F3 | Logo asset used in the sidebar header and auth screens only; Arabic plus Latin lockup; monogram for app icons |
| F4 | Blue gradient #0A5ED7 to #0BB3FF for primary actions and success; deep navy #0B1F3B for navigation and dark surfaces; action orange #F97316 reserved for warnings and CTAs; dark-first theme; WCAG 2.1 AA target |
| F5 | Arabic display and body in a Saudi-friendly sans family; Latin in a matching sans; monospace for invoice numbers; Western Arabic numerals on stored and printed values |
| F7 | Voice: practical, respectful, calm, specific, never patronising, Saudi mid-formal business register; tone modulated for onboarding, errors, marketing, compliance, customer success, press, internal |
| F10 | Design System v14.0.0, shadcn/ui on Tailwind, dark-first |

## Common failure modes
- English copy written first and translated, so the Arabic reads like a government letter.
- Orange used for decoration, diluting its warning meaning.
- Two palettes in circulation because the brand guide and the code base were never reconciled.

## Open items
- Source discrepancy: the brand identity plan describes an "oil blue" #1B3A57 and "desert sand" #E7A86B palette, while the product fact sheet and design brief use the logo-derived blue gradient and navy; the fact-sheet palette is treated as current `[to confirm]`.
- Confirm the exact Arabic and Latin typefaces in the shipped design system.
