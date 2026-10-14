# UAT-18 — Report generation

**إنشاء التقارير**

| Field / الحقل | Value / القيمة |
|---|---|
| Script ID | UAT-18 |
| Golden path | Report generation (Golden Path 18) |
| Spec reference | `app/e2e/report-generation.spec.ts` (including "the custom report builder"); live lane: `app/e2e-live/finance-bi-read.spec.ts` |
| Roles and logins | Report hub: `owner@uat.salisauto.test` (role `owner`; demo-database equivalent `owner@salisauto.sa`). Custom report builder: `accountant@uat.salisauto.test` (role `accountant`; demo equivalent `finance@salisauto.sa`). |
| Password | The shared UAT password from the UAT coordinator. |
| Data used | Whatever the earlier scripts produced (UAT-01's invoice and payment, UAT-07's receipts, the seeded job cards and parts). Run this script after UAT-01. |
| Device | A desktop or laptop with a spreadsheet program (Excel, Numbers or LibreOffice) to open the exported CSV. |
| Time needed | About 20 minutes |

## Preconditions / الشروط المسبقة

- EN: UAT-01 has been executed. The builder in steps 7–11 is the desktop builder; on a phone-width screen it is a simpler view without column chips.
- AR: نُفّذ السيناريو UAT-01. مُنشئ التقارير في الخطوات من 7 إلى 11 هو مُنشئ الحاسوب، أما على شاشة بعرض الجوال فيظهر عرض مبسّط دون أزرار الأعمدة.

## Steps / الخطوات

| # | Step (EN) | الخطوة (AR) | Expected result (EN) | النتيجة المتوقعة (AR) | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| 1 | Sign in as `owner@uat.salisauto.test` and open **Reports**. | سجّل الدخول بحساب `owner@uat.salisauto.test` وافتح «التقارير». | The hub shows **Available reports** (including **Sales Reports** and **Financial Reports**) and the **Saved reports** shelf. | تعرض الصفحة «التقارير المتاحة» (ومنها «تقارير المبيعات» و«التقارير المالية») ورفّ «التقارير المحفوظة». | | |
| 2 | Open **Executive Dashboard** (`/executive-reports`). | افتح «لوحة التحكم التنفيذية» (`/executive-reports`). | Figures are shown in SAR and include the revenue from UAT-01. | تُعرض الأرقام بالريال وتتضمن إيرادات UAT-01. | | |
| 3 | Open **Financial Reports**, **Sales Reports** and **Workshop Reports** in turn. | افتح «التقارير المالية» ثم «تقارير المبيعات» ثم «تقارير الورشة». | Each opens with its heading and figures from this tenant only, with no error state. | تُفتح كل صفحة بعنوانها وبأرقام هذه البيئة فقط دون أي حالة خطأ. | | |
| 4 | Open **Inventory Reports**. | افتح «تقارير المخزون». | The stock report lists the UAT parts with their current on-hand quantities. | يعرض تقرير المخزون قطع الاختبار بكمياتها المتوفرة الحالية. | | |
| 5 | Open **Operational Reports**, **Insurance Reports** and **Loan Reports** in turn. | افتح «التقارير التشغيلية» ثم «تقارير التأمين» ثم «تقارير القروض». | Each opens without an error; empty areas say they are empty rather than showing invented figures. | تُفتح كل صفحة دون خطأ، وتوضح الأقسام الفارغة أنها فارغة بدل عرض أرقام مُختلَقة. | | |
| 6 | Open **BI Dashboard** and **Reports & Analytics** (`/reports-analytics`). | افتح «لوحة ذكاء الأعمال» و«التقارير والتحليلات» (`/reports-analytics`). | Both pages open and render. | تُفتح الصفحتان وتُعرضان بشكل سليم. | | |
| 7 | Sign out. Sign in as `accountant@uat.salisauto.test` and open **Custom Reports** on a desktop screen. | سجّل الخروج، ثم سجّل الدخول بحساب `accountant@uat.salisauto.test` وافتح «تقارير مخصصة» على شاشة حاسوب. | The **Custom report results** table loads with rows; the column chips that are switched on match the table's columns exactly. | يُحمَّل جدول «نتائج التقرير المخصص» بصفوفه، وتطابق أزرار الأعمدة المفعّلة أعمدة الجدول تمامًا. | | |
| 8 | Switch off the second column chip. | ألغِ تفعيل زر العمود الثاني. | That column disappears from the table and no other column changes. | يختفي ذلك العمود من الجدول دون تغيّر أي عمود آخر. | | Column removed: |
| 9 | Copy the first cell of the first row into **Search rows**. | انسخ أول خلية في الصف الأول إلى مربع «البحث في الصفوف». | Only rows containing that text remain. | لا تبقى إلا الصفوف التي تحتوي على ذلك النص. | | Rows shown: |
| 10 | Select **Export CSV** and open the downloaded file in a spreadsheet. | اختر «تصدير CSV» وافتح الملف المُنزَّل في برنامج جداول البيانات. | The file has exactly the columns still switched on (not the one removed in step 8) and exactly the filtered rows from step 9, plus a header row. | يحتوي الملف على الأعمدة المفعّلة فقط (دون العمود الذي أُلغي في الخطوة 8) وعلى الصفوف المُصفّاة في الخطوة 9 فقط، إضافةً إلى صف العناوين. | | |
| 11 | Repeat the export with the interface in Arabic and open the file. | كرّر التصدير والواجهة بالعربية وافتح الملف. | Arabic text in the file displays correctly in the spreadsheet (no garbled characters). | يُعرض النص العربي في الملف بشكل صحيح في برنامج الجداول دون رموز مشوّهة. | | Spreadsheet program: |

## Result / النتيجة

| Field / الحقل | Value / القيمة |
|---|---|
| Tester / المختبِر | |
| Date / التاريخ | |
| Build / commit / الإصدار | |
| Environment URL / عنوان البيئة | |
| Language(s) run / اللغة | AR / EN |
| Overall / النتيجة العامة | Pass / Fail / Blocked |
| Defects raised (issue links or DEF ids) / العيوب المُبلَّغ عنها | |

Report each failed step through the [UAT feedback form](../FEEDBACK_TRIAGE.md). / أبلغ عن كل خطوة فاشلة عبر [نموذج ملاحظات اختبار القبول](../FEEDBACK_TRIAGE.md).
