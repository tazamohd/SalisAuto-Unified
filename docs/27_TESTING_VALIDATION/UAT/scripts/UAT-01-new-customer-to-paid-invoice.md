# UAT-01 — New customer to paid invoice

**من عميل جديد إلى فاتورة مدفوعة**

| Field / الحقل | Value / القيمة |
|---|---|
| Script ID | UAT-01 |
| Golden path | New customer to paid invoice (Golden Path 1) |
| Spec reference | `app/e2e/new-customer-to-paid-invoice.spec.ts`; live lane: `app/e2e/live/customer-persistence.spec.ts`, `app/e2e/live/workshop-stage.spec.ts`, `app/e2e/live/invoice-paid.spec.ts` |
| Roles and logins | Front desk part: `advisor@uat.salisauto.test` (role `advisor`; demo-database equivalent `advisor@salisauto.sa`). Billing part: `accountant@uat.salisauto.test` (role `accountant`; demo equivalent `finance@salisauto.sa`). |
| Password | The shared UAT password from the UAT coordinator. It is never written in this pack. |
| Data used | A new customer the tester creates. Use **only** an invented name and the reserved synthetic phone range `+966 50 000 09xx` (for example `+966 50 000 0901`). |
| Time needed | About 30 minutes |

## Preconditions / الشروط المسبقة

- EN: The UAT tenant exists (see [README](../README.md) § Setup) and you were given the address of the UAT environment.
- AR: بيئة اختبار القبول مُنشأة (راجع [README](../README.md) قسم الإعداد) ولديك عنوان بيئة الاختبار.
- EN: Run this script before UAT-17 and UAT-18: they read the invoice, payment and journal entries it creates.
- AR: نفّذ هذا السيناريو قبل UAT-17 وUAT-18، لأنهما يعتمدان على الفاتورة والدفعة والقيود التي ينشئها.

## Steps / الخطوات

