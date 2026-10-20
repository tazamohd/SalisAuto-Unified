# Community Forum Design (Discourse): Moderation and Reputation

## Executive Summary

A community forum is the public memory of a product ecosystem. For SalisAuto / SLIS-GMS, a healthy forum reduces support load, surfaces real product needs, generates customer stories, and amplifies brand. A neglected forum becomes a graveyard of unanswered questions, a search engine for negative experiences, and a brand liability. This document specifies the SalisAuto community-forum design: platform choice (Discourse), structure (categories, tagging, bilingual), governance (moderators, code of conduct), reputation system (trust levels), staff engagement model, integration with docs and support, anti-spam, and the metrics that determine whether the forum is becoming what we want.

## Table of Contents

1. Why a Forum (and Why Discourse)
2. Structure and Bilingual Strategy
3. Moderation, Code of Conduct, and Trust Levels
4. Staff Engagement Model
5. Integration with Docs, Support, Product
6. Metrics, Anti-Spam and Health
7. Use Cases, Related Topics, Sources, Audiences

---

## 1. Why a Forum (and Why Discourse)

A forum is not Slack and not a help-desk:

- Slack is ephemeral; answers vanish.
- Help-desk is private; answers don't compound.
- Forum is **searchable, public and durable** — every answered question becomes a long-tail SEO asset and a deflection of future tickets.

Stack Overflow and the kernel mailing list demonstrate the durable forum at scale. For a software product, the closest precedent is Discourse-based forums (Meta, Ghost, BasicAuto, dbt). SalisAuto chooses Discourse for:

- Open-source, self-hostable (data residency in KSA).
- Excellent moderation tools.
- Trust-level system that scales.
- RTL (Arabic) support that, while imperfect, is best-in-class for forum software.
- Healthy plugin ecosystem.
- API for integration with docs, support, identity.

Self-hosted in our KSA infrastructure region for data sovereignty and PDPL compliance.

## 2. Structure and Bilingual Strategy

### Categories

A small, opinionated set:

| Category | Description | Language |
|---|---|---|
| Announcements | Releases, policy, events | EN + AR |
| Getting Started | Onboarding Q&A | EN + AR |
| SLIS-GMS Operations | Workshop, RTO, parts | EN + AR |
| Developer / API | Integration questions | Mostly EN |
| Hardware & Infra | Devices, scanners, networks | EN + AR |
| KSA Specifics | Compliance, ZATCA, MoMRA | EN + AR |
| Show & Tell | What our customers built | EN + AR |
| Off-Topic | Bounded relief valve | EN + AR |

Categories are kept few. Sub-categories proliferate and confuse; tags are preferred.

### Tags

Tags are flat, searchable and free-form within a controlled list. They include feature names (rto, parts-master, ksa-pdpl), language (ar, en), and difficulty (beginner, advanced).

### Bilingual handling

Two patterns coexist:

- **Native posts:** the original poster writes in their language. If English, replies are typically English; if Arabic, typically Arabic.
- **Bilingual posts:** announcements and important content posted in both languages, side-by-side, with explicit language tags.

A "translate this post" plugin (machine-translation) offers a courtesy reading for cross-language threads. AI summaries are clearly labeled as such and never substitute for the original.

```
   +----------------------------------------------+
   |  How do I configure RTO custom statuses?     |
   |  كيف أضبط حالات RTO المخصصة؟                 |
   |  [Tags: rto, ar, beginner]                   |
   +----------------------------------------------+
   |  Asked by Saud · 12 replies · 3 helpful      |
   +----------------------------------------------+
```

## 3. Moderation, Code of Conduct, and Trust Levels

### Code of Conduct

A short Code of Conduct in plain language:

- Be kind.
- Be on-topic.
- Provide context for your question.
- Don't share customer or PII data.
- Don't post pirated OEM software.
- Don't sell or spam.

Violations result in escalating actions: gentle nudge → message → temporary suspension → permanent ban.

### Trust levels (Discourse defaults, adapted)

| TL | Name | Capabilities |
|---|---|---|
| 0 | New | Limited posts/day; cannot upload large files |
| 1 | Basic | Standard posting; can flag |
| 2 | Member | Edit own posts longer; daily likes |
| 3 | Regular | Re-categorise topics; access lounge |
| 4 | Leader | Granted by staff; near-staff moderation |

The trust ladder rewards constructive participation. Moving from TL2 to TL3 requires sustained engagement (visits over 100 days, reading time, helpful posts, low flag rate).

### Moderation team

- 1 community manager (full-time).
- 3 part-time moderators (often promoted from TL3/TL4).
- All staff have moderator access; engineering rotates a "forum on call" each week (1 hour/day expected).

