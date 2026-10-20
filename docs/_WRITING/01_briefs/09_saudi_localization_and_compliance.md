# Saudi Localization & Regulatory Compliance

SalisAuto is production-ready for the Kingdom of Saudi Arabia with full ZATCA Phase 1 + Phase 2 e-invoicing (Base64-encoded TLV QR codes), 15% VAT auto-calc, 2.5% Zakat utilities, 15-digit TRN validation, bilingual EN/AR with full RTL, Hijri+Gregorian dual-calendar, Twilio SMS with `+966` enforcement, WhatsApp Business templates as the primary KSA messaging channel, and HR features mapped to Saudi labour law (annual/sick/Hajj/maternity/paternity/bereavement/marriage leave, Iqama tracking with 60-day alerts, GOSI contributions, end-of-service gratuity).

## Key facts

- **Status:** Production Ready (KSA market live).
- **Regulatory authority:** ZATCA (Zakat, Tax and Customs Authority).
- **VAT rate:** 15% (raised from 5% in July 2020).
- **VAT registration thresholds:** mandatory >SAR 375,000 annual revenue; optional SAR 187,500–375,000; exempt <SAR 187,500.
- **ZATCA Phase 1:** December 2021 — generate and store e-invoices with QR code.
- **ZATCA Phase 2:** January 2023+ — real-time API integration; cryptographic stamp (UUID + QR hash) returned.
- **ZATCA QR (TLV) Tags:** Tag 1 Seller Name · Tag 2 VAT Reg Number (15 digits) · Tag 3 Timestamp (ISO 8601) · Tag 4 Total with VAT (2 decimals) · Tag 5 VAT Amount (2 decimals) — output as Base64 string.
- **TRN format:** 15-digit numeric; real-time validation via `validateTRN()`; display formatted as `310 122 393 500 003`.
- **Zakat rate:** 2.5% (Hijri-year-based), calculated as `(Zakatable Assets − Zakatable Liabilities) × 2.5%`.
- **Bilingual i18n:** EN + AR with full RTL; `i18next` + `i18next-browser-languagedetector` + `react-i18next`; locale files `en.json` / `ar.json` with 2,000+ translation keys.
- **Hijri calendar:** Gregorian↔Hijri conversion (`@shared/hijriUtils.ts`), dual-date rendering, Ramadan/Hajj month detection, Arabic + English month names.
- **Phone formatting:** enforced E.164 `+966XXXXXXXXX` for all SMS routing.
- **Twilio SMS:** appointment confirms, reminders, vehicle ready, invoice, payment notifications; bilingual templates.
- **WhatsApp Business:** primary KSA customer channel — templates for reminders, completion, invoice.
- **Saudi GAAP Chart of Accounts:** 1000-series (Assets) · 2000-series (Liabilities) · 3000-series (Equity) · 4000-series (Revenue) · 5000-series (Expenses) — full bilingual COA.
- **Saudi labour-law leave types:** annual, sick, Hajj, maternity, paternity, bereavement, marriage — statutory days configured in HR Settings; defaults match KSA labour law.
- **Working hours:** 48 hrs/week standard (8×6) · 36 hrs/week during Ramadan · 150% overtime · Friday weekly rest mandatory.
- **End-of-service gratuity:** <2 yrs no entitlement · 2–5 yrs 15 days' salary per year · >5 yrs 30 days' salary per year.
- **GOSI rates:** Saudi national 9.75% employee + 12.5% employer = 22.25% total; non-Saudi 0% + 2% (work-injury only) = 2%.
- **Iqama tracking:** 60-day prior alerts for renewal.
- **Annual compliance calendar:** Q1/Q2/Q3/Q4 VAT returns (Jan/Apr/Jul/Oct) · annual Zakat return (March) · monthly GOSI by the 10th.

## Bilingual i18n & RTL

The i18n stack is `i18next` + `i18next-browser-languagedetector` + `react-i18next`. Detection order: cookie → localStorage → navigator → HTML tag. Translation files (`en.json` / `ar.json`) mirror the same key tree under namespaces such as `common`, `dashboard`, `customers`, `vehicles`, `invoices`, plus per-module keys. The total catalogue exceeds 2,000 keys with 100% Arabic coverage.

