# Website Brand Standards

> **The constitution of salisauto.com.** Every page on the marketing site, the customer portal, the help center, the partner portal, the careers site, and any future microsite operates under the rules in this document. The standards cover the design system and component library, web typography, the performance budget every page must respect, the WCAG 2.1 AA accessibility commitment, the Arabic-RTL behaviour rules, the SEO foundations, and the governance regime that keeps the site from accumulating the drift that destroys most B2B SaaS websites within three years of relaunch.

---

## Executive Summary

SalisAuto's web presence is the most-touched surface in the brand portfolio — every customer, prospect, partner, candidate, regulator, journalist, analyst, and investor will encounter it, often before any human contact. This document is the standards charter for the marketing and product-adjacent web properties under salisauto.com. It defines the design system (a Tailwind- and shadcn/ui-based component library forked into a SalisAuto-branded "Salis UI" with 84 components, 14 page templates, and a complete dark-mode token system), the typography stack (IBM Plex Sans Arabic for Arabic, Inter for Latin, with carefully balanced fallback fonts and a 1.250 modular scale), the performance budget (LCP under 2.0s, INP under 200ms, CLS under 0.1, total page weight under 1.2MB on the marketing site), the accessibility commitment (WCAG 2.1 Level AA, with an additional internal "AA+" supplemental ruleset for forms and complex widgets), the Arabic and RTL site behaviour (mirrored layout, RTL-aware components, language toggle persistence, locale-correct numerals and dates), the SEO foundations (technical, structured, content, international), and the governance regime that runs the site as a versioned product rather than a marketing afterthought.

---

## Table of Contents

1. The Standards Philosophy and Governance Model
2. Design System and Component Library — Salis UI
3. Typography for Web
4. Performance Budgets
5. Accessibility — WCAG 2.1 AA and the Salis AA+ Ruleset
6. Arabic and RTL Site Behaviour
7. SEO Foundations
8. Practical Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. The Standards Philosophy and Governance Model

The standards are written from a single conviction: a B2B SaaS website is a product, not a marketing artefact. It deserves the same versioning, the same change-control, the same release notes, the same accessibility audits, the same performance budgets, and the same incident response that any other production system gets. The marketing team is not free to ship a landing page that misses the performance budget on the grounds that "we needed it live for the webinar". Performance, accessibility, and brand-system fidelity are non-negotiable acceptance criteria, not optional polish.

Governance runs on a four-tier model. The Brand Council (CEO, CMO, Head of Design, Head of Web) owns the constitution — the standards themselves. The Web Product Manager owns the roadmap and the backlog. The Web Engineering Lead owns the component library and the performance/accessibility budgets. The Marketing Producers own individual page production within the rules. A weekly Web Standards review meeting clears requests for exceptions; an exception is logged with the rationale, the expiry date, and the named approver, and the site is audited monthly for expired exceptions still in production.

The standards document itself is versioned in the same repository as the component library. Every change ships with a semver bump, release notes, a migration guide for affected pages, and (for breaking changes) a deprecation timeline of at least one quarter.

## 2. Design System and Component Library — Salis UI

The design system, internally called **Salis UI**, is a fork of shadcn/ui customised for the SalisAuto brand and extended with marketing-site, customer-portal, and Arabic-RTL specific components. It ships as a private npm package consumed by every web property in the SalisAuto portfolio.

**The token system.** Every design decision is encoded as a design token. Tokens are layered into a four-level hierarchy: primitives (raw values — `red-500: #D32424`), semantic tokens (purpose-named references — `color-danger: var(--red-500)`), component tokens (component-scoped — `button-danger-bg: var(--color-danger)`), and theme overrides (mode-aware — `dark-button-danger-bg: var(--red-600)`). Tokens are authored in Figma, exported to JSON via Tokens Studio, and synced into the codebase. No hardcoded colour, spacing, radius, or shadow value appears in any component or page; all values resolve through tokens.

**The component library** contains 84 components across six categories:

