# Documentation SEO Strategy — Keyword Research, Schema, Algolia DocSearch

## Executive Summary

Documentation is one of SalisAuto's largest, most underused marketing assets. Each how-to article that ranks for a high-intent query is a 24/7 demand-generation channel with margins higher than paid search and a half-life measured in years. This document defines our documentation SEO strategy: how we choose the keywords worth ranking for, how we structure articles to satisfy both human readers and search algorithms, the schema.org markup pattern we use, the migration to Algolia DocSearch for on-site retrieval, and the AI-assistant discoverability that has become as important as classic Google ranking. Specific tactics are tuned for Arabic + English bilingual content with KSA market intent.

## Table of Contents

1. Why Docs SEO Matters Now
2. Keyword Research for Technical Docs
3. Article Architecture for Rankability
4. Schema.org Markup Patterns
5. On-Site Search with Algolia DocSearch
6. AI-Assistant Discoverability (LLM-SEO)
7. Measurement and Iteration
8. Use Cases, Related Topics, Sources, Audiences

---

## 1. Why Docs SEO Matters Now

Three structural shifts converge to make docs SEO a CFO-relevant topic:

1. **Buyers research silently.** The B2B SaaS purchase decision is roughly 60-70% complete before the first vendor contact. Most of that research lands on docs, not marketing pages.
2. **AI assistants quote docs.** ChatGPT, Perplexity, Claude and Google's AI Overviews increasingly cite technical documentation as authoritative source material. Being indexed and quoted matters even when no click happens.
3. **Cost of attention rises.** Paid CPC in our KSA category has risen ~38% in 24 months; organic from docs has the opposite economic curve.

Internal benchmarking shows our top-50 docs articles drive 41% of organic signups; the long-tail (~2,400 articles) contributes another 27%. The combined organic-docs channel rivals our second-largest paid channel and approaches our largest.

## 2. Keyword Research for Technical Docs

Docs SEO has different keyword economics than marketing SEO.

### Intent buckets

| Bucket | Example query | Article type |
|---|---|---|
| Problem | "abs warning light reset toyota corolla" | Troubleshooting |
| How-to | "how to schedule fleet pm in slis gms" | Guide |
| Reference | "slis-gms api booking endpoint" | API reference |
| Decision | "best ev workshop riyadh" | Comparison / brand |
| Diagnostic | "vin decoder ksa" | Tool |

Each bucket has different ranking dynamics: Problem queries reward step-by-step structure and images; Reference queries reward completeness; Decision queries reward freshness and authority.

### Research process

1. Seed list from product taxonomy, support-ticket topic frequency, sales-call objections, internal Slack search queries.
2. Expand via SEMrush + Ahrefs; supplement with Google "People also ask," Reddit subforums, X conversations.
3. Cluster into topic clusters with one **pillar article** + supporting articles, internally linked.
4. Score each cluster: volume × intent value × ranking feasibility (existing authority, competitive gap, content cost).
5. Prioritise top 30 clusters per quarter.

### Bilingual nuance

Arabic search behaviour in KSA blends Arabic, Arabizi (Latin-character Arabic), and English terms. We track three keyword variants per Arabic article. A query like "كيف احجز موعد صيانة" is paired with "kayf ahjuz mawid sianah" and "how to book service appointment ksa" as a triplet.

## 3. Article Architecture for Rankability

```
H1 (matches primary keyword, natural reading)
  - 100-150 word lead summarising the answer (for featured snippet)
  - TOC (anchor links)
  H2 sections (matching secondary keywords / People Also Ask)
    - Concise paragraphs (60-90 words)
    - Tables, lists, code blocks
    - At least one image or diagram with descriptive alt
    - Cross-links to pillar and sibling articles
  H2 "Common questions" with structured FAQ
  H2 "Related guides"
  H2 "References" (E-E-A-T signals)
```

### On-page elements

- **Title tag** ≤60 chars, primary keyword first.
- **Meta description** 140-155 chars, action-oriented.
- **URL** short, hyphenated, lower-case, no dates.
- **Heading hierarchy** strict (Pattern 1 of accessibility doc).
- **Image filenames + alt** carry keyword variants naturally.
- **Internal links** 4-8 per article, descriptive anchor text.
- **External authoritative links** 1-3 (regulator, standard, OEM) — builds trust.

### E-E-A-T (Experience, Expertise, Authoritativeness, Trustworthiness)

- Author byline with credentials and last-reviewed date.
- "Reviewed by [SME]" badge on technical articles.
- Trust footer: organisation address, license info, security/legal pages.
- Versioning: changelog of major edits at bottom.

### Freshness

A docs article's ranking decays without maintenance. We track "freshness age" in Algolia and surface stale-content alerts to writers. Quarterly review cycle for top-100 by traffic; annual for the long-tail.

## 4. Schema.org Markup Patterns

Structured data is how we tell search engines (and increasingly AI systems) what a page *is*.

### Article-level

```json
{
  "@context": "https://schema.org",
  "@type": "TechArticle",
  "headline": "How to schedule preventive maintenance in SLIS-GMS",
  "datePublished": "2026-02-12",
  "dateModified": "2026-05-04",
  "author": {"@type":"Person","name":"M. Al-Otaibi"},
  "publisher": {"@type":"Organization","name":"SalisAuto"},
  "dependencies": "SLIS-GMS v4.2+",
  "proficiencyLevel": "Beginner",
  "inLanguage": "en-SA"
}
```

### HowTo

For step-by-step articles, `HowTo` with `step` arrays unlocks rich results.

### FAQPage

Bottom-of-article FAQ marked up with `FAQPage` schema; eligible for "People Also Ask" placement.

