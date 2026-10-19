# Localization Governance Council — SalisAuto / SLIS-GMS

## Executive Summary
As SalisAuto expands across KSA, UAE, Egypt, Kuwait, Qatar, Jordan, Bahrain, Oman, and Morocco, the cost and risk of fragmented localization grows non-linearly. Each market makes "small" decisions — language nuance, regulatory mapping, marketing tone, product feature variants, payroll quirks — that silently bifurcate the product, brand, and operating system. The Localization Governance Council (LGC) is the cross-functional body that prevents drift: it owns the localization decision register, mediates between "global consistency" and "local relevance", and publishes the localization playbook. This document defines its charter, membership, cadence, decision rights, and the Tier-1/2/3 classification we use for localization decisions.

## Table of Contents
1. Why a Council Beats Ad-Hoc Decisions
2. Council Charter, Membership, and Authority
3. Localization Tier System
4. Decision Process and Register
5. Conflict Resolution and Escalation
6. Tooling, Documentation, and Audit
7. Twelve-Month Operating Plan

## 1. Why a Council Beats Ad-Hoc Decisions
Cross-border companies that don't govern localization centrally fall into one of two failure modes:
- **Over-globalization:** "Saudi product" pushed unchanged into Morocco; Egypt forced into KSA marketing tone; UAE invoice format ignored in Oman. Result: lost trust, lost deals, expensive workarounds.
- **Over-localization:** Every country independently modifies the product, the contract template, the comp plan. Result: brand inconsistency, engineering complexity explosion, audit nightmare.

The LGC sits between these failure modes. Its premise: most localization decisions are Tier-2 or Tier-3 and should be made fast at country level; a small minority are Tier-1 and require global governance. The council's value is in correctly classifying decisions, not in approving them all.

## 2. Council Charter, Membership, and Authority
**Charter (one sentence):** The LGC ensures SalisAuto operates as one company across countries, with locally relevant execution and globally consistent identity, by classifying, governing, and tracking localization decisions.

**Membership (8 seats):**
- Chair: COO (rotates with CCO biennially)
- Head of Product
- Head of Marketing
- Head of Legal
- Head of HR
- Head of Finance
- Country Manager representative (rotates among countries every 6 months)
- Customer Success representative

**Authority:**
- **Approval authority** for all Tier-1 localization decisions.
- **Veto authority** over Tier-2 decisions that demonstrably contradict global standards.
- **Recommendation authority** for Tier-3 decisions (Country Managers retain decision rights).
- Cannot dictate operational country execution; cannot override Country Manager P&L decisions.

**Cadence:** Monthly 2-hour meeting + async decision register reviews. Quarterly half-day strategic session.

## 3. Localization Tier System
Every localization decision is classified into Tier 1, 2, or 3:

```
TIER 1 — GLOBAL GOVERNANCE
- Brand identity (logo, primary palette, voice principles)
- Product information architecture
- Customer data model
- Master contract templates
- Code of conduct, ethics policy
- Pricing strategy framework
- Financial chart of accounts
- Security and compliance baseline

TIER 2 — REGIONAL GOVERNANCE  
- Language variants (Modern Standard Arabic vs dialectal)
- Marketing campaign concepts
- Customer-facing collateral templates
- Country-specific contract addenda
- Comp plan ranges (within global framework)
- Workshop SOP regional adaptations
- Payment terms norms per market

TIER 3 — LOCAL AUTONOMY
- Local hire/fire decisions
- Marketing media buys
- Customer-facing copy translations (within voice guidelines)
- Office layout, vendor selection
- Country-specific events, partnerships
- Operational SLA day-to-day execution
```

The tiering is published as a 4-page reference document. New decision types are tier-classified at the next LGC meeting; default classification when ambiguous is Tier 2.

## 4. Decision Process and Register

```
LOCALIZATION DECISION FLOW
Proposer (Country Manager or function head)
    |
    v
Submission to LGC register (template: context, ask, urgency, tier candidate)
    |
    v
LGC chair triage (within 5 business days)
    |
    +---> Tier 3? Routed back to local; logged only
    +---> Tier 2? Async council review, 10-day SLA
    +---> Tier 1? Council agenda for next meeting
    |
    v
Decision logged in register with rationale
    |
    v
Communication to country teams
    |
    v
90-day review for outcome
```

