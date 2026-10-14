# UAT-23 — Kiosk

**كشك الاستقبال الذاتي**

| Field / الحقل | Value / القيمة |
|---|---|
| Script ID | UAT-23 |
| Golden path | Kiosk (Golden Path 23) |
| Spec reference | `app/e2e/kiosk.spec.ts` |
| Roles and logins | The kiosk device is signed in by the front desk: `frontdesk@uat.salisauto.test` (role `frontdesk`; demo-database equivalent `frontdesk@salisauto.sa`). Walk-up customers never sign in. |
| Password | The shared UAT password from the UAT coordinator (typed by the front desk only). |
| Data used (seed 1) | Synthetic customer **Lama Al-Ikhtibari**, phone **+966 50 000 0255**, vehicle **UAT 2399** Lexus ES 2018, with no open job card. Unknown plate for the walk-in path: **ZZZ 0000**. |
| Device | The tablet or touch screen the workshop would use as a kiosk. |
| Time needed | About 10 minutes |

## Preconditions / الشروط المسبقة

- EN: Mount or hold the device as a customer would use it; check that buttons are easy to tap.
- AR: ثبّت الجهاز أو أمسكه كما سيستخدمه العميل، وتحقق من سهولة الضغط على الأزرار.

## Steps / الخطوات

| # | Step (EN) | الخطوة (AR) | Expected result (EN) | النتيجة المتوقعة (AR) | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| 1 | On the kiosk device, sign in as `frontdesk@uat.salisauto.test` and open **Kiosk Check-In** (`/kiosk-check-in`). | على جهاز الكشك، سجّل الدخول بحساب `frontdesk@uat.salisauto.test` وافتح «كشك الاستقبال» (`/kiosk-check-in`). | The kiosk shows **SALIS AUTO**, **Self Check-In**, the **Check-in progress** indicator on the first step, and **Identify Yourself** with **License Plate** and **Phone Number**. | يعرض الكشك **SALIS AUTO** و«تسجيل وصول ذاتي» ومؤشر «تقدّم تسجيل الوصول» على الخطوة الأولى، و«عرّف عن نفسك» مع حقلَي «لوحة المركبة» و«رقم الهاتف». | | |
| 2 | Without typing anything, look at **Find My Vehicle**. | دون كتابة أي شيء، انظر إلى زر «ابحث عن مركبتي». | **Find My Vehicle** is disabled. | يكون زر «ابحث عن مركبتي» معطّلًا. | | |
| 3 | Type `UAT 2399` in **License Plate** and select **Find My Vehicle**. | اكتب `UAT 2399` في «لوحة المركبة» واختر «ابحث عن مركبتي». | **Select Your Vehicle** opens with **Welcome back** and the Lexus ES (UAT 2399). | تُفتح «اختر مركبتك» مع «مرحبًا بعودتك» والمركبة لكزس ES (UAT 2399). | | |
| 4 | Select the vehicle. | اختر المركبة. | **Select Service** opens with «What brings you in today?» and the workshop's services. | تُفتح «اختر الخدمة» مع «ما الذي جاء بك اليوم؟» وخدمات الورشة. | | |
| 5 | Choose a service and select **Confirm Check-In**. | اختر خدمة ثم اختر «تأكيد تسجيل الوصول». | **Check-In Complete** appears with «Your service advisor will be with you shortly. Please have a seat in the waiting area.» and an **Estimated Wait Time** in minutes. | تظهر «اكتمل تسجيل الوصول» مع «سيكون مستشار الخدمة معك قريبًا. يُرجى الجلوس في منطقة الانتظار.» و«وقت الانتظار المقدر» بالدقائق. | | |
| 6 | Select **New Check-In**. | اختر «تسجيل وصول جديد». | The kiosk returns to **Identify Yourself** with empty fields, ready for the next customer; nothing from the previous customer remains on screen. | يعود الكشك إلى «عرّف عن نفسك» بحقول فارغة جاهزًا للعميل التالي، ولا يبقى على الشاشة شيء من بيانات العميل السابق. | | |
| 7 | Type `+966 50 000 0255` in **Phone Number** and continue. | اكتب `+966 50 000 0255` في «رقم الهاتف» وتابع. | The same customer's vehicle is found by phone. Select **Back** to return without checking in. | يُعثر على مركبة العميل نفسه عبر رقم الهاتف. اختر «رجوع» للعودة دون تسجيل وصول. | | |
| 8 | Type the unknown plate `ZZZ 0000` and select **Find My Vehicle**. | اكتب اللوحة غير المعروفة `ZZZ 0000` واختر «ابحث عن مركبتي». | **No vehicle on file**, with **Continue with this plate**, **Continue as a walk-in** and **Try again**. | تظهر «لا توجد مركبة مسجلة» مع خيارات «المتابعة بهذه اللوحة» و«المتابعة كزائر بدون موعد» و«حاول مرة أخرى». | | |
| 9 | Select **Continue as a walk-in**, choose a service and confirm. | اختر «المتابعة كزائر بدون موعد»، ثم اختر خدمة وأكّد. | **Check-In Complete** is shown for the walk-in. | تظهر «اكتمل تسجيل الوصول» للزائر. | | |
| 10 | On another device, sign in as `frontdesk@uat.salisauto.test` and open **Appointments** for today. | على جهاز آخر، سجّل الدخول بحساب `frontdesk@uat.salisauto.test` وافتح «المواعيد» لليوم. | Both kiosk check-ins appear as today's appointments (Lama Al-Ikhtibari / UAT 2399, and the walk-in ZZZ 0000). | تظهر عمليتا تسجيل الوصول من الكشك ضمن مواعيد اليوم (Lama Al-Ikhtibari / UAT 2399، والزائر ZZZ 0000). | | |
| 11 | On the kiosk, use **Switch language** and repeat steps 1–3. | على الكشك، استخدم «تبديل اللغة» وكرّر الخطوات من 1 إلى 3. | The kiosk is fully translated and mirrored; the plate field still accepts Latin letters and digits. | يُترجَم الكشك بالكامل وينعكس، ويظل حقل اللوحة يقبل الأحرف اللاتينية والأرقام. | | |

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
