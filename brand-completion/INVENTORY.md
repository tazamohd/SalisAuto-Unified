# Inventory of existing brand assets (inspected 2026-10-02)

Classification: **Reusable** (used as-is) · **Needs correction** · **Missing** (created in this package) · **Blocked** (cannot be completed without outside input).

| Asset | Location | Class | Notes |
|---|---|---|---|
| Primary logo, full colour and reversed (EN) | `sites/salisauto/assets/logo-full-colour.svg`, `logo-reversed-white.svg` | **Reusable** | Copied unchanged to `brand/logo/` (SHA-256 recorded) |
| Logo one-colour variants (EN) | `docs/brand-kit/logo-original/logo_en_mono-*.svg` | **Reusable** | Fill-only recolours of the original paths |
| Arabic logo draft | `sites/salisauto/assets/logo-arabic-*.svg`, `docs/brand-kit/logo-original/logo_ar_*` | **Needs correction** | Wordmark reads «سلس اوتو»; approved name is «سلس أوتو» (#71). Traced draft awaiting a type designer. Not used |
| Redrawn logo system | `docs/brand-kit/logo-redrawn/` | Reusable (alternate only) | Not the main logo; not used in this package |
| SALISCO wordmark | `sites/salisco/salisco-wordmark.svg` | Reusable | Live Montserrat text; outline before print |
| Colour tokens | `app/src/styles/tokens/colors.css` | **Reusable — source of truth** | Read at build time |
| Typography tokens | `app/src/styles/tokens/typography.css`, `docs/brand-guidelines.md` | Reusable | Montserrat / Inter / Noto Sans Arabic / JetBrains Mono |
| Product guidelines | `docs/brand-guidelines.md` | Reusable | Extended by `guidelines/BRAND_GUIDELINES.md` |
| Press kit | `docs/marketing/press-kit.md` | **Needs correction** | Old palette (#1B4F9C, green, red), IBM Plex Sans Arabic, unsupported claims. Corrected copy: `brand/press-kit/press-kit_corrected.md` (original untouched) |
| Brand toolkit, round 1–2 | `tools/brand-identity/` | **Needs correction** | Several templates claim "ZATCA-compliant from day one", "Phase 1 and 2", "SMS-verified signature". Marked superseded in its README; replaced by this package |
| App icons / favicons | `app/public/`, `docs/brand-kit/icons/` | Reusable | Not changed here |
| Site share image | `sites/salisauto/assets/og-image.png` | Reusable | |
| Product screenshots | none in repo | **Missing → created** | Captured from the real app on demo data: `brand/screenshots/` |
| Photography | none supplied | **Blocked** | Shot list + labelled placeholders in the guidelines |
| Shared sample data | none | **Missing → created** | `data/` |
| Word / PowerPoint templates with RTL, workshop forms, receipt, signatures, newsletter | partial (round-2 Office files had claims issues) | **Missing → created** | `editable/office/`, `editable/receipt/`, `editable/email/` |
| Customer-facing, event, social, store, WhatsApp, carousel, motion, Lottie | partial (round 1–2 HTML pages) | **Missing → created** | Rebuilt as editable SVG/PPTX/HTML/JSON with claims checked |
| Printer specifications, die-lines, ICC press profile | none | **Blocked** | Assumptions recorded; `handoff/PRINTER_HANDOFF.md` lists what the printer must supply |
| Native Keynote / Figma / Canva files | — | **Blocked** | No tooling or account access; PPTX/SVG with import instructions instead |
| Licensed music | — | **Blocked** | Videos are silent |
