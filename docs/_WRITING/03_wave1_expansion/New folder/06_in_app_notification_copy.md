# In-App Notification & Micro-Copy Library

> **The thousands of small strings that make the product feel like a brand.** Every empty state, error message, success confirmation, loading caption, tooltip, and onboarding hint that a user reads inside the platform. Where the in-product UI design system specifies what these surfaces look like, this document specifies what they say — bilingually, in voice, and in a way that the engineering team can implement consistently across 141 modules and 18 navigation groups.

---

## Executive Summary

The SalisAuto product surface has, by conservative count, more than 1,400 user-visible strings — empty-state headlines and CTAs across 65+ list views, validation messages across 200+ form fields, success and error toasts across the 141 modules, loading captions on long-running operations (ZATCA submission, parts sync, report generation), tooltips on dense data tables, and onboarding hints that introduce features the first time a user encounters them. Almost every one of these strings ships in both Arabic and English, must respect the voice and tone guide, must be implementable through the i18n resource layer without engineering bespoke logic, and must work whether the user is a master technician scanning a job-card list in a noisy bay or a CFO reviewing the cash-flow statement on a quiet morning. This document specifies the canonical micro-copy patterns for the eight largest categories of in-app text — empty states (with worked examples for 20 specific screens), validation errors, server and network errors, permission errors, success confirmations, loading states, tooltips, and onboarding tooltip flows — with the engineering integration pattern (i18n key naming, fallback rules, pluralisation handling), the bilingual treatment for each category, and the QA checklist that catches off-brand strings before they ship.

---

## Table of Contents

1. Micro-Copy Architecture and Engineering Integration
2. Empty States — 20+ Screen-Specific Patterns
3. Validation Errors
4. Server, Network, and System Errors
5. Permission and Access Errors
6. Success Confirmations
7. Loading States
8. Tooltips
9. Onboarding Tooltip Flows
10. Bilingual Treatment and i18n Key Conventions
11. QA Checklist
12. Use Cases
13. Related Topics
14. Sources
15. Audiences

---

## 1. Micro-Copy Architecture and Engineering Integration

Every user-visible string in the platform lives behind an i18n key. The application uses `react-i18next` for the React frontend and a parallel server-side resource library for backend-generated copy (emails, exports, PDFs). Keys follow a hierarchical naming convention:

```
{namespace}.{module}.{component}.{string_role}
```

Examples:
- `emptyState.customers.list.headline`
- `emptyState.customers.list.body`
- `emptyState.customers.list.cta`
- `error.validation.vin.invalid_length`
- `success.invoice.created`
- `tooltip.dashboard.kpi.gross_margin`

Two locale files are maintained: `en.json` and `ar.json`. A third internal-only locale (`debug.json`) renders every key as `[key.path]` for QA — running the app in debug locale instantly reveals every untranslated key.

Pluralisation uses ICU MessageFormat — `{count, plural, one {# customer} other {# customers}}` for English; Arabic plurals use the six-form Arabic plural set (`zero`, `one`, `two`, `few`, `many`, `other`) per CLDR. Numerical formatting follows the user's locale preference but defaults to Western numerals as documented in the voice guide.

Variable interpolation is type-safe — keys with variables declare the variable shape, and the build pipeline fails if a referenced variable is missing from the locale resource.

## 2. Empty States — 20+ Screen-Specific Patterns

Empty states are conversion opportunities, not error messages. Every empty state has four components: an icon (from the marketing icon set in `02_visual_asset_library.md` section 4.2), a headline, a body line, and a primary CTA. Optional secondary CTA links to documentation.

### 2.1 The Canonical Empty State Pattern

```
[icon]
{headline}
{body}
[primary CTA]
[secondary CTA — usually "Learn more"]
```

### 2.2 Worked Examples — 20 Screens

**Screen 1: Customers list (no customers yet)**
- Headline (EN): "No customers yet"
- Headline (AR): "ما عندك عملاء بعد"
- Body (EN): "Add your first customer in 30 seconds. You can also import from an existing list."
- Body (AR): "أضف أول عميل في 30 ثانية. تقدر تستورد من قائمة موجودة."
- CTA: "Add customer" / "إضافة عميل"
- Secondary: "Import CSV" / "استيراد CSV"

