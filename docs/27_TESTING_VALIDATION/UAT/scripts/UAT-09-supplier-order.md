# UAT-09 — Supplier order

**طلب المورد**

| Field / الحقل | Value / القيمة |
|---|---|
| Script ID | UAT-09 |
| Golden path | Supplier order (Golden Path 9) |
| Spec reference | `app/e2e/supplier-order.spec.ts` |
| Roles and logins | Supplier: `supplier@uat.salisauto.test` (role `supplier`; demo-database equivalent `supplier@aljazira.sa`), linked to the synthetic supplier **UAT Parts Trading (synthetic)**. Procurement: `procurement@uat.salisauto.test` (role `procurement`; demo equivalent `procurement@salisauto.sa`). Approver: `manager@uat.salisauto.test` (role `manager`; demo equivalent `manager@salisauto.sa`). Office: `owner@uat.salisauto.test` (role `owner`; demo equivalent `owner@salisauto.sa`). |
| Password | The shared UAT password from the UAT coordinator. |
| Data used (seed 1) | **PO-0001** to UAT Parts Trading (synthetic): Oil Filter (UAT) 30 × SAR 29.00 + Air Filter (UAT) 10 × SAR 39.00 = SAR 1,260.00 + VAT SAR 189.00 = **SAR 1,449.00**. Requisition **REQ-0001** (submitted by the procurement login): Brake Pads Front (UAT) × 20, estimated SAR 2,800.00. If UAT-06 has run, a second order exists for **UAT Spares Co. (synthetic)** — a different supplier. |
| Time needed | About 15 minutes |

## Preconditions / الشروط المسبقة

- EN: Steps 1–3 read the order whatever its receiving state: before UAT-07 it is active; after UAT-07 it is a delivery.
- AR: تقرأ الخطوات من 1 إلى 3 الأمر أيًّا كانت حالة استلامه: يكون نشطًا قبل تنفيذ UAT-07، ويصبح تسليمًا بعده.

## Steps / الخطوات

| # | Step (EN) | الخطوة (AR) | Expected result (EN) | النتيجة المتوقعة (AR) | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| 1 | Sign in as `supplier@uat.salisauto.test`. | سجّل الدخول بحساب `supplier@uat.salisauto.test`. | The **Supplier Portal** opens and identifies the signed-in supplier. **Active Orders** and **Performance Metrics** are shown. | تُفتح «بوابة الموردين» وتُعرّف بالمورد الذي سجّل الدخول، ويظهر قسما «أوامر نشطة» و«مؤشرات الأداء». | | Name shown: |
| 2 | Find PO-0001 on the portal. | ابحث عن PO-0001 في البوابة. | PO-0001 is under **Active Orders** (not yet received) or **Recent Deliveries** (after UAT-07). | يظهر PO-0001 ضمن «أوامر نشطة» (إن لم يُستلَم بعد) أو ضمن «التسليمات الأخيرة» (بعد تنفيذ UAT-07). | | |
| 3 | Open the orders page (`/supplier-portal/orders`). | افتح صفحة الأوامر (`/supplier-portal/orders`). | **Orders** lists PO-0001 with **Total (SAR)** 1,449.00. An order raised to **UAT Spares Co. (synthetic)** is **not** listed: a supplier sees only its own orders. | تعرض صفحة «الأوامر» الأمر PO-0001 بقيمة «الإجمالي (ر.س)» 1,449.00. ولا يظهر أي أمر صادر إلى **UAT Spares Co. (synthetic)**، فالمورد لا يرى إلا أوامره. | | |
| 4 | Sign out. Sign in as `procurement@uat.salisauto.test` and open `/procurement-portal/requisitions`. | سجّل الخروج، ثم سجّل الدخول بحساب `procurement@uat.salisauto.test` وافتح `/procurement-portal/requisitions`. | **Requisitions** lists **REQ-0001** as submitted, department Workshop, with **Estimated** SAR 2,800.00. | تعرض صفحة «طلبات الشراء» الطلب **REQ-0001** بحالة مُرسَل، والقسم Workshop، والقيمة «تقديري» 2,800.00 ر.س. | | |
| 5 | Open REQ-0001 and select **Approve**. | افتح REQ-0001 واختر «موافقة». | The approval is refused: the person who submitted a requisition may not approve it. REQ-0001 stays submitted. | يُرفض الاعتماد، إذ لا يجوز لمن أرسل طلب الشراء أن يعتمده، ويبقى REQ-0001 بحالة مُرسَل. | | Copy the message into Notes. |
| 6 | Sign out. Sign in as `manager@uat.salisauto.test`, open `/procurement-portal/requisitions`, open REQ-0001 and select **Approve**. | سجّل الخروج، ثم سجّل الدخول بحساب `manager@uat.salisauto.test`، وافتح `/procurement-portal/requisitions`، وافتح REQ-0001 واختر «موافقة». | **Requisition approved** appears and REQ-0001's status becomes approved. | تظهر رسالة «تم اعتماد طلب الشراء»، وتتغيّر حالة REQ-0001 إلى معتمد. | | |
| 7 | Sign out. Sign in as `owner@uat.salisauto.test` and open `/purchase-order`. | سجّل الخروج، ثم سجّل الدخول بحساب `owner@uat.salisauto.test` وافتح `/purchase-order`. | **Create Purchase Order** opens with «The order number is assigned by the server when the order is saved.», and **Approval & Receiving** lists PO-0001 for UAT Parts Trading (synthetic) with the same total. | تُفتح صفحة «إنشاء أمر شراء» مع «يُخصِّص الخادم رقم الأمر عند حفظه.»، ويعرض قسم «الاعتماد والاستلام» الأمر PO-0001 للمورد UAT Parts Trading (synthetic) بالإجمالي نفسه. | | |
| 8 | Switch the interface language and repeat step 3 as the supplier. | بدّل لغة الواجهة وكرّر الخطوة 3 بحساب المورد. | All labels are translated and the order list mirrors right-to-left in Arabic. | تُترجَم جميع التسميات، وتنعكس قائمة الأوامر من اليمين إلى اليسار في العربية. | | |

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