**Decision register** (the council's most important artifact):
- Each decision gets a permanent ID, tier, proposer, decision, rationale, dissenting views, outcome assessment date.
- Searchable; cited in subsequent decisions ("see LGC-2025-042 for prior precedent").
- Public to all employees; transparency is intentional.

After 18 months of operation we expect ~80 Tier-1 decisions, ~250 Tier-2 decisions, and a steady accumulating pattern library that reduces future LGC load.

## 5. Conflict Resolution and Escalation
Three common conflict patterns:

**Country Manager vs Product.** "We need a feature variant for our market." LGC asks: is the underlying need shared across regions (then it's a global feature with config) or genuinely local (then it's a fork that requires Tier-1 approval)? Defaults toward global with config.

**Marketing global vs local.** "Global campaign concept doesn't land in our market." LGC asks: is the brand value being expressed (then keep the concept) or the brand value being undermined (then localize concept). Marketing guidelines specify which brand values are non-negotiable.

**HR comp range pressure.** "Our market salary inflation requires breaching the range." LGC reviews actual market data, not anecdote. Range adjusts globally if multi-country pressure converges; rejects single-country breaches.

**Escalation path:** LGC decisions can be appealed to CEO within 30 days, with a written case. CEO veto overrides; reasons are logged. Historical CEO override rate target: <5% of LGC decisions.

## 6. Tooling, Documentation, and Audit
**Tooling:**
- Decision register in a structured Confluence/Notion database.
- Localization playbook (living document, updated quarterly).
- Translation memory and glossary (shared across content teams) — prevents redundant translation work and inconsistent term choices.
- Country regulatory tracker (legal team maintained).

**Documentation:** Every Tier-1 decision produces a 1-page memo (problem, options, decision, rationale, dissenting views, review date). Tier-2 decisions produce a structured register entry. Tier-3 decisions are logged but unannotated.

**Audit:** Internal audit reviews LGC adherence annually:
- Sample of country-level decisions classified by audit; compared against LGC classification
- Tier-1 decisions executed locally — variance investigated
- Override rate, dissent rate, review-outcome rate tracked

## 7. Twelve-Month Operating Plan
**Months 1-2:** Council convened. Charter approved by board. Tier classification document published.
**Months 3-4:** Backlog of pending localization questions submitted to council (target: clear 40 within 60 days).
**Months 5-8:** Decision register live; localization playbook v1 published. Country Manager onboarding includes LGC briefing.
**Months 9-12:** First annual review. Backtest decisions against outcomes. Council membership rotation reviewed.

**Year-1 success metrics:**
- <5% of country-level localization decisions overturned by audit
- LGC decisions made within SLA >90% of time
- Country Manager NPS on council process >7/10
- Brand consistency audit (external) shows no major divergence
- 1+ "saved cost" example per quarter (e.g., prevented a fork that would have cost SAR 800K in engineering)

## Three Use Cases
1. **Inspection app Arabic dialect.** Egypt CM proposed Egyptian-dialect UI strings; Saudi CM resisted as undermining MSA standard. LGC ruled: MSA for safety-critical and legal strings (Tier-1), Egyptian dialect for marketing/onboarding tone (Tier-2 allowed). Outcome: differentiated brand fit without product fork.
2. **Morocco invoice template.** Morocco needed French + Arabic dual-language invoice with specific tax breakdown. Initially classified Tier-3 (local); LGC re-classified as Tier-1 due to chart-of-accounts implication. Global template extended with country-config flag. Re-used by Tunisia/Algeria roadmap later.
3. **UAE workshop SOP for AC service.** UAE high ambient temperatures required modified compressor service intervals. CM wanted local SOP fork. LGC tiered as Tier-2 (regional standard adapted), required documentation in master SOP as climate-conditional. Bahrain, Oman, and Egypt now adopt same conditional logic.

## Related Topics
- `04_country_manager_playbook.md` — CM operating manual references LGC
- `05_country_marketing_localization.md` — marketing tier-2 governance
- `02_per_country_legal_entities.md` — legal contract templates
- `theme_17/04_ksa_strategic_posture.md` — global narrative coherence

## Sources
- Localization governance research (Common Sense Advisory, Slator)
- Internal pre-LGC localization incidents post-mortem (n=11)
- Country Manager interviews on local pain points

## Audiences
Primary: COO, LGC members, Country Managers.
Secondary: Product, Marketing, Legal, HR, Finance, Engineering.
