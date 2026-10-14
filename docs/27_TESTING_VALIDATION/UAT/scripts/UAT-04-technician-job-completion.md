# UAT-04 — Technician job completion

**إنجاز الفني للمهمة**

| Field / الحقل | Value / القيمة |
|---|---|
| Script ID | UAT-04 |
| Golden path | Technician job completion (Golden Path 4) |
| Spec reference | `app/e2e/technician-job-completion.spec.ts`; stage persistence in the live lane: `app/e2e/live/workshop-stage.spec.ts` |
| Roles and logins | `technician@uat.salisauto.test` (role `technician`; demo-database equivalent `tech@salisauto.sa`), then `qc@uat.salisauto.test` (role `qc`; demo equivalent `qc@salisauto.sa`). |
| Password | The shared UAT password from the UAT coordinator. |
| Data used (seed 1) | Job card **B7E2D834** (Turki Al-Wahmi, Nissan Patrol 2016, UAT 2388) at **Repair**, assigned to UAT Technician. |
| Time needed | About 15 minutes |

## Preconditions / الشروط المسبقة

- EN: Job card B7E2D834 is still at Repair. Use a tablet if the workshop's technicians will use one in the bay.
- AR: ما زالت بطاقة العمل B7E2D834 في مرحلة الإصلاح. استخدم جهازًا لوحيًا إن كان فنيو الورشة سيستخدمونه في مسار الخدمة.

## Steps / الخطوات

| # | Step (EN) | الخطوة (AR) | Expected result (EN) | النتيجة المتوقعة (AR) | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| 1 | Sign in as `technician@uat.salisauto.test`. | سجّل الدخول بحساب `technician@uat.salisauto.test`. | The **Technician Portal** opens. | تُفتح «بوابة الفني». | | |
| 2 | Look at the counters at the top of the portal (**Assigned**, **In Progress**, **Completed**, **Today**). | راجع العدّادات أعلى البوابة («مُسندة» و«قيد التنفيذ» و«مكتمل» و«اليوم»). | Each counter shows a number, never a loading ellipsis. **Assigned** counts the jobs assigned to this technician only. | يعرض كل عدّاد رقمًا لا علامة تحميل، ويحسب عدّاد «مُسندة» المهام المسندة إلى هذا الفني فقط. | | |
| 3 | Find **Current Job**. | ابحث عن قسم «المهمة الحالية». | **Current Job** shows job card B7E2D834 with the customer, the vehicle and the stage Repair. Jobs of other technicians do not appear. | يعرض قسم «المهمة الحالية» بطاقة العمل B7E2D834 مع العميل والمركبة والمرحلة «الإصلاح»، ولا تظهر مهام فنيين آخرين. | | |
| 4 | Select **Open Job**. | اختر «فتح المهمة». | **Job Detail** opens with the **Tasks** list and its progress bar. **Parts Used** says billed parts are visible to the office, because a technician cannot read invoices. | تُفتح صفحة «تفاصيل المهمة» مع قائمة «المهام» وشريط التقدّم. ويوضح قسم «القطع المستخدمة» أن القطع المفوترة مرئية للمكتب، لأن الفني لا يملك صلاحية قراءة الفواتير. | | |
| 5 | Select **Mark Repair Complete**. | اختر «Mark Repair Complete» (AR label: see screen). | The job moves to Quality Check. The button is replaced by **Pass Quality Check**, which stays visible but disabled, with a **Segregation of duties** note: «The technician who performed the repair cannot pass its quality check.» | تنتقل المهمة إلى «فحص الجودة»، ويحلّ محل الزر زر «Pass Quality Check» الذي يبقى ظاهرًا لكنه معطّل، مع ملاحظة «الفصل بين المهام»: «الفني الذي أجرى الإصلاح لا يمكنه اجتياز فحص جودته.» | | Record the Arabic label you see for both buttons. |
| 6 | Reload the page. | أعد تحميل الصفحة. | The job is still at Quality Check: the move was saved on the server. | تبقى المهمة في «فحص الجودة»، أي أن الانتقال حُفظ على الخادم. | | |
| 7 | Sign out. Sign in as `qc@uat.salisauto.test` and open `/workshop-qc?id=B7E2D834`. | سجّل الخروج، ثم سجّل الدخول بحساب `qc@uat.salisauto.test` وافتح `/workshop-qc?id=B7E2D834`. | **Quality Check** opens for B7E2D834 with the **QC Checklist**, the **Work Summary** and the **Assigned Technician**. | تُفتح صفحة «فحص الجودة» للبطاقة B7E2D834 وفيها «قائمة فحص الجودة» و«ملخص الأعمال» و«الفني المعيّن». | | |
| 8 | Select **Approve QC** before ticking any checklist item. | اختر «الموافقة على الجودة» قبل تحديد أي بند في قائمة الفحص. | The approval is refused with **Incomplete checklist**; the stage does not change. | يُرفض الاعتماد برسالة «قائمة تحقق غير مكتملة»، ولا تتغير المرحلة. | | |
| 9 | Tick every checklist item, then select **Approve QC**. | حدّد جميع بنود قائمة الفحص، ثم اختر «الموافقة على الجودة». | The job moves to Delivery and the customer-signature step opens for the same job card. | تنتقل المهمة إلى مرحلة التسليم، وتُفتح خطوة توقيع العميل لبطاقة العمل نفسها. | | |
| 10 | Open `/job-card-detail?id=B7E2D834`. | افتح `/job-card-detail?id=B7E2D834`. | The stage rail shows **Delivery** as current; Repair and Quality Check read as done. | يُظهر شريط المراحل «توصيل» مرحلةً حالية، وتظهر مرحلتا «الإصلاح» و«فحص الجودة» منجزتين. | | |
| 11 | Sign back in as the technician and open the portal. | سجّل الدخول مجددًا بحساب الفني وافتح البوابة. | B7E2D834 is no longer the current job; the counters changed accordingly. | لم تعد B7E2D834 هي المهمة الحالية، وتغيّرت العدّادات تبعًا لذلك. | | |

## Result / النتيجة

| Field / الحقل | Value / القيمة |
|---|---|
| Tester / المختبِر | |
| Date / التاريخ | |
| Build / commit / الإصدار | |
| Environment URL / عنوان البيئة | |
| Device / الجهاز | |
| Language(s) run / اللغة | AR / EN |
| Overall / النتيجة العامة | Pass / Fail / Blocked |
| Defects raised (issue links or DEF ids) / العيوب المُبلَّغ عنها | |

Report each failed step through the [UAT feedback form](../FEEDBACK_TRIAGE.md). / أبلغ عن كل خطوة فاشلة عبر [نموذج ملاحظات اختبار القبول](../FEEDBACK_TRIAGE.md).
