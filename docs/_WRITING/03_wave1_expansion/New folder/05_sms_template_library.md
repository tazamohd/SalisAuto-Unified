# SMS Template Library

> **SMS as the always-on fallback channel.** SMS reaches everyone with a SIM card — older customers without WhatsApp, fleet drivers on basic phones, customers whose WhatsApp business notifications are paused. This document specifies the full SMS template catalogue with character-count budgeting for both 160-character single-segment GSM-7 messages and 70-character Arabic Unicode messages, the concatenation mechanics that affect Twilio per-message billing, the KSA sender-ID registration with the Communications, Space and Technology Commission (CST), opt-out mechanics, and the operational monitoring that keeps the channel cost-controlled and compliant.

---

## Executive Summary

SMS is the lowest-feature, highest-reach customer channel SalisAuto operates. Where WhatsApp requires the customer to have the app and opt-in to business messaging, SMS reaches every active KSA mobile number. The platform sends approximately 14 SMS template types — 11 transactional (appointment confirmation, reminder, started, ready, invoice, payment received, payment failed, OTP, security alert, satisfaction-survey link, recall notice) and 3 promotional (offer-of-the-month, win-back, event invite) — through Twilio with a KSA-registered alphanumeric sender ID ("SalisAuto" approved by CST). The hard engineering constraint that drives template design is the character budget: a single GSM-7 SMS is 160 characters in Latin script (Twilio billed as one segment); an Arabic SMS uses UCS-2 Unicode encoding at 70 characters per segment. Concatenated SMS (multi-segment) is supported but every additional segment adds full per-message cost — a three-segment Arabic SMS costs three times the single-segment rate, and the marginal channel ROI breaks past two segments. Templates are therefore engineered to fit one segment in both languages where possible, with explicit truncation rules when variable content threatens to push over the boundary. Sender-ID registration with CST is non-negotiable in KSA — unregistered senders are blocked by the carrier gateways. Opt-out follows the regional standard ("STOP" English, "إيقاف" Arabic) processed within 24 hours. Cost monitoring is per-template per-day with alerts on volume anomalies.

---

## Table of Contents

1. Channel Architecture — Twilio, Sender IDs, CST Registration
2. Character Budgets — GSM-7 vs UCS-2 Unicode
3. Single Segment vs Concatenated — Cost Mechanics
4. Template Catalogue
5. Variable Truncation Rules
6. Bilingual Authoring for Tight Character Budgets
7. KSA Sender-ID Rules and CST Compliance
8. Opt-Out Mechanics and Suppression
9. Cost Monitoring and Anomaly Detection
10. Use Cases
11. Related Topics
12. Sources
13. Audiences

---

## 1. Channel Architecture — Twilio, Sender IDs, CST Registration

SalisAuto sends SMS through Twilio Programmable Messaging. Twilio's KSA delivery requires a registered alphanumeric sender ID — "SalisAuto" — registered with the Saudi Communications, Space and Technology Commission (CST) through Twilio's regulatory partner. Registration requires the legal entity's Commercial Registration (CR), Authorised Signatory ID, and a use-case description. Approval typically takes 5–10 business days. Once approved, "SalisAuto" appears as the sender on every SMS delivered to KSA mobile numbers.

A backup short-code (5- or 6-digit) is registered for high-volume programmatic sends that exceed alphanumeric throughput limits. The short-code is used primarily for OTP delivery where throughput at peak (sign-up rush, marketing campaign click-back) can exceed the per-second cap on alphanumeric IDs.

International number support uses Twilio's regional sender-ID matching — UAE numbers receive "SalisAuto" from a UAE-registered sender ID once GCC expansion launches; Bahrain, Qatar, Kuwait, and Oman each require their own registration as the platform expands.

## 2. Character Budgets — GSM-7 vs UCS-2 Unicode

SMS encoding determines character budget. The two encodings SalisAuto uses:

- **GSM-7** — 7-bit encoding, 160 characters per single-segment SMS. Used for English and basic Latin character sets. Contains the standard Latin alphabet, numbers, punctuation, and a small extension set (curly braces, square brackets, tilde, etc., which cost 2 characters each due to escape sequences).
- **UCS-2 Unicode** — 16-bit encoding, 70 characters per single-segment SMS. Required for Arabic, emoji, and any non-GSM-7 character. The 70-character limit is half the GSM-7 limit because every character takes twice the bits.

