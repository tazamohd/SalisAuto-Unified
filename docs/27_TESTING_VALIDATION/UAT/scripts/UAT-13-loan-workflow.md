# UAT-13 — Loan workflow

**سير عمل التمويل**

| Field / الحقل | Value / القيمة |
|---|---|
| Script ID | UAT-13 |
| Golden path | Loan workflow (Golden Path 13) |
| Spec reference | `app/e2e/loan-workflow.spec.ts` |
| Roles and logins | Public calculator: not signed in. Customer: `customer@uat.salisauto.test` (role `customer`; demo-database equivalent `ahmed@example.sa`). Office: `owner@uat.salisauto.test` (role `owner`; demo equivalent `owner@salisauto.sa`). |
| Password | The shared UAT password from the UAT coordinator. |
| Data used | No loan contracts exist in the UAT tenant; the loan book starts empty. |
| Time needed | About 10 minutes |

## Preconditions / الشروط المسبقة

- EN: No financing provider is connected on staging. The public calculator is an estimate only; it does not submit a credit application.
- AR: لا يوجد مزوّد تمويل مرتبط في بيئة الاختبار، والحاسبة العامة تقديرية فقط ولا تُرسل طلب تمويل.

## Steps / الخطوات

| # | Step (EN) | الخطوة (AR) | Expected result (EN) | النتيجة المتوقعة (AR) | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| 1 | Without signing in, open `/public-portal/loans`. | دون تسجيل الدخول، افتح `/public-portal/loans`. | The financing page opens with the **Loan Calculator** and **Estimated Monthly Payment** showing **SAR 2,183.00** for the default figures, with the term and rate stated («60 months at 3.5% APR»). | تُفتح صفحة التمويل وفيها «حاسبة القرض» و«الدفعة الشهرية التقديرية» بقيمة **2,183.00 ر.س** للأرقام الافتراضية، مع بيان المدة والمعدل («60 شهرًا بمعدل فائدة سنوي 3.5%»). | | |
| 2 | Read the page heading in Arabic. | اقرأ عنوان الصفحة في الواجهة العربية. | It means "car financing" (for example «تمويل السيارات»), not "automatic financing". | يعني العنوان «تمويل السيارات» لا «التمويل التلقائي». | | Write the heading you see. |
| 3 | Change **Vehicle Price (SAR)** to `60000`. | غيّر «سعر المركبة (ر.س)» إلى `60000`. | The monthly payment recalculates at once to a different SAR amount with two decimals. | يُعاد حساب الدفعة الشهرية فورًا إلى مبلغ مختلف بالريال بخانتين عشريتين. | | Payment shown: |
| 4 | Change **Down Payment** and watch the payment. | غيّر «الدفعة المقدمة» وراقب الدفعة الشهرية. | A larger down payment lowers the monthly payment; clearing a field never shows "NaN" or a negative amount. | تؤدي زيادة الدفعة المقدمة إلى خفض الدفعة الشهرية، ولا يظهر عند مسح حقل أي «NaN» أو مبلغ سالب. | | |
| 5 | Sign in as `customer@uat.salisauto.test` and open `/customer-app/loans`. | سجّل الدخول بحساب `customer@uat.salisauto.test` وافتح `/customer-app/loans`. | The customer app's **Loans** page opens. The customer has no loan, and the page says so rather than inventing one. | تُفتح صفحة «القروض» في تطبيق العميل. وليس لدى العميل أي قرض، فتوضح الصفحة ذلك دون اختلاق قرض. | | |
| 6 | Sign out. Sign in as `owner@uat.salisauto.test` and open **Loan Reports**. | سجّل الخروج، ثم سجّل الدخول بحساب `owner@uat.salisauto.test` وافتح «تقارير القروض». | **Loan Reports** opens with portfolio totals read from the server; for an empty book they are zero, not estimates. | تُفتح «تقارير القروض» بإجماليات المحفظة المقروءة من الخادم، وتكون أصفارًا لمحفظة فارغة لا أرقامًا تقديرية. | | |
| 7 | Switch the interface language on the public calculator and repeat step 3. | بدّل لغة الواجهة في الحاسبة العامة وكرّر الخطوة 3. | The calculator works the same in both languages; amounts read SAR / ر.س consistently. | تعمل الحاسبة بالطريقة نفسها في اللغتين، وتظهر المبالغ بالريال بشكل متسق. | | |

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
