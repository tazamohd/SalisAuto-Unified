# Visual Asset Library

> **The full visual identity system for marketing-facing surfaces.** Logo variants and exact usage specs, the extended brand colour palette (with marketing-context expansions beyond the in-product UI palette), photography guidelines (with a deliberate commitment to real Saudi garages and authentic representation including women in the Saudi automotive workforce), iconography that pairs cleanly with the in-product shadcn/Lucide set, illustration style guide, marketing typography hierarchy (which differs from the in-product hierarchy), and the asset CDN structure that makes everything findable, versioned, and revocable.

---

## Executive Summary

The visual asset library defines every visual artefact that the SalisAuto brand puts in front of a human eye outside the logged-in product experience. It inherits the core palette and logo from the product UI design system but extends both substantially for marketing contexts, because a marketing surface — a tradeshow banner, a billboard, a printed flyer, a magazine spread, a YouTube end-screen — has lighting, scale, format and audience constraints that the in-product theme cannot satisfy. The library specifies five logo lockup variants (full horizontal, stacked, monochrome dark, monochrome light, icon-only mark) with exact clear-space rules, minimum sizes, and safe-zone guards; an extended palette of 14 colours organised into primary, secondary, accent, neutral, and semantic groups with both HEX and CMYK values for print fidelity; a photography style that prioritises real Saudi garages over generic stock and that explicitly includes Saudi women in the automotive workforce alongside men, reflecting the Vision 2030 labour-force shift; an iconography system that uses Lucide as the in-product set and adds a marketing icon set (heavier weight, more decorative) for use on landing pages and decks; an illustration style guide with two distinct illustration families (technical diagrams and brand storytelling); a marketing typography hierarchy that scales Inter and IBM Plex Arabic for display contexts beyond what the in-product hierarchy needs; and a CDN structure that publishes every asset under a versioned, role-permissioned URL with full audit history. The result is a library that scales from a single sales engineer needing a logo file for a coffee-shop pitch to a global PR agency producing a full event-launch press kit.

---

## Table of Contents

1. Logo System — Variants, Specs, and Usage Rules
2. Colour Palette — Extended for Marketing Surfaces
3. Photography Guidelines — Real Saudi Garages and Authentic Representation
4. Iconography — In-Product Pairing with Marketing Extension
5. Illustration Style Guide
6. Typography Hierarchy for Marketing
7. Asset CDN Structure and Versioning
8. Co-Branding and Partner-Asset Rules
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. Logo System — Variants, Specs, and Usage Rules

The SalisAuto logo system ships in five canonical variants. Each variant has a single approved source file in the DAM with multiple format exports (SVG for web and Figma, PDF for print, PNG at 1x/2x/3x for raster contexts, EPS for legacy production vendors).

### 1.1 The Five Variants

| Variant | File slug | Primary use cases | Constraints |
|---------|-----------|-------------------|-------------|
| **Full horizontal lockup** | `logo-horizontal` | Website header, email signature, business cards, letterhead, sales-deck cover | Wordmark right of icon mark, all on one baseline |
| **Stacked lockup** | `logo-stacked` | Square social avatars, mobile-app splash, square ad units, narrow vertical banners | Icon mark above wordmark, centre-aligned |
| **Monochrome dark** | `logo-mono-dark` | Light-background contexts where the gradient is impractical (newspaper print, fax letterhead, fax line drawings, embroidery) | Pure `#0B1F3B` deep navy, no gradient |
| **Monochrome light** | `logo-mono-light` | Dark-background photo overlays, video end-cards, dark booth fascias, low-fidelity print | Pure `#FFFFFF` white, no gradient |
| **Icon-only mark** | `logo-mark` | Favicons, app icons, social profile photos at small size, on-product loading splash | Square format, no wordmark |

### 1.2 Clear Space and Minimum Sizes

