# Documentation Branding, Marketing, SEO and Discoverability

## Executive Summary

Documentation is often treated as plumbing — necessary but invisible. For SalisAuto / SLIS-GMS, documentation is a product. It is the first place a developer goes when evaluating our API; the place customers send their fleet ops team; the place prospective partners audit before signing. If our docs cannot be found on Google, do not look like the rest of our brand, or read like they were written by a different company than the one that sold the demo, we lose. This document specifies the SalisAuto documentation brand and discoverability strategy: visual identity in docs, voice and tone, SEO for technical content, social and email distribution, analytics, A/B testing of doc pages, and the governance that keeps docs marketing without becoming marketing-fluff.

## Table of Contents

1. Docs as Product
2. Visual Identity in Documentation
3. Voice, Tone and Bilingual Adaptation
4. SEO for Technical Documentation
5. Distribution: Social, Email, Community
6. Analytics, A/B Testing and Iteration
7. Use Cases, Related Topics, Sources, Audiences

---

## 1. Docs as Product

Stripe, Twilio and DigitalOcean built market positions partly through documentation excellence. Customers chose them because the docs reduced perceived risk: "I can understand this, I can build with it, I can answer my team's questions". SalisAuto's market is different (KSA automotive, bilingual, partner-heavy) but the principle is identical.

Treating docs as product means:

- A product manager owns the docs.
- The docs have OKRs (traffic, completion, support-ticket deflection).
- The docs ship to a release cadence.
- Quality is measured (page-level satisfaction, time to first success).
- The docs team includes writers, engineers, designers and analysts.

The investment is meaningful. SalisAuto allocates ~6% of platform R&D to docs — comparable to public-cloud benchmarks. Returns are direct: every developer who self-serves is a developer who didn't open a support ticket.

## 2. Visual Identity in Documentation

### Coherence with brand

The docs site uses the SalisAuto brand system: type, color, logo, iconography, photography style. A user moving from salisauto.sa to docs.salisauto.sa should feel they didn't leave.

### Specifics

- **Logo** in the header, links to docs home.
- **Type:** Inter (English) / IBM Plex Sans Arabic — same as brand.
- **Color palette:** deep teal accents on key UI, sand for callouts, warm grey for body.
- **Code blocks:** dark theme by default, light theme switchable. Syntax highlighting that respects color-blind users.
- **Diagrams:** drawn in the SalisAuto stencil (custom Excalidraw library) — consistent stroke, palette, type.
- **Photography:** sparing, brand-shot. Workshop photos use the inspection-bay lighting standard.

### Layout

- Three-pane: navigation left, content centre, in-page TOC right.
- Mobile single-column with persistent navigation drawer.
- Sticky page actions: copy permalink, edit on GitHub, feedback widget.
- Consistent page templates: concept, tutorial, reference, runbook, integration.

```
   +---------+------------------+--------+
   |         |                  |        |
   |  Nav    |    Content       |  TOC   |
   |         |                  |        |
   +---------+------------------+--------+
   |  Footer (community, status, brand)  |
   +-------------------------------------+
```

### Brand tone in errors

The 404 page, the search-no-result, the empty state — these are brand moments. SalisAuto's 404 is short, friendly and offers three likely destinations.

## 3. Voice, Tone and Bilingual Adaptation

### Voice

Three voice attributes, derived from the SalisAuto brand book:

- **Precise:** specific examples, no marketing softness.
- **Confident, not arrogant:** "Use X to do Y" — direct.
- **Warm:** acknowledge the reader as a person; use "you".

### Tone shifts

- Tutorial: warmer, more encouraging.
- Reference: cooler, denser, more technical.
- Errors and incidents: calm, factual, no blame.
- Migrations and breaking changes: candid about pain, generous with help.

### Bilingual

Arabic and English are not "translation" — they are localised content. The Arabic team includes a native technical writer (not a generic translator). Glossary discipline is critical (see `20_glossary_expansion_management.md`).

Layout considerations:

- RTL flip applied to the whole layout when Arabic is selected; code blocks stay LTR (technically correct).
- Examples use locally familiar names and contexts ("Faisal", "Aramco", "EVIQ"), not literal translations of "John" and "Acme".
- Headings translated with intent, not literal.

## 4. SEO for Technical Documentation

Technical docs SEO is different from marketing SEO. The reader is searching for a specific symptom or API name; the win is showing up #1 for that exact query.

### Keyword strategy

- **Long-tail focus:** "SLIS-GMS API authentication 401", not "automotive software".
- **Error message coverage:** every distinct error has its own page; Google indexes it; the next person Googles the error and lands on the fix.
- **Code-symbol coverage:** every endpoint name, every config key, every event type is its own page or anchor.

### On-page

