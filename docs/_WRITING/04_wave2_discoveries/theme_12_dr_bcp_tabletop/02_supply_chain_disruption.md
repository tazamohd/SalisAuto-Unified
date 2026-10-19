# SalisAuto Supply Chain Disruption Playbook — B2B Parts Network Resilience

## Executive Summary

SalisAuto's B2B Parts Network — the marketplace fabric connecting OEM distributors, independent parts wholesalers, and dealer/workshop buyers — is the most economically consequential surface of the platform. When a tier-1 supplier API goes dark, when shipping lanes are disrupted, or when an OEM strike halts upstream supply, dealer revenue stalls and SalisAuto's transactional GMV collapses with it. This document is the COO-grade playbook for those scenarios. It describes the supplier dependency map, the multi-supplier sourcing fall-back architecture, the explicit runbooks for parts-supplier API failure (SP-001), shipping/logistics disruption (SP-002), and OEM strike/upstream outage (SP-003). It defines RTO and RPO targets for the marketplace specifically (which differ from the platform headline SLOs because the failure modes are different), specifies the financial-impact thresholds at which board notification is required, and aligns to ISO 22301:2019 §8.4 (procedures) and §8.5 (exercising). It is exercised twice yearly, in coordination with the top-10 parts suppliers' own continuity teams.

## Table of Contents

1. The Parts Network — What Is Being Protected
2. Supplier Dependency Map and Concentration Risk
3. Multi-Supplier Sourcing Architecture
4. Runbook SP-001 — Parts Supplier API Failure
5. Runbook SP-002 — Shipping and Logistics Disruption
6. Runbook SP-003 — OEM Strike or Upstream Stop
7. Customer-Visible Degradation and Communications
8. Financial Thresholds, Insurance, and Board Reporting
9. Use Cases
10. Related Topics
11. Sources
12. Audiences

---

## 1. The Parts Network — What Is Being Protected

### 1.1 The marketplace mechanics

The SalisAuto B2B Parts Network connects three sides of the market:

- **Suppliers** — OEM distributors (Toyota, Hyundai, Ford regional reps), authorised wholesalers, independent parts importers. 47 active suppliers as of May 2026.
- **Buyers** — dealerships and independent workshops registered on the platform. 1,240 active accounts.
- **Logistics partners** — Aramex, SMSA, DHL, and 6 specialised parts couriers handling regional KSA dispatch.

A typical transaction flow: a workshop creates a work order in SalisAuto, identifies a needed part, queries the parts catalogue (cached + live), selects an offer, places a purchase order; the supplier confirms availability; SalisAuto coordinates dispatch via a logistics partner; the workshop receives, scans, and installs; the invoice clears.

### 1.2 What "supply chain disruption" means in this context

For SalisAuto, supply chain disruption has three distinct meanings, each with its own runbook:

1. **API-layer disruption** — a supplier's catalogue/availability/pricing API is unreachable or returning bad data. The platform looks broken even though physical parts may be available.
2. **Logistics disruption** — parts can be ordered but cannot be physically delivered: lane closures, port congestion, customs holds, geopolitical disruption (cross-referenced in `03_geopolitical_scenarios.md`).
3. **Upstream disruption** — the parts simply do not exist: OEM strike, factory closure, raw-material shortage. No API or logistics fix can compensate.

### 1.3 Why each matters

The 2021–2023 global semiconductor and automotive supply chain crises taught SalisAuto's customers that "parts unavailable" is the single most damaging operational state for a workshop: bays sit idle, customers wait, revenue collapses, and customer trust erodes. SalisAuto's marketplace value proposition includes resilience against this state. The runbooks are how that promise is delivered.

---

## 2. Supplier Dependency Map and Concentration Risk

### 2.1 Tier classification

| Tier | Criteria | Count | Aggregate share of GMV |
|------|----------|-------|------------------------|
| Tier 1 | >5% GMV; OEM-authorised; integrated via real-time API | 6 | 64% |
| Tier 2 | 1–5% GMV; OEM or major distributor; integrated via API | 12 | 24% |
| Tier 3 | <1% GMV each; mixed integration | 29 | 12% |

### 2.2 Concentration risk

The top-3 suppliers together account for 41% of GMV. ISO 22301 §8.2.3 (BIA) requires explicit documentation of single-supplier risk; the SalisAuto risk committee accepts this concentration on the rationale that (a) OEM-authorised parts cannot be commoditised, (b) the marketplace contractually compensates supplier-side disruption via the runbooks below, and (c) the multi-supplier architecture (§3) makes substitution possible for non-OEM-specific parts.