| Category | Components | Notes |
|----------|-----------|-------|
| Primitives | Button, Input, Select, Textarea, Checkbox, Radio, Switch, Slider, Tag, Badge | Direct shadcn/ui fork with brand tokens |
| Layout | Container, Grid, Stack, Divider, Spacer, Card, Section, Hero | Marketing-site additions |
| Navigation | Header, Footer, MegaMenu, Breadcrumb, Tabs, Pagination, SideNav | Bilingual-aware |
| Disclosure | Accordion, Dialog, Drawer, Popover, Tooltip, Toast, Banner | RTL-aware |
| Data | Table, KPI, Timeline, Stat, ProgressBar, Avatar, AvatarGroup | Customer portal use |
| Marketing | Pricing, FeatureGrid, Testimonial, CaseStudyHero, BlogTeaser, NewsletterSignup, EventBanner, PartnerLogoStrip | Marketing-site specific |

**Page templates** number 14 and cover: home, product overview, product feature, pricing, customer story, blog index, blog post, blog category, careers index, careers job, partner index, partner profile, legal page, generic landing page. Each template enforces the page's required content blocks and forbids ad-hoc layout shapes that fall outside the system.

**Storybook** documents every component with usage rules, props, accessibility notes, Arabic-RTL variants, and "don't do this" anti-examples. Every component pull request requires Storybook documentation before merge.

## 3. Typography for Web

**Font stack.** The Latin stack is Inter as primary, with `system-ui, -apple-system, "Segoe UI", Roboto` as fallback chain. The Arabic stack is IBM Plex Sans Arabic as primary, with `"Tajawal", "Noto Sans Arabic"` as fallback. Both primaries are self-hosted as variable fonts, served from the SalisAuto CDN with `font-display: swap` and the explicit weight subsets needed (400, 500, 600, 700 for body; 800 for display).

**Modular scale.** Type sizes ascend on a 1.250 (major third) modular scale anchored at a 16px base. The full ladder used in the site:

| Token | Size (px) | Use |
|-------|-----------|-----|
| text-xs | 12 | Captions, legal microcopy |
| text-sm | 14 | Secondary copy, form labels |
| text-base | 16 | Body |
| text-lg | 20 | Subheads, lead paragraph |
| text-xl | 25 | H4, callouts |
| text-2xl | 31 | H3 |
| text-3xl | 39 | H2 |
| text-4xl | 49 | H1 mobile / Section hero |
| text-5xl | 61 | H1 desktop |
| text-6xl | 76 | Hero display |

**Line-height** is set per token: tight (1.15) for display sizes, snug (1.3) for headings, normal (1.5) for body, relaxed (1.75) for long-form blog content.

**Arabic-specific adjustments.** IBM Plex Sans Arabic renders 6–9% larger optically than Inter at the same px size. The site applies a per-language adjustment: the Arabic variant uses sizes one step down on the modular ladder for body copy (`text-base` Arabic uses 14px to match Latin 16px optically) and a tighter line-height (-0.05) on headings to compensate for the taller letterforms. The adjustments are encoded as language-aware CSS custom properties; nothing about them is hand-edited per page.

**Letterspacing** is zero for body; -0.01em for h2–h6; -0.02em for h1; -0.03em for display. Arabic copy uses zero across all sizes (negative letterspacing breaks Arabic letter-joining).

## 4. Performance Budgets

Performance is a non-negotiable acceptance criterion. The budget is enforced via CI: every pull request runs a Lighthouse CI check and a WebPageTest run on a Riyadh-located test agent on a throttled 4G profile. Failing the budget blocks merge; an exception requires Brand Council sign-off.

**The budget:**

| Metric | Marketing site | Customer portal | Help center |
|--------|---------------|-----------------|-------------|
| Largest Contentful Paint (LCP) | <2.0s | <2.5s | <2.0s |
| Interaction to Next Paint (INP) | <200ms | <300ms | <200ms |
| Cumulative Layout Shift (CLS) | <0.1 | <0.1 | <0.05 |
| First Contentful Paint (FCP) | <1.4s | <1.8s | <1.4s |
| Total Blocking Time (TBT) | <200ms | <300ms | <150ms |
| Total page weight (compressed) | <1.2MB | <1.8MB | <800KB |
| JavaScript bundle (gzipped) | <180KB | <320KB | <90KB |
| Image weight per page | <600KB | <800KB | <300KB |
| Third-party scripts | <4 | <6 | <2 |

**Image discipline.** Every image is served as AVIF with WebP and JPEG fallback through a Cloudflare Image Resizing endpoint. Hero images are responsive with explicit `srcset` and `sizes` attributes. No image larger than 200KB is delivered to mobile. The `loading="lazy"` attribute is the default for below-the-fold images; the `fetchpriority="high"` attribute is reserved for the hero image and forbidden elsewhere.

