# Saudi Localization & Regulatory Compliance

## Executive Summary

SalisAuto is production-ready for the Kingdom of Saudi Arabia. The platform implements full ZATCA (Zakat, Tax and Customs Authority) compliance across both Phase 1 (QR-coded e-invoices, December 2021 onwards) and Phase 2 (real-time API integration with cryptographic stamping, January 2023 onwards). VAT at the Saudi rate of 15% is calculated automatically on every taxable line; the 15-digit TRN (Tax Registration Number) is validated in real time with the regex `^3\d{14}$` and displayed in the canonical `310 122 393 500 003` spacing. Zakat utilities at the 2.5% Hijri-year-based rate are wired into the accounting module. The bilingual i18n infrastructure runs on `i18next` with 2,000+ translation keys mirrored across English and Arabic, full RTL when `lang=ar`, and dual Gregorian-Hijri date rendering on every customer-facing document. SMS delivery via Twilio enforces the `+966XXXXXXXXX` E.164 format; WhatsApp Business is the primary KSA customer channel with templates for reminders, completion, and invoice delivery. The HR module is mapped to Saudi labour law: seven leave types (annual, sick, Hajj, maternity, paternity, bereavement, marriage), 48-hour standard / 36-hour Ramadan working weeks, Iqama renewal tracking with 60-day prior alerts, GOSI contribution calculation at the differentiated Saudi/non-Saudi rates, and end-of-service gratuity auto-calculated according to the statutory bands. The Chart of Accounts is Saudi-GAAP-aligned (1000-series Assets through 5000-series Expenses) with bilingual account names. The annual compliance calendar tracks the quarterly VAT-return cadence (January / April / July / October), the March Zakat return, monthly GOSI contributions by the 10th, and ad-hoc ZATCA e-invoice submissions.

## Table of Contents

1. Regulatory Landscape
2. Bilingual i18n Infrastructure
3. RTL Layout & Arabic Typography
4. Hijri Calendar & Dual-Date Rendering
5. VAT 15% — Calculation, Exemptions, and Returns
6. ZATCA Phase 1 — QR Codes via Base64 TLV
7. ZATCA Phase 2 — Real-Time API Integration
8. TRN Validation & Display
9. Zakat 2.5% — Calculation & Reporting
10. Saudi-GAAP Chart of Accounts
11. SMS, WhatsApp & Twilio
12. Saudi Labour Law — Leave, Working Hours, Overtime
13. Iqama Tracking, GOSI, End-of-Service Gratuity
14. Bilingual Customer-Facing Templates
15. Annual Compliance Calendar
16. Sources

---

## 1. Regulatory Landscape

### 1.1 The Authorities

SalisAuto's Saudi compliance posture is shaped by three regulators. **ZATCA** (Zakat, Tax and Customs Authority) is the principal authority, responsible for VAT, Zakat, and e-invoicing through the Fatoora system. **GOSI** (General Organization for Social Insurance) handles social-insurance contributions and is the destination for monthly payroll-derived contributions. The **Ministry of Commerce** issues Commercial Registration; the **Ministry of Human Resources and Social Development** issues work permits and oversees labour-law compliance.

### 1.2 The Status

The platform's Saudi compliance posture is documented at **version 1.1.0** in `_ORGANIZED/security_compliance/saudi_compliance_zatca_vat.md` and carries a status of **Production Ready** as of the December 2025 review. ZATCA certification has been issued for both Phase 1 and Phase 2; the e-invoicing pipeline has been tested against the ZATCA sandbox.

### 1.3 Key Numbers

| Item | Value |
|---|---|
| VAT rate | 15% (raised from 5% in July 2020) |
| VAT mandatory registration threshold | SAR 375,000 annual revenue |
| VAT optional registration band | SAR 187,500 – 375,000 |
| VAT exempt threshold | < SAR 187,500 annual revenue |
| Zakat rate | 2.5% (Hijri-year-based) |
| TRN format | 15 numeric digits, prefix `3` |
| ZATCA Phase 1 effective | December 2021 |
| ZATCA Phase 2 effective | January 2023 onwards |
| Standard working week | 48 hours (8 × 6 days) |
| Ramadan working week | 36 hours |
| Overtime rate | 150% |
| Mandatory weekly rest | Friday |
| Saudi-national GOSI rate | 9.75% employee + 12.5% employer = 22.25% |
| Non-Saudi GOSI rate | 0% + 2% (work-injury only) |

---

## 2. Bilingual i18n Infrastructure

### 2.1 The Stack

The bilingual surface is implemented with the `i18next` ecosystem:

```json
{
  "i18next": "^23.0.0",
  "i18next-browser-languagedetector": "^7.0.0",
  "react-i18next": "^13.0.0"
}
```

