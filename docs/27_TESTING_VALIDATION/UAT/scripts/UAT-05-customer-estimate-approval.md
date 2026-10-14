# UAT-05 — Customer estimate approval

**اعتماد العميل لعرض السعر**

| Field / الحقل | Value / القيمة |
|---|---|
| Script ID | UAT-05 |
| Golden path | Customer estimate approval (Golden Path 5) |
| Spec reference | `app/e2e/customer-estimate-approval.spec.ts` |
| Roles and logins | Raiser: `advisor@uat.salisauto.test` (role `advisor`; demo-database equivalent `advisor@salisauto.sa`). Approver: `manager@uat.salisauto.test` (role `manager`; demo equivalent `manager@salisauto.sa`). |
| Password | The shared UAT password from the UAT coordinator. |
| Data used (seed 1) | Draft estimate **EST-0001** on job card **4D684E98** (Khalid Al-Tajribi, Toyota Camry 2019, UAT 2390): Battery 70Ah (UAT) SAR 420.00 + Battery and charging system test SAR 150.00 = subtotal SAR 570.00, VAT SAR 85.50, total **SAR 655.50**. Raised by UAT Service Advisor. |
| Time needed | About 15 minutes |

## Preconditions / الشروط المسبقة

- EN: EST-0001 is still a draft. The one-time-code e-signature needs an SMS provider on the staging host; if none is configured the screen says so, and that is the expected state for this run.
- AR: ما زال عرض السعر EST-0001 مسودة. يتطلب التوقيع الإلكتروني بالرمز لمرة واحدة مزوّد رسائل نصية في بيئة الاختبار، فإن لم يكن مُعدًّا فستوضح الشاشة ذلك، وهذه هي الحالة المتوقعة في هذا التنفيذ.

## Steps / الخطوات

| # | Step (EN) | الخطوة (AR) | Expected result (EN) | النتيجة المتوقعة (AR) | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| 1 | Sign in as `advisor@uat.salisauto.test`. Open **Estimates** and select **EST-0001**. | سجّل الدخول بحساب `advisor@uat.salisauto.test`، وافتح «عروض الأسعار» واختر **EST-0001**. | The estimate opens with its reference **EST-0001**, the customer and vehicle, and both line items. | يُفتح عرض السعر بمرجعه **EST-0001** مع العميل والمركبة والبندين. | | |
| 2 | Check the totals block. | راجع قسم الإجماليات. | **Subtotal** SAR 570.00, **VAT** SAR 85.50, **Grand total** SAR 655.50, with the note «VAT is included and computed server-side at the ZATCA rate.» | «المجموع الفرعي» 570.00 ر.س، و«ضريبة القيمة المضافة» 85.50 ر.س، و«الإجمالي الكلي» 655.50 ر.س، مع ملاحظة «ضريبة القيمة المضافة مُضمَّنة وتُحسب من جانب الخادم بمعدل هيئة الزكاة.» | | |
| 3 | Look for an **Approve** button. | ابحث عن زر «موافقة». | There is no **Approve** button for the advisor: an advisor may raise estimates but not approve them. **Raised by** identifies UAT Service Advisor by name, not by an internal id. | لا يظهر زر «موافقة» لمستشار الخدمة، فهو يستطيع إنشاء عروض الأسعار دون اعتمادها. ويُظهر حقل «رفعه» اسم UAT Service Advisor لا معرّفًا داخليًا. | | |
| 4 | Select **Preview Customer Approval**. | اختر «معاينة اعتماد العميل». | The customer's page opens with **Secure link**, **What we found** (the two lines with their reasons), the **Summary** and **Authorise the work**. | تُفتح صفحة العميل وفيها «رابط آمن» و«ما وجدناه» (البندان مع سبب كل منهما) و«الملخص» و«اعتماد العمل». | | |
| 5 | Look at the e-signature panel under **Authorise the work**. | راجع لوحة التوقيع الإلكتروني ضمن «اعتماد العمل». | Either **Send one-time code** is offered (SMS provider configured), or the panel says **SMS not connected** / **Not connected**. It never pretends a code was sent. | إما أن يظهر زر «أرسل رمزًا لمرة واحدة» (عند إعداد مزوّد الرسائل)، أو تُظهر اللوحة «الرسائل النصية غير متصلة» أو «غير متصل». ولا تدّعي الشاشة أبدًا أن رمزًا قد أُرسل. | | Which state did you see? |
| 6 | Go back to EST-0001 and switch the interface to Arabic. Read the label of the button that declines a line. | ارجع إلى EST-0001 وبدّل الواجهة إلى العربية، واقرأ تسمية الزر الذي يرفض بندًا. | The Arabic label means "decline / reject" (for example «رفض»). | تعني التسمية العربية «رفض البند» (مثل «رفض»). | | Write the label you see. |
| 7 | Sign out. Sign in as `manager@uat.salisauto.test` and open **EST-0001**. | سجّل الخروج، ثم سجّل الدخول بحساب `manager@uat.salisauto.test` وافتح **EST-0001**. | The **Approve** button is offered: the branch manager's ceiling (SAR 50,000) covers SAR 655.50 and the manager did not raise it. | يظهر زر «موافقة»، فحدّ اعتماد مدير الفرع (50,000 ر.س) يغطي 655.50 ر.س، والمدير ليس من رفع العرض. | | |
| 8 | Select **Approve**. | اختر «موافقة». | A message confirms **Estimate approved**. The status changes to approved and **Approved by** names UAT Branch Manager (a name, not an internal id). | تظهر رسالة «تم اعتماد عرض السعر»، وتتغيّر الحالة إلى معتمد، ويُظهر حقل «اعتمده» اسم UAT Branch Manager لا معرّفًا داخليًا. | | |
| 9 | Reload the page. | أعد تحميل الصفحة. | EST-0001 is still approved and no approve or decline action is offered any more. | يبقى EST-0001 معتمدًا، ولا يظهر أي إجراء للموافقة أو الرفض بعد ذلك. | | |
| 10 | Open `/workshop-estimate?id=4D684E98`. | افتح `/workshop-estimate?id=4D684E98`. | **Cost Estimate** shows the same two lines under **Parts** and **Labor** and the same **Grand Total** SAR 655.50. | تعرض صفحة «عرض السعر التفصيلي» البندين نفسيهما ضمن «قطع غيار» و«العمالة» والإجمالي الكلي نفسه 655.50 ر.س. | | |
| 11 | Select **Approve Estimate**. | اختر «الموافقة على العرض». | The job card moves to **Repair** and the quality-check screen opens for 4D684E98. | تنتقل بطاقة العمل إلى «الإصلاح» وتُفتح شاشة فحص الجودة للبطاقة 4D684E98. | | |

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