When the language is Arabic, `<html dir="rtl">` is set globally, the Latin font stack swaps to `'IBM Plex Arabic', 'Noto Sans Arabic', sans-serif`, all flex/grid layouts mirror, and directional icons (chevrons) flip via Tailwind's `rtl:` variants. Roadmap adds Urdu, Hindi, Tagalog, Bengali, and Indonesian (for the South-Asian Gulf-garage workforce) for seven supported languages total.

## VAT 15%

`shared/vatUtils.ts` exposes `calculateVAT(subtotal)` returning `{ subtotal, vatAmount, total, vatRate: 0.15 }`, plus reverse-VAT for price analysis and VAT-inclusive vs VAT-exclusive support. VAT is applied automatically to labor, parts, inspection fees, and any taxable service. The invoice UI displays "VAT (15%)" instead of a generic "Tax" line. Quarterly VAT return preparation walks through Output VAT (collected from customers), Input VAT (paid to suppliers, recoverable), and Net VAT payable, then exports in ZATCA-accepted format.

VAT exemptions handled in VAT Settings include export services and international transportation (zero-rated).

The `saudi_tax_compliance` table stores per-garage: `vat_registration_number` (TRN), `vat_enabled`, `vatRate` (default 0.15), `zatca_certified`, `zatca_certification_date`, `zakat_enabled`, `zakatRate` (default 0.025), `arabic_invoice_enabled`, `company_name_arabic`, `address_arabic`.

## ZATCA Phase 1 & Phase 2

SalisAuto is ZATCA-certified for both Phase 1 (QR code) and Phase 2 (real-time API integration). Every generated invoice automatically includes a ZATCA QR code embedded in the PDF, structured seller/VAT/date/total/VAT-amount data, sequential invoice numbering, and 5-year archival.

Phase 2 transmits invoice data to the ZATCA API at issuance time, receives a cryptographic stamp (UUID + QR hash), and issues the stamped invoice to the customer. Submission status and response are stored.

The QR code uses the ZATCA TLV format with five tags (Seller Name, VAT Reg Number, Timestamp, Total with VAT, VAT Amount), encoded as Base64. The encoding layer auto-detects the environment — browsers use `btoa/atob` with `String.fromCharCode`; Node.js uses the `Buffer` API for performance — via `generateZATCAQRCode()` in `shared/zatcaUtils.ts`.

ZATCA invoice requirements met: seller name (Arabic + English), seller 15-digit VAT registration number, invoice date (Gregorian + Hijri), sequential invoice number, total in SAR, VAT amount in SAR, QR code (Phase 1 minimum), Phase 2 cryptographic stamp, buyer TRN for B2B.

## TRN, Zakat, and the Saudi-GAAP Chart of Accounts

TRN validation (`validateTRN`) enforces the 15-digit numeric format with real-time validation during data entry; the display formatter renders `310 122 393 500 003` (3-3-3-3-3 spacing).

Zakat (`calculateZakat`) computes 2.5% of zakatable assets. Zakatable assets include cash and bank balances, trade receivables, inventory at cost, and short-term investments; fixed assets used in production are excluded; accounts payable and short-term loans are deductible.

The Chart of Accounts is Saudi-GAAP-aligned with bilingual names: 1000-series Assets (الأصول), 2000-series Liabilities (الخصوم), 3000-series Equity (حقوق الملكية), 4000-series Revenue (الإيرادات), 5000-series Expenses (المصروفات). All 10 core accounting modules — General Ledger (دفتر الأستاذ), Journal Entries (القيود اليومية), Trial Balance (ميزان المراجعة), Income Statement (قائمة الدخل), Balance Sheet (الميزانية), Cash Flow (التدفقات النقدية), Accounts Receivable (المدينين), Accounts Payable (الدائنين), Cost Centers (مراكز التكلفة), Budget Management (الميزانية التقديرية) — ship with bilingual labels and ZATCA-compatible exports.

## Hijri calendar and bilingual formatting