A single emoji or single Arabic character anywhere in the body forces the entire message to UCS-2 encoding. Mixing scripts (e.g., a workshop name in Arabic with the rest of the body in English) drops the budget to 70 characters total, not 160.

Concatenation reduces per-segment capacity slightly because each segment needs 7 characters of header for re-assembly: GSM-7 concatenated 153 characters per segment, UCS-2 concatenated 67 characters per segment.

| Encoding | Single segment | Multi-segment (per segment) |
|----------|----------------|------------------------------|
| GSM-7 | 160 chars | 153 chars |
| UCS-2 (Arabic) | 70 chars | 67 chars |

## 3. Single Segment vs Concatenated — Cost Mechanics

Twilio bills per segment, not per message. A 200-character English message costs 2 segments; a 75-character Arabic message costs 2 segments. SAR cost per segment in KSA (illustrative — actual rates negotiated with Twilio and updated annually):

| Message type | SAR per segment (illustrative) |
|--------------|--------------------------------|
| Standard alphanumeric SMS | ~0.10–0.15 SAR |
| Short-code OTP | ~0.05–0.08 SAR |
| Concatenated additional segment | full per-segment rate |

A three-segment Arabic message costs three times the single-segment rate. Across a year of 50,000 sends, the difference between disciplined single-segment templates and bloated multi-segment templates is in the tens of thousands of SAR.

The brand's hard rule: **every template targets single-segment in both Arabic and English unless the use case genuinely demands more content** (a verbose recall notice with safety implications may justify two segments).

## 4. Template Catalogue

### SMS-T01 — Appointment Confirmation

**English (148 chars):** "Hi {{name}}, your {{vehicle}} service is booked: {{date}} {{time}} at {{branch}}. Reply CANCEL to cancel. — SalisAuto"

**Arabic (target ≤70 chars):** "أهلًا {{name}}، موعد {{vehicle}}: {{date}} {{time}} - {{branch}}. ردّ CANCEL للإلغاء — SalisAuto"

Variable budgets:
- English: name ≤12, vehicle ≤15, date ≤10, time ≤7, branch ≤14.
- Arabic: name ≤8, vehicle ≤8, date ≤5, time ≤5, branch ≤8. Tight; longer names truncate to first name only.

### SMS-T02 — Appointment Reminder (24h)

**English:** "Reminder, {{name}}: tomorrow {{time}} at {{branch}} for your {{vehicle}}. Reply CANCEL to change. — SalisAuto"

**Arabic:** "تذكير {{name}}: غدًا {{time}} - {{branch}} - {{vehicle}}. CANCEL للتعديل — SalisAuto"

### SMS-T03 — Appointment Reminder (2h)

**English:** "{{name}}, see you in 2 hrs at {{branch}}. — SalisAuto"

**Arabic:** "{{name}}، نشوفك بعد ساعتين في {{branch}} — SalisAuto"

### SMS-T04 — Service Started

**English:** "{{name}}, we've started on your {{vehicle}}. Updates in the app. — SalisAuto"

**Arabic:** "{{name}}، بدأنا على {{vehicle}}. التحديثات في التطبيق — SalisAuto"

### SMS-T05 — Service Ready for Pickup

**English:** "{{name}}, your {{vehicle}} is ready. Total SAR {{total}}. Pickup before {{deadline}}. — SalisAuto"

**Arabic:** "{{name}}، {{vehicle}} جاهزة. الإجمالي {{total}} ريال. الاستلام قبل {{deadline}} — SalisAuto"

### SMS-T06 — Invoice Issued

**English:** "Invoice {{inv_num}} for SAR {{total}}: {{pay_link}} — SalisAuto"

**Arabic:** "فاتورة {{inv_num}} بقيمة {{total}} ريال: {{pay_link}} — SalisAuto"

Short link via Twilio link-shortener (`s.salis.auto/{token}`) to keep within budget.

### SMS-T07 — Payment Received