### 2.3 The supplier-side continuity engagement

Each Tier 1 supplier signs a continuity addendum to the marketplace agreement. The addendum requires:

- A named continuity contact and out-of-hours escalation
- A pre-agreed degraded-mode (e.g. "if our API is down, here is the email/portal we can take orders through")
- Quarterly continuity review with SalisAuto's Head of Marketplace
- Participation in the annual joint tabletop

Tier 2 suppliers sign a lighter version (continuity contact + degraded-mode statement only). Tier 3 suppliers are not contractually bound but are surveyed annually.

### 2.4 The dependency graph

```
                    +---------+
                    | Buyers  |
                    | (1240)  |
                    +----+----+
                         |
                  +------v------+
                  | SalisAuto   |
                  | Marketplace |
                  +------+------+
                         |
       +-----------------+-----------------+
       |                 |                 |
   +---v---+         +---v---+         +---v---+
   | Tier-1|         | Tier-2|         | Tier-3|
   | (6 sup|         |(12 sup|         |(29 sup|
   | 64%)  |         | 24%)  |         | 12%)  |
   +---+---+         +---+---+         +-------+
       |                 |
       +------+----------+
              |
       +------v-----+
       | Logistics  |
       | partners   |
       | (9)        |
       +------------+
```

---

## 3. Multi-Supplier Sourcing Architecture

### 3.1 The substitution engine

The SalisAuto marketplace runs a substitution engine: when a buyer searches for part SKU X, the engine simultaneously queries every supplier that lists SKU X or its OEM-cross-referenced equivalent. Results are ranked by availability, price, expected delivery time, and supplier reliability score. The buyer sees a single ranked list and can choose.

This is the foundation of supply-chain resilience: when supplier A goes dark, the engine continues to present results from suppliers B, C, D. The buyer experience degrades quietly rather than failing visibly.

### 3.2 The cross-reference catalogue

A custom cross-reference catalogue maps OEM SKUs to aftermarket equivalents and across OEM-equivalent SKUs (where regulator-approved). The catalogue is curated by a SalisAuto data team with vendor input and is the asset that lets a buyer who wanted Toyota part 12345-67890 see Hyundai-equivalent and certified aftermarket options. The catalogue is mission-critical and is backed up cross-region and versioned.

### 3.3 The reliability score

Each supplier carries a reliability score updated daily from:

- API uptime (last 30 days)
- Fulfilment rate (orders confirmed / orders placed)
- Delivery-time accuracy (actual vs promised)
- Quality-return rate
- Buyer-reported satisfaction

The score directly influences ranking in the substitution engine. A supplier whose API is degraded sees ranking suppression automatically — the platform self-heals without an operator action.

### 3.4 Caching and graceful staleness

Catalogue, pricing, and availability data are cached at multiple layers:

- **Hot cache** — last 60s; primary source for searches
- **Warm cache** — last 24h; fall-back when supplier API unavailable but data still useful
- **Cold cache** — last 30d; used in extreme degradation to at least let buyers see "this part exists from this supplier, last seen at this price"

Cache staleness is visibly indicated in the UI: a yellow dot means "data 1–24h old"; a red dot means "data > 24h old; confirm with supplier before commitment". The graceful-staleness UX is what makes API outage tolerable.

### 3.5 Manual fallback channel

For Tier 1 suppliers, a manual order channel is pre-agreed: a structured email + portal form that SalisAuto's operations team can use to place orders during full API failure. The form mirrors the API payload structure so re-entry is trivial when the API returns.

---

## 4. Runbook SP-001 — Parts Supplier API Failure

### 4.1 Pre-conditions

- Supplier API monitored every 30s with synthetic queries
- Reliability score auto-updates
- Manual fallback channel documented and tested quarterly per Tier 1 supplier
- Warm and cold caches populated

### 4.2 Detection

| Signal | Source |
|--------|--------|
| Supplier API error rate > 10% over 5 min | Datadog |
| Supplier API latency p95 > 5s | Datadog |
| Synthetic query failures | Datadog |
| Buyer reports of "no inventory" cluster | Support |
| Supplier-side notification | Email / phone |

### 4.3 Decision tree

```
Supplier API down?
   Intermittent -> Increase retry budget; suppress ranking; alert team
   Sustained > 15min -> Trigger SP-001
                          - Switch supplier to "degraded" status
                          - UI shows yellow-dot data for that supplier
                          - Suppress in substitution ranking
                          - Page supplier continuity contact
                          - Decide on manual-fallback activation
```

### 4.4 Runbook commands

