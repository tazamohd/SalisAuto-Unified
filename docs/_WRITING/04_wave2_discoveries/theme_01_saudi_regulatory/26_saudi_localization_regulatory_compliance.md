# Saudi Localization Regulatory Compliance

_Wave-2 discovery doc drafted on 2026-06-15 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/saudi_localization_regulatory_compliance_v2.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

SalisAuto is production-ready for the Kingdom of Saudi Arabia with full ZATCA Phase 1 + Phase 2 e-invoicing (Base64-encoded TLV QR codes), 15% VAT auto-calc, 2.5% Zakat utilities, 15-digit TRN validation, bilingual EN/AR with full RTL, Hijri+Gregorian dual-calendar, Twilio SMS with `+966` enforcement, WhatsApp Business templates as the primary KSA messaging channel, and HR features mapped to Saudi labour law (annual/sick/Hajj/maternity/paternity/bereavement/marriage leave, Iqama tracking with 60-day alerts, GOSI contributions, end-of-service gratuity). - **Status:** Production Ready (KSA market live). - **Regulatory authority:** ZATCA (Zakat, Tax and Customs Authority). - **VAT rate:** 15% (raised from 5% in July 2020). - **VAT registration thresholds:** mandatory >SAR 375,000 annual revenue; optional SAR 187,500–375,000; exempt <SAR 187,500. - **ZATCA Phase 1:** December 2021 — generate and store e-invoices with QR code.

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/saudi_localization_regulatory_compliance_v2.md` as material that belongs in theme `theme_01_saudi_regulatory` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

- **ZATCA Phase 2:** January 2023+ — real-time API integration; cryptographic stamp (UUID + QR hash) returned. - **ZATCA QR (TLV) Tags:** Tag 1 Seller Name · Tag 2 VAT Reg Number (15 digits) · Tag 3 Timestamp (ISO 8601) · Tag 4 Total with VAT (2 decimals) · Tag 5 VAT Amount (2 decimals) — output as Base64 string. - **TRN format:** 15-digit numeric; real-time validation via `validateTRN()`; display formatted as `310 122 393 500 003`. - **Zakat rate:** 2.5% (Hijri-year-based), calculated as `(Zakatable Assets − Zakatable Liabilities) × 2.5%`.

## Connection to the parent theme

- **Bilingual i18n:** EN + AR with full RTL; `i18next` + `i18next-browser-languagedetector` + `react-i18next`; locale files `en.json` / `ar.json` with 2,000+ translation keys. - **Hijri calendar:** Gregorian↔Hijri conversion (`@shared/hijriUtils.ts`), dual-date rendering, Ramadan/Hajj month detection, Arabic + English month names. - **Phone formatting:** enforced E.164 `+966XXXXXXXXX` for all SMS routing. - **Twilio SMS:** appointment confirms, reminders, vehicle ready, invoice, payment notifications; bilingual templates.

## Differences from existing wave-1 expansions

- **WhatsApp Business:** primary KSA customer channel — templates for reminders, completion, invoice. - **Saudi GAAP Chart of Accounts:** 1000-series (Assets) · 2000-series (Liabilities) · 3000-series (Equity) · 4000-series (Revenue) · 5000-series (Expenses) — full bilingual COA. - **Saudi labour-law leave types:** annual, sick, Hajj, maternity, paternity, bereavement, marriage — statutory days configured in HR Settings; defaults match KSA labour law. - **Working hours:** 48 hrs/week standard (8×6) · 36 hrs/week during Ramadan · 150% overtime · Friday weekly rest mandatory.

## Open questions raised

- **End-of-service gratuity:** <2 yrs no entitlement · 2–5 yrs 15 days' salary per year · >5 yrs 30 days' salary per year. - **GOSI rates:** Saudi national 9.75% employee + 12.5% employer = 22.25% total; non-Saudi 0% + 2% (work-injury only) = 2%. - **Iqama tracking:** 60-day prior alerts for renewal. - **Annual compliance calendar:** Q1/Q2/Q3/Q4 VAT returns (Jan/Apr/Jul/Oct) · annual Zakat return (March) · monthly GOSI by the 10th.

## Recommended next steps

The i18n stack is `i18next` + `i18next-browser-languagedetector` + `react-i18next`. Detection order: cookie → localStorage → navigator → HTML tag. Translation files (`en.json` / `ar.json`) mirror the same key tree under namespaces such as `common`, `dashboard`, `customers`, `vehicles`, `invoices`, plus per-module keys. The total catalogue exceeds 2,000 keys with 100% Arabic coverage.

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_01_saudi_regulatory` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/saudi_localization_regulatory_compliance_v2.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_01_saudi_regulatory/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