Configuration lives in `client/src/i18n.ts`:

```ts
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import en from './locales/en.json';
import ar from './locales/ar.json';

i18n.use(LanguageDetector).use(initReactI18next).init({
  resources: { en: { translation: en }, ar: { translation: ar } },
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});
```

### 2.2 Language Detection Order

`i18next-browser-languagedetector` resolves the active language in a deterministic order:

1. **Cookie** — explicit user choice from the language switcher persists in a cookie.
2. **localStorage** — the same persistence layer for sessions without cookie support.
3. **navigator** — the browser's `navigator.language` preference.
4. **HTML tag** — `<html lang="…">` attribute.

The fallback when no detection succeeds is English.

### 2.3 Translation Key Catalogue

Translation files live in `client/src/locales/en.json` and `client/src/locales/ar.json` and mirror the same key tree. Top-level namespaces include `common`, `dashboard`, `customers`, `vehicles`, `invoices`, plus per-module namespaces (`appointments`, `jobCards`, `inventory`, `accounting`, `hr`, `compliance`, …). The total catalogue exceeds **2,000 translation keys** with **100% Arabic coverage** — there are no untranslated strings in the shipping product.

A representative slice of the English catalogue:

```json
{
  "common": {
    "login": "Login", "logout": "Logout",
    "save": "Save", "cancel": "Cancel",
    "delete": "Delete", "edit": "Edit",
    "add": "Add", "search": "Search",
    "filter": "Filter", "export": "Export"
  },
  "dashboard": {
    "title": "Dashboard",
    "revenue": "Revenue",
    "activeJobs": "Active Jobs",
    "customers": "Customers",
    "appointments": "Appointments"
  }
}
```

### 2.4 The Roadmap

The shipping product supports English and Arabic. The roadmap adds Urdu (`ur`), Hindi (`hi`), Tagalog (`tl`), Bengali (`bn`), and Indonesian (`id`) to cover the South-Asian workforce common in Gulf garages. The total target is **seven supported languages**. A translation-coverage CI check is planned to enforce that no new key ships untranslated.

Per-tenant language overrides are also on the roadmap — a white-label tenant operating outside Saudi Arabia may want a different default locale.

---

## 3. RTL Layout & Arabic Typography

### 3.1 The RTL Switch

When the active language is Arabic, the document switches into RTL mode globally:

```html
<html dir="rtl" lang="ar">
```

The CSS root then applies `direction: rtl; text-align: right` as the default, the Latin font stack swaps for the Arabic stack (see Section 3.2), and every flex / grid layout in the application mirrors automatically — Tailwind's RTL plugin handles the directional reversal at the utility-class level.

### 3.2 The Arabic Font Stack

The Arabic-mode font stack:

```
'IBM Plex Arabic', 'Noto Sans Arabic', sans-serif
```

IBM Plex Arabic is the primary choice for its weight range and its visual harmony with Inter (used in Latin mode). Noto Sans Arabic is the fallback for systems that do not have IBM Plex Arabic installed. The sans-serif default closes the chain.

### 3.3 Directional Icon Flipping

Icons that imply directionality — back / forward chevrons, breadcrumb separators, "next" arrows on carousels, the chevron on a dropdown — flip via Tailwind's `rtl:` variants. A chevron pointing right in English-mode points left in Arabic-mode. The flipping is opt-in at the icon level, because not every icon should flip (a magnifying-glass search icon does not flip).

### 3.4 Numerics and Currency

A subtle but important convention: numerals can render either in Western digits (0–9) or in Arabic-Indic digits (٠–٩). The platform defaults to Western digits even in Arabic mode for financial values to match the convention used by ZATCA forms and by most Saudi banks. Currency formatting is bilingual — English-mode renders `SAR 1,234.56` and Arabic-mode renders `١٬٢٣٤٫٥٢ ر.س` only when the user has explicitly opted into Arabic-Indic numerals.

---

## 4. Hijri Calendar & Dual-Date Rendering

### 4.1 The Utilities

The Hijri calendar utilities live in `shared/hijriUtils.ts` and expose:

- `gregorianToHijri(date)` — converts a Gregorian Date to a Hijri date object with day, month number, year, English month name, and Arabic month name.
- `formatDualDate(date, locale?)` — returns a "Gregorian / Hijri" formatted string suitable for invoices and reports.
- `isRamadan(date)` — boolean predicate for special UI cues during the holy month.
- `getIslamicMonthName(month, lang)` — looks up the month name in English or Arabic.

### 4.2 The 12 Hijri Months