### Breadcrumb

`BreadcrumbList` for clarity in SERPs.

### Software application

API reference and product pages use `SoftwareApplication` with `applicationCategory`, `operatingSystem`, `softwareVersion`.

### Organization & WebSite

Site-wide schema includes `Organization` with `sameAs` (LinkedIn, X, GitHub) and `WebSite` with `potentialAction` for sitelinks search box.

### Validation

CI runs Google's Rich Results Test against changed pages; PR blocked on critical errors.

## 5. On-Site Search with Algolia DocSearch

### Why Algolia

- Sub-50ms search latency globally.
- Native typo tolerance and synonym handling.
- Faceted filtering by product, version, language.
- Free DocSearch tier for OSS-style docs; paid for commercial.
- Strong Arabic and bilingual support with custom analyzers.

### Indexing strategy

- **Hierarchical record structure**: each H2 / H3 becomes a record under its H1 parent, enabling deep-linking.
- **Per-section URL anchors** so search results jump to the exact section.
- **Language analyzer** per index (`ar`, `en`).
- **Synonym map** maintained by docs ops (e.g., "fleet" ↔ "أسطول" handled at query time).
- **Custom ranking** weighted by: section level, freshness, pageview-derived popularity, "starred" curated boost.

### Configuration excerpt

```json
{
  "attributesForFaceting": ["product","version","language","topic"],
  "customRanking": ["desc(popularity)","desc(freshness)"],
  "ranking": ["typo","words","filters","proximity","attribute","exact","custom"],
  "searchableAttributes": ["hierarchy_lvl0","hierarchy_lvl1","hierarchy_lvl2","content","keywords"],
  "queryLanguages": ["ar","en"]
}
```

### Federated search

Algolia federates results across docs, KB, blog and changelog so users get one search box for "everything SalisAuto has written."

## 6. AI-Assistant Discoverability (LLM-SEO)

LLM-driven retrieval is now a measurable channel. We measure it by:

- Tracking referrer hits from `chat.openai.com`, `perplexity.ai`, `gemini.google.com`, `claude.ai`.
- Periodic spot-checking: prompt the major assistants with our top-30 intent queries and observe whether they cite us.

Best practices:

- **Use clear, factual, declarative writing.** LLMs find it easier to extract.
- **Structure with semantic HTML and schema** — same patterns that aid Google.
- **Explicit version statements** ("Applies to SLIS-GMS v4.2 and later") help LLMs avoid hallucinated versions.
- **Don't gate authoritative content** behind login; LLMs cannot crawl it.
- **Maintain an `llms.txt`** as proposed by the emerging community standard, pointing crawlers to the highest-value pages.
- **Reference `13_docs_for_ai_agents.md`** for the agent-readability patterns we apply alongside this strategy.

## 7. Measurement and Iteration

### KPIs

| KPI | Target |
|---|---|
| Organic sessions to docs | +25% YoY |
| Branded vs non-branded organic | aim 60% non-branded |
| Top-1000 keyword positions (avg) | <20 |
| Featured snippets owned | +15 per quarter |
| AI-assistant cited shares | track quarterly |
| Algolia search success rate | >82% (no-result <8%) |
| Time-to-answer (proxy: scroll + clicks) | improve quarter-on-quarter |

### Cadence

- Weekly: quick wins on top-50 articles.
- Monthly: cluster refresh, new pillar plans.
- Quarterly: comprehensive audit; competitor gap analysis.
- Annual: strategy reset; tooling review.

### Tooling stack

- Ahrefs + SEMrush — keyword & backlink.
- Google Search Console + Bing Webmaster.
- Screaming Frog — crawl audits.
- Algolia Analytics — on-site search.
- Custom dashboard in Looker.

## ASCII workflow

```
[Research] -> [Cluster plan] -> [Outline] -> [Draft] -> [SME review] -> [Schema + a11y] -> [Publish] -> [Index]
                                                                                                  |
                                                              [Monitor + refresh] <- [Measure] <--+
```

## Use Cases

**Use Case A — Pillar cluster on "fleet preventive maintenance KSA."** New pillar + 8 supporting articles; FAQ schema added. Within 16 weeks the cluster owns 4 featured snippets, drives 11,400 monthly organic sessions and contributes 78 marketing-qualified leads.

**Use Case B — Algolia rollout replaces in-house search.** Median on-site search latency drops from 1.4s to 80ms. "No-result" rate falls from 22% to 6%. Self-service success rate (proxy for ticket-deflection) improves; support-ticket volume on top-10 topics drops 18%.

**Use Case C — Perplexity citation tracking.** Quarterly spot-check shows Perplexity cites SalisAuto docs in 12 of 30 sample queries (up from 3 the previous quarter). Sales reports a measurable rise in "I read about you via Perplexity" first-call mentions.

## Related Topics

- `01_in_product_contextual_help.md`
- `06_kb_taxonomy_information_architecture.md`
- `13_docs_for_ai_agents.md`
- `14_accessibility_a11y_in_docs.md` (overlapping wins)
- `_TOPIC_MARKETING/Content marketing strategy`

## Sources

- Google Search Central — Documentation quality guidelines
- Schema.org — TechArticle, HowTo, FAQPage
- Algolia DocSearch documentation
- Ahrefs / SEMrush research notes
- Common Crawl statistics on LLM training data composition
- llms.txt proposal (jeremyhoward et al.)
- Saudi DGA — Government digital service standards

## Audiences

Head of Docs, Tech Writers, SEO Specialist, Frontend Engineers, Localisation Team, Marketing PMM, Demand Gen, Customer Education, Data Analytics, Product Managers, Sales Engineering, External Search Consultancy.