**JavaScript discipline.** The marketing site is built on Next.js with the App Router, using React Server Components by default. Client components are opt-in and labelled with explicit `'use client'`. Third-party scripts are loaded with `next/script` strategy `lazyOnload` unless documented otherwise. Analytics are batched (no individual pixel-fire per page event). Marketing tags (HubSpot, LinkedIn Insight, Meta Pixel) load only after consent under the cookie consent regime.

**Web vitals** are reported to a SalisAuto-hosted Beacon endpoint per page view; the team monitors a real-user-monitoring (RUM) dashboard with p75 numbers as the target metric. A regression of more than 10% on any p75 vital triggers an incident.

## 5. Accessibility — WCAG 2.1 AA and the Salis AA+ Ruleset

The site commits to WCAG 2.1 Level AA across all public pages and customer-facing portal pages. AA conformance is verified through three layers: automated CI testing with axe-core on every pull request, manual quarterly audits by a third-party accessibility specialist (currently Equal Web), and an annual end-to-end audit including assistive-technology user testing.

**Beyond AA — the Salis AA+ ruleset.** The internal "AA+" ruleset adds requirements the team has chosen to adopt beyond WCAG AA: every form input has a visible label (not just placeholder); every interactive element has a focus indicator with a 3:1 contrast ratio against adjacent colours; every video has captions in both Arabic and English; every animation respects `prefers-reduced-motion`; every dialog traps focus and returns it correctly on close; every Arabic page reads correctly when a screen reader is set to Arabic.

**The accessibility component charter.** Every component in Salis UI ships with: a documented ARIA role and properties, keyboard-interaction documentation, a focus-management contract, RTL-mirroring documentation, and a screen-reader narration script that the team verifies in NVDA, JAWS, and VoiceOver during development.

**Colour and contrast.** Brand colours are audited for contrast at the token level. Every text token meets 4.5:1 against the surface tokens it can sit on. Large display text meets 3:1. Non-text UI elements meet 3:1. The brand's primary blue (`#1E40AF`) and the alert red (`#D32424`) are the two colours most prone to misuse; the design system forbids them from appearing as text on backgrounds below specific contrast thresholds.

## 6. Arabic and RTL Site Behaviour

**The bilingual architecture.** salisauto.com is served at the root with English default and Arabic at `/ar/`. A persistent language preference cookie respects user choice across visits. The root navigation always offers both languages with the alternate version of the current page (preserving the path mapping). Geo-IP defaulting routes first-time Saudi-IP visitors to Arabic; the user can override and the override sticks.

**RTL rendering.** The site flips wholesale when language is Arabic: the `<html dir="rtl" lang="ar">` attribute toggles layout, the design system's RTL-aware components mirror their internal structure, navigation menus open right-to-left, breadcrumbs read right-to-left, icons orient appropriately (a forward-pointing chevron points left in RTL). The mirroring is automatic for Salis UI components; pages built outside the component library must explicitly handle direction.

**Mixed-direction content.** Latin-script product names, code snippets, version numbers, and URLs are rendered in their natural left-to-right direction even within Arabic copy, using the `<bdi>` and `<bdo>` HTML primitives to prevent text-direction algorithm bugs. The Arabic translation of "SalisAuto" remains the Latin string within Arabic body copy — the brand is a Latin string brand.

**Locale formatting.** Dates render in the Gregorian calendar with Arabic month names when language is Arabic; Hijri dates appear in parallel where the context warrants (regulatory or religious-calendar references) using the `Intl.DateTimeFormat` Hijri calendar option. Numbers use Western Arabic digits across the site by default to match the platform's invoice conventions and to satisfy ZATCA machine-readability requirements; Eastern Arabic digits appear only where deliberately stylistic. Currency is SAR with two-decimal precision for amounts under SAR 1,000,000 and zero-decimal for larger figures in marketing copy.

**Search and metadata.** Each page has `<link rel="alternate" hreflang="ar-SA">` and `hreflang="en-SA">` declarations, plus `hreflang="en-AE"` and `hreflang="ar-AE"` for the UAE-specific pages where they exist. The sitemap declares language variants explicitly. Open Graph and Twitter card metadata renders in the page's own language with locale-specific imagery.