| # | English | Arabic |
|---|---|---|
| 1 | Muharram | محرم |
| 2 | Safar | صفر |
| 3 | Rabi al-Awwal | ربيع الأول |
| 4 | Rabi al-Thani | ربيع الثاني |
| 5 | Jumada al-Awwal | جمادى الأولى |
| 6 | Jumada al-Thani | جمادى الثانية |
| 7 | Rajab | رجب |
| 8 | Shaban | شعبان |
| 9 | Ramadan | رمضان |
| 10 | Shawwal | شوال |
| 11 | Dhul-Qadah | ذو القعدة |
| 12 | Dhul-Hijjah | ذو الحجة |

### 4.3 Where Dual Dates Appear

Dual-date rendering — Gregorian alongside Hijri — appears on every customer-facing document:

- Invoices (required by ZATCA Phase 2 spec)
- Appointment confirmations
- Service reports
- Estimates
- Job cards
- HR documents (leave approvals, contracts)

A representative dual-date format: `30 October 2025 / 28 Jumada al-Awwal 1447`.

### 4.4 Ramadan and Hajj Detection

`isRamadan()` drives UI cues during the holy month: a Ramadan banner on the customer portal, automatic suggestion of the 36-hour Ramadan working week in HR scheduling, and a default of post-Iftar appointment slots in the appointment system. Hajj-month detection (Dhul-Hijjah) drives similar UI cues for the Hajj-leave entitlement.

---

## 5. VAT 15% — Calculation, Exemptions, and Returns

### 5.1 The Calculation

VAT is implemented in `shared/vatUtils.ts`:

```ts
import { calculateVAT, SAUDI_VAT_RATE } from '@shared/vatUtils';

const result = calculateVAT(1000); // subtotal = 1000 SAR
// Returns: { subtotal: 1000, vatAmount: 150, total: 1150, vatRate: 0.15 }
```

The utility supports forward calculation (`calculateVAT`), reverse calculation (`reverseVAT` — extract VAT from a VAT-inclusive total), and a per-line-item helper (`calculateInvoiceTotals`).

### 5.2 Automatic Application

VAT is applied automatically to every taxable line on every invoice: labour, parts, inspection fees, and any other taxable service. The invoice UI displays the line as **"VAT (15%)"** rather than a generic "Tax" line — this is a ZATCA compliance requirement and a user-experience consideration (customers see the explicit rate).

### 5.3 VAT-Inclusive vs VAT-Exclusive

The platform supports both pricing modes:
- **VAT-exclusive** (B2B convention) — the listed price excludes VAT; VAT is added at invoice time.
- **VAT-inclusive** (consumer convention) — the listed price includes VAT; the breakdown is shown at the bottom.

The toggle is per garage in the VAT Settings screen (`/vat-settings`).

### 5.4 Exemptions

Some supplies are zero-rated or exempt under Saudi VAT law and are handled in the VAT Settings screen:

- **Export services** — zero-rated.
- **International transportation** — zero-rated.
- **Custom categories** — configurable per garage if the regulator publishes new exemptions.

### 5.5 The Database Schema

The per-garage VAT and Zakat configuration lives in the `saudi_tax_compliance` table:

```sql
CREATE TABLE saudi_tax_compliance (
  id SERIAL PRIMARY KEY,
  garage_id INTEGER REFERENCES garages(id),
  vat_registration_number VARCHAR(15),       -- TRN
  vat_enabled BOOLEAN DEFAULT true,
  vatRate DECIMAL(5,4) DEFAULT 0.15,         -- 15%
  zatca_certified BOOLEAN DEFAULT false,
  zatca_certification_date TIMESTAMP,
  zakat_enabled BOOLEAN DEFAULT false,
  zakatRate DECIMAL(5,4) DEFAULT 0.025,      -- 2.5%
  arabic_invoice_enabled BOOLEAN DEFAULT true,
  company_name_arabic TEXT,
  address_arabic TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

### 5.6 Quarterly VAT Return Preparation

The quarterly VAT return workflow (Compliance → VAT Settings → VAT Report):

1. The system calculates the **Output VAT** (collected from customers) by summing the VAT lines on all issued invoices in the period.
2. It calculates the **Input VAT** (paid to suppliers, recoverable) by summing the VAT lines on all received purchase invoices.
3. It calculates the **Net VAT payable** as Output minus Input.
4. The user exports the return in ZATCA-accepted XML format.
5. The user reviews and submits via the ZATCA portal.

The return is then archived in the platform alongside the supporting invoices.

---

## 6. ZATCA Phase 1 — QR Codes via Base64 TLV

### 6.1 The Phase 1 Requirement

ZATCA Phase 1, effective December 2021, requires every invoice issued by a VAT-registered Saudi business to embed a QR code that contains, in a structured machine-readable format, the seller name, the seller's VAT number, the invoice timestamp, the total with VAT, and the VAT amount.

### 6.2 The TLV Encoding

The QR data is encoded as **TLV (Tag-Length-Value)** with five tags:

| Tag | Field | Format |
|---|---|---|
| 1 | Seller Name | Company name (UTF-8) |
| 2 | VAT Registration Number | 15-digit TRN |
| 3 | Timestamp | ISO 8601 |
| 4 | Total with VAT | Amount with 2 decimal places |
| 5 | VAT Amount | Tax amount with 2 decimal places |

The TLV bytes are then **Base64-encoded** to produce the string that becomes the QR code payload.

### 6.3 The Implementation

The implementation lives in `shared/zatcaUtils.ts`:

```ts
import { generateZATCAQRCode } from '@shared/zatcaUtils';