**Screen 2: Job cards (no jobs scheduled)**
- Headline (EN): "No job cards yet"
- Headline (AR): "ما عندك بطاقات شغل بعد"
- Body (EN): "Create a job card from an appointment, or start a new one. Pick a customer, pick a vehicle, describe the work."
- Body (AR): "أنشئ بطاقة شغل من موعد، أو ابدأ من الصفر. اختر العميل، اختر السيارة، اوصف الشغل."
- CTA: "Create job card" / "إنشاء بطاقة شغل"

**Screen 3: Invoices (no invoices yet)**
- Headline (EN): "No invoices yet"
- Headline (AR): "ما عندك فواتير بعد"
- Body (EN): "Invoices are issued from completed job cards. Complete a job to issue your first invoice."
- Body (AR): "الفواتير تُصدر من بطاقات الشغل المكتملة. أكمل شغل لإصدار أول فاتورة."
- CTA: "View job cards" / "عرض بطاقات الشغل"

**Screen 4: Appointments (today empty)**
- Headline (EN): "Nothing on the schedule today"
- Headline (AR): "ما في مواعيد اليوم"
- Body (EN): "Use the empty time to follow up on parts orders or call back overdue services."
- Body (AR): "استثمر الوقت في متابعة طلبات قطع الغيار أو الاتصال بالعملاء المتأخرين."
- CTA: "Book appointment" / "حجز موعد"

**Screen 5: Parts inventory (no parts)**
- Headline (EN): "Inventory is empty"
- Headline (AR): "المخزون فاضي"
- Body (EN): "Add SKUs manually, import from CSV, or sync with your parts supplier."
- Body (AR): "أضف الأصناف يدويًا، استورد من CSV، أو زامن مع مورّد قطع الغيار."
- CTA: "Add part" / "إضافة قطعة"

**Screen 6: Vehicles list (no vehicles)**
- Headline (EN): "No vehicles linked"
- Headline (AR): "ما في سيارات مرتبطة"
- Body (EN): "Add a vehicle to a customer to track service history."
- Body (AR): "أضف سيارة لعميل لتتبع سجل الصيانة."
- CTA: "Add vehicle" / "إضافة سيارة"

**Screen 7: Estimates (no estimates)**
- Headline (EN): "No estimates yet"
- Headline (AR): "ما عندك تقديرات بعد"
- Body (EN): "Create an estimate to share with a customer before starting work."
- CTA: "Create estimate" / "إنشاء تقدير"

**Screen 8: Payments (no payments)**
- Headline (EN): "No payments recorded"
- Headline (AR): "ما في مدفوعات مسجلة"
- Body (EN): "Payments appear here once invoices are paid."
- CTA: "View invoices" / "عرض الفواتير"

**Screen 9: Reports (no reports generated)**
- Headline (EN): "No reports yet"
- Headline (AR): "ما في تقارير بعد"
- Body (EN): "Pick a report template to generate your first one — or build a custom report."
- CTA: "Browse templates" / "تصفح القوالب"

**Screen 10: Notifications panel (no notifications)**
- Headline (EN): "You're all caught up"
- Headline (AR): "كل شيء مغطّى"
- Body (EN): "We'll notify you here when something needs attention."
- CTA: none (passive state).

**Screen 11: Dashboard widgets (no data yet)**
- Headline (EN): "Not enough data yet"
- Headline (AR): "ما في بيانات كافية بعد"
- Body (EN): "Your dashboard fills in as you complete jobs and issue invoices."

**Screen 12: HR — Employees (no employees)**
- Headline (EN): "No employees added"
- Headline (AR): "ما في موظفين مضافين"
- CTA: "Add employee" / "إضافة موظف"

**Screen 13: HR — Leave requests (none)**
- Headline (EN): "No leave requests"
- Headline (AR): "ما في طلبات إجازة"
- Body (EN): "Requests from your team appear here for review."

**Screen 14: Suppliers (no suppliers)**
- Headline (EN): "No suppliers added"
- Headline (AR): "ما في موردين مضافين"
- CTA: "Add supplier" / "إضافة مورد"