`shared/hijriUtils.ts` exposes `gregorianToHijri()` and `formatDualDate()` for dual-calendar rendering on invoices, appointment confirmations, and reports. The 12 Hijri months are stored bilingually (Muharram محرم, Safar صفر, Rabi al-Awwal ربيع الأول, Rabi al-Thani ربيع الثاني, Jumada al-Awwal جمادى الأولى, Jumada al-Thani جمادى الثانية, Rajab رجب, Shaban شعبان, Ramadan رمضان, Shawwal شوال, Dhul-Qadah ذو القعدة, Dhul-Hijjah ذو الحجة). Ramadan and Hajj-month detection drive UI cues. Currency renders as `SAR 1,234.56` in English and `١٬٢٣٤٫٥٦ ر.س` in Arabic. ZATCA exports use Hijri-aware dating per Phase 2 spec.

## SMS, WhatsApp, and Twilio

SMS goes through Twilio with `+966` E.164 enforcement. Categories: appointment reminders (24-hour and 1-hour), status updates (checked in, estimate ready, work started, work complete, ready for pickup), payment notifications (invoice generated, payment received, payment reminder), and opt-in marketing. Templates ship bilingually; Arabic example: `مرحباً [اسم العميل]، تم تأكيد موعدك في صالس أوتو يوم [التاريخ] الساعة [الوقت]. رقم الموعد: [الرقم]`. The dispatcher honors per-user quiet hours (defaults 22:00–08:00, configurable with Saudi prayer-time consideration), and supports daily/weekly digest frequencies for non-urgent messages.

WhatsApp Business is the primary KSA customer channel, with templates for reminders, completion, and invoice delivery.

## Saudi labour-law compliance

Working hours: 48/week standard (8 hours × 6 days), 36/week during Ramadan, 150% overtime, Friday mandatory weekly rest. The HR module tracks Iqama (residency permit) validity for expatriates with 60-day prior renewal alerts, work permits, employment contracts, and GOSI registration data. End-of-service gratuity (EOSB) is auto-calculated: no entitlement under 2 years (unless employer-dismissed), 15 days' salary per year for 2–5 years, 30 days' salary per year above 5 years. GOSI contributions follow the Saudi-national rate (9.75% employee + 12.5% employer = 22.25%) and the non-Saudi rate (0% + 2% work-injury only = 2%). Leave types include annual, sick, Hajj, maternity, paternity, bereavement, and marriage — defaults match Saudi labour law and are overridable per company policy in HR Settings.

## Annual compliance calendar

| Month | Task | Authority |
|---|---|---|
| January | Q4 VAT return | ZATCA |
| March | Zakat return | ZATCA |
| April | Q1 VAT return | ZATCA |
| July | Q2 VAT return | ZATCA |
| October | Q3 VAT return | ZATCA |
| December | Annual performance compliance | Internal |
| Monthly (by 10th) | GOSI contributions | GOSI |
| As required | ZATCA e-invoice submissions | ZATCA |

Other commercial requirements tracked in Document Management: Commercial Registration (Ministry of Commerce), Municipal License, Environmental Compliance Certificate, Fire Safety Certificate (Civil Defense), Labor Office Registration.

## Additional content - 2026-06-15

The public marketing site positions SalisAuto as the "Arabic-native automotive ERP" and leads with the navigation badge `Built for Saudi Arabia - ZATCA-compliant - AI-native`. Saudi localisation is the lead value proposition (not a regional add-on): the hero copy is bilingual EN/AR by default and the `العربية` language switcher is rendered on first paint next to the dark-mode toggle.

Customer-facing positioning of the Saudi compliance surface:

- ZATCA-compliance is the first product attribute in the global navigation badge.
- ZATCA e-invoicing is presented as a top-level capability (VAT 15%, Zakat, TRN - built in), grouped with Operations and Parts as a peer rather than a back-office checkbox.
- The landing site itself is rendered in EN and AR via `data-ar=""` attributes on every hero, section title, and feature card - the same i18n discipline applied to the product is applied to the marketing surface.
- The "Solutions" matrix calls out the KSA-relevant buyer personas (independent workshop, multi-branch / franchise, fleet operator, dealership service, parts supplier, service marketplace) so each has a direct compliance-story entry point.
- Headline product metrics on the landing page that matter for KSA buyer due-diligence: 141+ modules, 320+ database tables, six portal roles, multi-tenant branch isolation, seven supported languages (with Urdu, Hindi, Tagalog, Bengali, Indonesian on the roadmap for the South-Asian Gulf-garage workforce).