| # | Step (EN) | الخطوة (AR) | Expected result (EN) | النتيجة المتوقعة (AR) | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| 1 | Open the UAT address. Enter `advisor@uat.salisauto.test` and the shared password, then select **Sign In**. | افتح عنوان بيئة الاختبار، وأدخل `advisor@uat.salisauto.test` وكلمة المرور المشتركة، ثم اختر «تسجيل الدخول». | The dashboard opens. The sidebar shows only the modules a service advisor may use. | تُفتح لوحة التحكم، ولا تظهر في القائمة الجانبية إلا الوحدات المسموح بها لمستشار الخدمة. | | |
| 2 | Open **Customers** from the sidebar and select **Add Customer**. Enter an invented **Full Name**, a **Phone** in the `+966 50 000 09xx` range and no email. Select **Add Customer** in the dialog. | افتح «العملاء» من القائمة الجانبية واختر «إضافة عميل». أدخل في «الاسم الكامل» اسمًا مُختلَقًا، وفي «الهاتف» رقمًا ضمن النطاق `+966 50 000 09xx`، واترك البريد الإلكتروني فارغًا. ثم اختر «إضافة عميل» في النافذة. | The dialog closes. Typing the name in the **Search** box finds the new customer in the table. | تُغلق النافذة، وعند كتابة الاسم في مربع «بحث» يظهر العميل الجديد في الجدول. | | |
| 3 | Reload the page (F5) and search for the customer again. | أعد تحميل الصفحة (F5) وابحث عن العميل مرة أخرى. | The customer is still there: it was saved on the server, not only on screen. | يظل العميل موجودًا، أي أنه حُفظ على الخادم وليس على الشاشة فقط. | | |
| 4 | Open **Vehicles**, select **Add New Vehicle**. Enter **Plate** `UAT 01xx` (any two digits), **Make & Model** `Toyota Camry 2024`, and choose your new customer as **Owner**. Select **Add Vehicle**. | افتح «المركبات» واختر «إضافة مركبة جديدة». أدخل في «رقم اللوحة» `UAT 01xx` (أي رقمين)، وفي «الصنع والموديل» `Toyota Camry 2024`، واختر العميل الجديد في حقل «المالك». ثم اختر «إضافة مركبة». | The dialog closes and the plate appears in the vehicles table after a reload. | تُغلق النافذة، وتظهر اللوحة في جدول المركبات بعد إعادة التحميل. | | |
| 5 | Open **Job Cards** and select **New Job Card**. Enter the customer's name in **Customer**; choose **Brand** Toyota, type **Series** `Camry`, **Model** `LE`, **Model Year** 2024; enter **Odometer** `48100`; **Service** Maintenance; describe the issue in **Reported Issues**. Submit with **New Job Card**. | افتح «بطاقات العمل» واختر «بطاقة عمل جديدة». أدخل اسم العميل في حقل «العميل»، واختر «العلامة» تويوتا، واكتب «الفئة» `Camry` و«الطراز» `LE`، واختر «سنة الصنع» 2024، وأدخل «عداد المسافة» `48100`، واختر «الخدمة» صيانة، وصِف العطل في «المشاكل المبلغ عنها». ثم أرسل النموذج بزر «بطاقة عمل جديدة». | The job card detail page opens. The address ends in `?id=<8-character code>` and the stage rail shows **Check-In** as the current step. Write the code in Notes. | تُفتح صفحة تفاصيل بطاقة العمل، وينتهي العنوان بـ `?id=` متبوعًا برمز من 8 خانات، ويظهر شريط المراحل على «التسجيل» بوصفها المرحلة الحالية. دوّن الرمز في الملاحظات. | | Job card code: |
| 6 | Type the address `/workshop-check-in?id=<job card code>`. Enter **Odometer Reading** `48213`, choose a **Fuel Level** (for example **Full**), tick **Documents** under **Personal Belongings**, and type a note in **Reported Issues**. | اكتب العنوان `/workshop-check-in?id=` متبوعًا برمز بطاقة العمل. أدخل «قراءة العداد» `48213`، واختر «مستوى الوقود» (مثل «كامل»)، وحدّد «المستندات» ضمن «المتعلقات الشخصية»، واكتب ملاحظة في «المشاكل المبلغ عنها». | The **Vehicle Check-In** page shows the customer and vehicle you created. **Complete Check-In** is enabled. | تعرض صفحة «استلام المركبة» العميل والمركبة اللذين أنشأتهما، ويكون زر «إكمال الاستلام» مفعّلًا. | | The job card page has no link to this screen; note whether that is acceptable for the workshop. |
| 7 | Select **Complete Check-In**. | اختر «إكمال الاستلام». | The **Vehicle Inspection** page opens for the same job card. | تُفتح صفحة «فحص المركبة» لبطاقة العمل نفسها. | | |
| 8 | Choose **OK**, **Monitor** or **Needs repair** for every checklist item, or **N/A** where it does not apply, then select **Build estimate**. | اختر «سليم» أو «مراقبة» أو «يحتاج إصلاح» لكل بند في قائمة الفحص، أو «غ/م» إن لم ينطبق، ثم اختر «إعداد عرض السعر». | The **Cost Estimate** page opens. Because no estimate has been raised for this new job card, it shows **No line items to show** and «No estimate is linked to this job card yet.» | تُفتح صفحة «عرض السعر التفصيلي». ولأنه لم يُنشأ عرض سعر لبطاقة العمل الجديدة، تظهر عبارة «لا بنود لعرضها» مع «No estimate is linked to this job card yet.» | | Record whether the workshop expects to raise an estimate here. |
| 9 | Open `/job-card-detail?id=<job card code>` and reload the page. | افتح `/job-card-detail?id=` متبوعًا برمز بطاقة العمل، ثم أعد تحميل الصفحة. | The stage rail shows the stage the server holds (**Estimate**), and the status badge reads *in progress*. | يُظهر شريط المراحل المرحلة المحفوظة على الخادم («عرض سعر»)، وتظهر الحالة «قيد التنفيذ». | | |
| 10 | Sign out. Sign in as `accountant@uat.salisauto.test`. Open **Payments** and select **New Invoice**. | سجّل الخروج، ثم سجّل الدخول بحساب `accountant@uat.salisauto.test`. افتح «المدفوعات» واختر «فاتورة جديدة». | **Create Invoice** opens with seven starter lines and a provisional total of **SAR 2,116.00**. | تُفتح صفحة «إنشاء فاتورة» وفيها سبعة بنود أولية وإجمالي مؤقت قدره **2,116.00 ر.س**. | | |
| 11 | Select **Remove** on the first line (Brake Pads (Front) — Repair, SAR 310). | اختر «إزالة» في البند الأول (فحمات الفرامل الأمامية، 310 ر.س). | The summary recalculates at once: subtotal SAR 1,530.00, VAT (15%) SAR 229.50, total **SAR 1,759.50**. | يُعاد حساب الملخص فورًا: المجموع الفرعي 1,530.00 ر.س، وضريبة القيمة المضافة (15%) 229.50 ر.س، والإجمالي **1,759.50 ر.س**. | | |
| 12 | In **Bill To**, type and choose the customer you created. Select **Send Invoice**. | في حقل «فاتورة إلى» اكتب اسم العميل الذي أنشأته واختره، ثم اختر «إرسال الفاتورة». | The invoice detail page opens with a server-issued number `INV-<year>-<nnnn>`, status **Unpaid**, and the total the server computed (**SAR 1,759.50**). | تُفتح صفحة تفاصيل الفاتورة برقم يُصدره الخادم بصيغة `INV-<السنة>-<الرقم>`، وحالة «غير مدفوع»، والإجمالي الذي حسبه الخادم (**1,759.50 ر.س**). | | Invoice number: |
| 13 | Select **Record payment**. Enter **Amount** `1759.50`, choose **Method** Cash, and confirm with **Record payment**. Select **Done** («مكتمل») on the confirmation. | اختر «تسجيل دفعة»، وأدخل «المبلغ» `1759.50`، واختر «الطريقة» نقدًا، ثم أكّد بزر «تسجيل دفعة». اختر «مكتمل» في رسالة التأكيد. | The dialog says **Payment recorded**. After it closes, **Unpaid** no longer appears, the **Record payment** button is gone and the balance due is SAR 0.00. | تظهر رسالة «تم تسجيل الدفع». وبعد إغلاق النافذة تختفي عبارة «غير مدفوع» ويختفي زر «تسجيل دفعة»، ويصبح الرصيد المستحق 0.00 ر.س. | | |
| 14 | Reload the page, then sign out, sign in again and reopen the invoice from **Invoices**. | أعد تحميل الصفحة، ثم سجّل الخروج وسجّل الدخول مرة أخرى وافتح الفاتورة من «الفواتير». | The invoice is still paid in a fresh session. The tax-invoice section shows the ZATCA block with a QR code assigned at issue. | تبقى الفاتورة مدفوعة في الجلسة الجديدة، ويُظهر قسم الفاتورة الضريبية بيانات هيئة الزكاة مع رمز QR خُصِّص عند الإصدار. | | |
| 15 | Toggle the language with the language button (it reads **عربي** in English, **English** in Arabic) and look at the invoice in both languages. | بدّل اللغة بزر اللغة (يظهر عليه «عربي» في الواجهة الإنجليزية و«English» في الواجهة العربية)، وراجع الفاتورة باللغتين. | In Arabic the layout mirrors right-to-left, amounts read **ر.س** and no English label is left untranslated. | في العربية ينعكس التخطيط من اليمين إلى اليسار، وتظهر المبالغ بـ«ر.س»، ولا تبقى أي تسمية إنجليزية دون ترجمة. | | List any untranslated label. |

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

A step fails when the actual result differs from the expected result in any way. Report each failure with the [UAT feedback form](../FEEDBACK_TRIAGE.md). / تفشل الخطوة إذا اختلفت النتيجة الفعلية عن المتوقعة بأي شكل، ويُبلَّغ عن كل إخفاق عبر [نموذج ملاحظات اختبار القبول](../FEEDBACK_TRIAGE.md).