**Screen 15: Purchase orders (none)**
- Headline (EN): "No purchase orders"
- Headline (AR): "ما في أوامر شراء"

**Screen 16: Service history (vehicle has no history)**
- Headline (EN): "No service history yet"
- Headline (AR): "ما في سجل صيانة بعد"
- Body (EN): "Service entries appear here once you complete jobs for this vehicle."

**Screen 17: Customer chat (no messages)**
- Headline (EN): "Start the conversation"
- Headline (AR): "ابدأ المحادثة"
- Body (EN): "Send a quick update or ask about the appointment."

**Screen 18: Knowledge base (no articles)**
- Headline (EN): "No articles yet"
- Headline (AR): "ما في مقالات بعد"

**Screen 19: Audit log (no entries)**
- Headline (EN): "Nothing logged yet"
- Headline (AR): "ما في سجلات بعد"

**Screen 20: Saved searches (none)**
- Headline (EN): "No saved searches"
- Headline (AR): "ما في عمليات بحث محفوظة"
- Body (EN): "Run a search and save it for quick access next time."

**Screen 21: Loyalty (customer has no points)**
- Headline (EN): "No loyalty points yet"
- Headline (AR): "ما في نقاط ولاء بعد"

**Screen 22: Multi-location dashboard (single-location user)**
- Headline (EN): "Only one location active"
- Headline (AR): "موقع واحد فقط نشط"
- Body (EN): "Add more locations to see this comparison view."

### 2.3 Empty-State Anti-Patterns

- Never use "No data" or "No records found" — both are technical, not human.
- Never leave an empty state without a CTA when an action exists.
- Never use stock illustration of a confused person; use the marketing icon set.
- Never punt with "Coming soon" — if a feature isn't ready, hide it.

## 3. Validation Errors

Form validation errors follow a strict pattern: state the rule, state what was entered, state the fix. Errors appear inline below the input, in coral alert `#EF4444`, with a small alert icon.

| Field | Error scenario | English | Arabic |
|-------|----------------|---------|--------|
| VIN | Wrong length | "VIN should be 17 characters. Yours has {{n}}." | "رقم الهيكل 17 حرفًا. أنت أدخلت {{n}}." |
| Email | Invalid format | "Check the email format — something looks off." | "تأكد من صيغة الإيميل." |
| Phone | Invalid KSA format | "Saudi mobile starts with 05 (or +9665)." | "الجوال يبدأ بـ 05 (أو +9665)." |
| Required | Empty required | "{{field}} is required." | "{{field}} مطلوب." |
| Number | Negative when positive expected | "Must be a positive number." | "يجب أن يكون رقمًا موجبًا." |
| Date | Past date when future required | "Pick a date today or later." | "اختر تاريخًا اليوم أو لاحقًا." |
| File | Wrong type | "Upload a {{allowed_types}} file." | "ارفع ملفًا من نوع {{allowed_types}}." |
| File | Too large | "Max file size is {{max_size}}." | "الحد الأقصى للحجم {{max_size}}." |
| Password | Too short | "At least 8 characters." | "8 أحرف على الأقل." |
| Password | Missing complexity | "Add a number and a special character." | "أضف رقمًا ورمزًا خاصًا." |

Validation runs on blur for individual fields and on submit for the whole form. Multiple errors on submit aggregate into a summary banner at the top of the form ("3 fields need attention" / "3 حقول تحتاج إلى مراجعة") with click-jump to the first error.

## 4. Server, Network, and System Errors

Server errors handle expected and unexpected backend failures.

**4xx errors (user-correctable):**
- 400 Bad Request: "Something in the request didn't match what the server expected. Try again." / "في شيء ما تطابق. حاول مرة أخرى."
- 401 Unauthorised: "Your session ended. Sign in to continue." / "انتهت الجلسة. سجّل دخول للمتابعة."
- 404 Not Found: "We couldn't find what you're looking for." / "ما لقينا اللي تبحث عنه."
- 409 Conflict: "Someone else updated this in the last few seconds. Reload to see the latest." / "أحدهم حدّث هذا قبل قليل. أعد التحميل."