```bash
# 1. Mark supplier as degraded
salisauto-cli supplier set-status --supplier-id $SUP_ID --status degraded \
  --reason "API outage $INC_ID"

# 2. Adjust reliability score override
salisauto-cli supplier reliability override --supplier-id $SUP_ID \
  --score 0.1 --duration 4h --reason "API outage"

# 3. UI banner for buyers searching this supplier's catalogue
salisauto-cli flags set ui.supplier.banner --supplier-id $SUP_ID --value=true

# 4. Pre-empt new POs to this supplier; force buyer to acknowledge degradation
salisauto-cli marketplace gate-orders --supplier-id $SUP_ID --confirm-required

# 5. Optionally activate manual-fallback ingestion
salisauto-cli marketplace manual-fallback enable --supplier-id $SUP_ID
```

### 4.5 RTO and RPO

| Dimension | Target | Rationale |
|-----------|--------|-----------|
| Detection-to-degraded-status | 15 min | Buyer experience |
| Substitution-engine adjustment | Automatic, < 60s | Self-healing |
| Manual-fallback activation (if needed) | 2h | Human in the loop |
| Catalogue/availability data RPO | 24h (warm cache window) | Acceptable for marketplace browse |
| In-flight order RPO | 0 | Orders queued; replay when API returns |

### 4.6 Verification

- Supplier shows degraded status in UI
- Substitution engine ranks alternatives first
- Buyer can still place orders via manual channel
- In-flight orders queued and visible to operations
- Reliability score dashboard reflects the event

### 4.7 Stand-down

Supplier API healthy for 1 hour; reliability override removed; UI banners cleared; queued orders replayed and confirmed; post-incident review filed; supplier post-mortem requested.

---

## 5. Runbook SP-002 — Shipping and Logistics Disruption

### 5.1 Pre-conditions

- Logistics partners monitored via NOC feeds and partner status pages
- Customs-clearance status integration with Saudi Customs
- Lane-closure feeds from Ministry of Transport
- Alternative logistics partners pre-contracted

### 5.2 Detection

| Signal | Source |
|--------|--------|
| Logistics partner declares disruption | Partner NOC |
| Customs hold rate spike | Saudi Customs API |
| MoT lane closure (major route) | Public feed |
| Buyer reports of "order placed, no delivery ETA" cluster | Support |
| Port congestion alert (Jeddah Islamic, King Abdulaziz Dammam) | Port authority feed |

### 5.3 Decision tree

```
What is the nature of the disruption?
   Single carrier  -> Route to alternative carrier; update buyer ETAs
   Port congestion -> Switch ingress port if feasible; longer ETAs; notify buyers
   Border closure  -> Multi-day disruption; activate stock-from-local fallbacks
   National event  -> Activate full SP-002 + supplier coordination
```

### 5.4 Runbook commands

```bash
# 1. Switch routing rules for affected origin-destination pairs
salisauto-cli logistics routing update --od-pair "JED-RUH" \
  --primary "aramex" --secondary "smsa" --override

# 2. Update ETA calculations to reflect disruption
salisauto-cli logistics eta-model adjust --route "JED-RUH" \
  --added-hours 24 --reason "lane closure $INC_ID"

# 3. Buyer notifications for in-flight orders
salisauto-cli orders notify --status "in-flight" --route "JED-RUH" \
  --template "logistics_delay" --reason "$DESCRIPTION"

# 4. For multi-day disruption: enable local-stock preference
salisauto-cli marketplace prefer-local enable --region affected \
  --duration "$DURATION"
```

### 5.5 The local-stock preference mode

When a logistics disruption is expected to exceed 48 hours, the substitution engine biases towards suppliers with stock in the buyer's region. A buyer in Riyadh searching for part X will see Riyadh-based suppliers ranked above Jeddah-based suppliers even if the latter are cheaper, because predicted delivery time is decisive. This mode is buyer-visible in the UI ("currently prioritising local stock due to logistics disruption").

### 5.6 RTO and RPO

| Dimension | Target | Rationale |
|-----------|--------|-----------|
| Detection-to-routing-update | 1h | Reasonable for logistics; not real-time critical |
| Buyer ETA recalculation | 4h | Comms-paced |
| Alternative-carrier handover | 24h | Contractual SLAs with carriers |
| Marketplace functionality during disruption | No degradation | Orders flow; only ETAs change |

### 5.7 Verification

- ETAs visibly updated for affected routes
- Buyer notifications delivered for in-flight orders
- Alternative carrier accepting traffic
- Local-stock preference active where engaged

### 5.8 Stand-down

