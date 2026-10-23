# 40 — Master Data & Catalog Strategy

## 1. Principles

1. One master per domain — single owner, single steward.
2. Quality is a metric, not a vibe.
3. Master data is shared across tenants where it makes sense (vehicle / parts catalog), tenant-isolated where it must (customers).
4. Quality decays — schedule active maintenance.
5. Every master record has provenance.

## 2. Master domains

| Domain | Owner | Steward | Shared / Tenant |
|---|---|---|---|
| Vehicle catalog (makes, models, variants, VIN decode) | Product | Data Lead | Shared |
| Parts catalog (OE, OEM-equiv, aftermarket, fitment) | Product | Data Lead | Shared |
| Supplier master | Product | Data Lead | Shared (curated) + tenant overrides |
| Service taxonomy + labour codes | Product | Product PM | Shared |
| Customer master | Tenant | Tenant ops | Tenant-isolated |
| Vehicle ownership records | Tenant | Tenant ops | Tenant-isolated |
| Tenant user master | Tenant | Tenant admin | Tenant-isolated |
| Geographic data (Saudi addresses) | Ops | Data Lead | Shared |

## 3. Vehicle catalog

- Source: OEM data feeds where licensable; supplemented by VIN-decoder vendor + community contributions
- Coverage: top 100 Saudi-market nameplates by year (Y1); broadens Y2+
- Attributes: make, model, variant, year, body, engine, drivetrain, weight class, OEM service intervals
- Quality SLA: 99% accuracy on top-100; refreshed quarterly
- Tenant-overrides: limited to local adjustments

## 4. Parts catalog

- Source: distributor catalogs (where available), OE / OEM-equivalent references, community input
- Attributes: SKU(s), descriptions (Arabic + English), supplier, fitment, weight, hazard flags
- Cross-references: OE part #, OEM-equivalent #, common aftermarket brands
- Quality SLA: top 500 SKUs reviewed quarterly
- Tenant-overrides: tenant-specific pricing and stock

## 5. Supplier master

- Curated central registry (vetted suppliers, key facts)
- Tenant maintains its own suppliers atop the central list
- Periodic supplier-data cleanups
- Saudi tax registration captured

## 6. Service taxonomy + labour codes

- Maintained per plan 24
- Coverage: 500+ labour codes by GA
- Localized in Arabic + English
- Re-priced annually based on market data

## 7. Customer master (per tenant)

- Unique-per-tenant ID
- Name (Arabic + Latin)
- Mobile (E.164, KSA default)
- Email (optional)
- National ID / Iqama (where consented & required)
- Vehicle linkage
- Tenant data ownership; PDPL applies

## 8. Vehicle ownership (per tenant)

- Plate (Saudi formats)
- VIN
- Owner linkage
- Service history (within tenant)
- Insurance reference (optional)

## 9. Identity resolution

- Match heuristics (name + mobile + plate)
- Conflict-resolution UI in product
- Audit log per merge

## 10. Quality program

- KPIs per domain (completeness, validity, freshness)
- Periodic audits
- Tenant-side "data quality" surfaces (gentle nudges)
- Automated checks (e.g., invalid plate format)
- Anomaly detection on changes

## 11. Provenance and versioning

- Every master record carries source, last_modified_by, last_modified_at
- Critical fields versioned
- Bulk-import provenance preserved

## 12. Localization specifics

- Bilingual labels everywhere
- Arabic-name normalization (diacritics, common spellings)
- Hijri / Gregorian date alignment

## 13. Tenancy and sharing rules

- Shared catalogs read-only by tenants
- Tenant overrides scoped (don't propagate to other tenants)
- Privacy-by-default: PII never crosses tenants

## 14. Data contracts

- Internal data contracts between application and data team
- Schema changes go through review
- Breaking changes versioned

## 15. Vendor data

- VIN decoder vendor SLAs tracked
- OE / OEM data licensing reviewed
- Supplier catalogs ingested under agreement

## 16. KPIs

| KPI | Target |
|---|---|
| Vehicle catalog top-100 accuracy | >= 99% |
| Parts catalog top-500 freshness | refreshed quarterly |
| Customer master duplicate rate | < 2% per tenant |
| Plate-format validity rate | > 99.5% |
| Phone-format validity rate | > 99% |
| Master-data SLAs | met >= 95% |
| Quality complaints from tenants | < 5 / quarter |
| Time to onboard new vehicle nameplate | < 2 weeks |
