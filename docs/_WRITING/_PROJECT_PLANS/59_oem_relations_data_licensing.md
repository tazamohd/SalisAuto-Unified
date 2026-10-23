# 59 — OEM Relations & Data Licensing Strategy

## 1. Purpose

Structured approach to working with vehicle manufacturers (OEMs) and their authorized data providers — without becoming dependent on any single one. OEMs are necessary partners for repair information, parts catalogs, recall data, and connected-vehicle APIs.

## 2. Principles

1. OEM relationships are leveraged for data and credibility — not pursued for distribution.
2. Avoid OEM-funded software arrangements that would compromise positioning.
3. Pay for what we need; don't lock in for more.
4. Build vendor-agnostic abstractions internally.
5. Prepare for OEM consolidation in the GCC.

## 3. OEMs of priority (Saudi market)

- Toyota / Lexus (large parc share)
- Hyundai / KIA / Genesis (large parc share)
- Ford
- Nissan / Infiniti
- General Motors brands (Chevrolet, GMC)
- Mercedes-Benz / BMW / Audi (luxury share)
- MG / Geely (growing share)
- Honda
- Mazda
- Saudi-specific market dynamics tracked annually

## 4. Data we want from OEMs

| Data | Use |
|---|---|
| VIN decode (full WMI/VDS/VIS) | Customer intake speed, accuracy |
| OEM service intervals | Reminder system |
| TSBs (Technical Service Bulletins) | Diagnostic accuracy |
| Recall lookup | Compliance |
| Repair procedures (where licensable) | Technician guidance |
| Parts catalog cross-reference | Quoting accuracy |
| Warranty status | Customer transparency |
| Connected-vehicle telematics APIs | Plan 58 |

## 5. Engagement tiers

### Tier A — Vendor relationship
- Authorized data aggregators (e.g., Mitchell 1, ALLDATA equivalents) — we license data, not build OEM relationships directly
- Costs per data feed
- Pros: speed, less negotiation; cons: cost stacks, gaps in coverage

### Tier B — Direct OEM data licensing
- Negotiate per OEM for specific data feeds
- Saudi distributor relationships often the gateway
- Pros: better data, lower long-term cost; cons: slow procurement

### Tier C — OEM partnership (commercial)
- Co-marketing, customer co-marketing, fleet programs
- Pursue selectively
- Avoid arrangements that exclude competitors of the OEM

## 6. Authorized distributors (KSA)

- Many KSA OEM brands are imported via authorized distributors (e.g., Abdul Latif Jameel for Toyota)
- Distributor relationships are sometimes more strategic than HQ relationships
- Tailor approach per OEM

## 7. Procurement and contracts

- Standard data-licensing terms reviewed by Legal
- Usage caps, audit rights, data restrictions documented
- PDPL clauses on personal-data interactions
- Annual renewals tracked
- Exit clauses preserved (no perpetual lock-in)

## 8. Recall & TSB workflow

- Automated VIN check against recall database
- Alerts to customer-facing portal
- Service-advisor flag at intake
- Reporting back to OEM where supported

## 9. Parts catalog cross-reference

- OE part # to aftermarket-equivalent maps
- Distributor catalogs ingested
- Maintained per plan 40

## 10. Internal abstractions

- "OEM Data Service" abstracts source
- Adapters for Mitchell 1, OEM A, distributor B
- Schema unified
- Multi-source fallback (e.g., VIN decode tries OEM first, falls back to aggregator)

## 11. Risks

- OEM consolidation (one big aggregator dominates pricing)
- Saudi market shift in OEM brand share
- Connected-car API commercial terms change
- Distributor relationships shift hands

## 12. Strategic stance with OEMs

- We do not compete with OEM dealer service centers
- We complement independent / multi-brand garages
- We respect OEM data ownership
- We do not solicit exclusivity that excludes other OEMs

## 13. Brand-by-brand engagement plan

- Toyota / Lexus: cultivate via Abdul Latif Jameel relationship
- Hyundai / KIA: distributor relationship
- Mercedes / BMW: via independent specialist garages as primary customers
- MG / Geely: emerging volumes — track
- Public-sector fleets often have OEM-specific obligations

## 14. Year-3 ambition

- Direct licensing with 2-3 priority OEMs
- Aggregator coverage for the rest
- Recognition by OEM channels as a credible independent-garage software partner

## 15. KPIs

| KPI | Target |
|---|---|
| OEM / aggregator data coverage (top-100 KSA nameplates) | >= 95% by Y2 |
| Recall match accuracy | >= 99% |
| TSB-driven workflow uses per month | >= 500 by Y3 |
| Data licensing spend % of revenue | < 3% |
| OEM dispute / complaint events | 0 |
| Direct OEM agreements | >= 2 by Y3 |