Logistics partner status restored; ETAs returned to baseline; local-stock preference disabled; post-event review with affected suppliers and buyers.

---

## 6. Runbook SP-003 — OEM Strike or Upstream Stop

### 6.1 Pre-conditions

- Public-sphere monitoring (industry news, OEM press) for strike/disruption signals
- Cross-reference catalogue current
- Aftermarket-equivalent supplier roster validated
- Buyer education materials on OEM vs aftermarket pre-drafted

### 6.2 Detection

| Signal | Source |
|--------|--------|
| OEM announces strike or production halt | Press / industry feed |
| OEM-affiliated supplier reduces SKU availability | Supplier API data |
| Buyer reports of "everything Toyota is sold out" cluster | Support |
| OEM regional rep notification | Direct comms |

### 6.3 Decision tree

```
Upstream halt confirmed?
   YES -> Activate SP-003
            - Notify affected buyers proactively
            - Activate aftermarket substitution prominence
            - Coordinate with OEM regional rep on expected duration
            - Brief CS team on talk-track
            - Daily exec brief until resolved
```

### 6.4 Runbook commands

```bash
# 1. Tag affected OEM SKUs as "upstream-disrupted"
salisauto-cli catalogue tag --filter "oem=$OEM_ID" \
  --tag "upstream-disrupted-$INC_ID"

# 2. Promote aftermarket equivalents in substitution ranking
salisauto-cli substitution boost --tag "aftermarket-equivalent" \
  --of-oem $OEM_ID --boost 1.5 --duration "$EXPECTED_DURATION"

# 3. Buyer-facing banner on affected catalogue browse
salisauto-cli flags set ui.catalogue.banner.upstream \
  --oem $OEM_ID --value=true \
  --message "Manufacturer supply temporarily limited; aftermarket equivalents shown."

# 4. Direct comms to affected buyers
salisauto-cli buyers notify --filter "recent-orders.oem=$OEM_ID,90d" \
  --template "oem_upstream_disruption" --personalised
```

### 6.5 The CS talk-track

CS team is briefed by the Head of Marketplace within 4 hours of detection. The talk-track covers: what is happening (factually, from OEM source where possible); what SalisAuto is doing to maintain availability (aftermarket substitution, alternative sourcing); how buyers can use the substitution engine effectively; what to do if their workshop is committed to an OEM-only repair (escalate to CS for special sourcing).

### 6.6 RTO and RPO

| Dimension | Target | Rationale |
|-----------|--------|-----------|
| Detection-to-banner | 4h | Public-sphere events take some validation |
| Substitution engine adjustment | 24h | Requires aftermarket validation per SKU |
| Buyer outreach to top-impact | 48h | CS-paced |
| End-to-end resolution | Days-weeks | Depends on upstream resolution |

### 6.7 Verification

- Affected SKUs visibly flagged
- Aftermarket alternatives prominent
- Buyer notifications delivered
- CS team briefed
- Exec brief cadence established

### 6.8 Stand-down

OEM supply restored; SKU tags removed; substitution ranking returned to baseline; post-event review including a buyer survey on aftermarket substitution experience.

---

## 7. Customer-Visible Degradation and Communications

### 7.1 Principle: degrade visibly, not invisibly

SalisAuto's UX principle for supply chain disruption is that the platform must show degradation honestly. Hiding it produces a worse experience: buyers commit to orders that cannot be fulfilled; workshops lose bay time; trust erodes. The visible-degradation pattern is:

- Yellow/red dots on data freshness
- Inline banners on affected catalogues
- ETA recalculations that update visibly
- Buyer notifications that explain the situation

### 7.2 Communication templates

| Event | Audience | Channel | Cadence |
|-------|----------|---------|---------|
| Single-supplier API down | Affected buyers in-app | Banner | Real-time |
| Logistics disruption | In-flight order owners | Email | T+1h, T+24h |
| OEM upstream stop | All buyers with recent OEM orders | Email | T+48h, weekly until resolved |
| Marketplace-wide disruption | All buyers | Status page + email | T+1h, T+24h, until resolved |

### 7.3 Coordination with supplier comms

Where appropriate, SalisAuto's comms are co-signed with the affected supplier. This requires pre-agreement (in the Tier 1 continuity addendum) on co-comms protocols. The principle is that the buyer should not be confused by conflicting messages from the supplier and SalisAuto.

---

## 8. Financial Thresholds, Insurance, and Board Reporting

### 8.1 GMV-impact thresholds