API integration surface for Saudi compliance use cases (ZATCA Phase 2 submission, third-party accounting sync, fleet integrations): REST + WebSocket, 250+ endpoints, webhooks, public sandbox at `api.salisauto.com/v1/`. Implementation partners can preview Phase 2 e-invoice round-trips against the sandbox before promoting to production tenants. The reference create-work-order snippet on the landing page demonstrates `POST https://api.salisauto.com/v1/work-orders` with bearer-token auth - the same auth model used by the ZATCA-submission endpoints.

Stack components relevant to the compliance surface (front-end react-i18next + Tailwind RTL utilities; back-end Node + Express 4.21, Drizzle ORM 0.39, PostgreSQL on Neon, Redis, WebSocket) are documented on the public landing page so KSA-side implementation partners and ZATCA auditors can verify the architecture without an NDA.

## Additional content - 2026-06-15

The watcher routed 29 source file(s) into this topic on 2026-06-15 - composition: 29 .md. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/sdaia_update_master_batch_copies.md` - **SDAIA - Update Master Batch Copies**. This folder holds copies of every brief and full-topic file that received an `## Additional content - 2026-06-15` append section during the watcher's update_master batch run on 2026-06-15. - **Source of truth:** `C:\docs\_WRITING\` (these are copies; edit the originals there if you want the watcher ...
- `_ORGANIZED/overview/salisauto_slis_gms_product_identity_vision_v2.md` - **SalisAuto / SLIS-GMS — Product Identity & Vision**. SalisAuto (also branded SLIS-GMS in engineering branches) is a cloud-native, enterprise-grade automotive ERP / Garage Management System purpose-built for the Saudi Arabian and wider MENA service market. It unifies job-card, vehicle, parts, finance, HR, customer-experience, and compliance operations ...
- `_ORGANIZED/overview/market_business_context_ksa_automotive_service_audience_competition.md` - **Market & Business Context — KSA Automotive Service, Audience, Competition**. SalisAuto targets a Saudi automotive service market of SAR 18.5 B (2025) growing at 8.2% CAGR with ~85,000 garages and only ~12% digitized — an 88% untapped opportunity reinforced by Saudi Vision 2030's digital-economy push. The platform addresses 100+ catalogued pain points across five primary audi...
- `_ORGANIZED/overview/financials_pricing_go_to_market_v2.md` - **Financials, Pricing & Go-to-Market**. SalisAuto sells a 3-tier SaaS subscription (Basic / Premium / Enterprise) with three revenue streams (subscription · transaction · advertising) and per-customer economics that deliver SAR 17,200/month net ROI for a typical mid-size garage. The 3-year revenue plan is $1.1 M → $2.25 M → $4.5 M, break-...
- `_ORGANIZED/overview/the_18_workflow_based_navigation_groups_v2.md` - **The 18 Workflow-Based Navigation Groups**. SalisAuto's sidebar reorganises 28 flat menu items into 18 collapsible, workflow-ordered groups that follow the natural garage operational sequence — Dashboard → Intake → Vehicle → Inspection → Diagnostics → Planning → Parts → Execution → Quality → Billing → Analytics → CX → HR → Compliance → Enterp...

Additional 24 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Additional content - 2026-06-18

