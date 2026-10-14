# UAT-11 — Insurance claim

**مطالبة التأمين**

| Field / الحقل | Value / القيمة |
|---|---|
| Script ID | UAT-11 |
| Golden path | Insurance claim (Golden Path 11) |
| Spec reference | `app/e2e/insurance-claim.spec.ts` |
| Roles and logins | Filer: `accountant@uat.salisauto.test` (role `accountant`; demo-database equivalent `finance@salisauto.sa`). Decider: `owner@uat.salisauto.test` (role `owner`; demo equivalent `owner@salisauto.sa`). Customer view: `customer@uat.salisauto.test` (role `customer`; demo equivalent `ahmed@example.sa`). Public page: not signed in. |
| Password | The shared UAT password from the UAT coordinator. |
| Data used (seed 1) | Policy **UAT-POL-0001** from **UAT Insurance Co. (synthetic)**, comprehensive, holder Turki Al-Wahmi, Nissan Patrol 2016, coverage SAR 80,000. No claims exist yet. |
| Time needed | About 20 minutes |

## Preconditions / الشروط المسبقة

- EN: No insurer integration is live on staging; the claim lifecycle is recorded inside SALIS AUTO only.
- AR: لا يوجد ربط فعلي مع شركات التأمين في بيئة الاختبار، وتُسجَّل دورة حياة المطالبة داخل ساليس أوتو فقط.

## Steps / الخطوات

| # | Step (EN) | الخطوة (AR) | Expected result (EN) | النتيجة المتوقعة (AR) | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| 1 | Sign in as `accountant@uat.salisauto.test` and open `/insurance-claims`. | سجّل الدخول بحساب `accountant@uat.salisauto.test` وافتح `/insurance-claims`. | **Insurance & Finance** opens on the claims section with **No claims here** — «No claims have been filed yet. File one to start the lifecycle.» | تُفتح صفحة «التأمين والتمويل» على قسم المطالبات مع «لا مطالبات هنا» وعبارة «لم تُقدَّم أي مطالبات بعد. قدّم واحدة لبدء دورة الحياة.» | | |
| 2 | Select **New claim**. | اختر «مطالبة جديدة». | The claim form opens; **Select a policy** offers UAT-POL-0001. | يُفتح نموذج المطالبة، وتعرض قائمة «اختر وثيقة» الوثيقة UAT-POL-0001. | | |
| 3 | Choose UAT-POL-0001, leave **Incident (optional)** empty, enter **Amount claimed (SAR)** `3500`, an **Incident date** in the past week, and a **Description** such as `Rear bumper scratched in a car park.` Submit. | اختر UAT-POL-0001، واترك «الحادث (اختياري)» فارغًا، وأدخل «المبلغ المُطالَب به (SAR)» `3500` و«تاريخ الحادث» خلال الأسبوع الماضي، ووصفًا مثل «خدش في الصدام الخلفي في موقف سيارات.» ثم أرسل النموذج. | **Claim filed** appears and the claim is listed as open with SAR 3,500.00 claimed. | تظهر رسالة «تم تقديم المطالبة»، وتظهر المطالبة مفتوحة بمبلغ مُطالَب به 3,500.00 ر.س. | | Claim number: |
| 4 | Look at the label of the **Description** field in Arabic. | راجع تسمية حقل الوصف في الواجهة العربية. | The Arabic labels describe the incident (for example «ما الذي حدث»), not an unrelated sentence. | تصف التسميات العربية الحادث (مثل «ما الذي حدث») لا جملة لا علاقة لها بالحقل. | | Write the label you see. |
| 5 | Open the claim and try to approve it as the accountant. | افتح المطالبة وحاول اعتمادها بحساب المحاسب. | Approval is refused: the person who filed a claim may not decide it (segregation of duties). | يُرفض الاعتماد، إذ لا يجوز لمن قدّم المطالبة أن يبتّ فيها (الفصل بين المهام). | | |
| 6 | Sign out. Sign in as `owner@uat.salisauto.test`, open the claim, enter **Approved amount (SAR)** `3000` and approve. | سجّل الخروج، ثم سجّل الدخول بحساب `owner@uat.salisauto.test`، وافتح المطالبة، وأدخل «المبلغ المعتمد (SAR)» `3000` ثم اعتمدها. | The claim shows **Approved** with SAR 3,000.00 and «Approved and awaiting settlement. Paying releases the approved amount.» | تظهر المطالبة بحالة «موافق عليه» بمبلغ 3,000.00 ر.س مع عبارة «معتمد وبانتظار التسوية. يؤدي الدفع إلى صرف المبلغ المعتمد.» | | |
| 7 | Try an approved amount above the claimed figure on a second test claim (optional). | جرّب على مطالبة اختبار ثانية مبلغًا معتمدًا يزيد على المبلغ المُطالَب به (اختياري). | The form refuses it: «Enter an amount between 0 and the claimed figure.» | يرفض النموذج ذلك برسالة «أدخل مبلغًا بين 0 والمبلغ المُطالَب به.» | | |
| 8 | Sign back in as the accountant and settle the approved claim. | سجّل الدخول مجددًا بحساب المحاسب وسوِّ المطالبة المعتمدة. | The claim reads «This claim has been paid. The lifecycle is complete.» | تظهر المطالبة مع عبارة «تم دفع هذه المطالبة. اكتملت دورة الحياة.» | | |
| 9 | Open **Insurance Reports**. | افتح «تقارير التأمين». | **Insurance Reports** opens and its figures include the claim you filed and settled. | تُفتح «تقارير التأمين» وتتضمن أرقامها المطالبة التي قدّمتها وسوّيتها. | | |
| 10 | Sign in as `customer@uat.salisauto.test` and open `/customer-app/insurance`. | سجّل الدخول بحساب `customer@uat.salisauto.test` وافتح `/customer-app/insurance`. | The customer app's **Insurance** page opens for the customer. | تُفتح صفحة «التأمين» في تطبيق العميل. | | |
| 11 | Sign out and open `/public-portal/insurance`. | سجّل الخروج وافتح `/public-portal/insurance`. | The public **Vehicle Insurance** page opens without signing in. | تُفتح صفحة «تأمين المركبات» العامة دون تسجيل الدخول. | | |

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