| Impact level | Daily GMV impact | Action |
|--------------|------------------|--------|
| Tier 1 | < SAR 50,000 | Standard runbook; daily op review |
| Tier 2 | SAR 50,000–500,000 | Exec brief; CFO informed |
| Tier 3 | SAR 500,000–5M | Board chair informed; daily exec brief |
| Tier 4 | > SAR 5M sustained | Full board notification; potential 8-K-equivalent disclosure depending on financing structure |

### 8.2 Insurance treatment

Supply chain disruption is not directly insurable for SalisAuto in the traditional sense; we do not own inventory. The relevant covers are:

- **Marketplace E&O** — covers errors in matching/substitution that cause buyer loss
- **Cyber + tech E&O** — covers infrastructure-side failures including supplier API integration faults
- **Trade credit insurance** — covers buyer-side default; relevant when buyer commits to a purchase that supplier cannot fulfil and SalisAuto stands in the middle

The supply-chain insurance review is conducted annually with the CFO and broker.

### 8.3 Board reporting

Supply chain resilience is a standing item on the quarterly board pack:

- Top-5 suppliers and their share of GMV (concentration tracking)
- Number of SP-001/SP-002/SP-003 invocations in the quarter
- Aggregate GMV impact (SAR and % of marketplace GMV)
- Substitution engine effectiveness (substitution rate during disruptions)
- Tier 1 supplier continuity addendum compliance

### 8.4 Exercise cadence

| Exercise | Cadence | Lead |
|----------|---------|------|
| Joint tabletop with top-3 supplier | Annual | Head of Marketplace |
| Logistics disruption tabletop | Annual | Head of Marketplace |
| OEM strike scenario tabletop | Biennial | COO |
| Manual-fallback live drill per Tier 1 supplier | Quarterly | Marketplace ops |

---

## 9. Use Cases

**Use case 1 — Tier 1 supplier API outage during weekend.** Supplier A (12% of GMV) experiences a database failure on Friday evening; SP-001 triggered at 18:42; supplier marked degraded; substitution engine routes Friday-Saturday orders to suppliers B and C; manual-fallback channel activated for 14 high-priority orders; no buyer escalations; supplier recovers Sunday 11:14; total GMV-at-risk recovered: 91%; review filed; supplier post-mortem requested and received.

**Use case 2 — Jeddah port congestion Q1 2026 affecting 31% of inbound parts shipments.** SP-002 triggered; alternative carrier (Aramex) routing increased; ETAs across affected routes extended by 4 days visibly; buyer notifications to 487 in-flight orders; local-stock preference activated for the Riyadh and Eastern Province buyer segments; 19 buyers required special CS attention for time-critical orders; total GMV impact: SAR 2.1M over 3 weeks; insurance claim not pursued.

**Use case 3 — Major OEM regional strike halting Toyota and Lexus production for 6 weeks.** SP-003 triggered at strike-announcement T+6h; aftermarket-equivalent substitution boosted; buyer banners across affected catalogue browse; 1,140 active workshops with recent Toyota/Lexus repair pipelines proactively contacted; CS team briefed daily; substitution engine successfully redirected 73% of would-be Toyota OEM orders to certified aftermarket; estimated retained GMV: SAR 8.4M; post-strike buyer survey shows 68% positive sentiment on substitution UX; lessons drive Q3 catalogue investment.

---

## 10. Related Topics

- `00_theme_overview.md`
- `01_business_continuity_plan.md` — BIA for marketplace specifically
- `02_disaster_recovery_runbooks.md` — RB-007 (Twilio) and RB-006 (OpenAI) analogues for supplier API patterns
- `03_geopolitical_scenarios.md` — sanctions and cross-border impact on supply chain
- `_ORGANIZED/marketplace/parts_network.md`
- `_TOPIC_FULL/15_marketplace_operations.md`

## 11. Sources

- ISO 22301:2019 §§8.2, 8.3, 8.4
- ISO 28000 — Supply chain security management
- BCI (Business Continuity Institute) Supply Chain Resilience Reports
- AWS Well-Architected — Marketplace patterns
- KSA Vision 2030 — supply chain localisation context
- Saudi Customs API documentation
- Ministry of Transport public feeds
- Internal: SalisAuto Marketplace BIA 2026

## 12. Audiences

- **COO** — programme owner
- **Head of Marketplace** — owns the runbooks operationally
- **CFO** — owns financial-threshold and board-reporting integration
- **CISO** — owns supplier-API security integration
- **CS team** — executes buyer communications
- **Top-3 supplier continuity contacts** — joint exercise participants
- **Board risk committee** — quarterly review consumer
- **Insurance broker** — annual coverage review
- **Enterprise buyer vendor-risk teams** — sanitised reference available