**English:** "{{name}}, payment of SAR {{amount}} received. Thanks. — SalisAuto"

**Arabic:** "{{name}}، تم استلام {{amount}} ريال. شكرًا — SalisAuto"

### SMS-T08 — Payment Failed

**English:** "{{name}}, payment failed: {{reason}}. Retry: {{link}} — SalisAuto"

**Arabic:** "{{name}}، الدفع فشل: {{reason}}. أعد: {{link}} — SalisAuto"

Reason values fixed to short phrases (e.g., "insufficient funds" → "رصيد غير كافٍ"; "expired card" → "بطاقة منتهية").

### SMS-T09 — OTP / 2FA

**English:** "SalisAuto code: {{code}}. Do not share. Expires 10 min."

**Arabic:** "رمز SalisAuto: {{code}}. لا تشاركه. ينتهي خلال 10 دقائق"

### SMS-T10 — Security Alert (Unusual Sign-In)

**English:** "Unusual sign-in to SalisAuto from {{location}}. Not you? Reply HELP — SalisAuto"

**Arabic:** "دخول غير معتاد من {{location}}. ليس أنت؟ ردّ HELP — SalisAuto"

### SMS-T11 — Satisfaction Survey Link

**English:** "{{name}}, how did we do? 30-sec survey: {{link}} — SalisAuto"

**Arabic:** "{{name}}، كيف كانت تجربتك؟ استبيان 30 ثانية: {{link}} — SalisAuto"

### SMS-T12 — Recall Notice

**English (two segments allowed):** "{{name}}, safety recall for your {{vehicle}}: {{summary}}. Book free service: {{link}} — SalisAuto"

**Arabic:** "{{name}}، استدعاء للسلامة - {{vehicle}}: {{summary}}. احجز مجانًا: {{link}} — SalisAuto"

### SMS-M01 — Offer of the Month

**English:** "{{name}}, this month: {{offer}} ({{ends}}). Book: {{link}}. STOP to opt out. — SalisAuto"

**Arabic:** "{{name}}، عرض الشهر: {{offer}} (حتى {{ends}}). {{link}}. STOP للإيقاف — SalisAuto"

### SMS-M02 — Win-Back

**English:** "{{name}}, miss us? 20% off your next service: {{link}}. STOP to opt out — SalisAuto"

**Arabic:** "{{name}}، خصم 20% على الصيانة القادمة: {{link}}. STOP للإيقاف — SalisAuto"

### SMS-M03 — Event Invite

**English:** "Meet us at {{event}}, {{date}}, booth {{booth}}: {{link}} — SalisAuto"

**Arabic:** "نشوفك في {{event}}، {{date}}، جناح {{booth}}: {{link}} — SalisAuto"

## 5. Variable Truncation Rules

When variable content threatens to push a single-segment template into two segments, the runtime applies documented truncation:

- **Customer name** truncates to first name only.
- **Vehicle** drops trim (e.g., "Toyota Camry SE" → "Toyota Camry").
- **Branch** uses the official short name (e.g., "Al-Olaya" instead of "Al-Olaya Service Centre Riyadh").
- **Date** uses numeric short form (e.g., "5/6" for 5 June).
- **Time** drops the colon (e.g., "1000" instead of "10:00").

The runtime enforces a pre-send budget check: if the rendered message exceeds the single-segment limit and truncation cannot bring it back, the runtime escalates to a two-segment send and logs the event for review. Repeated two-segment events on the same template trigger a template revision request.

## 6. Bilingual Authoring for Tight Character Budgets

Arabic at 70 characters is the binding constraint. The intent-first authoring method (see voice guide) is applied with extra discipline:

- Arabic copy uses the most compact synonyms — تذكير not تذكيركم, موعد not موعدكم.
- Arabic colloquial register acceptable where the audience is consumer-facing (نشوفك instead of نراكم).
- Dropping non-essential courtesy phrases ("please") is acceptable when context makes intent clear.
- "SalisAuto" sign-off counts toward the budget but is mandatory (sender-ID compliance signal).

When an Arabic message genuinely cannot fit in 70 characters without semantic loss, the brand authorises two segments and accepts the cost. This is documented in the template's notes.

