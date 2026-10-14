# UAT-22 — Call center

**مركز الاتصال**

| Field / الحقل | Value / القيمة |
|---|---|
| Script ID | UAT-22 |
| Golden path | Call center (Golden Path 22) |
| Spec reference | `app/e2e/call-center.spec.ts` (including "agent console without a telephony feed") |
| Roles and logins | `callcenter@uat.salisauto.test` (role `callcenter`; demo-database equivalent `calls@salisauto.sa`) |
| Password | The shared UAT password from the UAT coordinator. |
| Data used (seed 1) | Synthetic customer **Bandar Al-Ikhtibari**, phone **+966 50 000 0247**, vehicle UAT 2391, job card AD5DF566. For an unknown caller use **+966 50 000 0990** (not in the tenant). |
| Time needed | About 15 minutes |

## Preconditions / الشروط المسبقة

- EN: No telephony system is connected, so there is no live call queue and no "answer call" control; agents log calls by hand. That is the expected behaviour for this run.
- AR: لا يوجد نظام هاتفي مرتبط، فلا توجد قائمة مكالمات مباشرة ولا زر للرد على المكالمات، ويسجّل الموظفون المكالمات يدويًا. وهذا هو السلوك المتوقع في هذا التنفيذ.

## Steps / الخطوات

| # | Step (EN) | الخطوة (AR) | Expected result (EN) | النتيجة المتوقعة (AR) | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| 1 | Sign in as `callcenter@uat.salisauto.test` and open **Call Center**. | سجّل الدخول بحساب `callcenter@uat.salisauto.test` وافتح «مركز الاتصال». | **Agent Console** opens with **Log a call**, **Today’s follow-ups** and **Quick Actions**. No invented caller and no "Answer call" button appear. | تُفتح «وحدة الوكيل» وفيها «تسجيل مكالمة» و«متابعات اليوم» و«إجراءات سريعة»، ولا يظهر متصل مُختلَق ولا زر للرد على مكالمة. | | |
| 2 | In **Log a call**, choose **Direction** Inbound and type **Phone** `+966 50 000 0247`. | في «تسجيل مكالمة»، اختر «الاتجاه» واردة واكتب في «الهاتف» `+966 50 000 0247`. | The matching customer **Bandar Al-Ikhtibari** is offered under **Customer** with **Link customer**. | يُقترح العميل المطابق **Bandar Al-Ikhtibari** ضمن «العميل» مع خيار «ربط العميل». | | |
| 3 | Link the customer. Choose the vehicle UAT 2391 and job card AD5DF566, a **Disposition**, a **Started** time a few minutes ago, notes `Customer asked for an update on the oil change.`, and set **Follow-up due** to today. | اربط العميل، واختر المركبة UAT 2391 وبطاقة العمل AD5DF566، و«التصنيف»، ووقت «بدأ» قبل دقائق، واكتب في الملاحظات «استفسر العميل عن موعد إنهاء تغيير الزيت.»، واجعل «موعد المتابعة» اليوم. | All fields keep their values; only this customer's vehicle and job cards are offered. | تحتفظ الحقول بقيمها، ولا تُعرض إلا مركبات هذا العميل وبطاقات عمله. | | |
| 4 | Select **Log call**. | اختر «سجّل المكالمة». | **Call logged** appears. The call is listed under **My logged calls**, and the follow-up appears under **Today’s follow-ups** / **Due today / overdue**. | تظهر رسالة «تم تسجيل المكالمة»، وتظهر المكالمة ضمن «مكالماتي المسجّلة»، وتظهر المتابعة ضمن «متابعات اليوم» / «مستحقة اليوم / متأخرة». | | |
| 5 | Start a second call with **Phone** `+966 50 000 0990`. | ابدأ مكالمة ثانية بالرقم `+966 50 000 0990`. | The console says «No customer has this number. Link one later, or create the customer first.» The call can still be logged without a customer. | تُظهر الوحدة عبارة «لا يوجد عميل بهذا الرقم. اربط عميلًا لاحقًا، أو أنشئ العميل أولًا.»، ويمكن تسجيل المكالمة دون عميل. | | |
| 6 | Try to log a call with the **Phone** empty. | حاول تسجيل مكالمة مع ترك «الهاتف» فارغًا. | It is refused with «Enter the caller’s phone number.» | يُرفض الطلب برسالة «أدخل رقم هاتف المتصل.» | | |
| 7 | On today's follow-up, select **Mark resolved**. | على متابعة اليوم، اختر «وسم كمُنجَزة». | **Follow-up resolved** appears and it leaves the queue. | تظهر رسالة «تم إنهاء المتابعة» وتخرج من القائمة. | | |
| 8 | Open **Call Logs** (`/call-center/logs`). | افتح «سجل المكالمات» (`/call-center/logs`). | Both calls are listed newest first with a `CALL-<year>-<nnnn>` code, **Direction**, **Disposition**, **Duration** and **Agent**. | تظهر المكالمتان بالأحدث أولًا برمز `CALL-<السنة>-<الرقم>` مع «الاتجاه» و«التصنيف» و«المدة» و«الوكيل». | | |
| 9 | Filter by **Inbound** and search for `0247`. | صفِّ حسب «واردة» وابحث عن `0247`. | Only the first call remains. Clearing the filters shows both again. | لا تبقى إلا المكالمة الأولى، وعند مسح عوامل التصفية تظهر المكالمتان مجددًا. | | |
| 10 | Select **Export CSV** and open the file. | اختر «تصدير CSV» وافتح الملف. | The file lists the calls shown, with synthetic phone numbers only. | يتضمن الملف المكالمات المعروضة بأرقام هواتف وهمية فقط. | | |
| 11 | Switch the interface language and repeat step 1. | بدّل لغة الواجهة وكرّر الخطوة 1. | All labels are translated; phone numbers stay left-to-right. | تُترجَم جميع التسميات، وتبقى أرقام الهواتف من اليسار إلى اليمين. | | |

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
