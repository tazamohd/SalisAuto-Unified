# Accessibility (A11y) in Documentation

## Executive Summary

Documentation that cannot be consumed by every user is documentation that fails. Roughly one in six SalisAuto customers has a permanent or situational accessibility need: a service advisor reading docs on a glare-washed phone in the workshop bay, a sales engineer using a screen reader after eye surgery, a colour-blind technician navigating a parts diagram, an Arabic-speaking user whose right-to-left layout is broken in our docs theme, or a fleet manager with low literacy preferring audio. This document defines the SalisAuto documentation accessibility programme: standards we conform to (WCAG 2.2 AA, ATAG, EN 301 549, KSA's emerging public-sector requirements), the lint-and-test pipeline that prevents regressions, the authoring patterns we expect, and the audit cadence that proves we remain accessible as the docs corpus grows.

## Table of Contents

1. Why Accessibility in Docs
2. Standards and Legal Context
3. The Eight Authoring Patterns
4. Tooling and Lint Pipeline
5. Manual Audits and Assistive-Tech Testing
6. Arabic, RTL and Bilingual Considerations
7. Governance, Roles, Metrics
8. Use Cases, Related Topics, Sources, Audiences

---

## 1. Why Accessibility in Docs

The base rate of disability — visual, auditory, motor, cognitive — is between 15% and 20% of the global population (WHO). Saudi Arabia's 2017 Authority of People with Disability law and the broader Vision 2030 inclusivity agenda translate into procurement preferences for accessible digital products. Add situational disability — bright sun, gloves, noisy workshop, divided attention while driving — and the actually-affected audience approaches 100% of our user base at some point.

There are five reasons to invest:

1. **Reach** — accessible content reaches more people.
2. **Quality** — accessible writing is clearer writing for everyone.
3. **SEO** — many WCAG rules (alt text, headings, semantic HTML) directly improve search ranking.
4. **Risk** — public-sector RFPs increasingly require WCAG conformance attestation.
5. **Mission** — it is the right thing to do for our users.

## 2. Standards and Legal Context

### Standards we conform to

- **WCAG 2.2 Level AA** — the operational target across all docs surfaces.
- **WAI-ARIA 1.2** — for any interactive widgets in docs (sandboxes, tabs, accordions).
- **ATAG 2.0** — for the authoring tools we build (e.g., the in-app help editor).
- **EN 301 549 v3.2.1** — EU procurement; near-superset of WCAG.

### Legal context

- **KSA:** Authority of People with Disability (APD) regulations; Digital Government Authority (DGA) accessibility guidance for government services; emerging requirements via SDAIA digital-services criteria.
- **EU customers:** European Accessibility Act (EAA) entered enforcement June 2025; applies to products placed on the EU market.
- **US customers:** Section 508 of the Rehabilitation Act for federal contractors; ADA Title III for commercial sites (case law expanding).

We voluntarily target **WCAG 2.2 AA** as a global high-water mark.

## 3. The Eight Authoring Patterns

These are the rules our writers internalise. They cover ~90% of accessibility failures in technical docs.

### Pattern 1 — Real headings, in order

Use `# / ## / ### …` semantic markdown headings. Never skip a level for visual sizing. Headings are how screen-reader users navigate.

### Pattern 2 — Alt text for every image

Three categories: decorative (alt=""), informative (concise description), complex (short alt + long description below).

Examples:

- Logo: `![SalisAuto logo](logo.svg)` — decorative if the brand name is already in text.
- Diagram: `![Booking flow: customer → app → workshop → invoice](booking.svg)` — informative.
- Architecture: short alt + numbered figure with a paragraph "Figure 3 long description" expanded below.

ASCII diagrams must also have a one-line summary above them and `aria-label` on the `<pre>` container when in HTML form.

### Pattern 3 — Sufficient colour contrast and never colour alone

WCAG AA: 4.5:1 for normal text, 3:1 for large text and UI components. Never communicate state with colour only — pair with icon + text.

### Pattern 4 — Keyboard-accessible interactives

Any custom widget (tabs, code-sandbox, copy button) must be reachable and operable with Tab, Shift+Tab, Enter, Space, arrow keys per WAI-ARIA Authoring Practices. Visible focus indicator >3:1 contrast.

### Pattern 5 — Predictable language attributes

`<html lang="en">` (or `ar`); inline `lang="ar"` on Arabic snippets in English docs. Screen readers switch voice profile correctly.

### Pattern 6 — Descriptive link text

Not "click here." "See the integration guide" or "Download the SLIS-GMS REST manual (PDF, 2.3MB)."

### Pattern 7 — Tables with semantic headers

Mark column and row headers (`<th scope="col">` / `<th scope="row">`). Don't use tables for layout. Provide a one-sentence summary above complex tables.

### Pattern 8 — Captions and transcripts for media

All product videos have synchronised captions (Arabic + English) and a downloadable transcript. Audio-only content also has a transcript (see `11_video_caption_subtitle_discipline.md`).

## 4. Tooling and Lint Pipeline

```
Author writes -> pre-commit lint -> CI checks -> Preview deploy -> a11y scan -> Review -> Merge
```

### Pre-commit lint

- **Vale** with custom style rules: links, alt text presence, heading sequence.
- **markdownlint** — enforces heading-increment and list semantics.

### CI scans

- **axe-core** against a representative sample of rendered pages.
- **pa11y-ci** automated accessibility scan against the preview deploy.
- **Lighthouse a11y score** ≥95 enforced per page.
- **Link checker** with `aria-label` validation.
- **Colour-contrast checker** against the design tokens.

### Visualisation lint

- ASCII diagrams must come with a `<!-- a11y-desc: ... -->` HTML comment describing the diagram for the doc generator to convert into alt text.
- Mermaid/PlantUML embeds must include `accDescr` / `accTitle`.

### Authoring tools

We standardise on:

- VS Code with Markdown Accessibility extension.
- A Confluence template with structured fields that map cleanly to semantic HTML.
- An in-house "a11y checker" CLI for legacy migrations.

## 5. Manual Audits and Assistive-Tech Testing

Automated tools catch ~30% of issues. Manual testing catches the rest.

### Quarterly audit cycle

- 50-page sample including high-traffic and recently-changed pages.
- Tested with: NVDA + Firefox (Windows), VoiceOver + Safari (macOS/iOS), TalkBack + Chrome (Android), Dragon NaturallySpeaking (voice), keyboard-only.
- Coloured-overlay tests, dyslexia-simulation, low-vision-zoom (200% and 400%).
- External auditor (annual): independent VPAT 2.5 issued.

### Triage

Issues are classified P1 (block) to P4 (cosmetic) and tracked in JIRA with WCAG criterion citation. Median P1 close time: <14 days.

## 6. Arabic, RTL and Bilingual Considerations

RTL is where most "we built it accessibly" English-first programmes break for KSA users.

- The docs theme uses CSS logical properties (`margin-inline-start`, etc.) not directional ones.
- `dir="rtl"` on Arabic pages; inline `dir` switching for English code blocks within Arabic prose.
- Numbers in Arabic prose — choose Eastern Arabic numerals or Western consistently per page; document choice in style guide.
- Mirror UI elements (e.g., breadcrumb arrows) appropriately; do not mirror icons that have absolute meaning (e.g., a play button).
- Font: choose RTL-aware webfont with comprehensive glyph coverage (e.g., IBM Plex Sans Arabic).
- Screen-reader pronunciation: use diacritics (tashkeel) sparingly for ambiguous terms.
- Code blocks inside Arabic content stay LTR with `dir="ltr"`.

Bilingual switching: language-toggle widget is keyboard accessible; `lang` attribute updates correctly so screen readers switch voice profiles.

## 7. Governance, Roles, Metrics

### Roles

| Role | Responsibility |
|---|---|
| Head of Docs | A11y programme sponsor |
| A11y Lead | Standards owner, audits |
| Writers | Day-to-day conformance |
| Frontend Engineers | Theme & widget conformance |
| Designers | Component-library conformance |
| QA | Manual testing |
| External Auditor | Annual VPAT |

### Metrics

- Lighthouse a11y score median per release ≥95.
- axe-core errors per 100 pages, target <1.
- WCAG 2.2 AA conformance % (audited quarterly): target ≥98%.
- Mean time to close P1 a11y issue: <14 days.
- % of videos with captions: 100%.
- % of images with alt text: 100% (decorative explicitly empty).

### Reporting

Quarterly accessibility report published on `salisauto.com/accessibility`, including the VPAT, known issues, and roadmap.

## ASCII workflow

```
[Author] -> [Lint] -> [CI scan] -> [Preview a11y] -> [Reviewer + a11y check] -> [Merge]
                                                          |
                                            Manual quarterly audit
                                                          |
                                            Annual VPAT (external)
```

## Use Cases

**Use Case A — Government RFP requirement.** A Saudi public-sector tender requires a current VPAT for the docs portal. SalisAuto provides the report, scoring AA-conformant with a small list of known issues and remediation timeline; advances to shortlist.

**Use Case B — Screen-reader user feedback loop.** A blind workshop trainer in Jeddah submits feedback that the diagnostics how-to page's complex SVG has no long description. The issue is closed in 6 days; the long-description template is added to the authoring guide; 14 similar pages are remediated proactively.

**Use Case C — Arabic-first user research.** Research on 12 Arabic-primary technicians reveals that the bilingual code-block pattern is being read aloud incorrectly. The team adds `lang` and `dir` attributes to code, improving comprehension scores in follow-up testing.

## Related Topics

- `02_video_strategy_for_docs.md`
- `11_video_caption_subtitle_discipline.md`
- `10_glossary_terminology_management.md`
- `_TOPIC_DESIGN/Design system accessibility tokens`
- `_TOPIC_PRODUCT/Accessibility programme (in-app)`

## Sources

- W3C — WCAG 2.2 Recommendation
- W3C — WAI-ARIA 1.2 Authoring Practices
- W3C — ATAG 2.0
- ETSI EN 301 549 v3.2.1
- US Section 508 Refresh (2017)
- European Accessibility Act (Directive 2019/882)
- Saudi APD regulations; DGA accessibility guidelines
- WebAIM — Million annual report

## Audiences

Head of Docs, Tech Writers, A11y Lead, Frontend Engineers, Design System Owners, QA, External Auditor, Localisation Team, Customer Education, Product Managers, Public Procurement / Bids Team.