The watcher routed 42 source file(s) into this topic on 2026-06-18 - composition: 42 .md. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/market_business_context_ksa_automotive_service_audience_competition_v2.md` - **Market & Business Context — KSA Automotive Service, Audience, Competition**. SalisAuto targets a Saudi automotive service market of SAR 18.5 B (2025) growing at 8.2% CAGR with ~85,000 garages and only ~12% digitized — an 88% untapped opportunity reinforced by Saudi Vision 2030's digital-economy push. The platform addresses 100+ catalogued pain points across five primary audi...
- `_ORGANIZED/overview/financials_pricing_go_to_market_v4.md` - **Financials, Pricing & Go-to-Market**. SalisAuto sells a 3-tier SaaS subscription (Basic / Premium / Enterprise) with three revenue streams (subscription · transaction · advertising) and per-customer economics that deliver SAR 17,200/month net ROI for a typical mid-size garage. The 3-year revenue plan is $1.1 M → $2.25 M → $4.5 M, break-...
- `_ORGANIZED/overview/modules_catalogue_141_modules_by_family_v4.md` - **Modules Catalogue — 141+ Modules by Family**. SalisAuto ships 141+ feature modules (156+ in the latest engineering audit) organised across 13 implementation phases and grouped by family — customer, vehicle, service, parts, finance/accounting, HR, marketing, analytics, compliance, AI, and emerging tech. The accounting suite alone contributes 10 ...
- `_ORGANIZED/overview/saudi_localization_regulatory_compliance_v4.md` - **Saudi Localization & Regulatory Compliance**. SalisAuto is production-ready for the Kingdom of Saudi Arabia with full ZATCA Phase 1 + Phase 2 e-invoicing (Base64-encoded TLV QR codes), 15% VAT auto-calc, 2.5% Zakat utilities, 15-digit TRN validation, bilingual EN/AR with full RTL, Hijri+Gregorian dual-calendar, Twilio SMS with `+966` enforcemen...
- `_ORGANIZED/overview/security_hardening_authentication_rbac_monitoring_incident_response_v4.md` - **Security & Hardening — Authentication, RBAC, Monitoring, Incident Response**. SalisAuto / SLIS-GMS implements a defense-in-depth security model layered across authentication, session management, RBAC, data validation, audit logging, and infrastructure hardening. Authentication uses Passport.js Local Strategy with bcrypt (10 salt rounds) and PostgreSQL-backed sessions; TOTP-ba...

Additional 37 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Additional content - 2026-06-18

The watcher routed 15 source file(s) into this topic on 2026-06-18 - composition: 15 .md. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/financials_pricing_go_to_market_v8.md` - **Financials, Pricing & Go-to-Market**. SalisAuto sells a 3-tier SaaS subscription (Basic / Premium / Enterprise) with three revenue streams (subscription · transaction · advertising) and per-customer economics that deliver SAR 17,200/month net ROI for a typical mid-size garage. The 3-year revenue plan is $1.1 M → $2.25 M → $4.5 M, break-...
- `_ORGANIZED/overview/modules_catalogue_141_modules_by_family_v8.md` - **Modules Catalogue — 141+ Modules by Family**. SalisAuto ships 141+ feature modules (156+ in the latest engineering audit) organised across 13 implementation phases and grouped by family — customer, vehicle, service, parts, finance/accounting, HR, marketing, analytics, compliance, AI, and emerging tech. The accounting suite alone contributes 10 ...
- `_ORGANIZED/overview/saudi_localization_regulatory_compliance_v7.md` - **Saudi Localization & Regulatory Compliance**. SalisAuto is production-ready for the Kingdom of Saudi Arabia with full ZATCA Phase 1 + Phase 2 e-invoicing (Base64-encoded TLV QR codes), 15% VAT auto-calc, 2.5% Zakat utilities, 15-digit TRN validation, bilingual EN/AR with full RTL, Hijri+Gregorian dual-calendar, Twilio SMS with `+966` enforcemen...
- `_ORGANIZED/overview/security_hardening_authentication_rbac_monitoring_incident_response_v6.md` - **Security & Hardening — Authentication, RBAC, Monitoring, Incident Response**. SalisAuto / SLIS-GMS implements a defense-in-depth security model layered across authentication, session management, RBAC, data validation, audit logging, and infrastructure hardening. Authentication uses Passport.js Local Strategy with bcrypt (10 salt rounds) and PostgreSQL-backed sessions; TOTP-ba...
- `_ORGANIZED/overview/project_history_and_governance_v6.md` - **Project History and Governance**. SALIS AUTO's project record combines five formal engineering handoffs (Group A KIHS-SALISAUTO, A SALISAUTO, B SLIS-GMS, B XZGENT, C SLIS-GMS), two folder-health/cleanup reviews (April 7 and 8 2026), a post-launch closure report with explicit target-vs-actual metrics, and a full AI governance package...

Additional 10 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Additional content - 2026-06-18

