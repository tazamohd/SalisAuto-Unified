# UAT-15 — Organization / branch setup

**إعداد المؤسسة والفروع**

| Field / الحقل | Value / القيمة |
|---|---|
| Script ID | UAT-15 |
| Golden path | Organization / branch setup (Golden Path 15) |
| Spec reference | `app/e2e/org-branch-setup.spec.ts`; live lane for settings writes: `app/e2e-live/admin-settings.spec.ts` |
| Roles and logins | Step 1–2: the **platform administrator** account of the staging host, held by the UAT coordinator (role `superadmin`; demo-database equivalent `admin@salisauto.com`). The UAT generator deliberately does not create one. Steps 3–11: `owner@uat.salisauto.test` (role `owner`; demo equivalent `owner@salisauto.sa`). |
| Password | The UAT coordinator's own platform credential for steps 1–2; the shared UAT password for the rest. |
| Data used (seed 1) | Organization **UAT Pilot Workshop (synthetic data)**, slug `uat-pilot`, VAT number 399999999900003, branch **UAT Main Branch** (Riyadh), departments Workshop, Front Office, Finance. |
| Time needed | About 20 minutes |

## Preconditions / الشروط المسبقة

- EN: Steps 1–2 are run by the UAT coordinator only. On a shared staging host the platform view lists other organizations: do not write their names or data anywhere, and do not suspend or change any organization.
- AR: يُنفّذ منسق الاختبار وحده الخطوتين 1 و2. وفي بيئة اختبار مشتركة تعرض واجهة المنصة مؤسسات أخرى، فلا تدوّن أسماءها أو بياناتها في أي مكان، ولا توقف أي مؤسسة أو تعدّلها.

## Steps / الخطوات

| # | Step (EN) | الخطوة (AR) | Expected result (EN) | النتيجة المتوقعة (AR) | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| 1 | (Coordinator) Sign in with the platform administrator account and open **Organizations**. | (المنسق) سجّل الدخول بحساب مشرف المنصة وافتح «المؤسسات». | **Organizations** opens and lists the UAT organization. | تُفتح صفحة «المؤسسات» وتعرض مؤسسة الاختبار. | | |
| 2 | (Coordinator) Open the UAT organization's record. Do not press **Suspend**. | (المنسق) افتح سجل مؤسسة الاختبار، ولا تضغط «إيقاف». | The record shows status **Active**, the **VAT Number** 399999999900003, **Users** 13 and **Branches** 1 (more if UAT-16 or step 5 below has already run). | يعرض السجل الحالة «نشط» و«الرقم الضريبي» 399999999900003 و«المستخدمون» 13 و«الفروع» 1 (أو أكثر إن نُفّذ UAT-16 أو الخطوة 5 أدناه مسبقًا). | | |
| 3 | Sign in as `owner@uat.salisauto.test` and open **Organizations**. | سجّل الدخول بحساب `owner@uat.salisauto.test` وافتح «المؤسسات». | The owner sees only their own organization, or is told platform administration is limited to the platform operator. No other organization's name is visible. | لا يرى المالك إلا مؤسسته، أو تُعرض له رسالة بأن إدارة المنصة مقصورة على مشغّل المنصة، ولا يظهر اسم أي مؤسسة أخرى. | | |
| 4 | Open **Branches**. | افتح «الفروع». | **Branches** lists **UAT Main Branch** (Riyadh) only. | تعرض صفحة «الفروع» **UAT Main Branch** (الرياض) فقط. | | |
| 5 | Select **Add Branch**. Enter **Branch Name** `UAT Second Branch`, **Arabic Name** `الفرع الثاني للاختبار`, **City** `Jeddah`, and a phone in the synthetic range `+966 50 000 09xx`. Save. | اختر «إضافة فرع»، وأدخل «اسم الفرع» `UAT Second Branch`، و«الاسم بالعربية» «الفرع الثاني للاختبار»، و«المدينة» جدة، ورقم هاتف ضمن النطاق الوهمي `+966 50 000 09xx`، ثم احفظ. | The new branch is listed beside UAT Main Branch. | يظهر الفرع الجديد بجانب UAT Main Branch. | | |
| 6 | Edit UAT Second Branch, change the city to `Dammam` and select **Save Changes**. | عدّل UAT Second Branch، وغيّر المدينة إلى الدمام، ثم اختر «حفظ التغييرات». | **Branch updated** appears and the list shows Dammam after a reload. | تظهر رسالة «تم تحديث الفرع»، وتعرض القائمة الدمام بعد إعادة التحميل. | | |
| 7 | Open **Departments**. | افتح «الأقسام». | **Departments** lists Workshop, Front Office and Finance. | تعرض صفحة «الأقسام» Workshop وFront Office وFinance. | | |
| 8 | Open **Settings**. | افتح «الإعدادات». | **Settings** opens with the organization's details and no error. | تُفتح «الإعدادات» ببيانات المؤسسة دون خطأ. | | |
| 9 | Open **Advanced Settings**. | افتح «إعدادات متقدمة». | **Advanced Settings** opens; decisions not yet made by the owner are shown as not configured rather than given an invented default. | تُفتح «إعدادات متقدمة»، وتظهر القرارات التي لم يتخذها المالك بعد بحالة «غير مُعدّ» دون قيمة افتراضية مُختلَقة. | | |
| 10 | Open `/organization-selection` and `/workspace-selection`. | افتح `/organization-selection` و`/workspace-selection`. | **Organization Selection** and **Workspace Selection** open; only the UAT organization and its branches are offered. | تُفتح صفحتا «اختيار المؤسسة» و«اختيار مساحة العمل»، ولا تُعرض إلا مؤسسة الاختبار وفروعها. | | |
| 11 | Switch the interface language and repeat steps 4–5 (use another branch name). | بدّل لغة الواجهة وكرّر الخطوتين 4 و5 (باسم فرع آخر). | Forms, validation messages and the branch list are fully translated and mirrored in Arabic. | تُترجَم النماذج ورسائل التحقق وقائمة الفروع بالكامل وتنعكس في العربية. | | |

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
