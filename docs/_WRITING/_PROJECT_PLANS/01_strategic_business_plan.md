# 01 — Strategic Business Plan

## 1. Executive summary

SalisAuto (product: SLIS-GMS) is a Saudi-Arabia-focused garage management platform that consolidates workshop operations, customer relationship management, parts and inventory, accounting, ZATCA-compliant invoicing, multi-role staff workflows, and a public customer portal into a single Arabic-first web application.

The Saudi automotive aftermarket is estimated at SAR 25–30 billion annually, with the majority of independent garages still operating on paper, WhatsApp, and standalone spreadsheets. SLIS-GMS targets the long tail of independent multi-bay garages (5–40 bays) and small chains (2–10 branches) that have outgrown manual operations but cannot afford or do not need enterprise dealer management systems (DMS).

The 36-month goal is to become the default operating system for the independent garage segment in KSA, then expand to GCC peers (UAE, Bahrain, Kuwait, Oman, Qatar) with Saudi compliance as the moat.

## 2. Mission and vision

**Mission.** Give every independent garage in the Kingdom the operating tools of an enterprise dealer, in Arabic, at a price they can afford.

**Vision.** By 2030, SLIS-GMS is the regional standard for independent garage operations across the GCC, with embedded financial services (insurance, parts financing, working-capital lending) on top of the operating layer.

**Values.** Arabic-first, compliance-first, mobile-first, owner-friendly pricing, no lock-in.

## 3. Market analysis

### 3.1 Total Addressable Market (TAM)
- KSA registered light-vehicle parc: ~13M vehicles.
- Independent garages (excluding dealer service centers): ~25,000 establishments, mostly 2–20 bays.
- Average revenue per garage: SAR 1.2M–4M / year.
- Aftermarket-services TAM: SAR 25–30B.

### 3.2 Serviceable Addressable Market (SAM)
- Garages with internet, smartphones, and >= 5 bays: ~12,000 establishments.
- Willing to pay SAR 300–1,500 / month for software: ~7,500 establishments.
- SAM at full penetration: SAR 9M–135M ARR depending on tier mix.

### 3.3 Serviceable Obtainable Market (SOM)
- Y1 target: 75 paying garages = SAR 540K ARR.
- Y2 target: 400 paying garages = SAR 3.6M ARR.
- Y3 target: 1,200 paying garages + 60 multi-branch chains = SAR 12–15M ARR.

### 3.4 Competitive landscape
| Competitor | Strength | Weakness |
|---|---|---|
| Imported DMS (Autosoft, Tekmetric, Shopmonkey) | Mature features | English-only, no ZATCA, premium pricing in USD |
| Regional ERPs (Odoo, Zoho One) | Cheap, multi-purpose | Generic, no garage workflow, weak Arabic |
| Local point solutions | Cheap, in-Arabic | Single-feature (invoicing only, or appointments only) |
| Paper / Excel | Free | Doesn't scale, no audit trail, ZATCA risk |

**SLIS-GMS positioning.** Vertical depth (garage-specific workflows) + horizontal completeness (all-in-one) + Arabic + ZATCA + price discipline.

## 4. Value proposition

**To garage owners:** "Run your whole garage from one screen, in Arabic, fully ZATCA-ready, for less than the cost of one technician."

**To technicians:** "Open a job card on your phone, take photos, record parts used, stop chasing paper."

**To customers:** "Track your car's repair status, see quotes, approve work, and pay — without phone calls."

**To accountants:** "Every invoice ZATCA-stamped, every payment reconciled, every cost tied to a job — no end-of-month panic."

## 5. Business model

### 5.1 Pricing tiers (proposed)
| Tier | Garages | Monthly (SAR) | Annual (SAR) | Features |
|---|---|---|---|---|
| Starter | 2–4 bays | 299 | 2,990 | Job cards, invoicing, ZATCA Phase-2, customer portal |
| Growth | 5–15 bays | 599 | 5,990 | + Parts inventory, purchase orders, staff roles, basic analytics |
| Pro | 16–40 bays | 1,199 | 11,990 | + Multi-bay scheduling, technician KPIs, customer reminders, API |
| Chain | Multi-branch | Custom | Custom | + Cross-branch consolidation, SSO, dedicated support |
| Enterprise | 50+ bays / fleet | Custom | Custom | + Insurance integration, fleet APIs, custom SLAs |

### 5.2 Secondary revenue
- Parts marketplace commissions (Phase 2)
- Insurance lead generation (Phase 2)
- Payment processing rebate (Phase 1, via Mada / payment partner)
- Training and onboarding services (Phase 1)

### 5.3 Cost-of-revenue assumptions
- Cloud infra: ~SAR 8 / garage / month at scale
- Support: ~SAR 25 / garage / month at scale
- Payment processing: pass-through
- Gross margin target: 75% by end of Y2

## 6. Strategic objectives (3-year)

| Horizon | Objective | Success Metric |
|---|---|---|
| Y1 (months 1–12) | Ship MVP, win 75 paying garages in Riyadh + Jeddah + Dammam | 75 paying logos, NRR > 90% |
| Y2 (months 13–24) | Expand to 8 secondary cities, launch parts marketplace | 400 logos, ARR SAR 3.6M |
| Y3 (months 25–36) | Expand to UAE + Bahrain, launch financial-services layer | 1,200 logos + 60 chains, ARR SAR 12–15M |

## 7. Strategic pillars

1. **Arabic-first product.** Every feature ships with Arabic UI before English. RTL is the default layout.
2. **Compliance-as-moat.** ZATCA Phase-2, VAT, Zakat, PDPL — all built-in, all audited.
3. **Owner-friendly pricing.** No hidden modules, no per-seat shock, transparent annual discount.
4. **Mobile-first workflow.** Technicians live on phones; the app must work on a SAR 800 Android.
5. **Open ecosystem.** Public API + webhooks from day one — no lock-in is a feature, not a weakness.

## 8. Key assumptions to validate

| Assumption | How we will validate | Decision threshold |
|---|---|---|
| Garages will pay SAR 599 / month for Growth tier | 20 paid pilots in months 4–6 | >= 14 of 20 renew at month 3 |
| ZATCA Phase-2 readiness is a top-3 buying trigger | 25 owner interviews | >= 18 cite it as top-3 |
| Multi-role permissions matter to garages > 10 bays | Pilot data | >= 70% of Growth-tier pilots enable >= 3 roles |
| Customer portal usage is non-zero | Pilot telemetry | >= 30% of completed jobs see >= 1 portal view |

## 9. Strategic risks (summary; full detail in plan 11)

- Regulatory shifts (ZATCA Phase-3, PDPL enforcement)
- Saudi Arabia opens to a US/EU competitor with local funding
- Dealer-OEM-backed solution offered free to franchise garages
- FX volatility on cloud costs (USD-denominated)
- Founder bandwidth / key-person risk

## 10. Strategic milestones

- **M0 (today):** Foundational tech, taxonomy, content base, watcher pipeline ✅
- **M3:** MVP in private beta with 5 design-partner garages
- **M6:** Public beta, 25 paying garages, ZATCA Phase-2 certified
- **M9:** Growth tier shipped, 75 logos
- **M12:** Annual review, raise seed if metrics support it
- **M18:** Parts marketplace beta
- **M24:** 400 logos, multi-branch tier, expansion to 8 cities
- **M30:** UAE + Bahrain entry
- **M36:** Financial-services layer (insurance leads, parts financing)