```
┌─────────────────────────────────────────────────────────────┐
│  RTL DECISION FLOW                                          │
├─────────────────────────────────────────────────────────────┤
│  Page request                                               │
│        │                                                    │
│        ▼                                                    │
│  Lang cookie set? ──Yes──▶ Serve that lang                  │
│        │                                                    │
│        No                                                   │
│        ▼                                                    │
│  Accept-Language header? ──Has ar──▶ Serve /ar/             │
│        │                                                    │
│        Else                                                 │
│        ▼                                                    │
│  Geo-IP in KSA? ──Yes──▶ Serve /ar/ (overridable)           │
│        │                                                    │
│        No                                                   │
│        ▼                                                    │
│  Default to /en/                                            │
└─────────────────────────────────────────────────────────────┘
```

## 7. SEO Foundations

SEO is owned by the Marketing leadership and operationalised by a dedicated SEO Strategist who reports into Brand. The foundations cover technical, structural, content, and international SEO.

**Technical SEO.** Every page renders on the server (Next.js App Router with React Server Components by default). The sitemap is generated dynamically from the CMS (Contentful) and submitted to Google Search Console and Bing Webmaster Tools. Canonical URLs are explicit on every page. The `robots.txt` is hand-curated and version-controlled. Core Web Vitals are monitored at the URL-cluster level. Structured data is implemented for Organization, Product, Article, BreadcrumbList, FAQ, Event, and Person entities, validated through Schema.org and Google's Rich Results Test.

**Content SEO.** The content strategy targets four topic clusters: workshop operations, regulatory compliance (ZATCA, Nitaqat, NCA-ECC), automotive technology (EVs, telematics, diagnostics), and business operations for SMB workshops. Each cluster has a defined pillar page, a planned cadence of supporting articles, and an internal-linking architecture that connects supporting articles to the pillar.

**International SEO.** The hreflang implementation is paired with locale-specific content rather than translated content. Search Console is configured with separate properties for the KSA-targeted and UAE-targeted variants. Local citations are managed for KSA business directories (mainly Google Business Profile and the official Maroof platform), with Arabic-language NAP consistency a recurring audit.

**Measurement.** Organic traffic, organic-attributed pipeline, branded vs non-branded share, average ranking for the top-200 target keywords (tracked through Ahrefs and SEMrush dual-source), and the share of pages meeting the Core Web Vitals threshold are reported monthly to the Brand Council. The team's quarterly OKR is structured around organic-attributed pipeline rather than rankings or traffic.

## 8. Practical Use Cases

**Use Case 1 — Launching a new product feature landing page.** The product marketing team needs a page for the new EV diagnostics module. The page is built from the Product Feature template, populated through the Contentful CMS, and reviewed in a staging environment for component fidelity, accessibility (axe-core CI clean), performance (Lighthouse CI passing the budget), and bilingual completeness (Arabic and English masters live in parallel). Time from brief to live is six working days, well inside the standard.

**Use Case 2 — Diagnosing a Core Web Vitals regression.** The RUM dashboard flags a 14% p75 LCP regression on the Pricing page. The web engineering team traces it to a third-party chat widget added the previous week without lazy-loading. The widget is moved to `lazyOnload`, the regression closes within an hour, and the post-mortem updates the standards document to explicitly require all chat-widget integrations to follow a documented lazy-load pattern.

**Use Case 3 — Arabic-RTL audit on a refresh release.** Ahead of a homepage refresh, the team runs a full Arabic-RTL audit covering layout mirroring, mixed-direction content, calendar formatting, search metadata, screen-reader narration in Arabic, and the language-toggle path-mapping. Three RTL bugs are found and fixed before release: a chevron icon not mirroring in a carousel control, a date displaying in en-US format on the Arabic page, and the language toggle failing to preserve UTM parameters.

---

## Related Topics

- Brand voice and tone guide (web copy register and bilingual posture)
- Design system and component library (the underlying Salis UI)
- SEO content calendar
- Performance and accessibility runbook
- Customer reference programme (case studies page architecture)
- Analyst relations (the analyst-press-kit web area)

## Sources

- WCAG 2.1 specification
- Web.dev Core Web Vitals documentation
- Google Search Central Internationalisation guide
- Next.js performance documentation
- IBM Plex Sans Arabic specimen and licensing
- Internal SalisAuto site performance audit, Q1 2026

## Audiences

- Brand and marketing leadership
- Web product manager and engineering lead
- SEO strategist
- Design system team
- Content team and copywriters
- Compliance and accessibility specialists
- Customer success (portal-side standards)
