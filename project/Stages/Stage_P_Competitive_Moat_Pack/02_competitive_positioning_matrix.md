# Competitive Positioning Matrix

> **Claims superseded (2026-10-02).** This draft repeats claims the pre-launch product cannot support (for example "ZATCA Phase 2 compliant", "AI-powered", Mada/Apple Pay/STC Pay, data residency, measured results such as +25% throughput or 708% ROI, and "the only" superlatives). Do not reuse its claims. The rules are in `brand-completion/handoff/CLAIMS_EVIDENCE.md`; current positioning and launch copy are in `marketing/prelaunch/`. Personas, channels and voice guidance here remain usable.

| | |
|---|---|
| **Audience** | Founder, GTM lead, sales (battlecards), product leadership, investors reviewing the competitive slide |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_the_seven_moats.md`, `03_moat_metrics_and_tracking.md`, `../Stage_B_Templates/` (competitor matrix template), `../../2/competitive-analysis.md`, `/c/docs/_WRITING/_PROJECT_PLANS/_COMPETITOR_INTELLIGENCE.md` |

## Summary

This document distils the competitor intelligence report (last refreshed 2026-06-12) into the positioning views the team reuses most: the tier map, the top-ten competitor table with threat ranking, the feature-coverage matrix, the pricing line, and the SWOT. It exists so that sales battlecards, the pitch deck competition slide, and the quarterly moat review all start from the same picture. The intelligence report is refreshed quarterly by the founder with GTM input; this document should be re-baselined whenever that happens.

## 1. The four tiers and the empty fifth quadrant

The KSA / GCC garage-software market splits into four tiers. SALIS AUTO (engineering name SLIS-GMS in the source) positions in a fifth quadrant that no incumbent occupies: vertical-deep, Arabic-native, ZATCA Phase 2 native, and owner-priced.

| Tier | Who | Character | Gap SALIS AUTO exploits |
|---|---|---|---|
| A | Mature US shop-management SaaS: Tekmetric, Shopmonkey, Mitchell 1, AutoFluent | English-only, premium USD pricing, no ZATCA Phase 2 | Language, compliance, payments, Saudi support hours |
| B | Emerging-market SaaS with MENA traction: AutoLeap, GaragePlug | Aggressive pricing, partial Arabic, MENA partner network | Translated rather than native Arabic, uneven ZATCA, thin multi-country support |
| C | Pacific / EU SaaS shipping globally: Workshop Software, Workshop Mate | Configurable, weak Arabic and ZATCA | Only relevant for English-speaking expat-run chains |
| D | Generic ERPs and local ISVs: Odoo garage module, Zoho One bundles, Dynamics 365, Saudisoft-class ISVs, freelance Riyadh / Jeddah shops | Strong language and ZATCA, weak workflow depth | Garage-vertical workflow, technician mobile, vehicle-aware portal |

## 2. Top ten competitors and threat ranking

| # | Competitor | HQ | Tier | KSA presence | Threat | Why |
|---|---|---|---|---|---|---|
| 1 | Tekmetric | Houston, US | A | Indirect, English self-serve | Medium | Mature DVI flow and reporting; no ZATCA, USD pricing, no Mada or STC Pay |
| 2 | Shopmonkey | San Jose, US | A | Indirect, English self-serve | Medium | Polish and payments-in-product; tier gating, no Saudi data residency |
| 3 | AutoLeap | NYC / Lahore | B | Indirect, some MENA ads | Medium-High | SEO machine and South Asia engineering could localise fast; no Arabic today |
| 4 | GaragePlug | Bangalore / Dubai | B | Active, Dubai office, Arabic UI | High | Closest direct competitor; MENA first-mover with GCC references, but translated Arabic and partner-dependent ZATCA |
| 5 | Workshop Software | Melbourne, AU | C | Available globally | Low-Medium | Sometimes considered by expat-run chains |
| 6 | Mitchell 1 (Manager SE / ProDemand) | Poway, US | A | Legacy install base | Low | US dealer-OEM ecosystem, not Saudi independents |
| 7 | AutoFluent (TABS Inc.) | US | A | Available globally | Low | KSA presence essentially zero |
| 8 | Odoo (Garage / Fleet apps plus ZATCA module) | Brussels | D | Strong via Saudi partners | High | The single most common alternative prospects are offered; generic, implementation cost is a wall |
| 9 | Zoho One (Books, CRM, custom) | Chennai | D | Strong Saudi reseller channel | Medium-High | Cheap, ZATCA-ready Books; tiny garages start there and stay |
| 10 | Local Saudi ISVs (Saudisoft-class, Onyx Pro, Mas, Daftra garage builds, freelance shops) | KSA | D | Strong | Medium | Real Arabic, cheap, on WhatsApp; single-bay UX, no API, weak multi-branch |

Watchlist names not in the top ten: Shop-Ware, AutoVitals, Identifix Direct-Hit, R.O. Writer, ProTractor, MaxxTraxx, AutoRepair Cloud, Garage Hive, AutoTraker.

## 3. Feature-coverage matrix

Legend from the source: native, partial, absent, or via partner. SALIS AUTO is the only column where every row is native at GA. The most defensible combination long-term is ZATCA Phase 2 native plus Arabic RTL plus Mada / Apple Pay native; no top-ten competitor has all three.

| Feature | Tekmetric | Shopmonkey | AutoLeap | GaragePlug | Workshop SW | Odoo + ZATCA | Zoho + custom | Local ISVs | SALIS AUTO |
|---|---|---|---|---|---|---|---|---|---|
| Arabic UI, RTL native | absent | absent | absent | partial | absent | native | native | native | native |
| ZATCA Phase 2 native | absent | absent | absent | partial | absent | via partner | native | partial | native |
| Multi-bay scheduling | native | native | native | native | native | partial | absent | absent | native |
| Technician mobile PWA | native | native | native | native | partial | absent | absent | absent | native |
| Customer portal, vehicle-aware | native | native | native | native | partial | absent | absent | absent | native |
| Mada / Apple Pay native | absent | absent | absent | partial | absent | partial | partial | partial | native |
| Parts inventory and reorder | native | native | native | native | native | native | partial | partial | native |
| Multi-branch consolidation | native | native | native | native | partial | partial | partial | absent | native (M14) |
| Public REST API | native | native | partial | partial | partial | native | native | absent | native (M16) |
| Saudi data residency | absent | absent | absent | partial | absent | via partner | native | native | native |
| Riyadh-hours support | absent | absent | partial | native | absent | partial | partial | native | native |
| Flat published pricing | native | native | partial | absent | native | absent | native | partial | native |

The M14 and M16 tags in the source mark the delivery months for multi-branch consolidation and the public API in the original roadmap; the fact sheet now counts 1,000+ endpoints in production.

## 4. Pricing line

Indicative monthly figures in SAR from the source. SALIS AUTO slots between the local ISVs (cheap but weak) and Tier A (strong but English-only and expensive); that gap is the wedge.

| Vendor | Entry tier | Mid tier | Top tier |
|---|---|---|---|
| Tekmetric | ~1,500 per location | ~2,500 | quote |
| Shopmonkey | ~750 | ~1,300 | ~2,400 |
| AutoLeap | ~750 | ~1,500 | quote |
| GaragePlug | ~400 per branch | ~900 | quote |
| Workshop Software | ~220 | ~330 | ~490 |
| Mitchell 1 | quote only | quote | quote |
| Odoo subscription only | ~95 per user | plus apps | plus implementation |
| Odoo plus Saudi partner | ~30K implementation plus ~250 per user | ~80K implementation | ~200K+ implementation |
| Zoho One | ~140 per user | | |
| Local ISVs | ~150 flat | ~400 | ~800 |
| SALIS AUTO (proposed in source) | 299 | 599 | 1,199 |

Discrepancy: the competitor report's proposed price points (299 / 599 / 1,199) predate the current Basic / Standard / Premium price card, and the reference ROI model uses a SAR 2,500 subscription for a mid-size garage. Use the current price card for quotes and treat the figures above as the competitive-positioning intent only.

## 5. Community presence and the land grab

The most expensive vendors have the lightest Saudi community presence; the cheapest local ISVs own WhatsApp and owner trust; Odoo partners and Zoho resellers own LinkedIn and accountants. The empty channels for SALIS AUTO to take first are LinkedIn Arabic, YouTube Arabic tutorials, and garage-owner WhatsApp groups, all targeted heavy in Year 1. Event presence is planned at the Saudi Auto-Aftermarket Show, LEAP, Monsha'at SME forums, and Chambers of Commerce events from Year 1, and Automechanika Dubai from Year 2.

## 6. SWOT and the ten strategic responses

| | |
|---|---|
| **Strengths** | Arabic-native; ZATCA Phase 2 native; Mada, Apple Pay, STC Pay native; Saudi data residency; transparent owner-friendly pricing; modern UX; mobile-first technician workflow |
| **Weaknesses** | Brand still forming; small install base; reseller channel not yet built; founder-dependent sales; thin operational headcount; not yet battle-tested on multi-branch chains |
| **Opportunities** | Empty Arabic community channels; ZATCA Phase 3 as a forcing function; Vision 2030 SME programmes subsidising software; a long tail of local ISVs ripe for displacement |
| **Threats** | GaragePlug opening a Riyadh office; an Odoo partner consortium marketing in Arabic; AutoLeap commissioning Arabic; ZATCA moving goal posts mid-build; a free OEM-backed solution for franchise garages |

The rolled-up responses:

1. Brand and community land grab: own LinkedIn Arabic, YouTube Arabic, and WhatsApp owner groups within 12 months.
2. Arabic SEO siege: top-three ranking on 25 core Arabic queries by month 24.
3. Battlecards, internal and lite-public, for Tekmetric, Shopmonkey, AutoLeap, GaragePlug, Odoo, Zoho, and the generic local ISV.
4. Migration tooling: built-in importers for Odoo, Zoho Books, GaragePlug, and common Excel / CSV exports.
5. Transparent published pricing, used against Tier A and GaragePlug opacity.
6. ZATCA Phase 3 readiness packaged as a paid feature.
7. Accountant partner programme, the buyer-influencer play that answers Zoho.
8. Riyadh on-site rollout team for chains, which no offshore competitor can match.
9. Event presence from Year 1 at the Saudi Auto-Aftermarket Show, LEAP, and Monsha'at forums.
10. Quarterly competitor refresh of the intelligence report, the one-page founder-deck summary, and the sales-tool battlecards.

## Open items

- Re-baseline the pricing line against the current Basic / Standard / Premium card and record the tier prices here `[to confirm]`.
- Confirm which importers from response 4 have shipped and mark the rest as roadmap `[to confirm]`.
- The quarterly watchlist (GaragePlug Riyadh office, AutoLeap Arabic build, Odoo partner consolidation, OEM-backed free solution, Monsha'at subsidised solution, ZATCA Phase 3 spec) lives in the intelligence report; add a dated status column at the next refresh.