The watcher routed 4 source file(s) into this topic on 2026-06-18 - composition: 4 .md. The substantive NEW material relative to the existing document, drawn from 4 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/market_business_context_ksa_automotive_service_audience_competition_v3.md` - **Market & Business Context — KSA Automotive Service, Audience, Competition**. SalisAuto targets a Saudi automotive service market of SAR 18.5 B (2025) growing at 8.2% CAGR with ~85,000 garages and only ~12% digitized — an 88% untapped opportunity reinforced by Saudi Vision 2030's digital-economy push. The platform addresses 100+ catalogued pain points across five primary audi...
- `_ORGANIZED/overview/market_and_business_context_the_salisauto_opportunity_v4.md` - **Market and Business Context — The SalisAuto Opportunity**. SalisAuto enters the Saudi automotive service market — a SAR 18.5 billion sector growing at 8.2% CAGR through 2030 — at a moment of structural inflection. Approximately 85,000 garages operate in the Kingdom, but only 12% have meaningfully digitised, leaving an 88% untapped majority that Vision 2030'...
- `_ORGANIZED/overview/salisauto_full_plan_suite_review_v3.md` - **Salisauto Full Plan Suite Review**. _Wave-2 discovery doc drafted on 2026-06-18 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/salisauto_full_plan_suite_review.md`.
- `_ORGANIZED/overview/salisauto_strategic_review_new_directions_v3.md` - **Salisauto Strategic Review New Directions**. _Wave-2 discovery doc drafted on 2026-06-18 for theme `theme_01_saudi_regulatory`. Source: `_ORGANIZED/overview/salisauto_strategic_review_new_directions.md`.

## Additional content - 2026-06-19