## 7. KSA Sender-ID Rules and CST Compliance

CST regulations require:

- Sender ID must match the legally registered business name (SalisAuto, matching the CR).
- No misleading sender names (e.g., cannot send promotional SMS branded as a bank or government).
- A registered legal entity must own the sender ID — no agencies or BSPs can register on behalf without explicit power of attorney.
- Promotional SMS may be sent only between 09:00 and 21:00 AST.
- Promotional SMS to recipients who have not opted in is prohibited and carries fines.
- Every promotional SMS must include opt-out instructions in clear language.
- Transactional SMS (utility) is permitted 24/7 but should respect quiet hours where possible.

Non-compliance penalties under CST regulations include fines and sender-ID revocation. SalisAuto's Asset Librarian holds the sender-ID registration certificate and tracks renewal (annual) in the operations calendar.

## 8. Opt-Out Mechanics and Suppression

Opt-out is processed via inbound SMS keywords:

- English: STOP, UNSUBSCRIBE, CANCEL, END, QUIT.
- Arabic: إيقاف, الغاء, ايقاف (with and without diacritical/spelling variants), STOP (Latin script in Arabic message accepted).

Inbound opt-out triggers immediate suppression of the recipient for all promotional SMS. A single confirmation SMS is sent ("You have been unsubscribed from SalisAuto promotional SMS"). Transactional SMS continues unless the recipient explicitly requests transactional opt-out, which then closes the account from SMS notification.

The suppression list is shared across SMS, WhatsApp Marketing, and email Marketing per the unified compliance posture.

## 9. Cost Monitoring and Anomaly Detection

Daily reports cover:

- Total segments sent (per template, per language).
- Cost in SAR (per template, total).
- Segment count distribution (% single-segment, % two-segment, % three+).
- Bounce/failure rate per template.
- Opt-out rate per template.

Anomaly alerts trigger when:

- Daily volume exceeds 130% of trailing 7-day average.
- Per-template multi-segment percentage exceeds 5%.
- Per-template failure rate exceeds 2%.
- Daily SAR cost exceeds budgeted ceiling.

## 10. Use Cases

**Use case 1: Standard appointment flow.** Customer books appointment → SMS-T01 fires (one segment Arabic). 24h before → SMS-T02. 2h before → SMS-T03. All single-segment, costing ~0.30 SAR total for the three sends per customer.

**Use case 2: Customer requests opt-out via "إيقاف."** Inbound parsed, suppression applied within seconds, confirmation sent. Their future appointment confirmations still fire (transactional), but no offer-of-the-month or win-back SMS reach them.

**Use case 3: A new template added.** Lifecycle marketer drafts in both languages, budget-checks character count, submits to brand reviewer. Brand reviewer notes the Arabic version is 73 characters; runs truncation simulation; identifies that dropping a single courtesy phrase brings it to 68; approves the template.

**Use case 4: OTP send rush at sign-up event.** Volume of OTP sends spikes 5x. Alphanumeric ID rate-limits engage. Runtime automatically failover to short-code for OTP only, preserving brand consistency for non-OTP sends. Cost slightly lower per send via short-code.

**Use case 5: Sender ID renewal due.** Asset Librarian sees 30-day reminder in operations calendar. Renewal application submitted with current CR; CST processes; ID renewed without sending interruption.

## 11. Related Topics

- `01_brand_voice_and_tone_guide.md` — Voice rules under character-budget pressure.
- `03_email_template_library.md` — Email templates with overlapping logic.
- `04_whatsapp_template_library.md` — WhatsApp templates with overlapping triggers.

## 12. Sources

- Twilio Programmable Messaging documentation.
- KSA Communications, Space and Technology Commission (CST) sender-ID rules.
- GSM 03.38 standard (GSM-7 alphabet).
- ISO/IEC 10646 (Unicode UCS-2).
- `_ORGANIZED/ui_screens/screen_docs/notifications.md`.

## 13. Audiences

- Lifecycle marketing manager.
- Marketing operations engineer.
- Brand copywriter.
- Compliance Lead (CST regulation reviewer).
- Finance (cost monitoring).
- Customer Success.
