# UAT-20 — Technician portal

**بوابة الفني**

| Field / الحقل | Value / القيمة |
|---|---|
| Script ID | UAT-20 |
| Golden path | Technician portal (Golden Path 20) |
| Spec reference | `app/e2e/technician-portal.spec.ts` (including "the hero counters"); live lane: `app/e2e-live/predictive.spec.ts` (smart assignment) |
| Roles and logins | `technician@uat.salisauto.test` (role `technician`; demo-database equivalent `tech@salisauto.sa`), then `owner@uat.salisauto.test` (role `owner`; demo equivalent `owner@salisauto.sa`). |
| Password | The shared UAT password from the UAT coordinator. |
| Data used (seed 1) | Technicians **UAT Technician** (linked to the technician login; jobs B7E2D834, 66FCFEAB, EC5F6EA1), **UAT Technician Two** (two appointments tomorrow, Bay 1 at 09:00 and Bay 2 at 11:00) and **UAT Technician Three**. |
| Device | A tablet if the workshop's technicians use one; otherwise a phone. |
| Time needed | About 15 minutes |

## Preconditions / الشروط المسبقة

- EN: None beyond the generated tenant. If UAT-04 has run, B7E2D834 is past Quality Check and the current job is a different one — note which.
- AR: لا شروط سوى وجود بيئة الاختبار. وإن كان UAT-04 قد نُفّذ فستكون B7E2D834 قد تجاوزت فحص الجودة وتكون المهمة الحالية مختلفة، فدوّن أيّها.

## Steps / الخطوات

| # | Step (EN) | الخطوة (AR) | Expected result (EN) | النتيجة المتوقعة (AR) | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| 1 | Sign in as `technician@uat.salisauto.test`. | سجّل الدخول بحساب `technician@uat.salisauto.test`. | The **Technician Portal** opens with **Current Job**. | تُفتح «بوابة الفني» وفيها «المهمة الحالية». | | |
| 2 | In Arabic, read the greeting in the portal's header. | في الواجهة العربية، اقرأ عبارة الترحيب في رأس البوابة. | The greeting is a welcome (for example «مرحبًا»), not an unrelated phrase such as "what happened". | عبارة الترحيب ترحيبٌ فعلًا (مثل «مرحبًا») لا عبارة لا علاقة لها مثل «ماذا حدث». | | Write what you see. |
| 3 | Read the counters **Assigned**, **In Progress**, **Completed** and **Today**. | اقرأ العدّادات «مُسندة» و«قيد التنفيذ» و«مكتمل» و«اليوم». | Every counter resolves to a whole number (no loading dots) and the numbers agree with the technician's own jobs. | يُظهر كل عدّاد رقمًا صحيحًا (دون نقاط تحميل)، وتتوافق الأرقام مع مهام الفني نفسه. | | Values: |
| 4 | Select **Open Job** on the current job. | اختر «فتح المهمة» على المهمة الحالية. | **Job Detail** opens with the **Tasks** list and progress bar for that job card. | تُفتح «تفاصيل المهمة» مع قائمة «المهام» وشريط التقدّم لبطاقة العمل تلك. | | |
| 5 | Check **Today's Schedule** on the portal. | راجع «جدول اليوم» في البوابة. | It lists only appointments for this technician; with none it says **Nothing scheduled today**. | لا يعرض إلا مواعيد هذا الفني، وإن لم توجد يعرض «لا شيء مجدول اليوم». | | |
| 6 | Type `/job-card-detail?id=4D684E98` (a job not assigned to this technician). | اكتب `/job-card-detail?id=4D684E98` (مهمة غير مسندة إلى هذا الفني). | The technician cannot open it: the page says **Job card not found** or **Unauthorized**. A technician sees only their own assigned jobs. | لا يستطيع الفني فتحها، إذ تعرض الصفحة «بطاقة العمل غير موجودة» أو «غير مصرح»، فالفني لا يرى إلا المهام المسندة إليه. | | |
| 7 | Sign out. Sign in as `owner@uat.salisauto.test` and open **Technician Schedule**. | سجّل الخروج، ثم سجّل الدخول بحساب `owner@uat.salisauto.test` وافتح «جدول الفنيين». | **Technician Schedule** opens; for tomorrow it shows UAT Technician Two with the two booked appointments (09:00 Bay 1, 11:00 Bay 2). | تُفتح «جدول الفنيين»، ويظهر ليوم الغد الفني UAT Technician Two مع الموعدين المحجوزين (09:00 مسار 1، و11:00 مسار 2). | | |
| 8 | Open **Technician Knowledge Base**. | افتح «قاعدة معرفة الفنيين». | The page opens without an error; a new tenant may show an empty state. | تُفتح الصفحة دون خطأ، وقد تظهر حالة فارغة في البيئة الجديدة. | | |
| 9 | Open **Technicians**. | افتح «الفنيون». | **Technicians** lists the three UAT technicians with their specialties. | تعرض صفحة «الفنيون» فنيي الاختبار الثلاثة مع تخصصاتهم. | | |
| 10 | Switch the interface language and repeat step 3 as the technician. | بدّل لغة الواجهة وكرّر الخطوة 3 بحساب الفني. | Counters and labels are translated and mirrored; numbers stay correct. | تُترجَم العدّادات والتسميات وتنعكس، وتبقى الأرقام صحيحة. | | |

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
