# UAT-02 — Existing customer service

**خدمة عميل حالي**

| Field / الحقل | Value / القيمة |
|---|---|
| Script ID | UAT-02 |
| Golden path | Existing customer service (Golden Path 2) |
| Spec reference | `app/e2e/existing-customer-service.spec.ts`; live lane: `app/e2e/live/deep-page.spec.ts` (records past page 1 open by id) |
| Roles and logins | `advisor@uat.salisauto.test` (role `advisor`; demo-database equivalent `advisor@salisauto.sa`) |
| Password | The shared UAT password from the UAT coordinator. |
| Data used (seed 1) | Returning customer **Turki Al-Wahmi** (+966 50 000 0244), vehicle **UAT 2388** Nissan Patrol 2016, job card **B7E2D834** at Repair. Completed job card **EC5F6EA1** (Faisal Al-Tajribi). With another `--seed`, take the names and codes from the generator's output. |
| Time needed | About 15 minutes |

## Preconditions / الشروط المسبقة

- EN: The UAT tenant was generated and UAT-04 has not yet moved job card B7E2D834 (if it has, the stage in step 6 reads Quality Check or later — note it and continue).
- AR: أُنشئت بيئة الاختبار ولم ينقل السيناريو UAT-04 بطاقة العمل B7E2D834 بعد (وإن كان قد نقلها فستظهر المرحلة في الخطوة 6 «فحص الجودة» أو ما بعدها، فدوّن ذلك وتابع).

## Steps / الخطوات

| # | Step (EN) | الخطوة (AR) | Expected result (EN) | النتيجة المتوقعة (AR) | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| 1 | Sign in as `advisor@uat.salisauto.test` with the shared password. | سجّل الدخول بحساب `advisor@uat.salisauto.test` وكلمة المرور المشتركة. | The dashboard opens. | تُفتح لوحة التحكم. | | |
| 2 | Open **Customers** and type `Turki` in the **Search** box. | افتح «العملاء» واكتب `Turki` في مربع «بحث». | The table narrows to **Turki Al-Wahmi** with phone +966 50 000 0244. | يقتصر الجدول على العميل **Turki Al-Wahmi** برقم الهاتف ‎+966 50 000 0244. | | |
| 3 | Select the customer's row. | اختر صف العميل. | The customer record opens with the name as the heading, the vehicle **Nissan Patrol 2016**, and the **Total Spent** figure. On a desktop screen the **Service History** table lists job card **B7E2D834**. | يُفتح سجل العميل وعنوانه اسم العميل، وتظهر المركبة **Nissan Patrol 2016** وقيمة «إجمالي الإنفاق». وعلى شاشة الحاسوب يعرض جدول «سجل الخدمة» بطاقة العمل **B7E2D834**. | | |
| 4 | Reload the page. | أعد تحميل الصفحة. | The same customer reloads by its id; the page never says the customer was not found. | يُعاد تحميل العميل نفسه بمعرّفه، ولا تظهر رسالة تفيد بعدم العثور على العميل. | | |
| 5 | Open **Vehicles**, search `UAT 2388` and open the vehicle. | افتح «المركبات»، وابحث عن `UAT 2388`، وافتح المركبة. | The vehicle record shows plate **UAT 2388**, owner Turki Al-Wahmi and a **Latest Job Cards** list containing **B7E2D834**. | يعرض سجل المركبة اللوحة **UAT 2388** والمالك Turki Al-Wahmi وقائمة «أحدث بطاقات العمل» وفيها **B7E2D834**. | | |
| 6 | Open job card **B7E2D834** (from the list, or `/job-card-detail?id=B7E2D834`). | افتح بطاقة العمل **B7E2D834** (من القائمة أو عبر العنوان `/job-card-detail?id=B7E2D834`). | The job card shows the customer, the vehicle and the six-step stage rail ending in **Quality Check** and **Delivery**; the current step is **Repair**. The assigned technician is **UAT Technician**. | تعرض بطاقة العمل العميل والمركبة وشريط المراحل الست الذي ينتهي بـ«فحص الجودة» و«توصيل»، والمرحلة الحالية «الإصلاح»، والفني المعيّن **UAT Technician**. | | |
| 7 | Type the address `/customer-feedback?job=EC5F6EA1`. | اكتب العنوان `/customer-feedback?job=EC5F6EA1`. | **Service Feedback** opens with «How was your experience?» and **Rate the Details**. **Submit Feedback** is disabled and the hint reads «Choose an overall rating to submit.» | تُفتح صفحة «ملاحظات الخدمة» وفيها «كيف كانت تجربتك؟» و«قيّم التفاصيل»، ويكون زر «إرسال الملاحظات» معطّلًا مع التلميح «اختر تقييمًا عامًا للإرسال.» | | |
| 8 | In **Overall rating** choose four stars. Type a short comment in **Additional Comments**. | في «التقييم العام» اختر أربع نجوم، واكتب تعليقًا قصيرًا في «ملاحظات إضافية». | **Submit Feedback** becomes enabled. | يصبح زر «إرسال الملاحظات» مفعّلًا. | | |
| 9 | Select **Submit Feedback**. | اختر «إرسال الملاحظات». | The page confirms **Thank you for your feedback** («Your rating has been recorded…»). | تؤكد الصفحة «شكرًا لملاحظاتك» مع عبارة «تم تسجيل تقييمك…». | | |
| 10 | Open **Customer Feedback** from the sidebar. | افتح «ملاحظات العملاء» من القائمة الجانبية. | The rating you just submitted is listed against Faisal Al-Tajribi's completed service. | يظهر التقييم الذي أرسلته مرتبطًا بالخدمة المكتملة للعميل Faisal Al-Tajribi. | | |
| 11 | Repeat steps 2–6 with the interface in the other language. | كرّر الخطوات من 2 إلى 6 بعد تبديل الواجهة إلى اللغة الأخرى. | The same records appear; Arabic mirrors right-to-left; plates and job codes stay left-to-right and readable. | تظهر السجلات نفسها، وينعكس التخطيط في العربية من اليمين إلى اليسار، وتبقى اللوحات ورموز بطاقات العمل مقروءة من اليسار إلى اليمين. | | |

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
