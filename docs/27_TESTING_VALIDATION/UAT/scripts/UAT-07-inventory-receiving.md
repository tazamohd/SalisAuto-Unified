# UAT-07 — Inventory receiving

**استلام المخزون**

| Field / الحقل | Value / القيمة |
|---|---|
| Script ID | UAT-07 |
| Golden path | Inventory receiving (Golden Path 7) |
| Spec reference | `app/e2e/inventory-receiving.spec.ts` (including "Inventory receiving — the part ledger") |
| Roles and logins | Receiving against an order: `procurement@uat.salisauto.test` (role `procurement`; demo-database equivalent `procurement@salisauto.sa`). Receiving without an order: `parts@uat.salisauto.test` (role `parts`, storekeeper; demo equivalent `parts@salisauto.sa`). |
| Password | The shared UAT password from the UAT coordinator. |
| Data used (seed 1) | Purchase order **PO-0001** from UAT Parts Trading (synthetic), approved, nothing received: Oil Filter (UAT) × 30 and Air Filter (UAT) × 10. Before receiving: Oil Filter (UAT) 40 on hand, Air Filter (UAT) 25, Spark Plug Set (UAT) 15. |
| Time needed | About 20 minutes |

## Preconditions / الشروط المسبقة

- EN: PO-0001 has not been received yet. Write the on-hand figures you see in step 2 in Notes, in case another tester has moved stock.
- AR: لم يُستلَم أمر الشراء PO-0001 بعد. دوّن أرقام الكميات المتوفرة التي تراها في الخطوة 2 في الملاحظات، تحسبًا لتحريك مختبِر آخر للمخزون.

## Steps / الخطوات

| # | Step (EN) | الخطوة (AR) | Expected result (EN) | النتيجة المتوقعة (AR) | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| 1 | Sign in as `procurement@uat.salisauto.test` and open **Inventory**. | سجّل الدخول بحساب `procurement@uat.salisauto.test` وافتح «المخزون». | **Inventory & Parts** opens with the table **Current stock levels by part** listing the eight UAT parts. | تُفتح صفحة «المخزون وقطع الغيار» وفيها جدول «مستويات المخزون الحالية حسب القطعة» بالقطع الثماني الخاصة بالاختبار. | | |
| 2 | Select the row **Oil Filter (UAT)**. | اختر صف **Oil Filter (UAT)**. | The part's ledger opens with **On Hand** 40, **Reserved**, **Available** and **Reorder At** 10. | يُفتح سجل القطعة ويعرض «المتوفر» 40 و«محجوز» و«المتوفر» (المتاح) و«إعادة الطلب عند» 10. | | On hand seen: |
| 3 | Close the ledger and open `/purchase-order`. Find **PO-0001** under **Approval & Receiving**. | أغلق السجل وافتح `/purchase-order`، ثم ابحث عن **PO-0001** ضمن «الاعتماد والاستلام». | PO-0001 is listed as approved with both lines at **0 / 30** and **0 / 10**, each with a **Receive** button. | يظهر PO-0001 معتمدًا، وبنداه بحالة **0 / 30** و**0 / 10**، ولكل منهما زر «استلام». | | |
| 4 | Select **Receive** on the Oil Filter line. In **Receive Against Order** enter **Quantity Received** `30` and confirm with **Receive**. | اختر «استلام» على بند فلتر الزيت، وفي نافذة «استلام مقابل أمر الشراء» أدخل «الكمية المستلمة» `30`، ثم أكّد بزر «استلام». | A confirmation appears and the line reads **30 / 30 — Fully received**. The order is now partly received. | تظهر رسالة تأكيد، ويصبح البند **30 / 30 — مستلَم بالكامل**، ويصبح الأمر مستلَمًا جزئيًا. | | The Arabic confirmation currently reads «تم تسجيل سند القبض» ("receipt voucher recorded"); note whether that wording is right for a goods receipt. |
| 5 | Receive the Air Filter line in full (`10`). | استلم بند فلتر الهواء بالكامل (`10`). | Both lines are **Fully received** and the order's status becomes received. | يصبح البندان «مستلَم بالكامل»، وتتحوّل حالة الأمر إلى مستلَم. | | |
| 6 | Open **Inventory** again and open **Oil Filter (UAT)** and **Air Filter (UAT)**. | افتح «المخزون» مرة أخرى وافتح **Oil Filter (UAT)** و**Air Filter (UAT)**. | **On Hand** rose by exactly the quantities received: Oil Filter 70, Air Filter 35. The ledger lists the receipt movements. | ارتفع «المتوفر» بمقدار الكميات المستلمة تمامًا: فلتر الزيت 70 وفلتر الهواء 35، ويعرض السجل حركات الاستلام. | | |
| 7 | Sign out. Sign in as `parts@uat.salisauto.test`, open **Inventory** and the ledger of **Spark Plug Set (UAT)**. Select **Receive Stock**. | سجّل الخروج، ثم سجّل الدخول بحساب `parts@uat.salisauto.test`، وافتح «المخزون» وسجل **Spark Plug Set (UAT)**، ثم اختر «Receive Stock» (AR label: see screen). | The **Receive Stock** dialog shows **On Hand** 15 and fields for the quantity and the **Purchase Order / Delivery Note** reference. | تعرض نافذة الاستلام «المتوفر» 15 وحقلَي الكمية ومرجع «Purchase Order / Delivery Note» (AR label: see screen). | | Record the Arabic labels you see. |
| 8 | Enter quantity `5` and reference `DN-UAT-001`. Check **After This Movement**, then confirm. | أدخل الكمية `5` والمرجع `DN-UAT-001`، وراجع «بعد هذه الحركة»، ثم أكّد. | **After This Movement** reads 20 before you confirm. **Movement recorded** appears and **On Hand** is 20. | تعرض «بعد هذه الحركة» القيمة 20 قبل التأكيد، ثم تظهر رسالة «تم تسجيل الحركة» ويصبح «المتوفر» 20. | | |
| 9 | Open **Internal Warehouse** (`/internal-warehouse`). | افتح «المستودع الداخلي» (`/internal-warehouse`). | The zones are listed, including **Receiving** (A5), each with a percentage utilisation computed from the parts racked there. | تُعرض المناطق ومنها منطقة الاستلام (A5)، ولكل منها نسبة إشغال محسوبة من القطع المخزّنة فيها. | | |
| 10 | Open **Inventory Reports**. | افتح «تقارير المخزون». | The stock report reflects the new on-hand figures (Oil Filter 70, Air Filter 35, Spark Plug Set 20). | يعكس تقرير المخزون الكميات الجديدة (فلتر الزيت 70، وفلتر الهواء 35، وطقم البواجي 20). | | |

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