**5xx errors (server-side):**
- 500 Internal: "Something went wrong on our end. We're looking into it. Try again in a moment." / "في خطأ من جهتنا. نشتغل عليه. حاول بعد قليل."
- 502/503/504: "The service is temporarily unavailable. Try again in a minute." / "الخدمة غير متاحة مؤقتًا. حاول بعد دقيقة."

**Network errors:**
- Offline detected: "You appear to be offline. Some features may not work." / "يبدو أنك غير متصل. بعض الميزات قد لا تعمل."
- Slow connection: "Your connection is slow. Saving may take a moment." / "اتصالك بطيء. الحفظ قد يأخذ لحظة."

**Error format.** Errors appear as toasts (transient) for non-blocking errors and as inline panels (persistent) for blocking errors. Toasts auto-dismiss in 6 seconds; inline panels persist until dismissed.

**No raw error codes.** End users never see HTTP status codes, stack traces, or technical jargon. Developer tools show full detail; users see translated human copy.

## 5. Permission and Access Errors

The 24-role RBAC system means some users hit permission walls. Permission errors must be respectful and informative.

- "You don't have access to this. Ask your workshop admin if you need it." / "ما عندك صلاحية على هذا. اطلب من مدير الورشة إذا تحتاج الوصول."
- "This action needs {{role}} permission." / "هذا الإجراء يحتاج صلاحية {{role}}."
- "Read-only access. You can view but not change." / "وصول للقراءة فقط. تقدر تعرض لكن ما تقدر تعدّل."

Permission errors never expose role hierarchy in a way that signals organisational structure to the user (an associate technician should not see "you need Master Technician + Service Advisor" — they see "ask your workshop admin").

## 6. Success Confirmations

Success confirmations celebrate without being excessive. They use toast format with mint green `#10B981`, success icon, and 4-second auto-dismiss.

- "Customer added" / "تم إضافة العميل"
- "Job card created" / "تم إنشاء بطاقة الشغل"
- "Invoice sent" / "تم إرسال الفاتورة"
- "Payment recorded" / "تم تسجيل الدفعة"
- "Saved" / "تم الحفظ"
- "Settings updated" / "تم تحديث الإعدادات"
- "Appointment booked for {{date}} at {{time}}" / "تم حجز الموعد بتاريخ {{date}} الساعة {{time}}"

For destructive-but-confirmed actions:
- "Customer deleted. Undo within 30 seconds." / "تم حذف العميل. تراجع خلال 30 ثانية." (with Undo button in the toast)

Success copy avoids exclamation marks except for genuine milestone moments (first invoice issued, account anniversary).

## 7. Loading States

Loading states appear when an operation takes longer than 400ms. Three patterns:

**Skeleton screens** — Used for list views and dashboards. No copy; the structure is the signal.

**Spinner with caption** — Used for short-running blocking operations (form submit, save). Caption: "Saving…" / "جاري الحفظ…"

**Progress bar with caption** — Used for long-running operations (report generation, file upload, ZATCA submission). Caption describes the operation and updates as it progresses.

- Initial: "Generating report…" / "جاري إنشاء التقرير…"
- Mid-run: "Aggregating data…" / "جاري تجميع البيانات…"
- Near complete: "Almost done…" / "اقترب من الانتهاء…"

If a loading state runs longer than expected:
- After 10 seconds: "Still working — large dataset." / "ما زلنا نعمل — البيانات كبيرة."
- After 30 seconds: "This is taking longer than usual. You can leave the page and we'll notify you when done." / "هذا يأخذ وقتًا أطول من المعتاد. تقدر تترك الصفحة وسننبهك عند الاكتمال."

## 8. Tooltips

Tooltips clarify a control or a data point without forcing the user to a help article. Tooltip rules:

- One sentence, under 80 characters in English (40 in Arabic).
- Specific, not generic ("Average across the last 30 invoices" not "More information").
- Appears on hover (desktop) and on long-press (mobile).
- Never the only way to convey critical information — accessibility requires the data to be discoverable without the tooltip.

Common patterns:

- KPI tile tooltip: "30-day average. Updated every hour." / "متوسط 30 يومًا. يُحدّث كل ساعة."
- Status badge tooltip: "Waiting for parts from {{supplier}}." / "بانتظار قطع من {{supplier}}."
- Form field hint: "Used for ZATCA invoice." / "يُستخدم لفاتورة ZATCA."