const qrData = generateZATCAQRCode({
  sellerName: 'SALIS AUTO Garage',
  vatRegistrationNumber: '310122393500003',
  timestamp: new Date().toISOString(),
  totalWithVAT: 1150.00,
  vatAmount: 150.00
});
// Returns Base64 string for use with QR code libraries
// Example: "AQ1TQUxJUyBBVVRPIEdhcmFnZQIPMzEwMTIyMzkzNTAwMDAzAwsyMDI1LTEwLTMw..."
```

### 6.4 Cross-Environment Base64

A subtle implementation detail worth calling out: the Base64 encoding layer auto-detects the JavaScript environment because browser and Node.js have different idiomatic APIs.

- **Browser:** uses `btoa` / `atob` with `String.fromCharCode` conversion of the TLV byte array.
- **Node.js:** uses the `Buffer` API for performance.

The same `generateZATCAQRCode` function works in both environments, which matters because the QR is generated server-side at invoice creation and verified client-side at the PDF render layer.

### 6.5 The Other Phase 1 Requirements

Beyond the QR code, Phase 1 also requires:

- **Sequential numbering** — invoice numbers must form an unbroken series. The platform enforces this at the database level with a uniqueness constraint and an atomic sequence generator.
- **5-year archival** — every invoice is archived for a minimum of five years. The platform's backup retention is set to one-year incremental with monthly snapshots — see topic 12 for the full backup profile.
- **Sequential storage of the QR data** — the QR Base64 payload is stored alongside the invoice record, not regenerated on demand, so that the historical record matches what was issued at the time.

---

## 7. ZATCA Phase 2 — Real-Time API Integration

### 7.1 The Phase 2 Requirement

ZATCA Phase 2, effective January 2023 onwards, requires real-time submission of invoice data to the ZATCA API at the moment of issuance. ZATCA returns a cryptographic stamp (UUID + QR hash) which must be embedded on the invoice issued to the customer.

### 7.2 The Flow

```
Invoice finalised in SalisAuto
            │
            ▼
Build UBL 2.1 XML invoice payload
            │
            ▼
Sign with the garage's ZATCA certificate
            │
            ▼
POST to ZATCA Phase 2 API
            │
            ▼
Receive response:
   - Status: cleared / not cleared
   - Cryptographic stamp (UUID + QR hash)
   - Clearance UUID
            │
            ▼
Stamped invoice issued to customer
   - PDF embeds the cryptographic stamp
   - Submission status stored in invoice record
            │
            ▼
Poll for clearance status updates if needed
```

### 7.3 The Environment Variables

```env
ZATCA_CERT=<Phase 2 certificate>
ZATCA_UNIT_ID=<Compliance unit identifier>
ZATCA_OTP=<One-time password from ZATCA portal>
```

The certificate is issued by ZATCA on completion of the Phase 2 onboarding. The `ZATCA_UNIT_ID` identifies the specific compliance unit (a garage with multiple branches will have multiple unit IDs). The OTP is consumed during initial provisioning to bootstrap the certificate.

### 7.4 The Invoice Requirements Met

Every invoice produced by the platform meets the full ZATCA invoice requirements list:

- Seller name (Arabic + English)
- Seller 15-digit VAT registration number
- Invoice date in both Gregorian and Hijri
- Sequential invoice number
- Total in SAR
- VAT amount in SAR
- VAT registration number of the seller
- QR code (Phase 1 minimum)
- ZATCA cryptographic stamp (Phase 2)
- Buyer TRN for B2B transactions

### 7.5 The Settings Screen

The ZATCA Settings screen (`/zatca-settings`) exposes:

- Seller name (Arabic + English fields)
- VAT registration number (15-digit validation enforced)
- Company registration number (CRN)
- ZATCA certificate upload
- Compliance Unit ID
- E-invoice version selector (Phase 1 / Phase 2)

Plus testing tools: generate a test invoice, submit to the ZATCA sandbox, view acceptance/rejection response, and troubleshoot errors.

---

## 8. TRN Validation & Display

### 8.1 The Format

The Saudi TRN is a 15-digit numeric string with a mandatory prefix of `3`. The regex is:

```
^3\d{14}$
```

### 8.2 The Utilities

The validation and display formatting live in `shared/vatUtils.ts`:

```ts
import { validateTRN, formatTRN } from '@shared/vatUtils';

