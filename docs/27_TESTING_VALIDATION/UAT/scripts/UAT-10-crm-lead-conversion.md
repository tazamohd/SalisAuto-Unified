# UAT-10 — CRM lead conversion

**تحويل العميل المحتمل في إدارة علاقات العملاء**

| Field / الحقل | Value / القيمة |
|---|---|
| Script ID | UAT-10 |
| Golden path | CRM lead conversion (Golden Path 10) |
| Spec reference | `app/e2e/crm-lead-conversion.spec.ts` |
| Roles and logins | `owner@uat.salisauto.test` (role `owner`; demo-database equivalent `owner@salisauto.sa`) |
| Password | The shared UAT password from the UAT coordinator. |
| Data used (seed 1) | Three synthetic leads: **Dana Al-Ikhtibari** (UAT Fleet Services, new, SAR 45,000, score 72), **Majed Al-Wahmi** (UAT Logistics, qualified, SAR 90,000, score 85, source Referral), **Hessa Al-Namoothaji** (walk-in, proposal, SAR 3,500). |
| Time needed | About 15 minutes |

## Preconditions / الشروط المسبقة

- EN: No lead has been converted yet in this tenant.
- AR: لم يُحوَّل أي عميل محتمل بعد في هذه البيئة.

## Steps / الخطوات

| # | Step (EN) | الخطوة (AR) | Expected result (EN) | النتيجة المتوقعة (AR) | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| 1 | Sign in as `owner@uat.salisauto.test` and open **Lead Pipeline**. | سجّل الدخول بحساب `owner@uat.salisauto.test` وافتح «خط أنابيب العملاء المحتملين». | **Lead Pipeline** opens with the **Open Pipeline** figure and the three UAT leads in their stages. | تُفتح الصفحة وفيها رقم «مسار المبيعات المفتوح» والعملاء المحتملون الثلاثة في مراحلهم. | | |
| 2 | Compare **Open Pipeline** with the deal values of the open leads shown. | قارن رقم «مسار المبيعات المفتوح» بقيم صفقات العملاء المحتملين المفتوحة المعروضة. | The figure equals the sum of the open leads' values; nothing invented is added. | يساوي الرقمُ مجموع قيم الصفقات المفتوحة دون إضافة أي قيمة مُختلَقة. | | Figure seen: |
| 3 | Open the lead **Majed Al-Wahmi**. | افتح العميل المحتمل **Majed Al-Wahmi**. | **Lead Detail** shows **Contact Information**, **Deal Information** (Deal Value SAR 90,000, Stage qualified, Lead Score 85, Lead Source Referral, Company UAT Logistics) and **Conversion Path**. | تعرض صفحة التفاصيل «معلومات الاتصال» و«معلومات الصفقة» (قيمة الصفقة 90,000 ر.س، والمرحلة qualified، وتقييم العميل 85، ومصدر العميل Referral، والشركة UAT Logistics) و«مسار التحويل». | | |
| 4 | Select **Convert to Opportunity**. | اختر «تحويل إلى فرصة». | The page says **Lead converted** — «This lead became an opportunity and has left the active pipeline.» | تُظهر الصفحة «تم تحويل العميل المحتمل» مع عبارة «أصبح هذا العميل المحتمل فرصة وغادر خط الأنابيب النشط.» | | |
| 5 | Reload the lead page. | أعد تحميل صفحة العميل المحتمل. | It is still converted and no second **Convert to Opportunity** action is offered. | يبقى محوَّلًا، ولا يظهر إجراء «تحويل إلى فرصة» مرة ثانية. | | |
| 6 | Open **Opportunities**. | افتح «الفرص». | A new opportunity for Majed Al-Wahmi / UAT Logistics is listed with the deal value SAR 90,000. | تظهر فرصة جديدة للعميل Majed Al-Wahmi / UAT Logistics بقيمة صفقة 90,000 ر.س. | | |
| 7 | Go back to **Lead Pipeline**. | ارجع إلى «خط أنابيب العملاء المحتملين». | Majed Al-Wahmi is no longer in the active pipeline and **Open Pipeline** dropped by SAR 90,000. | لم يعد Majed Al-Wahmi ضمن المسار النشط، وانخفض «مسار المبيعات المفتوح» بمقدار 90,000 ر.س. | | |
| 8 | Open **Campaigns**, **Customer Segments** and **CRM Tasks** in turn. | افتح «الحملات» ثم «شرائح العملاء» ثم «مهام CRM». | Each page opens with its heading (**Marketing**, **Customer Segments**, **CRM Tasks**) and no error. A new tenant may show empty states. | تُفتح كل صفحة بعنوانها («التسويق» و«شرائح العملاء» و«مهام CRM») دون خطأ، وقد تظهر حالات فارغة في البيئة الجديدة. | | |
| 9 | Switch the interface language and repeat step 3 on the lead **Dana Al-Ikhtibari**. | بدّل لغة الواجهة وكرّر الخطوة 3 على العميل المحتمل **Dana Al-Ikhtibari**. | All section titles are translated; SAR amounts and the score stay readable. | تُترجَم جميع عناوين الأقسام، وتبقى المبالغ والتقييم مقروءة. | | |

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
