# Salisauto Master Design Brief For Claude Design

_Wave-2 discovery doc drafted on 2026-06-18 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/salisauto_master_design_brief_for_claude_design.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

_A single drop-in brief covering everything Claude needs to design any SalisAuto surface: web admin (six portals), bilingual marketing site, and mobile apps. Last updated 2026-06-15._ --- This brief is structured so you can either paste it whole into a design conversation with Claude, or quote specific sections when designing a single screen. The fastest workflow: 1. **For any design task**, paste Sections 1-7 (Product overview through Design tokens) so Claude has the brand, voice, and constraints. **For a specific surface**, also paste the relevant section: web admin (Section 8), mobile apps (Section 9), or marketing site (Section 10). **For a specific screen**, use the ready-to-paste prompt templates in Section 14 - fill in the bracketed variables and send.

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/salisauto_master_design_brief_for_claude_design.md` as material that belongs in theme `theme_01_saudi_regulatory` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

**For Saudi compliance UI** (ZATCA, Hijri, TRN, bilingual), always include Section 11 - the product is KSA-first and skipping this leads to designs that fail at submission. Tell Claude up-front: "Generate the design as a high-fidelity Figma-ready spec OR as runnable React + Tailwind + shadcn/ui code. Match the stack and tokens in this brief exactly. Do not invent colors or fonts outside the listed tokens.

## Connection to the parent theme

RTL/Arabic mirroring is mandatory for any user-facing screen." --- **SalisAuto** is the Arabic-native, AI-native automotive ERP built for Saudi Arabia and the wider MENA region. It is the operating system for an auto workshop, dealership service centre, fleet operator, or franchise network - replacing 10-15 disconnected tools (scheduling app, work-order tool, parts catalogue, accounting package, HR system, customer comms, analytics) with one platform. The product surface: - **141+ modules** across 13 implementation phases (156+ in latest engineering audit). - **320+ database tables**, multi-tenant with branch isolation.

## Differences from existing wave-1 expansions

- **24 professional roles** with 2,500+ permissions. - **Six portals**: Admin Dashboard, Technician, Customer, Purchase Agent, Client (B2B), Parts Network. - **Bilingual EN + AR with full RTL** on day one; roadmap adds Urdu, Hindi, Tagalog, Bengali, Indonesian for the South-Asian Gulf-garage workforce. - **ZATCA-certified** for Phase 1 (QR-coded e-invoices) and Phase 2 (real-time cryptographic stamping).

## Open questions raised

- **15% Saudi VAT, 2.5% Zakat, 15-digit TRN** wired into the accounting and invoice modules. - **Hijri + Gregorian dual-calendar** rendering on every customer-facing document. - **AI features**: GPT-powered diagnostics, smart job assignment (94% accuracy), predictive maintenance (89% accuracy), AI parts recommender, intelligent price optimiser. **Key positioning line:** _Built for Saudi Arabia.

## Recommended next steps

AI-native._ **Status:** Production Ready for KSA market. --- SalisAuto is an enterprise-grade operating system, not a consumer app. The brand voice is calm, technical, confident, and Arabic-first. It treats workshop owners and technicians as professionals, not consumers to be entertained.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_01_saudi_regulatory` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/salisauto_master_design_brief_for_claude_design.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