validateTRN('310122393500003');  // true
validateTRN('12345');            // false

formatTRN('310122393500003');
// Returns: "310 122 393 500 003"
```

### 8.3 Real-Time Validation

The validation runs in real time during data entry — the user gets an inline error as soon as they type an invalid TRN, not after they submit the form. This matters for two reasons: it catches typos before they propagate to invoices, and it confirms to the user that the platform takes TRN validity seriously (which builds trust during onboarding).

### 8.4 The Display Convention

The canonical display formatting is 3-3-3-3-3 spacing: `310 122 393 500 003`. This is the format used on every ZATCA-issued document and is the format that Saudi accountants read fluently. The platform never displays the TRN as an unspaced 15-digit run.

---

## 9. Zakat 2.5% — Calculation & Reporting

### 9.1 The Concept

Zakat is the Islamic mandatory charitable contribution, calculated at **2.5% of zakatable assets** for Saudi-national-owned businesses. ZATCA collects both VAT and Zakat — the same authority handles both. Zakat is calculated on the Hijri year, not the Gregorian.

### 9.2 The Zakatable Base

| Asset | Included in Zakat Base |
|---|---|
| Cash and bank balances | Yes |
| Trade receivables | Yes |
| Inventory at cost | Yes |
| Short-term investments | Yes |
| Fixed assets used in production | No (excluded) |
| Accounts payable | Deductible |
| Short-term loans | Deductible |

The formula:

```
Net Zakatable Amount = (Zakatable Assets) − (Deductible Liabilities)
Annual Zakat Due = Net Zakatable Amount × 0.025
```

### 9.3 The Implementation

```ts
import { calculateZakat, ZAKAT_RATE } from '@shared/vatUtils';