The watcher routed 4 source file(s) into this topic on 2026-06-19 - composition: 3 .md, 1 .txt. The substantive NEW material relative to the existing document, drawn from 4 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/document_structure_v137.txt` - **## Document Structure ###**. {'Headings': [], 'Key Points': ['None None None None None None None None None None None None None None None None', 'SOMOCARS MAITENANCE CO. LTD None None None None شركة عربة السمو لصيانة السيارات None None None None None None None None None None', 'Riyadh - Almonseya - Dist.
- `_ORGANIZED/overview/natural_language_toolkit_nltk_v2.md` - **Natural Language Toolkit (NLTK)**. [![PyPI](https://img.shields.io/pypi/v/nltk.svg)](https://pypi.python.org/pypi/nltk) ![CI](https://github.com/nltk/nltk/actions/workflows/ci.yaml/badge.svg?branch=develop) NLTK -- the Natural Language Toolkit -- is a suite of open source Python modules, data sets, and tutorials supporting research a...
- `_ORGANIZED/overview/natural_language_toolkit_nltk_v3.md` - **Natural Language Toolkit (NLTK)**. [![PyPI](https://img.shields.io/pypi/v/nltk.svg)](https://pypi.python.org/pypi/nltk) ![CI](https://github.com/nltk/nltk/actions/workflows/ci.yaml/badge.svg?branch=develop) NLTK -- the Natural Language Toolkit -- is a suite of open source Python modules, data sets, and tutorials supporting research a...
- `_ORGANIZED/overview/jetpack_tracking_package_v2.md` - **Jetpack Tracking package**. A package containing functionality to track events to the a8c Tracks system There are several ways to track events using this package. * Ajax: Probably the easiest one.

## Additional content - 2026-06-19

The watcher routed 4 source file(s) into this topic on 2026-06-19 - composition: 3 .md, 1 .txt. The substantive NEW material relative to the existing document, drawn from 4 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/overview/module_02_erp_financials_strategic_compliance_scr_145_168_182_192.md` - **MODULE 02: ERP FINANCIALS & STRATEGIC COMPLIANCE (SCR 145-168, 182-192)**. [Roles: Admin, Accountant] | [Layout: #LAYOUT_DESKTOP] - Screens: 145-Chart-Of-Accounts, 146-General-Ledger, 147-Journal-Entries, 148-Trial-Balance, 149-Balance-Sheet, 150-Income-Statement, 151-Cash-Flow-Statement. - Core Actions: Reconcile entries, audit logs, generate balance streams, ledger adjus...
- `_ORGANIZED/overview/monzer_mohamed_alhassan_gassim_alseed_madni.txt` - **Monzer Mohamed Alhassan Gassim Alseed Madni**. MONZER MOHAMED ALHASSAN GASSIM ALSEED MADNI _____________________________________________________________________ RIADH, Saudi Arabia 966591801304 Nationality: Sudanese AGE : 28 monzermohamed105@gmail.com ________________________PROFESSIONAL SUMMARY_______________________ Experienced Civil Engineer ...
- `_ORGANIZED/overview/salisauto_main_datacenter_confidential_internal_only.md` - **SalisAuto — Main Datacenter (CONFIDENTIAL · INTERNAL ONLY)**. For internal reference only.* The complete documentation corpus for **SalisAuto / SLIS-GMS** — an automotive ERP / garage-management platform for Saudi Arabia & MENA. ~4,352 curated files, 6.4 GB.
- `_ORGANIZED/overview/salisauto_main_datacenter.md` - **SalisAuto — Main Datacenter**. *A single command center over the entire SalisAuto / SLIS-GMS knowledge base. This companion document explains what is inside the corpus and what every kind of person can do with it.

## Additional content - 2026-06-23

The watcher routed 84 source file(s) into this topic on 2026-06-23 - composition: 42 .json, 32 .md, 8 .txt, 2 .ts. The substantive NEW material relative to the existing document, drawn from 5 representative sources sampled from the routed batch, is summarised below. Full source list is preserved in `_REPORTS/writing_queue.yaml` for audit.

### Sampled source highlights

- `_ORGANIZED/technical/20260108_dictionary.json` - **20260108_dictionary**. [ { "name": "Banner", "slug": "woocommerce-blocks/banner", "images_total": 1, "images_format": "landscape", "content": { "titles": [ { "default": "Up to 60% off", "ai_prompt": "A four words title advertising the sale" } ], "descriptions": [ { "default": "Holiday Sale", "ai_prompt": "A two words labe...
- `_ORGANIZED/technical/20260108_htmltmlanguage.json` - **20260108_htmltmlanguage**. { "information_for_contributors": [ "This file has been converted from https://github.com/KapitanOczywisty/language-php/blob/master/grammars/html.cson", "If you want to provide a fix or improvement, please create a pull request against the original repository.", "Once accepted there, we are happy to...
- `_ORGANIZED/technical/20260108_javatmlanguage.json` - **20260108_javatmlanguage**. { "information_for_contributors": [ "This file has been converted from https://github.com/redhat-developer/vscode-java/blob/master/language-support/java/java.tmLanguage.json", "If you want to provide a fix or improvement, please create a pull request against the original repository.", "Once accepted...
- `_ORGANIZED/technical/diagnosticmessagesgenerated.json` - **diagnosticmessagesgenerated**. { "ALL_COMPILER_OPTIONS_6917": "VŠECHNY MOŽNOSTI KOMPILÁTORU", "A_0_modifier_cannot_be_used_with_an_import_declaration_1079": "Modifikátor {0} nejde použít s deklarací import.", "A_0_parameter_must_be_the_first_parameter_2680": "Parametr {0} musí být prvním parametrem.", "A_JSDoc_template_tag_may_no...
- `_ORGANIZED/technical/diagnosticmessagesgenerated_1768966833.json` - **diagnosticmessagesgenerated_1768966833**. { "ALL_COMPILER_OPTIONS_6917": "TUTTE LE OPZIONI DEL COMPILATORE", "A_0_modifier_cannot_be_used_with_an_import_declaration_1079": "Non è possibile usare un modificatore '{0}' con una dichiarazione di importazione.", "A_0_parameter_must_be_the_first_parameter_2680": "Il primo parametro deve essere '{...

Additional 79 source(s) reinforce the same themes; no further distinct facts identified during this batch.

## Sources

- `_ORGANIZED/product_features/saudi_localization.md`
- `_ORGANIZED/security_compliance/saudi_compliance_zatca_vat.md`
- `_ORGANIZED/security_compliance/compliance_flows_and_guide.md`

## Audiences

- Compliance officers and tax advisors
- Implementation team for KSA deployments
- ZATCA / regulatory auditors
- Finance and HR leadership