## 9. Onboarding Tooltip Flows

First-time users encounter onboarding tooltips that highlight key features. Onboarding flows are limited to one per session, with at most five tooltips per flow, with an explicit "Skip tour" affordance.

Example flow — First-time workshop owner on the dashboard:

1. "Welcome — this is your workshop dashboard." / "أهلًا — هذه لوحة تحكم ورشتك."
2. "Today's revenue, jobs, and pending invoices at a glance." / "إيرادات اليوم، الشغل، والفواتير المعلقة في نظرة سريعة."
3. "Click any KPI for the detail view." / "اضغط على أي مؤشر للتفاصيل."
4. "Your sidebar groups the 18 main areas of the platform." / "الشريط الجانبي يجمع الـ18 منطقة رئيسية في المنصة."
5. "Press Ctrl+K anywhere to search and jump fast." / "اضغط Ctrl+K للبحث والانتقال السريع."

Onboarding completion is tracked; users who skip can re-trigger from the Help menu.

## 10. Bilingual Treatment and i18n Key Conventions

The i18n architecture treats Arabic and English as peers. Key rules:

- Every key has both `en` and `ar` values. Missing-key linting fails the build.
- Keys are language-agnostic in name (`emptyState.customers.list.headline` not `emptyState.customers.list.headline_en`).
- Pluralisation uses ICU MessageFormat with both language's plural categories declared.
- RTL-aware components use logical CSS properties (`margin-inline-start`) rather than physical (`margin-left`), so layout adapts automatically.
- Numbers in copy use the locale-aware formatter but with override to Western numerals by default.
- Date format follows the user's preference: Gregorian by default; Hijri available as a per-user setting.

## 11. QA Checklist

Pre-release every quarter, the QA team runs the following checks on the i18n resource files:

- [ ] No missing keys in either language.
- [ ] All variables interpolated correctly.
- [ ] No banned vocabulary (per voice guide section 6).
- [ ] No corporate-cliché openers.
- [ ] All error messages follow the rule-entered-fix pattern.
- [ ] All empty states have icon + headline + body + CTA.
- [ ] All success toasts have a single sentence.
- [ ] No raw HTTP codes visible to users.
- [ ] All RTL layouts render correctly.
- [ ] Pluralisation correct in both languages.
- [ ] Tooltips under character limits.

LLM-assisted screening pre-flight catches obvious drift; human reviewers catch the nuanced cases.

## 12. Use Cases

**Use case 1: A new workshop signs up and hits an empty customer list.** They see the empty-state pattern with a 30-second framing and a primary CTA. They add their first customer within 90 seconds.

**Use case 2: A service advisor types a 16-character VIN.** The inline validation message tells them the rule (17 characters) and what they entered (16). They check the chassis plate and find the missing character.

**Use case 3: A ZATCA submission fails because the certificate expired.** The user sees a clear "Your ZATCA certificate has expired — renew in Settings → Compliance" with a deep link, not a raw 401 error code.

**Use case 4: A junior technician tries to delete an invoice.** They get a respectful permission error with the path to escalate, not a blank wall.

**Use case 5: A QA engineer runs the i18n linter pre-release.** Three new keys missing Arabic translation are flagged; the brand copywriter adds them before merge.

## 13. Related Topics

- `01_brand_voice_and_tone_guide.md` — Voice rules for in-app copy.
- `_ORGANIZED/product_features/ui_design_system_and_components.md` — The in-product UI design system.
- `03_email_template_library.md` — Transactional email that pairs with in-app notifications.

## 14. Sources

- `_ORGANIZED/product_features/ui_design_system_and_components.md`
- `_ORGANIZED/ui_screens/screen_docs/notifications.md`
- Industry references: Apple Human Interface Guidelines, Material Design content guidelines, Carbon (IBM) writing guidelines, GitHub Primer micro-copy.
- ICU MessageFormat specification.
- Unicode CLDR plural-rules data.

## 15. Audiences

- Brand copywriter (primary owner).
- Product managers (consumers when speccing features).
- Frontend engineers (consumers when implementing).
- QA engineers (validators).
- Customer Support (informed by error copy).
- Localisation reviewers.