- Descriptive `<title>` and `<meta description>` per page.
- Semantic HTML; one `<h1>` per page; well-ordered `<h2>`/`<h3>`.
- Open Graph + Twitter Card metadata.
- Schema.org structured data: `TechArticle`, `HowTo`, `FAQPage`.
- Sitemap submitted to Google Search Console + Bing Webmaster.

### Performance

- Static-site generation (Next.js / Docusaurus / Hugo).
- Cloudflare edge caching.
- Image CDN with auto-format (WebP/AVIF) and lazy-loading.
- Lighthouse target: ≥ 95 across performance, SEO, accessibility, best-practices.
- Core Web Vitals: LCP < 1.5s, INP < 200ms, CLS < 0.05.

### Internationalisation

- `hreflang` per language version.
- `ar-SA` and `en-SA` localised URLs (e.g. `/ar/getting-started`).
- Canonical URL discipline; no duplicate-content penalties.

### Internal linking

- Concept-page → tutorial → reference: a journey.
- Reference-page → related-topics → concept.
- "Was this helpful?" feedback at page bottom + "What were you trying to do?" follow-up.

## 5. Distribution: Social, Email, Community

### Social

- Each major doc release (new feature page, big tutorial) is announced on X, LinkedIn and the dev newsletter.
- "Doc of the week" feature on the SalisAuto dev community.
- Screenshots in social posts use the brand standard.

### Email

- Monthly developer newsletter. Each issue features 3-5 docs (new, improved, popular).
- Quarterly enterprise newsletter with operations / integration content.

### Community

- Discourse forum (see `17_community_forum_design.md`) — docs and forum cross-reference.
- "Edit on GitHub" links on every doc page invite community contribution.
- Top community contributors recognised in release notes.

### Conferences and events

- Workshops at LEAP, GITEX, KSA Auto Show — SalisAuto stand demos use the docs as the demo backbone.
- "Doc lab" sessions: 30-minute drop-ins where attendees co-edit a doc with the SalisAuto writer.

## 6. Analytics, A/B Testing and Iteration

### Analytics stack

- Web analytics: privacy-respecting (Plausible / Fathom) at site level.
- In-page: anonymised event tracking on key actions (copy code, click "next", open tutorial).
- Search analytics: every search query captured; null-result queries are gold — they tell us what to write.

### KPI tree

- Acquisition: organic traffic, branded vs unbranded.
- Engagement: pages per session, time on page, completion rate of tutorials.
- Success: time-to-first-success (TTFS) on a tutorial; deflection (drop in support tickets after a doc launch).
- Retention: returning visitors, depth of journey.

### A/B testing

The docs platform supports A/B testing of:

- Page structure (TOC at top vs side).
- Tutorial format (linear vs tabbed vs interactive).
- "Was this helpful?" widget placement.
- CTA copy.

A/B test results are logged to the docs OKR review.

### Iteration cadence

- Weekly: top-search no-result queries triaged into doc backlog.
- Bi-weekly: low-satisfaction pages reviewed by writer.
- Monthly: doc OKR check-in with PM, writer, support, dev relations.
- Quarterly: strategy review.

## 7. Use Cases, Related Topics, Sources, Audiences

### Use cases

**Use case 1 — Auth error becomes a #1 result.** A common 401 error on the API used to generate 30 tickets/month. The team wrote a focused docs page: "401 unauthorized — most common causes", with three code snippets. Within 6 weeks the page ranks #1 on Google for the error message. Tickets dropped 80%. Cost of writing: 4 hours. Annualised support saving: ~30 hours/month.

**Use case 2 — New integration partner self-onboards.** An implementation partner finds the SalisAuto API via Google, walks through the bilingual quickstart, completes the first successful API call in 22 minutes. They report a "the docs sold us" experience in their evaluation summary. They later sign as a regional integrator.

**Use case 3 — Tutorial A/B test wins.** The "Setup your first workshop" tutorial was converted from a long linear page to a 5-step wizard with code snippets per step. A/B test over 2 weeks: completion rate rose from 41% to 68%. Now the standard pattern for all multi-step tutorials.

### Related topics

- `17_community_forum_design.md` — Forum complements docs.
- `18_education_certification_program.md` — Course material extends docs.
- `19_public_docs_roadmap.md` — Roadmap planning.
- `20_glossary_expansion_management.md` — Bilingual glossary.

### Sources

- Stripe, *Writing for developers* (internal guidance, public talks).
- *Docs Like Code* (Anne Gentle).
- Google Search Central — technical SEO guidance.
- WCAG 2.2 accessibility.
- SalisAuto Brand Guidelines v3.2.

### Audiences

- Documentation product manager and writers
- Marketing and brand team
- Developer relations
- SEO / growth team
- Engineering (contributing authors)
