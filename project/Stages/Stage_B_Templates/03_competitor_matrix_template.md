# Competitor Matrix Template

| | |
|---|---|
| **Audience** | Founders, product marketing, sales enablement, anyone preparing battlecards or the pitch deck competitive slide |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_market_sizing_template.md`, `../Stage_P_Competitive_Moat_Pack/02_competitive_positioning_matrix.md`, `/c/docs/_WRITING/_PROJECT_PLANS/_COMPETITOR_INTELLIGENCE.md` |

## Summary
This template records who competes for the same customer, ranks the threat each poses, compares capabilities on the criteria that decide deals, and states the counter-move for each. It is refreshed quarterly per the compliance calendar. The worked example condenses the competitor intelligence report (refreshed 2026-06-12) into the matrix format.

## Purpose and when to use
Build the matrix in Stage B and keep it alive. Use it to prepare the competitive slide in the pitch deck, sales battlecards, and the quarterly moat review. It is not a place for feature lists copied from competitor websites; every row should be a criterion a real buyer has used to decide.

## Fill-in structure

### Part 1: Landscape tiers
| Tier | Description | Examples |
|---|---|---|

### Part 2: Threat ranking
| # | Competitor | HQ | Tier | Presence in our market | Threat (Low / Medium / High) | Why |
|---|---|---|---|---|---|---|

### Part 3: Capability matrix
Score each cell Yes / Partial / No, or 0 to 3. Criteria must be buyer-decisive.
| Criterion | Us | Competitor A | Competitor B | Competitor C |
|---|---|---|---|---|

### Part 4: Pricing posture
| Competitor | Entry price | Currency | Billing model | Notes |
|---|---|---|---|---|

### Part 5: Counter-moves
| Competitor | Their pitch | Our counter | Proof point |
|---|---|---|---|

### Part 6: Watchlist and refresh
Names not in the top set but worth tracking; owner and next refresh date.

## SALIS AUTO worked example

### Landscape tiers (KSA / GCC garage software)
| Tier | Description | Examples |
|---|---|---|
| A | Mature US shop-management SaaS; English-only, USD pricing, no ZATCA Phase 2 | Tekmetric, Shopmonkey, Mitchell 1, AutoFluent |
| B | Emerging-market SaaS with MENA traction; aggressive pricing, partial Arabic | AutoLeap, GaragePlug |
| C | Pacific or EU-rooted SaaS shipping globally; weak Arabic and ZATCA | Workshop Software, Workshop Mate |
| D | Generic ERPs configured for garages plus local Saudi ISVs; strong on language and ZATCA, weak on workflow depth | Odoo, Zoho One, Microsoft Dynamics 365, local ISVs |

SALIS AUTO positions in a fifth quadrant no incumbent occupies: vertical-deep, Arabic-native, ZATCA Phase 2 native, and owner-priced.

### Threat ranking (top 10)
| # | Competitor | Tier | KSA presence | Threat |
|---|---|---|---|---|
| 1 | Tekmetric | A | Indirect, English self-serve | Medium |
| 2 | Shopmonkey | A | Indirect | Medium |
| 3 | AutoLeap | B | Indirect, some MENA ads | Medium-High |
| 4 | GaragePlug | B | Active, Dubai office, Arabic UI | High |
| 5 | Workshop Software | C | Available globally | Low-Medium |
| 6 | Mitchell 1 | A | Legacy install base | Low |
| 7 | AutoFluent | A | Available globally | Low |
| 8 | Odoo (garage and fleet apps plus ZATCA module) | D | Strong via Saudi partners | High |
| 9 | Zoho One | D | Strong reseller channel | Medium-High |
| 10 | Local Saudi ISVs | D | Strong | Medium |

### Capability matrix (buyer-decisive criteria)
| Criterion | SALIS AUTO | AutoLeap | Tekmetric | Mitchell1 | GaragePlug |
|---|---|---|---|---|---|
| AI predictive maintenance | Yes | No | No | Yes | Limited |
| Spare parts management | Yes | No | No | No | Partial |
| Multi-outlet scalability | Yes | Yes | Yes | No | Limited |
| Arabic localisation (full RTL) | Yes | No | No | No | No |
| ZATCA / KSA VAT compliance | Yes | No | No | No | No |

### Counter-moves
| Competitor | Their pitch | Our counter | Proof point |
|---|---|---|---|
| GaragePlug | Arabic UI, MENA network | Arabic is native not translated; ZATCA is built in, not partner-dependent; AI predictive maintenance vs limited analytics | ZATCA Phase 2 certified in production |
| Tekmetric | Built by shop owners, strong technician workflow | Multi-outlet architecture plus localisation for large KSA workshops and dealerships | 24 roles, branch-level RBAC |
| AutoLeap | Aggressive pricing, modern UX | Integrated spare-parts module and AI diagnostics | Parts network and inventory modules |
| Mitchell1 | Repair data and legacy install base | Cloud-native, mobile-first, full spare-parts module | Technician PWA, customer PWA |
| Odoo / Zoho partners | Cheap, ZATCA modules exist | Garage workflow depth without consultant configuration | Job card to ZATCA invoice in one flow |

### Positioning statement used in sales
SALIS AUTO replaces 10 to 15 disconnected tools, saves SAR 15,000 to 40,000 a year in licensing, and is documented in early deployments as delivering 20 to 30% admin overhead reduction, 40% fewer scheduling conflicts, 15% higher bay utilisation, and 60% fewer no-shows.

### Watchlist
Shop-Ware, AutoVitals, Identifix Direct-Hit, R.O. Writer, ProTractor, MaxxTraxx, AutoRepair Cloud, Garage Hive, AutoTraker. Quarterly refresh owned by the Founder with GTM.

## Open items
- Add indicative SAR pricing lines for each competitor from section 5 of the intelligence report `[to confirm]`.
- Confirm whether Odoo's Saudi partners now bundle a garage workflow that narrows the depth gap.
