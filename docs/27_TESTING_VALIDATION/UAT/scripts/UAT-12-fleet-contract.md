# UAT-12 — Fleet contract

**عقد الأسطول**

| Field / الحقل | Value / القيمة |
|---|---|
| Script ID | UAT-12 |
| Golden path | Fleet contract (Golden Path 12) |
| Spec reference | `app/e2e/fleet-contract.spec.ts` |
| Roles and logins | `owner@uat.salisauto.test` (role `owner`; demo-database equivalent `owner@salisauto.sa`) |
| Password | The shared UAT password from the UAT coordinator. |
| Data used (seed 1) | Fleet **UAT Fleet Services (synthetic)**: 4 vehicles, 3 active, contract active, type standard, value **SAR 20,000.00** (SAR 5,000 per vehicle per year), 1 January to 31 December of the current year, renewal 1 December, contact UAT Fleet Contact. |
| Time needed | About 10 minutes |

## Preconditions / الشروط المسبقة

- EN: None beyond the generated tenant.
- AR: لا شروط سوى وجود بيئة الاختبار المُولَّدة.

## Steps / الخطوات

| # | Step (EN) | الخطوة (AR) | Expected result (EN) | النتيجة المتوقعة (AR) | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| 1 | Sign in as `owner@uat.salisauto.test` and open **Fleet Management**. | سجّل الدخول بحساب `owner@uat.salisauto.test` وافتح «إدارة الأسطول». | **Fleet Management** lists **UAT Fleet Services (synthetic)** with 4 vehicles, 3 active and an active contract. | تعرض صفحة «إدارة الأسطول» الأسطول **UAT Fleet Services (synthetic)** بأربع مركبات، ثلاث منها نشطة، وعقد نشط. | | |
| 2 | Open the fleet's contract (select the fleet, or open `/fleet-contract`). | افتح عقد الأسطول (اختر الأسطول، أو افتح `/fleet-contract`). | **Fleet Contract** shows the type standard, the value SAR 20,000.00, the start and end dates, the renewal date and the contact name, phone and email. | تعرض صفحة «عقد الأسطول» النوع standard والقيمة 20,000.00 ر.س وتاريخَي البداية والنهاية وتاريخ التجديد واسم جهة الاتصال وهاتفها وبريدها. | | |
| 3 | Check that the contract's phone and email are synthetic (+966 50 000 0997, an `example.test` address). | تحقق من أن هاتف جهة الاتصال وبريدها وهميان (‎+966 50 000 0997 وعنوان ينتهي بـ `example.test`). | They are; no real contact details appear. | نعم، ولا تظهر أي بيانات اتصال حقيقية. | | |
| 4 | Open **Fleet Tracking** (`/fleet-tracking`). | افتح «تتبع الأسطول» (`/fleet-tracking`). | The page opens with its heading and no error. Without a tracking provider it shows an honest empty or not-connected state, never invented vehicle positions. | تُفتح الصفحة بعنوانها دون خطأ. وفي غياب مزوّد تتبع تعرض حالة فارغة أو «غير متصل» بصدق، ولا تعرض مواقع مركبات مُختلَقة. | | |
| 5 | Open **Contract Management** (`/contract-management`). | افتح «إدارة العقود» (`/contract-management`). | The page opens with its heading; the UAT fleet contract is listed if the screen lists fleet contracts. | تُفتح الصفحة بعنوانها، ويظهر عقد أسطول الاختبار إن كانت الشاشة تعرض عقود الأساطيل. | | |
| 6 | Open **Loaner Vehicles** (`/loaner-vehicles`). | افتح «السيارات البديلة» (`/loaner-vehicles`). | The page opens; a new tenant has no loaner vehicles and says so. | تُفتح الصفحة، ولا توجد سيارات بديلة في البيئة الجديدة، وتوضح الصفحة ذلك. | | |
| 7 | Switch the interface language and repeat steps 1–2. | بدّل لغة الواجهة وكرّر الخطوتين 1 و2. | All labels are translated; dates and SAR amounts are formatted for the chosen language. | تُترجَم جميع التسميات، وتُنسَّق التواريخ والمبالغ وفق اللغة المختارة. | | |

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
