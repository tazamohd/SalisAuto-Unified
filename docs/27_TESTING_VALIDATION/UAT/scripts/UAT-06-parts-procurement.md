# UAT-06 — Parts procurement

**شراء قطع الغيار**

| Field / الحقل | Value / القيمة |
|---|---|
| Script ID | UAT-06 |
| Golden path | Parts procurement (Golden Path 6) |
| Spec reference | `app/e2e/parts-procurement.spec.ts`; live lane for reorder drafting: `app/e2e-live/auto-reorder.spec.ts` |
| Roles and logins | Parts network check: `owner@uat.salisauto.test` (role `owner`; demo-database equivalent `owner@salisauto.sa`). Raiser: `procurement@uat.salisauto.test` (role `procurement`; demo equivalent `procurement@salisauto.sa`). Approver: `manager@uat.salisauto.test` (role `manager`; demo equivalent `manager@salisauto.sa`). |
| Password | The shared UAT password from the UAT coordinator. |
| Data used (seed 1) | Part **Brake Pads Front (UAT)** (SKU UAT-BP-002): 6 on hand, reorder level 12, so it is on the stock alert. Supplier **UAT Spares Co. (synthetic)**. Purchase order **PO-0001** already exists, so the order you raise gets the next number. |
| Time needed | About 20 minutes |

## Preconditions / الشروط المسبقة

- EN: Nobody has yet received stock of UAT-BP-002 (it must still be below its reorder level).
- AR: لم يُستلَم بعد أي مخزون من القطعة UAT-BP-002 (يجب أن تبقى دون حد إعادة الطلب).

## Steps / الخطوات

| # | Step (EN) | الخطوة (AR) | Expected result (EN) | النتيجة المتوقعة (AR) | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| 1 | Sign in as `owner@uat.salisauto.test`. Open **Parts Network** from the sidebar, then open `/parts-network/requests`. | سجّل الدخول بحساب `owner@uat.salisauto.test`، وافتح «شبكة القطع» من القائمة الجانبية، ثم افتح `/parts-network/requests`. | **My Requests** opens. A new tenant has no network requests; the page shows an empty state, not invented rows. | تُفتح صفحة «طلباتي». لا توجد طلبات شبكة في البيئة الجديدة، فتعرض الصفحة حالة فارغة لا صفوفًا مُختلَقة. | | |
| 2 | Open `/parts-network/quotations`. | افتح `/parts-network/quotations`. | **Quotations** shows **No quotations yet**. There is no "sort by **Rating**" control over invented suppliers. | تعرض صفحة «عروض الأسعار» عبارة «لا عروض أسعار بعد»، ولا يوجد خيار للترتيب حسب «التقييم» على موردين مُختلَقين. | | |
| 3 | Open `/parts-network/orders`. | افتح `/parts-network/orders`. | **Orders** opens without an error. | تُفتح صفحة «الأوامر» دون أي خطأ. | | |
| 4 | Sign out. Sign in as `procurement@uat.salisauto.test` and open `/purchase-order`. | سجّل الخروج، ثم سجّل الدخول بحساب `procurement@uat.salisauto.test` وافتح `/purchase-order`. | **Create Purchase Order** opens with the note «The order number is assigned by the server when the order is saved.» The **Stock Alert** list shows **Brake Pads Front (UAT)** with an **Order** button. | تُفتح صفحة «إنشاء أمر شراء» مع ملاحظة «يُخصِّص الخادم رقم الأمر عند حفظه.»، وتعرض قائمة «تنبيه المخزون» القطعة **Brake Pads Front (UAT)** مع زر «طلب». | | |
| 5 | In **Supplier**, choose **UAT Spares Co. (synthetic)**. Select **Order** next to Brake Pads Front (UAT). | في حقل «مورد» اختر **UAT Spares Co. (synthetic)**، ثم اختر «طلب» بجوار Brake Pads Front (UAT). | The part is added under **Order Items**. | تُضاف القطعة ضمن «أصناف الطلب». | | |
| 6 | Edit the line: **Order Qty** `20`, **Unit Cost** `140`. Save the line. | عدّل البند: «كمية الطلب» `20` و«تكلفة الوحدة» `140`، ثم احفظ البند. | The preview reads subtotal SAR 2,800.00, VAT (15%) SAR 420.00, total SAR 3,220.00, with the note that the server computes the final total. | تعرض المعاينة مجموعًا فرعيًا 2,800.00 ر.س، وضريبة قيمة مضافة (15%) 420.00 ر.س، وإجماليًا 3,220.00 ر.س، مع ملاحظة أن الخادم يحسب الإجمالي النهائي. | | |
| 7 | Select **Raise Order**. | اختر «رفع أمر». | The order is saved with a server-issued number **PO-0002** (or the next free number) and appears under **Approval & Receiving** as a draft. | يُحفظ الأمر برقم يُصدره الخادم **PO-0002** (أو الرقم التالي المتاح)، ويظهر ضمن «الاعتماد والاستلام» بحالة مسودة. | | PO number: |
| 8 | On your new order, select **Approve**. | على الأمر الجديد، اختر «موافقة». | The approval is refused in the server's own words: the person who raised an order may not approve it (segregation of duties). The order stays a draft. | يُرفض الاعتماد بعبارة الخادم نفسها: لا يجوز لمن رفع الأمر أن يعتمده (الفصل بين المهام)، ويبقى الأمر مسودة. | | Copy the message into Notes. |
| 9 | Sign out. Sign in as `manager@uat.salisauto.test`, open `/purchase-order` and select **Approve** on the new order. | سجّل الخروج، ثم سجّل الدخول بحساب `manager@uat.salisauto.test`، وافتح `/purchase-order` واختر «موافقة» على الأمر الجديد. | **Purchase order approved** is shown and the order's status changes to approved, with a **Receive** action on each line. | تظهر رسالة «تم اعتماد أمر الشراء»، وتتغير حالة الأمر إلى معتمد، ويظهر إجراء «استلام» على كل بند. | | |
| 10 | Reload the page. | أعد تحميل الصفحة. | The order is still approved, with the same number and total. | يبقى الأمر معتمدًا بالرقم والإجمالي نفسيهما. | | |
| 11 | Switch the interface to the other language and review the page. | بدّل الواجهة إلى اللغة الأخرى وراجع الصفحة. | All labels are translated; amounts and the PO number stay readable. | تُترجَم جميع التسميات، وتبقى المبالغ ورقم الأمر مقروءة. | | |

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
