# 15 — Localization \& Arabic Plan

## 1\. Localization principles

1. Arabic is not a translation target — it is the source. English follows.
2. RTL is the default layout. LTR is a switch, not the canonical view.
3. Saudi business register is the writing standard, not Modern Standard Arabic alone.
4. Numbers, currency, dates, calendar, and weekdays follow Saudi conventions.
5. Brand and product names render legibly in both scripts; logos are bilingual lockups.

## 2\. Linguistic scope

### 2.1 Languages

* **Arabic (Saudi business register)** — primary, default
* **English** — secondary, for international users and developer docs

### 2.2 Out of scope (Y1)

* Urdu, Tagalog, Bengali, Hindi (workforce languages — considered Y2 for staff-only screens)
* Other GCC dialects — Y2 with regional expansion

### 2.3 In scope (Y2+)

* Egyptian Arabic register for ops content used across the GCC
* UAE-specific compliance copy
* Bahrain-specific compliance copy

## 3\. Translation operating model

* Arabic copy written by an in-house writer (or contracted native writer) — never machine-translated for user-facing copy
* English copy adapted from Arabic by the same writer or a paired English-native writer
* Glossary maintained in a shared sheet: domain terms, brand terms, do-not-translate list, preferred forms
* Translation memory in i18n tooling
* Sign-off: native Arabic reviewer for every release
* Owner / partner-garage feedback loop for register and dialect choice

## 4\. RTL UX system

### 4.1 Layout

* Tailwind RTL plugin enabled site-wide
* Components built RTL-first; LTR variants are derived
* Icons mirrored where direction matters (arrows, undo/redo, list bullets)
* Text alignment defaults to start (RTL-aware), not left
* Tables: numeric columns aligned start-numeric

### 4.2 Typography

* Body type: Saudi-friendly Arabic family (e.g. Tajawal, IBM Plex Sans Arabic)
* English body: pairing sans with matching x-height
* Heading family: a tighter Arabic display face for hero text
* Type scale tested at 200% zoom and on small Android displays

### 4.3 Inputs

* Arabic-Hindi numerals supported as input, normalized to Western Arabic on storage
* Plate formats parsed in both registers
* Phone: +966 default; mask supports KSA + other GCC
* Address: KSA national addressing + free-form fallback

### 4.4 Mixed-script content

* Numbers and Latin abbreviations inside Arabic paragraphs render with proper bidi handling
* Test cases: VINs, plate numbers, prices, technical codes

## 5\. Currency, date, calendar

* Currency display: "ر.س. 1,200.00" or "SAR 1,200.00" per locale
* Decimal separator: per locale ("." for English, "٫" considered but defaulted to "." for clarity)
* Date format: Arabic locale "dd/MM/yyyy" with weekday name; English locale "yyyy-MM-dd"
* Calendar: Gregorian primary; Hijri shown alongside on customer-facing surfaces
* Weekend: Friday–Saturday (KSA standard)
* Working hours: tenant-configurable; defaults Sun–Thu 09:00–18:00

## 6\. Domain glossary (sample)

|Concept|Arabic preferred|English|
|-|-|-|
|Job card|بطاقة عمل|Job card|
|Tax invoice|فاتورة ضريبية|Tax invoice|
|Simplified invoice|فاتورة ضريبية مبسطة|Simplified tax invoice|
|Quote / estimate|عرض سعر|Quote|
|Service bay|محطة الإصلاح / المنصة /الورشه / قسم الصيانه|Bay|
|Technician|الفني|Technician|
|Service advisor|مستشار الخدمة|Service advisor|
|Spare part|قطعة غيار|Spare part|
|Workshop|الورشة|Workshop|
|Reconciliation|المطابقة|Reconciliation|

Full glossary maintained in the localization tool.

## 7\. ZATCA compliance copy

* Invoice headings, footers, and required disclosures in Arabic per ZATCA spec
* Bilingual templates available (Arabic primary, English secondary)
* QR code labeled in Arabic
* Audit-ready archival format includes Arabic and English

## 8\. Customer-facing notifications

### 8.1 SMS / WhatsApp

* Arabic templates first
* Concise, under 160 characters in Arabic where possible
* Personalization tokens validated for both scripts

### 8.2 Email

* Arabic-first templates with RTL layout
* Footer in both scripts
* Unsubscribe link present in both

### 8.3 Push / in-app

* Arabic-first
* Plurals handled per Arabic plural rules (six categories)

## 9\. Workforce localization (Y2)

Staff-facing screens (technician PWA, parts agent) may add:

* Urdu, Tagalog, Bengali, Hindi for technicians who prefer those languages
* Audio cues / iconography reinforce text for non-readers

## 10\. Cultural adaptation beyond language

* Imagery and case studies show local garages, owners, and vehicles
* Holidays and special days observed in product (Ramadan working-hours templates, National Day banners)
* Customer success communication respects local hospitality norms (greetings, sign-offs, response cadence)
* Sales materials avoid cultural mismatches (illustration choices, color symbolism)

## 11\. Process

### 11.1 Source content

* Designers and PMs write copy with Arabic-first mindset, even when drafting in English for speed
* All UI strings live in the localization platform from creation (no hard-coded English)

### 11.2 Review chain

1. Author writes Arabic + English keys
2. Native Arabic reviewer (in-house or partner) checks
3. Native English reviewer checks
4. Designer signs off on RTL and LTR layouts
5. QA spot-checks both layouts on real devices

### 11.3 Tooling

* i18n keys with namespaces by feature
* Pseudo-localization run as part of CI to catch hard-coded strings and layout breakage
* Snapshot tests for both languages on critical components

## 12\. Localization KPIs

|KPI|Target|
|-|-|
|Arabic UI coverage|100% of shipping features|
|English UI coverage|100% of shipping features|
|Localization defects per release|< 3|
|Arabic review latency|< 2 business days|
|Pseudo-localization CI pass|100%|
|Customer-reported language bugs|< 5 / quarter Y1|

## 13\. Long-term localization roadmap

* Y1: KSA Arabic + English
* Y2: UAE Arabic, Bahrain Arabic (regulatory + register variants)
* Y3: Egypt Arabic (for regional content); workforce languages on staff screens
* Y3+: Egypt market entry candidacy (separate compliance package)

