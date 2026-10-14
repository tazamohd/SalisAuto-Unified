# UAT-21 — Supplier portal

**بوابة الموردين**

| Field / الحقل | Value / القيمة |
|---|---|
| Script ID | UAT-21 |
| Golden path | Supplier portal (Golden Path 21) |
| Spec reference | `app/e2e/supplier-portal.spec.ts` |
| Roles and logins | `supplier@uat.salisauto.test` (role `supplier`; demo-database equivalent `supplier@aljazira.sa`), `procurement@uat.salisauto.test` (role `procurement`; demo equivalent `procurement@salisauto.sa`), `owner@uat.salisauto.test` (role `owner`; demo equivalent `owner@salisauto.sa`). |
| Password | The shared UAT password from the UAT coordinator. |
| Data used (seed 1) | Supplier login linked to **UAT Parts Trading (synthetic)**, which holds **PO-0001**. Second supplier **UAT Spares Co. (synthetic)**. |
| Time needed | About 15 minutes |

## Preconditions / الشروط المسبقة

- EN: None beyond the generated tenant. UAT-09 covers the order itself; this script covers the portals around it.
- AR: لا شروط سوى وجود بيئة الاختبار. يغطي UAT-09 الطلب نفسه، ويغطي هذا السيناريو البوابات المحيطة به.

## Steps / الخطوات

| # | Step (EN) | الخطوة (AR) | Expected result (EN) | النتيجة المتوقعة (AR) | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| 1 | Sign in as `supplier@uat.salisauto.test`. | سجّل الدخول بحساب `supplier@uat.salisauto.test`. | The **Supplier Portal** shows the supplier's identity, **Active Orders** and **Performance Metrics** (Avg Delivery Time, On-Time Rate, Fill Rate). | تعرض «بوابة الموردين» هوية المورد و«أوامر نشطة» و«مؤشرات الأداء» (متوسط وقت التسليم، ومعدل التسليم في الوقت، ومعدل التلبية). | | |
| 2 | In Arabic, read the greeting at the top of the portal. | في الواجهة العربية، اقرأ عبارة الترحيب أعلى البوابة. | The greeting is a welcome (for example «مرحبًا»), not an unrelated phrase such as "what happened". | عبارة الترحيب ترحيبٌ فعلًا (مثل «مرحبًا») لا عبارة لا علاقة لها مثل «ماذا حدث». | | Write what you see. |
| 3 | Open `/supplier-portal/orders` and type `PO-0001` in **Search orders**. | افتح `/supplier-portal/orders` واكتب `PO-0001` في مربع «بحث عن أوامر». | Only PO-0001 remains; clearing the search shows this supplier's orders only. | لا يبقى إلا PO-0001، وعند مسح البحث تظهر أوامر هذا المورد فقط. | | |
| 4 | As the supplier, type `/customers`. | بحساب المورد، اكتب `/customers`. | **Unauthorized**: a supplier cannot see the workshop's customers. | تظهر صفحة «غير مصرح»، فالمورد لا يستطيع رؤية عملاء الورشة. | | |
| 5 | Sign out. Sign in as `procurement@uat.salisauto.test` and open **Procurement Portal**. | سجّل الخروج، ثم سجّل الدخول بحساب `procurement@uat.salisauto.test` وافتح «بوابة المشتريات». | **Procurement Portal** opens with the **Approval Queue** and the segregation-of-duties note about raising and approving purchase orders. | تُفتح «بوابة المشتريات» وفيها «قائمة الموافقات» وملاحظة الفصل بين المهام بشأن رفع أوامر الشراء واعتمادها. | | |
| 6 | Open the requisitions list (`/procurement-portal/requisitions`). | افتح قائمة طلبات الشراء (`/procurement-portal/requisitions`). | **Requisitions** lists REQ-0001 with its status, department and estimated total. | تعرض «طلبات الشراء» الطلب REQ-0001 بحالته وقسمه وإجماليه التقديري. | | |
| 7 | Select **New Requisition**, look at the form, then select **Cancel** without saving. | اختر «طلب شراء جديد»، وراجع النموذج، ثم اختر «إلغاء» دون حفظ. | The form offers **Requested by (branch · department)**, the line items with **Est. Unit SAR**, and a preview **Estimated total** with the note that the server sums the total. Cancel closes it and nothing is saved. | يعرض النموذج حقل «مقدَّم من (الفرع · القسم)» وبنود الطلب مع «سعر الوحدة التقديري SAR» و«الإجمالي التقديري» معاينةً مع ملاحظة أن الخادم يجمع الإجمالي. ويؤدي «إلغاء» إلى إغلاقه دون حفظ أي شيء. | | |
| 8 | Sign out. Sign in as `owner@uat.salisauto.test` and open `/purchase-order`. | سجّل الخروج، ثم سجّل الدخول بحساب `owner@uat.salisauto.test` وافتح `/purchase-order`. | **Create Purchase Order** opens with «The order number is assigned by the server when the order is saved.» | تُفتح «إنشاء أمر شراء» مع عبارة «يُخصِّص الخادم رقم الأمر عند حفظه.» | | |
| 9 | Open **Parts Network**, then its **My Requests**, **Quotations** and **Orders** pages (`/parts-network/requests`, `/parts-network/quotations`, `/parts-network/orders`). | افتح «شبكة القطع» ثم صفحات «طلباتي» و«عروض الأسعار» و«الأوامر» (`/parts-network/requests` و`/parts-network/quotations` و`/parts-network/orders`). | Each page opens with its heading; empty collections say so. | تُفتح كل صفحة بعنوانها، وتوضح المجموعات الفارغة أنها فارغة. | | |
| 10 | Switch the interface language and repeat step 1 as the supplier. | بدّل لغة الواجهة وكرّر الخطوة 1 بحساب المورد. | All labels are translated and mirrored. | تُترجَم جميع التسميات وتنعكس. | | |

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
