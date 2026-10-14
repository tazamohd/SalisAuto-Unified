# UAT-16 — User invitation + RBAC

**دعوة المستخدمين والصلاحيات حسب الأدوار**

| Field / الحقل | Value / القيمة |
|---|---|
| Script ID | UAT-16 |
| Golden path | User invitation + RBAC (Golden Path 16) |
| Spec reference | `app/e2e/user-invitation-rbac.spec.ts` |
| Roles and logins | `owner@uat.salisauto.test` (role `owner`; demo-database equivalent `owner@salisauto.sa`), then the new staff account you create. Public pages: not signed in. |
| Password | The shared UAT password from the UAT coordinator for the owner. The new account's one-time password is shown once on screen: pass it to the person verbally or on paper, never in an issue, chat or this document. |
| Data used | A new staff member you create, with an invented name and an address under the UAT domain, e.g. `new.advisor@uat.salisauto.test`. |
| Time needed | About 20 minutes |

## Preconditions / الشروط المسبقة

- EN: Email delivery on staging may be a mock or not configured. Do **not** submit the public **Register** form: it would create a new organization on the staging host.
- AR: قد يكون إرسال البريد الإلكتروني في بيئة الاختبار وهميًا أو غير مُعدّ. **لا** ترسل نموذج «إنشاء حساب» العام، لأنه سيُنشئ مؤسسة جديدة في بيئة الاختبار.

## Steps / الخطوات

| # | Step (EN) | الخطوة (AR) | Expected result (EN) | النتيجة المتوقعة (AR) | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| 1 | Sign in as `owner@uat.salisauto.test` and open **Users & Teams**. | سجّل الدخول بحساب `owner@uat.salisauto.test` وافتح «المستخدمون والفرق». | **Users & Teams** lists the 13 UAT logins with their **Role**. No user from another organization appears. | تعرض صفحة «المستخدمون والفرق» حسابات الاختبار الثلاثة عشر مع «الدور»، ولا يظهر أي مستخدم من مؤسسة أخرى. | | |
| 2 | Select **Add Staff**. Enter **Full Name** `UAT New Advisor`, **Email** `new.advisor@uat.salisauto.test`, **Role** Service Advisor, and for «How should they sign in the first time?» choose «Create now (I will hand them the password)». Confirm with **Add Staff**. | اختر «إضافة موظف». أدخل «الاسم الكامل» `UAT New Advisor`، و«بريد إلكتروني» `new.advisor@uat.salisauto.test`، و«الدور» مستشار الخدمة، ثم اختر في «كيف يسجّل الدخول لأول مرة؟» خيار «Create now (I will hand them the password)» (AR label: see screen). ثم أكّد بزر «إضافة موظف». | A one-time password is shown with «This password is shown once…». The new user appears in the list as Service Advisor. | تظهر كلمة مرور لمرة واحدة مع عبارة «تُعرض كلمة المرور هذه مرة واحدة فقط…»، ويظهر المستخدم الجديد في القائمة بدور مستشار الخدمة. | | Do not copy the password here. |
| 3 | Try to add a second staff member with the same email. | حاول إضافة موظف آخر بالبريد الإلكتروني نفسه. | It is refused: the address already has an account. | يُرفض الطلب لأن العنوان لديه حساب بالفعل. | | |
| 4 | Sign out. Sign in as `new.advisor@uat.salisauto.test` with the one-time password. | سجّل الخروج، ثم سجّل الدخول بحساب `new.advisor@uat.salisauto.test` بكلمة المرور لمرة واحدة. | The dashboard opens with the service advisor's menu (job cards, customers, estimates) and no administration items. | تُفتح لوحة التحكم بقائمة مستشار الخدمة (بطاقات العمل والعملاء وعروض الأسعار) دون عناصر الإدارة. | | |
| 5 | As the new advisor, type the address `/users-teams`. | بحساب المستشار الجديد، اكتب العنوان `/users-teams`. | **Unauthorized** — «You don't have permission to access this page.» with **Go to Dashboard**. | تظهر صفحة «غير مصرح» مع «ليس لديك إذن للوصول إلى هذه الصفحة.» وزر «الذهاب إلى لوحة التحكم». | | |
| 6 | As the new advisor, type `/chart-of-accounts`. | بحساب المستشار الجديد، اكتب `/chart-of-accounts`. | **Unauthorized** again: accounting is not an advisor's module. | تظهر صفحة «غير مصرح» مرة أخرى، فالمحاسبة ليست من وحدات المستشار. | | |
| 7 | Sign out. Sign in as the owner and open **Roles & Permissions**. | سجّل الخروج، ثم سجّل الدخول بحساب المالك وافتح «الأدوار والصلاحيات». | The **Permission Matrix** is shown; the Service Advisor row has no access to accounting or administration, matching what steps 5–6 showed. | تظهر «مصفوفة الصلاحيات»، ولا يملك صف مستشار الخدمة أي وصول إلى المحاسبة أو الإدارة، بما يطابق ما ظهر في الخطوتين 5 و6. | | |
| 8 | In **Users & Teams**, select **Add Staff** again with a new address (e.g. `new.tech@uat.salisauto.test`), role Technician, and choose «Email an invite to set their own password». | في «المستخدمون والفرق» اختر «إضافة موظف» مرة أخرى بعنوان جديد (مثل `new.tech@uat.salisauto.test`)، والدور فني، واختر «Email an invite to set their own password» (AR label: see screen). | Either «An invite email is on its way to…» with the link's expiry, or a clear message that email is not configured on this host. It never claims to have sent an email it did not send. | إما أن تظهر «رسالة دعوة في طريقها إلى…» مع مدة صلاحية الرابط، أو رسالة واضحة بأن البريد غير مُعدّ في هذه البيئة، ولا تدّعي الشاشة إرسال بريد لم يُرسَل. | | Which did you see? |
| 9 | Sign out and open `/invite-acceptance` without a link. | سجّل الخروج وافتح `/invite-acceptance` دون رابط دعوة. | **Invalid invitation** — «That invite link is invalid or has expired. Ask whoever invited you to send a new one.» | تظهر «دعوة غير صالحة» مع «رابط الدعوة هذا غير صالح أو انتهت صلاحيته. اطلب ممن دعاك إرسال رابط جديد.» | | |
| 10 | In Arabic, read the button that declines an invitation on the invitation page (open it from a valid invite link if you have one). | في الواجهة العربية، اقرأ زر رفض الدعوة في صفحة الدعوة (افتحها من رابط دعوة صالح إن توفر). | The Arabic label means "decline" (for example «رفض»). | تعني التسمية العربية «رفض». | | Write the label you see. |
| 11 | Open `/register` and `/role-selection` without submitting anything. | افتح `/register` و`/role-selection` دون إرسال أي شيء. | Both pages open in the chosen language. | تُفتح الصفحتان باللغة المختارة. | | |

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