const zakatDue = calculateZakat(100000);
// Returns: {
//   zakatableAmount: 100000,
//   zakatAmount: 2500,
//   zakatRate: 0.025
// }
```

### 9.4 The Settings Screen

The Zakat Settings screen (`/zakat-settings`) walks through:

1. Enter current-period asset values (cash, receivables, inventory, investments).
2. Enter current-period deductible-liability values (accounts payable, short-term loans).
3. The system computes the net zakatable amount and the annual Zakat due.
4. Record the payment once submitted to ZATCA.

### 9.5 The Annual Return

The annual Zakat return is due in March. The platform tracks the deadline in the compliance calendar (see Section 15) and produces a Zakat return packet that includes the calculation worksheet, the supporting account balances, and the comparison against the previous year.

---

## 10. Saudi-GAAP Chart of Accounts

### 10.1 The Structure

The Chart of Accounts is Saudi-GAAP-aligned with the conventional five-series structure and bilingual account names:

| Series | Type | English | Arabic |
|---|---|---|---|
| 1000–1999 | Assets | Assets | الأصول |
| 2000–2999 | Liabilities | Liabilities | الخصوم |
| 3000–3999 | Equity | Equity | حقوق الملكية |
| 4000–4999 | Revenue | Revenue | الإيرادات |
| 5000–5999 | Expenses | Expenses | المصروفات |

### 10.2 The 10 Core Accounting Modules

All 10 core accounting modules ship with bilingual labels and ZATCA-compatible exports:

| Module | English | Arabic |
|---|---|---|
| General Ledger | General Ledger | دفتر الأستاذ |
| Journal Entries | Journal Entries | القيود اليومية |
| Trial Balance | Trial Balance | ميزان المراجعة |
| Income Statement | Income Statement | قائمة الدخل |
| Balance Sheet | Balance Sheet | الميزانية |
| Cash Flow | Cash Flow | التدفقات النقدية |
| Accounts Receivable | Accounts Receivable | المدينين |
| Accounts Payable | Accounts Payable | الدائنين |
| Cost Centers | Cost Centers | مراكز التكلفة |
| Budget Management | Budget Management | الميزانية التقديرية |

### 10.3 Bilingual Reporting

Every accounting report can be exported in either language. The Income Statement in English and the قائمة الدخل in Arabic are not separate reports — they are two language renderings of the same underlying data, with the same line items and the same totals.

---

## 11. SMS, WhatsApp & Twilio

### 11.1 The Twilio Configuration

SMS delivery runs through Twilio with strict `+966` E.164 enforcement for the Saudi market:

```env
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_PHONE_NUMBER=+966xxxxxxxxxx
```

The Saudi phone number format is enforced at the validation layer: any phone number stored in the system that is intended for SMS delivery is normalised to `+966XXXXXXXXX` (the `9` between `+966` and the subscriber portion is part of the country dial pattern: `+966 5X XXX XXXX` for mobiles).

### 11.2 SMS Categories

Four categories of SMS are sent:

| Category | Examples |
|---|---|
| Appointment reminders | 24 hours before, 1 hour before |
| Status updates | Vehicle checked in, estimate ready, work started, work complete, ready for pickup |
| Payment notifications | Invoice generated, payment received, payment reminder |
| Marketing (opt-in) | Promotions, loyalty updates, service reminders |

### 11.3 Bilingual Templates

Every template is bilingual. The customer's preferred language is checked at send time and the matching variant is selected.

**Appointment confirmation — Arabic:**
```
مرحباً [اسم العميل]، تم تأكيد موعدك في صالس أوتو يوم [التاريخ] الساعة [الوقت]. رقم الموعد: [الرقم]
```

**Appointment confirmation — English:**
```
Hello [Customer Name], your appointment at SALIS AUTO is confirmed for [Date] at [Time]. Ref: [Number]
```

### 11.4 The Dispatcher

The notification dispatcher honours per-user quiet hours (defaults 22:00–08:00, configurable with Saudi prayer-time consideration), supports daily-digest and weekly-digest frequencies for non-urgent messages, and falls back through retry logic on delivery failure (mark, notify staff, retry, eventually escalate).

### 11.5 WhatsApp Business

**WhatsApp Business is the primary KSA customer channel.** WhatsApp adoption in Saudi Arabia is near-universal; Twilio's WhatsApp Business API is the integration. Templates ship for:

- Appointment reminders
- Job completion notifications
- Invoice delivery (with PDF attachment)
- Status updates
- Marketing campaigns (opt-in)

The Twilio account is configured for both SMS and WhatsApp from the same credentials; the routing decision is made per message based on the customer's preferred channel.

---

## 12. Saudi Labour Law — Leave, Working Hours, Overtime

### 12.1 The Working Week

The standard Saudi working week is **48 hours** — eight hours a day for six days. The seventh day is Friday, which is the mandatory weekly rest day. During Ramadan, the working week is reduced to **36 hours** by Saudi labour law for Muslim employees. The platform's HR module computes the reduced expectation automatically once the Hijri calendar enters Ramadan.

### 12.2 Overtime

Overtime is paid at **150%** of the base hourly rate. The threshold is the standard 48-hour week (or 36-hour Ramadan week); any time logged beyond the threshold flows through the overtime line on payroll.

### 12.3 The Seven Leave Types

The HR module ships with seven leave types configured by default, with the statutory days set in HR Settings. The defaults match Saudi labour law and are overridable per company policy.

| Leave Type | Typical Default | Notes |
|---|---|---|
| Annual | 21–30 days (1–5 yrs / 5+ yrs service) | Accrued monthly |
| Sick | 120 days/year | First 30 days at 100%, next 60 at 75%, last 30 at 0% |
| Hajj | 10–15 days | Once during tenure for Muslim employees |
| Maternity | 10 weeks | Distributed pre- and post-delivery |
| Paternity | 3 days | At birth of child |
| Bereavement | 5 days | For immediate family |
| Marriage | 5 days | At employee's own marriage |

### 12.4 The Leave Workflow

The leave-request workflow:

1. Employee submits a leave request from the employee self-service portal.
2. The request flows to the line manager for approval.
3. The HR Manager receives a notification for record-keeping.
4. Once approved, the leave is deducted from the employee's balance and the appointment / job-assignment systems are notified so that the employee is not assigned work during the leave window.
5. The leave is recorded against the employee's profile with a Gregorian and Hijri date stamp.

---

## 13. Iqama Tracking, GOSI, End-of-Service Gratuity

### 13.1 Iqama Renewal Tracking

For expatriate employees the HR module tracks the Iqama (residency permit) validity with **60-day prior renewal alerts**. The alert flows to both the employee and the HR Manager. The platform also tracks work permits, employment contracts, and the GOSI registration record for each employee.

### 13.2 GOSI Contributions

Saudi GOSI (General Organization for Social Insurance) contributions are differentiated by nationality:

| Employee | Employee share | Employer share | Total |
|---|---|---|---|
| Saudi national | 9.75% | 12.5% | 22.25% |
| Non-Saudi | 0% | 2% (work-injury only) | 2% |

The HR module computes the contributions automatically per payroll run, generates the monthly contribution file, and tracks the due date (the 10th of each month).

### 13.3 End-of-Service Gratuity

End-of-service gratuity (EOSB) is calculated according to the statutory bands:

| Service period | Gratuity rate |
|---|---|
| Less than 2 years | No entitlement (unless employer-dismissed) |
| 2 – 5 years | 15 days' salary per year of service |
| More than 5 years | 30 days' salary per year of service |

The auto-calculation is run on termination, with the manager-review step before the gratuity is paid out. The calculation worksheet is archived against the employee record.

### 13.4 Other Documents Tracked

The Document Management module also tracks the commercial documents required to operate a Saudi business:

- Commercial Registration (Ministry of Commerce)
- Municipal License
- Environmental Compliance Certificate
- Fire Safety Certificate (Civil Defense)
- Labor Office Registration

Each carries an expiry date and a renewal-reminder cadence.

---

## 14. Bilingual Customer-Facing Templates

### 14.1 The Template Catalogue

The notification system supports bilingual templates for every customer-facing communication:

| Template | Channels | Languages |
|---|---|---|
| Appointment confirmation | SMS, WhatsApp, Email | EN + AR |
| Appointment reminder (24h, 1h) | SMS, WhatsApp | EN + AR |
| Vehicle ready | SMS, WhatsApp, Email | EN + AR |
| Invoice delivery | Email, WhatsApp | EN + AR |
| Payment received | SMS, Email | EN + AR |
| Payment reminder | SMS, Email | EN + AR |
| Service reminder | SMS, Email | EN + AR |
| Welcome | Email | EN + AR |
| Password reset | Email | EN + AR |

### 14.2 The PDF Templates

PDF generation (`client/src/lib/pdfExport.ts`) supports bilingual rendering for:

- Invoice PDF — includes the ZATCA QR code, the bilingual seller details, the TRN, the VAT breakdown, and the dual Gregorian-Hijri date.
- Job card PDF — services performed, parts used, labour charges, VAT.
- Estimate PDF — draft estimate with VAT calculation and validity period.

### 14.3 The CSV Exports

CSV exports (`client/src/lib/excelExport.ts`) ship for:

- VAT Compliance Report — for the quarterly VAT return submission.
- Invoices export — full VAT details.
- Customers export — for CRM analysis.
- Vehicles export — for fleet customers.

---

## 15. Annual Compliance Calendar

The compliance calendar consolidates the recurring obligations:

| Month | Task | Authority |
|---|---|---|
| January | Q4 VAT return | ZATCA |
| March | Annual Zakat return | ZATCA |
| April | Q1 VAT return | ZATCA |
| July | Q2 VAT return | ZATCA |
| October | Q3 VAT return | ZATCA |
| December | Annual performance review compliance | Internal |
| Monthly (by 10th) | GOSI contributions | GOSI |
| As required | ZATCA e-invoice submissions | ZATCA |

The platform sends deadline reminders to the Compliance Officer and the Finance Manager 30 days, 7 days, and 1 day before each due date.

### 15.1 The VAT Return Cadence

VAT returns are quarterly, due in the month following the quarter end. The platform's VAT Report screen pre-populates the return from the issued invoices and received purchase invoices in the period, and exports the result in the ZATCA-accepted XML format.

### 15.2 The Zakat Return

The annual Zakat return is due in March. The Zakat Settings screen drives the calculation, the supporting balances, and the export. The Zakat year is the Hijri year, which means the underlying period boundaries do not align with the Gregorian quarter — the platform handles the conversion.

### 15.3 The GOSI Cadence

GOSI contributions are due monthly, by the 10th of the month following payroll. The platform generates the GOSI file from the payroll run, and the HR Manager submits to GOSI on or before the deadline.

---

## 16. Cross-References

- **Topic 04 — Platform Architecture.** Covers the `shared/` utility module that hosts `vatUtils`, `zatcaUtils`, and `hijriUtils`.
- **Topic 07 — AI & Automation.** Discusses the Arabic-language chatbot operation and the WhatsApp Business channel as the primary KSA customer surface.
- **Topic 08 — UI / UX & Design System.** Covers the RTL implementation, the IBM Plex Arabic font stack, and the bilingual translation key catalogue.
- **Topic 10 — Integrations.** Documents the Twilio envvars, the WhatsApp Business API integration, and the ZATCA Phase 2 envvars.
- **Topic 12 — Security & Hardening.** Covers GDPR-aligned data handling, the Saudi Data & AI Authority requirements, and the 72-hour breach notification window.
- **Topic 16 — Accounting & Finance.** Goes deeper on the 10 core accounting modules and the Saudi-GAAP Chart of Accounts.
- **Topic 17 — HR Management.** Goes deeper on Iqama tracking, GOSI calculation, and end-of-service gratuity workflows.

## Additional content - 2026-06-15

### Customer-facing positioning of the Saudi compliance surface

The public marketing site (`salisauto.com`) positions the product as the "Arabic-native automotive ERP" and leads with the navigation badge `Built for Saudi Arabia - ZATCA-compliant - AI-native`. Saudi localisation is the lead value proposition rather than a regional add-on: the hero copy is bilingual EN/AR by default and the `العربية` language switcher renders on first paint next to the dark-mode toggle. Every hero, section title, feature card, and CTA carries a `data-ar=""` attribute so the marketing surface is rendered through the same i18n discipline applied to the product.

ZATCA-compliance is the first product attribute in the global navigation badge. ZATCA e-invoicing is presented as a top-level capability (VAT 15%, Zakat, TRN - built in), grouped with Operations and Parts as a peer rather than a back-office checkbox. The "Solutions" matrix calls out six KSA-relevant buyer personas (independent workshop, multi-branch / franchise, fleet operator, dealership service, parts supplier, service marketplace) so each has a direct compliance-story entry point.

### Headline product metrics relevant to KSA due-diligence

Numbers carried on the landing page that frequently surface in KSA buyer evaluations:

| Metric | Value | Notes |
|---|---|---|
| Modules | 141+ | Spans operations, parts, finance, AI, analytics |
| Database tables | 320+ | Multi-tenant, branch-isolated |
| Portal roles | 6 | Admin, Technician, Customer, Purchase Agent, Client (B2B), Parts Network |
| Languages live | 2 | EN + AR with full RTL |
| Languages on roadmap | 5 | Urdu, Hindi, Tagalog, Bengali, Indonesian (South-Asian Gulf-garage workforce) |
| Replacement scope | 10-15 tools | Single-platform consolidation pitch |

The replacement-scope figure is the lead anchor in the hero pitch ("replacing 10-15 disconnected tools with one platform") and is the framing used in deal pitches against fragmented MENA stacks.

### API integration surface for Saudi compliance use cases

For ZATCA Phase 2 submission, third-party accounting sync (QuickBooks, Xero, Tally), and fleet integrations: REST + WebSocket, 250+ endpoints, webhooks, public sandbox at `api.salisauto.com/v1/`. Implementation partners can preview Phase 2 e-invoice round-trips against the sandbox before promoting to production tenants. The reference create-work-order snippet on the landing page demonstrates `POST https://api.salisauto.com/v1/work-orders` with bearer-token auth - the same auth model used by the ZATCA submission endpoints.

