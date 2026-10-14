# Assumptions and decisions

Recorded 2026-10-02. Each line is a decision taken without asking, so production was not blocked.
Change any of them by editing `data/` or the generator named, then rebuilding.

## Identity

| # | Decision | Source / reason |
|---|---|---|
| A1 | Brand name **SALIS AUTO** / **سلس أوتو**; parent company **SALISCO** / **ساليسكو** | Latest explicit fix, commit #71 (2026-09-27): "Fix brand name from ساليس أوتو to سلس أوتو" |
| A2 | Logo = the original artwork `sites/salisauto/assets/logo-*.svg`, copied unchanged (SHA-256 in `brand/logo/SHA256SUMS.txt`) | User instruction to keep the main logo unchanged; the redrawn kit is an optional alternate and is not used |
| A3 | The Arabic logo draft (`logo-arabic-*.svg`, wordmark «سلس اوتو» without hamza) is **not used**; the Arabic name appears as live Noto Sans Arabic text | Conflicts with A1; artwork must not be overwritten. Listed as *needs correction* in INVENTORY.md |
| A4 | Colours read from `app/src/styles/tokens/colors.css` at build time (copy in `brand/tokens.json`) | Product tokens are the approved identity; the press-kit palette (#1B4F9C …) is older |
| A5 | No green, red, yellow, purple, pink or teal in brand graphics. Die-line guides use the printer convention magenta, on the non-printing Guides layer only | Product colour law; guides are not artwork |
| A6 | Arabic font **Noto Sans Arabic**; Latin **Montserrat** (display) + **Inter** (body); **JetBrains Mono** for identifiers | `docs/brand-guidelines.md` + product typography tokens; the press kit's IBM Plex Sans Arabic is retired |
| A7 | Logo minimum 30 mm print / 120 px screen; clear space = 25% of logo height. The 40 mm stamp is a documented exception | `docs/brand-guidelines.md` §4 ("one icon height" applied to the lockup) |

## Content and claims

| # | Decision | Source / reason |
|---|---|---|
| C1 | Product wording is **"built and tested — pre-launch"** | No production environment; NO-GO verification; see `handoff/CLAIMS_EVIDENCE.md` |
| C2 | Integrations shown with verified status only (ZATCA Phase 1 implemented; Phase 2 built, pending onboarding; SMS/WhatsApp/payments planned) | Repository evidence |
| C3 | No pricing anywhere: decks use "Talk to sales"; WhatsApp cards say "Price on request — SAMPLE" | Brief; no approved price list |
| C4 | Testimonials and results are fictional and labelled on the artwork | Brief |
| C5 | The sample offer post is marked "SAMPLE OFFER — NOT LIVE" and requires full terms | `LEGAL_REVIEW_REQUIRED.md`: no promotions without terms |
| C6 | Store frames are pre-launch mockups; no store badges, ratings or availability | App not published (`native-build.ts`) |
| C7 | Screens in decks, posts, frames and reels are real product UI captured on demo data | `brand/screenshots/MANIFEST.json` |
| C8 | Workshop forms carry the SALIS AUTO identity with company fields from `data/`. A workshop that licenses the templates replaces the company data | Brief asks for workshop documents under this brand |
| C9 | Invoice, receipt and job card are **layouts**; legal tax invoices must come from a ZATCA-compliant e-invoicing system. QR areas are labelled placeholders | Brief; no fake compliance QR |

## Print and production

| # | Decision |
|---|---|
| P1 | All sizes, bleed and safe areas in `data/printer-assumptions.json` are assumptions pending a printer |
| P2 | Masters stay RGB. CMYK files are soft proofs with **Artifex CMYK SWOP Profile**, the only CMYK profile available on the build machine |
| P3 | Pantone: pending a physical proof; none specified |
| P4 | Booth wall assumed 3000 × 2500 mm in three 1000 mm panels (a 3 × 3 m footprint does not fix wall height or panel sizes) |
| P5 | Plate-frame window assumed 520 × 110 mm; Saudi plate types and frame mouldings vary |
| P6 | Thermal receipt printable width 72 mm default (also rendered at 64 and 48 mm) |

## Tooling

| # | Decision |
|---|---|
| T1 | No Keynote, Figma or Canva tooling or access: PPTX/SVG supplied with import instructions; no native .key/.fig/Canva files are claimed |
| T2 | Word totals are pre-computed by the generator (integer halalas); Word does not recalculate. The HTML receipt recalculates in JavaScript and is tested |
| T3 | No music in videos: no licensed track available |
| T4 | Platform sizes: Apple and Google Play verified on 2026-10-02; Instagram, LinkedIn and WhatsApp are assumed working dimensions (see `handoff/PLATFORM_SPECS.md`) |
