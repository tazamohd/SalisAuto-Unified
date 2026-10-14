# UAT exit report — template

**تقرير الخروج من اختبار القبول — نموذج**

**Status:** TEMPLATE — blank until a real UAT run fills it. **Execution and sign-off: [H].**

> Copy this file to `docs/27_TESTING_VALIDATION/UAT/UAT_EXIT_REPORT_<YYYY-MM-DD>.md` for the run, fill it in, and have it signed. Do not fill it in from the automated suite, and do not mark a script passed that a person did not run. The signatures in § 8 are the only thing that makes UAT complete. An agent never signs, or writes in a name, on anyone's behalf.
>
> انسخ هذا الملف باسم `UAT_EXIT_REPORT_<YYYY-MM-DD>.md` لكل تنفيذ، واملأه، ثم احصل على التوقيعات. لا تملأه من نتائج الاختبارات الآلية، ولا تعلّم سيناريو بأنه ناجح ما لم ينفذه شخص فعلًا. التوقيعات في القسم 8 وحدها هي ما يجعل اختبار القبول مكتملًا.

## 1. Scope / النطاق

| Item / البند | Value / القيمة |
|---|---|
| Release candidate / الإصدار المرشح | |
| Scripts in scope / السيناريوهات المشمولة | UAT-01 … UAT-23 ([index](README.md#script-index)) |
| Out of scope / خارج النطاق | |
| Pilot workshop / الورشة التجريبية | |
| UAT period / فترة الاختبار | from / من ____ to / إلى ____ |

## 2. Environment / البيئة

| Item / البند | Value / القيمة |
|---|---|
| Environment URL / عنوان البيئة | |
| Commit SHA tested / رمز الإصدار المختبَر | |
| UAT tenant slug and seed / معرّف البيئة وبذرة التوليد | slug: ____ seed: ____ |
| Generator run on / تاريخ التوليد | |
| Messaging / email / payments providers on staging / مزوّدو الرسائل والبريد والدفع | mock / unconfigured / other: ____ |
| Devices and browsers used / الأجهزة والمتصفحات | |
| Golden-path suite result for this commit / نتيجة الاختبارات الآلية لهذا الإصدار | ____ / 23 PASSING (from `project-control/GOLDEN_PATHS.json`) |

## 3. Participants / المشاركون

| Name / الاسم | Organization / الجهة | UAT role / الدور في الاختبار | Scripts run / السيناريوهات المنفذة |
|---|---|---|---|
| | | UAT coordinator / منسق الاختبار | |
| | | | |
| | | | |
| | | | |

## 4. Results per script / النتائج لكل سيناريو

Result is **Pass**, **Fail** or **Blocked**, copied from each script's Result block. "Not run" is not an allowed final value: a script not executed blocks exit.

| ID | Golden path / المسار | Tester / المختبِر | Date / التاريخ | Language(s) / اللغة | Result / النتيجة | Findings (issue links / DEF ids) / الملاحظات |
|---|---|---|---|---|---|---|
| UAT-01 | New customer to paid invoice / من عميل جديد إلى فاتورة مدفوعة | | | | | |
| UAT-02 | Existing customer service / خدمة عميل حالي | | | | | |
| UAT-03 | Mobile customer booking / حجز العميل عبر الجوال | | | | | |
| UAT-04 | Technician job completion / إنجاز الفني للمهمة | | | | | |
| UAT-05 | Customer estimate approval / اعتماد العميل لعرض السعر | | | | | |
| UAT-06 | Parts procurement / شراء قطع الغيار | | | | | |
| UAT-07 | Inventory receiving / استلام المخزون | | | | | |
| UAT-08 | Inventory consumption / استهلاك المخزون | | | | | |
| UAT-09 | Supplier order / طلب المورد | | | | | |
| UAT-10 | CRM lead conversion / تحويل العميل المحتمل | | | | | |
| UAT-11 | Insurance claim / مطالبة التأمين | | | | | |
| UAT-12 | Fleet contract / عقد الأسطول | | | | | |
| UAT-13 | Loan workflow / سير عمل التمويل | | | | | |
| UAT-14 | Employee onboarding / تعيين موظف جديد | | | | | |
| UAT-15 | Organization / branch setup / إعداد المؤسسة والفروع | | | | | |
| UAT-16 | User invitation + RBAC / دعوة المستخدمين والصلاحيات | | | | | |
| UAT-17 | Accounting reconciliation / التسوية المحاسبية | | | | | |
| UAT-18 | Report generation / إنشاء التقارير | | | | | |
| UAT-19 | Customer portal / بوابة العميل | | | | | |
| UAT-20 | Technician portal / بوابة الفني | | | | | |
| UAT-21 | Supplier portal / بوابة الموردين | | | | | |
| UAT-22 | Call center / مركز الاتصال | | | | | |
| UAT-23 | Kiosk / كشك الاستقبال الذاتي | | | | | |
| **Total** | | | | | Pass ___ · Fail ___ · Blocked ___ | |

## 5. Defects summary by severity / ملخص العيوب حسب الخطورة

Grades are the defect ledger's ratified P0–P3 scale (`project-control/DEFECTS.json` `policy.scale`; the release gates RB-01 and RB-02 read P0 and P1). Count only findings imported into the ledger (`source: "UAT"`).

| Severity / الخطورة | Definition / التعريف | Raised / المُبلَّغ | Closed / المغلق | Open / المفتوح | DEF ids |
|---|---|---|---|---|---|
| P0 | Critical — personal-data exposure, cross-tenant access, authentication bypass, financial or inventory corruption, data loss, production down. Stop-ship. / حرج | | | | |
| P1 | High — core workflow broken with no workaround, exploitable security weakness, wrong financial or tax figure. Blocks release. / عالٍ | | | | |
| P2 | Medium — degraded with a workaround, or a non-core feature broken. Scheduled. / متوسط | | | | |
| P3 | Low — cosmetic, copy, translation, minor usability. Backlog. / منخفض | | | | |

### Open P2 findings and accepted workarounds / عيوب P2 المفتوحة والحلول البديلة المقبولة

| DEF id | Title / العنوان | Workaround / الحل البديل | Accepted by (name, date) / قبِله (الاسم والتاريخ) **[H]** |
|---|---|---|---|
| | | | |

## 6. Exit criteria / معايير الخروج

| # | Criterion / المعيار | Met? / متحقق؟ | Evidence / الدليل |
|---|---|---|---|
| 1 | All 23 scripts executed, each with a recorded result. / نُفّذت السيناريوهات الثلاثة والعشرون جميعها، ولكل منها نتيجة مسجّلة. | Yes / No | § 4 |
| 2 | No open P0 finding. / لا يوجد عيب P0 مفتوح. | Yes / No | § 5, `DEFECTS.json` |
| 3 | No open P1 finding. / لا يوجد عيب P1 مفتوح. | Yes / No | § 5, `DEFECTS.json` |
| 4 | Every open P2 has an owner-accepted workaround. / لكل عيب P2 مفتوح حل بديل قبِله المالك. | Yes / No | § 5 |
| 5 | Every finding is recorded in `DEFECTS.json` (P3 included). / كل الملاحظات مسجّلة في `DEFECTS.json` بما فيها P3. | Yes / No | importer output |

**Exit decision / قرار الخروج:** Exit / Do not exit / خروج / عدم خروج — ____________

Reason if not exiting / سبب عدم الخروج:

## 7. Observations not graded as defects / ملاحظات غير مصنّفة كعيوب

Usability comments, training needs and process questions raised by the workshop that are not defects (for example, a workflow the workshop expects that the product does not offer yet).

| # | Observation / الملاحظة | Raised by / من أثارها | Follow-up / المتابعة |
|---|---|---|---|
| 1 | | | |

## 8. Sign-off / الاعتماد — [H]

By signing, each party confirms that the scripts in § 4 were executed by the people named in § 3 on the environment in § 2, and that the exit decision in § 6 reflects the results. / بالتوقيع، يؤكد كل طرف أن السيناريوهات في القسم 4 نفّذها الأشخاص المذكورون في القسم 3 على البيئة الموضحة في القسم 2، وأن قرار الخروج في القسم 6 يعكس النتائج.

| Role / الدور | Name / الاسم | Date / التاريخ | Signature / التوقيع |
|---|---|---|---|
| UAT owner (repository owner) / مالك اختبار القبول | | | |
| Pilot workshop owner or manager / مالك الورشة التجريبية أو مديرها | | | |
| UAT coordinator / منسق الاختبار | | | |