### Stack components documented publicly for auditor access

Front-end: React 18.3, TypeScript 5.6, Vite, Tailwind (RTL utilities via the `rtl:` variant), react-i18next, Lucide. Back-end: Node + Express 4.21, Drizzle ORM 0.39, PostgreSQL on Neon, WebSocket, Redis. Multi-tenant: 320+ tables, branch isolation, role router across six portals. Documenting the stack on the public landing page means KSA-side implementation partners and ZATCA auditors can verify the architecture without an NDA before commercial engagement.

### Practical use case 4 - marketing-site-driven KSA partner due-diligence

A prospective KSA channel partner runs an unaided evaluation against `salisauto.com` before contacting sales. They can verify ZATCA Phase 1 + Phase 2 status, the 15% VAT default, the bilingual i18n discipline (the marketing site itself is bilingual), the 320+ table tenancy model, the six-portal coverage, the 250+ endpoint API surface, and the stack components directly from the public landing page and sandbox. Materials that would normally require an NDA call are accessible on the public site, shortening the partner-evaluation cycle by an estimated 2-3 weeks based on the materials they would otherwise have to request.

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

- `_ORGANIZED/security_compliance/saudi_compliance_zatca_vat.md` — Master Saudi compliance reference (v1.1.0, December 2025).
- `_ORGANIZED/product_features/saudi_localization.md` — Multilanguage system, Hijri calendar, notification system, Saudi-specific behaviours.
- `_ORGANIZED/security_compliance/compliance_flows_and_guide.md` — Compliance flows, ISO quality, labour law, safety.

## Audiences

- **Compliance officers and tax advisors** — for the ZATCA Phase 1 + Phase 2 implementation, the VAT calculation flow, the Zakat workflow, and the annual compliance calendar.
- **Implementation team for KSA deployments** — for the TRN validation, the bilingual translation work, the WhatsApp Business onboarding, and the per-garage configuration in `saudi_tax_compliance`.
- **ZATCA / regulatory auditors** — for the invoice format, the QR TLV encoding, the cryptographic stamping, the audit-trail integration, and the 5-year archival posture.
- **Finance and HR leadership** — for the GOSI contribution rates, the EOSB calculation bands, the seven leave types, and the Iqama renewal-tracking cadence.