### Anti-toxicity

- Flag → review by mod within 24h.
- Profanity filter (light touch).
- "Hide for review" on -3 flag score.
- Public moderation actions logged in the meta category for transparency.

### KSA cultural and legal

The Code of Conduct explicitly forbids content that violates KSA laws (defamation, religious offence, political content). Moderators are trained in cultural sensitivity. Where unclear, the community manager consults the compliance team.

## 4. Staff Engagement Model

The forum lives or dies on staff engagement. Three rules:

### Rule 1 — Respond, don't redirect

Staff answer in the forum, not "please email support". Forum answers compound; email answers do not.

### Rule 2 — Be human

Posts from staff use first names. Staff have a "staff" badge but no special voice — they are participants, not authorities. They are accountable to the same Code of Conduct.

### Rule 3 — Visible weekly rhythm

- Monday: community manager posts the weekly digest.
- Tuesday-Thursday: product team posts a "what we're building" thread.
- Friday: AMA or "ask the writer" with a docs team member.

```
   Weekly forum rhythm

   Mon — Weekly digest (CM)
   Tue — Eng dev-log thread
   Wed — Customer spotlight
   Thu — Roadmap snippet
   Fri — AMA / office hours
   Sat-Sun — quiet (KSA weekend)
```

### Office hours

Live, video, recorded — weekly, 45 minutes. Posted as a forum thread; recording attached; questions captured.

## 5. Integration with Docs, Support, Product

### Docs cross-link

- Each major doc page has a "discuss on forum" link.
- Each forum thread of substance is tagged for a docs writer's review — patterns become docs.

### Support cross-link

- A support ticket's reply may include a forum link if the answer is public.
- A support agent can convert a public question into a forum thread (with customer consent).
- A forum thread of substance can be linked into the support knowledge base.

### Product cross-link

- Product manager monitors `feature-request` tag.
- High-engagement requests fed into the roadmap discussion.
- Roadmap updates posted back to the forum.

### Identity

- Single sign-on with SalisAuto account.
- One identity, profile photo, name across docs feedback, forum and (in some categories) support comments.

```
   [SalisAuto SSO]
        |
        +-- [Docs feedback]
        +-- [Forum]
        +-- [Support portal]
```

## 6. Metrics, Anti-Spam and Health

### Health metrics

- DAU/MAU of registered users.
- Posts per day.
- Mean time to first response (target < 4 hours business; < 24h overall).
- Unanswered topics older than 7 days (target ≤ 5%).
- Staff engagement (replies/week).
- Trust-level distribution (healthy: pyramid with broad base).

### Spam defence

- Akismet plugin.
- Auto-block of known throwaway email domains.
- TL0 rate limits (posts/day, links/post).
- Honeypot fields on signup.
- Manual review of any account that posts off-topic in first 24h.

### Dashboards

The forum metrics appear in the Marketing Tier-2 dashboard (see `theme_14_process_excellence/17_kpi_dashboard_design.md`).

### Sunset

A forum thread that solves a problem becomes a docs page; the thread stays for context but the docs page becomes the canonical source. This prevents the forum becoming the de-facto docs and the docs being neglected.

## 7. Use Cases, Related Topics, Sources, Audiences

### Use cases

**Use case 1 — Long-tail answer compounds.** A user asks how to configure a specific ZATCA QR code format for a service invoice. Staff answers thoroughly with code. Over 18 months the thread receives 4,800 views from Google searches and is referenced in 35 support tickets — each resolved by linking to the thread.

**Use case 2 — Feature request becomes shipped feature.** A small workshop owner posts a thread requesting a multi-currency parts pricing function. 21 likes within 2 weeks. Product manager engages, scopes a v1 in the roadmap thread, ships in the next quarter. The original poster is publicly thanked in release notes.

**Use case 3 — Cultural moderation.** A heated thread emerges on a sensitive topic. Community manager steps in gently, refocuses the thread on the operational issue, archives the off-topic sub-thread. Public moderation log explains the action. Members trust the moderation; the forum keeps its tone.

### Related topics

- `16_docs_branding_marketing.md` — Forum/docs interplay.
- `18_education_certification_program.md` — Course alumni network in forum.
- `19_public_docs_roadmap.md` — Roadmap-driven content.
- `20_glossary_expansion_management.md` — Glossary supports forum search.

### Sources

- Discourse community guidelines (discourse.org).
- Atwood, *A Group is Its Own Worst Enemy* (Clay Shirky — link).
- *Working in Public* by Nadia Eghbal.
- KSA PDPL community-data considerations.

### Audiences

- Community manager and moderators
- Developer relations
- Documentation team
- Customer support
- Product management