Every logo variant requires a clear-space margin around it equal to **one half the icon-mark height (½ × H)**. No competing graphic, text, or image may enter that zone. The clear-space rule is the single most-violated logo rule across organisations and is therefore made explicit on the master logo file with a visible bounding-box guide layer.

| Variant | Minimum width (digital) | Minimum width (print) |
|---------|------------------------|------------------------|
| Full horizontal | 120 px | 30 mm |
| Stacked | 80 px | 20 mm |
| Icon-only | 24 px | 8 mm |

Below these sizes the logo is no longer legible and a different variant must be used (drop down to icon-only if even the icon won't render at minimum, omit the logo entirely).

### 1.3 Backgrounds and Contrast

The full-colour gradient logo (`logo-horizontal` and `logo-stacked` default exports) requires a background luminance that contrasts at minimum WCAG AA against both gradient endpoints (`#0A5ED7` and `#0BB3FF`). Approved backgrounds: pure white, brand deep navy `#0B1F3B`, neutral light `#F8FAFC`, and neutral dark `#0F172A`. Any other background requires monochrome variants.

The logo never sits on a busy photograph without a translucent backplate. When placed over photography, the photo gets a 40% dark overlay (or 40% light overlay for monochrome-light variant) to satisfy the contrast and clear-space rules.

### 1.4 Forbidden Manipulations

- No stretching, skewing, or distorting the lockup.
- No rotating the logo.
- No outlining or adding strokes.
- No drop shadows or glow effects.
- No changing colours within the gradient or substituting the gradient for a flat colour (use monochrome variants instead).
- No animating the logo except in approved motion-design contexts using the official animated logo file (`logo-mark-animated.lottie`).
- No co-mingling the wordmark with another brand's wordmark in the same lockup. Co-branding uses the partnership rule in section 8.

### 1.5 Logo File Inventory

| File | Format | Purpose |
|------|--------|---------|
| `logo-horizontal-color.svg` | SVG | Default web use |
| `logo-horizontal-color@1x.png`, `@2x.png`, `@3x.png` | PNG | Raster web/email |
| `logo-horizontal-color.pdf` | PDF | Print, decks |
| `logo-horizontal-color.eps` | EPS | Legacy print vendors |
| `logo-stacked-color.svg/png/pdf/eps` | Multi | Square contexts |
| `logo-mono-dark.svg/png/pdf` | Multi | Light-bg mono |
| `logo-mono-light.svg/png/pdf` | Multi | Dark-bg mono |
| `logo-mark-color.svg/png/pdf` | Multi | Icon only, colour |
| `logo-mark-mono-dark.svg/png` | Multi | Icon mono dark |
| `logo-mark-mono-light.svg/png` | Multi | Icon mono light |
| `logo-mark-animated.lottie` | Lottie | Motion contexts |
| `logo-favicon.ico` + `favicon-16.png`, `favicon-32.png`, `favicon-180.png`, `favicon-512.png` | Mixed | Browser, iOS, Android |

## 2. Colour Palette — Extended for Marketing Surfaces

The in-product palette (four colours: primary blue gradient endpoints, deep navy, action orange) is intentionally minimal for UI consistency. Marketing surfaces require an extended palette: print-fidelity values, semantic colours for data viz, neutrals for typography hierarchy, accent colours for campaign differentiation.

### 2.1 The Extended Palette — 14 Colours

| Group | Name | HEX | RGB | CMYK | Pantone (approx) |
|-------|------|-----|-----|------|------------------|
| **Primary** | Brand Blue Start | `#0A5ED7` | 10 / 94 / 215 | 95 / 70 / 0 / 0 | 285 C |
| **Primary** | Brand Blue End | `#0BB3FF` | 11 / 179 / 255 | 70 / 15 / 0 / 0 | 299 C |
| **Primary** | Deep Navy | `#0B1F3B` | 11 / 31 / 59 | 100 / 80 / 30 / 75 | 282 C |
| **Primary** | Action Orange | `#F97316` | 249 / 115 / 22 | 0 / 65 / 90 / 0 | 1655 C |
| **Secondary** | Warm Sand | `#E8D7B7` | 232 / 215 / 183 | 5 / 10 / 25 / 0 | 7501 C |
| **Secondary** | Steel Grey | `#475569` | 71 / 85 / 105 | 60 / 45 / 30 / 25 | Cool Grey 11 C |
| **Accent** | Mint Success | `#10B981` | 16 / 185 / 129 | 75 / 0 / 60 / 0 | 7480 C |
| **Accent** | Coral Alert | `#EF4444` | 239 / 68 / 68 | 0 / 85 / 80 / 0 | 178 C |
| **Accent** | Royal Purple | `#7C3AED` | 124 / 58 / 237 | 70 / 80 / 0 / 0 | 2725 C |
| **Neutral** | Off-White | `#F8FAFC` | 248 / 250 / 252 | 2 / 1 / 0 / 0 | n/a |
| **Neutral** | Light Grey | `#E2E8F0` | 226 / 232 / 240 | 10 / 5 / 0 / 5 | Cool Grey 1 C |
| **Neutral** | Mid Grey | `#94A3B8` | 148 / 163 / 184 | 40 / 25 / 15 / 15 | Cool Grey 6 C |
| **Neutral** | Charcoal | `#1E293B` | 30 / 41 / 59 | 90 / 75 / 50 / 60 | Black 6 C |
| **Neutral** | True Black | `#000000` | 0 / 0 / 0 | 0 / 0 / 0 / 100 | Black C |

### 2.2 Usage Rules

- **The blue gradient** is reserved for primary CTAs and brand-hero moments. Marketing decks use the gradient on the title slide and section dividers; body slides use brand blue as flat solid (`#0A5ED7`) or steel grey.
- **Deep navy** is the default dark background for marketing collateral and the in-product theme.
- **Action orange** in marketing carries the same warning semantic as in-product, with one addition: it appears in campaign accents for "urgency" or "limited-time" messaging where a deliberate alarm note is intended. It never replaces blue for primary actions.
- **Warm sand** is a marketing-only colour that does not appear in the product. It is used to soften high-contrast layouts (sales one-pagers, customer-story spreads) and to signal sections about Saudi-specific topics where a regional warmth is appropriate.
- **Mint, coral, royal purple** are reserved for data-visualisation accents and campaign differentiation. They appear in marketing infographics, blog hero illustrations, and pitch-deck charts. They do not appear in the product UI.
- **The neutral ramp** (off-white → true black) provides the typography and surface hierarchy for marketing collateral. Body type sits at charcoal `#1E293B` on off-white `#F8FAFC` for printed/printlike contexts and at off-white on deep navy for screen-dark contexts.

### 2.3 Print Fidelity Notes

CMYK values are colour-managed approximations. Production runs of high-value collateral (booth wall vinyl, executive print materials) use Pantone spot colour for brand blue endpoints (285 C and 299 C) when budget permits. The action orange spot-colour match (1655 C) is reserved for cover-stock print only; CMYK process is sufficient for inside spreads.

For digital advertising units (Google, Meta, LinkedIn ad creative), colour profile is sRGB IEC61966-2.1 with no embedded profile tags to maximise cross-platform consistency.

## 3. Photography Guidelines — Real Saudi Garages and Authentic Representation

Photography is where SaaS marketing most often goes wrong. Generic stock photos of clean Western workshops with white-collared technicians smiling at a clipboard signal nothing of substance and read as inauthentic to any KSA buyer who has been inside a real garage. SalisAuto's photography is a deliberate brand asset that signals "we know what your workshop actually looks like."

### 3.1 Photography Principles

1. **Real Saudi garages over stock.** Every photograph used in primary marketing surfaces (website, sales decks, case studies, press releases) is shot in a real customer workshop in the Kingdom, with the workshop's permission and a release on file. Stock photography is permitted only for secondary surfaces (blog illustrations, social-post background fillers) and only when no equivalent real photograph exists.

2. **Authentic representation of the Saudi automotive workforce.** This includes:
 - **Saudi women in technical and management roles.** Vision 2030's labour-force reform has brought women into the automotive sector in measurable numbers — service advisors, finance managers, parts coordinators, and increasingly technicians. The photography deliberately includes women across these roles, not as token presence in a single staged photo but distributed across the asset library. The brand does not perform representation; it documents the workforce as it actually is.
 - **Saudi-national and expatriate workforce.** The Saudi automotive workforce is multinational. Photography reflects this honestly — a Saudi service advisor, a Filipino diagnostic technician, an Egyptian parts manager, an Indian fleet coordinator. Avoid the trope of "the Saudi business owner and his foreign workers"; show colleagues working alongside each other.
 - **Age range.** Workshop owners in KSA span from second-generation 28-year-old founders to 65-year-old patriarchs of family businesses. Photography spans the range.

3. **Working environments, not staged scenes.** Photographs depict actual work happening — a technician reading a diagnostic tablet, a service advisor on a phone call at a real desk with a real KSA-format ID lying on the counter, parts in actual storage, a customer in actual conversation. No clean-room studio shots, no posed handshakes, no fake-laughing-at-the-laptop tropes.

4. **Modesty and dignity in dress.** Workshop attire is documented honestly — coveralls, branded polos, traditional thobes for owners and managers, hijab for many of the women in service-advisor or finance roles, professional business attire for executive subjects. The photography never asks subjects to dress in ways inconsistent with their daily practice.

5. **Lighting and colour grading.** Natural light where possible; the harsh fluorescent of a garage is allowed and embraced. The colour grade is slightly cool (toward the brand blue), with shadows pulled up so dark areas of overalls and equipment retain detail. No heavy filters, no Instagram-style aesthetic processing.

### 3.2 Photography Use Cases and Required Shots

| Surface | Required photo type | Min resolution |
|---------|---------------------|----------------|
| Website hero | Wide environmental shot of a workshop floor with the platform visible on a tablet or monitor in frame | 3840 × 2160 |
| Customer-story spread | Portrait of customer subject + environmental context shot + product-in-use shot | 2400 × 1600 |
| Sales-deck section opener | Workshop environmental shot | 1920 × 1080 |
| Social-post (Instagram) | Square or 4:5 portrait of subject or scene | 1080 × 1080 (or 1080 × 1350) |
| LinkedIn post | 4:5 or 1.91:1 environmental shot | 1200 × 1500 (or 1200 × 627) |
| Press release | Portrait + environmental + product-in-use | 3000 × 2000 |
| Executive bio | Studio or professional environmental portrait | 1200 × 1500 |

### 3.3 Photography Release Process

Every customer subject who appears identifiably in a photograph signs a written release granting SalisAuto rights to use the photograph in marketing materials globally and in perpetuity, with a revocation clause that allows the subject to request removal from active surfaces within 30 days of written request. Children are never photographed in marketing materials. Religious or political symbols visible in the frame are reviewed before publication.

### 3.4 Photography Vendor List

The brand bible maintains a list of three approved photography vendors based in KSA (one in Riyadh, one in Jeddah, one in Eastern Province) who have signed master photography agreements and understand the brand's representation principles. Vendor details live in the DAM, not in this public document.

## 4. Iconography — In-Product Pairing with Marketing Extension

SalisAuto uses two icon families for two different jobs.

### 4.1 In-Product Icons — Lucide

The product UI uses Lucide (the open-source icon set that ships with shadcn/ui) at a consistent 24 × 24 px size, 1.5 px stroke weight, with `currentColor` for theme-aware tinting. Lucide icons appear in navigation, buttons, table headers, status badges, and inline copy. The icon vocabulary is documented in the in-product design system and is not duplicated here.

### 4.2 Marketing Icons — Brand Extension Set

Marketing surfaces need icons that are bolder, larger, and more decorative than Lucide's UI-tuned set. The brand maintains a marketing icon set of approximately 60 icons drawn in-house in a consistent style:

- **Stroke weight:** 2.5 px (vs Lucide's 1.5 px) for visual presence at larger display sizes.
- **Size baseline:** 64 × 64 px master, exported at 32/48/64/96/128 for print and screen.
- **Corner radius:** 2 px on enclosed strokes (vs Lucide's 1 px), giving a slightly softer feel.
- **Fill style:** Outline-only by default; filled variants exist for emphasis use cases.
- **Colour:** Single-colour at brand blue `#0A5ED7` by default; deep navy for monochrome lockups; can be filled with gradient for hero illustrations.

The marketing icon set covers the canonical SalisAuto concept vocabulary: workshop, technician, service advisor, job card, vehicle, customer, appointment, invoice, parts, inventory, dashboard, report, integration, security, AI, mobile app, multi-location, fleet, ZATCA, WhatsApp, and so on. The set is published as a Figma library and as individual SVG/PDF files.

### 4.3 Icon Pairing Rules

- A single marketing surface uses one icon family — never mixed Lucide + marketing in the same composition.
- Marketing decks and one-pagers use the marketing set.
- In-product screenshots embedded in marketing materials retain Lucide icons (those are screenshots, not freshly composed graphics).

## 5. Illustration Style Guide

Illustration carries an emotional and conceptual register that photography cannot reach. SalisAuto uses illustration in two distinct families with non-overlapping use cases.

### 5.1 Family A — Technical Diagrams

Used for: architecture diagrams, integration flow charts, workflow visualisations in sales decks, blog explainers, white-paper figures.

- **Style:** Flat geometric, two-colour (deep navy + brand blue gradient), white or off-white background.
- **Linework:** 2 px stroke, rounded line ends.
- **Typography in diagram:** Inter regular 12 px for labels, Inter semibold 14 px for headings.
- **Iconography:** Marketing icon set for nodes.
- **Examples:** the ZATCA e-invoice flow diagram, the 18-nav-group sitemap, the integration map showing platform connections to WhatsApp/Twilio/HubSpot/QuickBooks etc.

### 5.2 Family B — Brand Storytelling Illustration

Used for: blog hero images, social hero graphics, marketing landing pages, customer-story openers, event-collateral background art.

- **Style:** Semi-abstract editorial illustration, three-colour minimum (brand blue + warm sand + a campaign accent), with subtle gradients and shading.
- **Subject matter:** Conceptual rather than literal — "the workshop as a system" depicted as interconnected nodes; "the data flow" as light moving through a stylised pipeline; "the technician's day" as a quiet humanised scene.
- **Mood:** Slightly optimistic, never cartoonish. Avoids the over-flat "Corporate Memphis" style that has saturated B2B SaaS.
- **Vendor:** Family B illustrations are commissioned from one of two approved illustrators on retainer; they are not produced in-house unless an in-house illustrator joins the team.

### 5.3 Illustration Anti-Patterns

- No cartoon mascots.
- No generic "tech glow" particle backgrounds.
- No stock illustration sites for primary marketing surfaces.
- No mixing the two families in a single composition.

## 6. Typography Hierarchy for Marketing

The in-product typography (documented in `_ORGANIZED/product_features/ui_design_system_and_components.md`) is engineered for screen reading at small-to-medium sizes on a dark background. Marketing typography needs to scale up to display sizes for hero contexts and down to caption sizes for printed materials. The hierarchy below extends the in-product hierarchy.

### 6.1 Font Pair

- **Latin:** Inter (weights 300 Light, 400 Regular, 500 Medium, 600 Semibold, 700 Bold, 800 ExtraBold).
- **Arabic:** IBM Plex Arabic (weights 300, 400, 500, 600, 700).

Both fonts are licensed under SIL Open Font License and self-hosted on the asset CDN with `font-display: swap` for web contexts.

### 6.2 Marketing Type Scale

| Tier | Name | Inter size / weight | IBM Plex Arabic size / weight | Use cases |
|------|------|---------------------|------------------------------|-----------|
| 1 | Display XL | 72 px / 800 | 76 px / 700 | Website hero, billboard, booth fascia |
| 2 | Display L | 56 px / 700 | 60 px / 700 | Landing-page hero, deck title slide |
| 3 | Display M | 40 px / 700 | 44 px / 700 | Section hero, one-pager title |
| 4 | H1 | 32 px / 700 | 36 px / 700 | Blog title, deck section opener |
| 5 | H2 | 24 px / 600 | 28 px / 600 | Subsection, card title |
| 6 | H3 | 20 px / 600 | 22 px / 600 | Tertiary heading |
| 7 | Body L | 18 px / 400 | 20 px / 400 | Marketing body, intro paragraph |
| 8 | Body | 16 px / 400 | 17 px / 400 | Standard body |
| 9 | Body S | 14 px / 400 | 15 px / 400 | Caption, legal, footer |
| 10 | Eyebrow | 12 px / 600 / uppercase / tracking-wide | 13 px / 600 / no tracking change | Section labels |

Arabic sizes are consistently 1–4 px larger than Latin sizes at the same tier because IBM Plex Arabic's optical size requires slightly more pixels to achieve equivalent reading comfort.

### 6.3 Line Height and Tracking

- Display tiers: line-height 1.05, tracking -0.02em (Latin); line-height 1.3, tracking normal (Arabic — never apply Latin-style tracking adjustments to Arabic).
- Body tiers: line-height 1.5 (Latin); line-height 1.7 (Arabic, accommodating ascenders and descenders).
- Eyebrow tier: line-height 1.2, letter-spacing 0.08em (Latin only — Arabic eyebrows do not get letter-spacing).

### 6.4 Bilingual Layout

For surfaces that show Arabic and English in the same composition (an LR/RL bilingual hero, a side-by-side comparison): Arabic occupies the right column with RTL flow; English occupies the left column with LTR flow; both use the same type hierarchy tier; the visual baseline aligns at the top of the cap-height. Bilingual hero compositions never stack one language above the other vertically — that arrangement implies hierarchy and the brand treats both languages as peers.

## 7. Asset CDN Structure and Versioning

Every visual asset lives at a versioned, role-permissioned URL.

### 7.1 URL Convention

```
https://cdn.salis.auto/brand/{category}/{slug}/{version}/{filename}
```

- `{category}` — One of: `logos`, `colors`, `photography`, `icons`, `illustrations`, `typography`, `templates`.
- `{slug}` — The asset slug, e.g., `logo-horizontal-color`, `workshop-jeddah-bayfront`, `marketing-icon-set`.
- `{version}` — Semver-like version, e.g., `v3-2-1`. Major versions reflect breaking changes (new logo redesign), minor versions reflect additions, patches are touch-up fixes.
- `{filename}` — The specific file, e.g., `logo-horizontal-color.svg`.

Example: `https://cdn.salis.auto/brand/logos/logo-horizontal-color/v3-2-1/logo-horizontal-color.svg`

### 7.2 Versioning and Deprecation

When an asset is updated, the new version is published alongside the old. A deprecation notice is added to the old version's metadata indicating the successor URL and a sunset date (default 12 months). Asset Librarian publishes a weekly digest of changes. External consumers (PR vendors, partners) are notified of deprecations 90 days in advance.

### 7.3 Permissions Tiers

| Tier | Access | Examples |
|------|--------|----------|
| **Public** | Open URL, no auth | Logo files, brand-colour reference page, press kit |
| **Partner** | Token-signed URL with partner ID | Co-branded templates, partner-deck variants |
| **Internal** | SSO-protected | Working files, unreleased campaign assets |
| **Confidential** | Internal + named-individual ACL | Pre-announcement collateral, executive-only briefings |

### 7.4 Asset Metadata Standard

Each asset's metadata record includes: title, category, slug, version, file format, dimensions/colour-mode, language (where applicable), associated brand-bible section, primary use cases, deprecated-flag, deprecation-successor, contributor, approval-date, expiration-date (for time-limited assets like campaign hero art), license terms (for third-party-licensed assets), and a checksum.

## 8. Co-Branding and Partner-Asset Rules

When SalisAuto co-presents with a partner — a parts supplier, an OEM, an integration partner, a co-marketing event sponsor — the visual rules are:

- **Logo placement.** Equal visual weight. SalisAuto on the left in LTR layouts, on the right in RTL layouts. Separator is a vertical 1 px line in `Mid Grey #94A3B8`, with 24 px clear space on either side.
- **No co-mingled lockups.** A combined "SalisAuto + Partner" wordmark is never created. The two logos sit alongside each other but remain independent.
- **Colour palettes coexist.** The partner's brand colour can appear in a co-branded asset alongside SalisAuto's brand blue; both palettes are respected in their respective sections.
- **Typography defaults to SalisAuto's hierarchy** in materials produced by SalisAuto and to the partner's hierarchy in materials produced by the partner; co-produced materials require an explicit per-asset agreement on hierarchy.
- **Approval flow.** Every co-branded asset goes through the Brand Council review (see `00_theme_overview.md` section 4) before publication.

## 9. Use Cases

**Use case 1: A booth designer for Automechanika Riyadh needs the largest-format logo files for a 3 × 4 m fascia wall.** They request the vector PDF master from the DAM at the `logos/logo-horizontal-color/v3-2-1/` path, validate Pantone 285 C and 299 C spot-colour specs against the booth printer's capabilities, and produce a brand-accurate booth fascia without back-and-forth.

**Use case 2: A blog post on Saudi women in the automotive workforce.** The content writer pulls four photographs from the DAM tagged `photography/representation/women-in-workforce/`, all already released, with locations spanning Riyadh, Jeddah, and Dammam. The post ships with authentic photography instead of stock.

**Use case 3: A sales engineer building a custom deck for a fleet prospect.** They pull marketing icons for "fleet," "predictive maintenance," and "multi-location dashboard" from the marketing-icon Figma library, set type at the marketing H2 size for slide titles, and produce a deck that visually matches the rest of the SalisAuto sales arsenal.

**Use case 4: A partner integration announcement.** The partner-marketing manager builds a co-branded LinkedIn post using the partner-tier templates, validates the dual-logo layout with the rules in section 8, and routes through Brand Council for sign-off before publication.

**Use case 5: An external press vendor needs a transparent-PNG icon-only logo at 48 × 48 for a publication's article header.** They pull from `logos/logo-mark-color/v3-2-1/` at the 48 px export, drop into the article CMS, and the favicon-sized appearance is correct.

## 10. Related Topics

- `00_theme_overview.md` — Asset taxonomy and governance.
- `01_brand_voice_and_tone_guide.md` — Voice rules that pair with visuals.
- `07_sales_collateral.md` — Concrete decks and one-pagers using this visual system.
- `08_press_pr_kit.md` — Headshots and press-photo specifications.
- `09_event_marketing_playbook.md` — Booth design standards drawing on this library.
- `_ORGANIZED/product_features/ui_design_system_and_components.md` — Source for in-product visual language.

## 11. Sources

- `_ORGANIZED/product_features/ui_design_system_and_components.md`
- Industry references: Stripe brand guidelines, Linear brand guidelines, Figma brand assets, GitHub Octicons (public), Lucide icon library.
- KSA market reference: Saudi Vision 2030 workforce participation reporting (Quality of Life Program and Human Capability Development Program).

## 12. Audiences

- Brand designer (primary owner).
- Marketing producers (deck builders, social designers, web designers).
- External design and production vendors.
- Photography vendors.
- Print vendors.
- Booth and event production teams.
- Partners producing co-branded materials.
- PR agencies receiving asset packages.
