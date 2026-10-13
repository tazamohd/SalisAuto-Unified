# UAT-08 — Inventory consumption

**استهلاك المخزون**

| Field / الحقل | Value / القيمة |
|---|---|
| Script ID | UAT-08 |
| Golden path | Inventory consumption (Golden Path 8) |
| Spec reference | `app/e2e/inventory-consumption.spec.ts` |
| Roles and logins | Storekeeper: `parts@uat.salisauto.test` (role `parts`; demo-database equivalent `parts@salisauto.sa`). Office view: `owner@uat.salisauto.test` (role `owner`; demo equivalent `owner@salisauto.sa`). Bay view: `technician@uat.salisauto.test` (role `technician`; demo equivalent `tech@salisauto.sa`). |
| Password | The shared UAT password from the UAT coordinator. |
| Data used (seed 1) | Part **Engine Oil 5W-30 4L (UAT)** (SKU UAT-EO-005), 30 on hand. Job card **66FCFEAB** (Saud Al-Namoothaji, Ford Explorer 2018) at Quality Check, assigned to UAT Technician. |
| Time needed | About 15 minutes |

## Preconditions / الشروط المسبقة

- EN: Job card 66FCFEAB has not been invoiced. Parts drawn from stock are recorded against the job card; parts *billed* to the job card appear on the QC and technician screens only once an invoice for it carries them.
- AR: لم تُصدَر فاتورة لبطاقة العمل 66FCFEAB. تُسجَّل القطع المصروفة من المخزون على بطاقة العمل، أما القطع *المفوترة* فلا تظهر في شاشتَي فحص الجودة والفني إلا بعد إصدار فاتورة تتضمنها.

## Steps / الخطوات

| # | Step (EN) | الخطوة (AR) | Expected result (EN) | النتيجة المتوقعة (AR) | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| 1 | Sign in as `parts@uat.salisauto.test`, open **Inventory** and select **Engine Oil 5W-30 4L (UAT)**. | سجّل الدخول بحساب `parts@uat.salisauto.test`، وافتح «المخزون» واختر **Engine Oil 5W-30 4L (UAT)**. | The ledger shows **On Hand** 30. | يعرض سجل القطعة «المتوفر» 30. | | On hand seen: |
| 2 | Select **Consume**. | اختر «Consume» (AR label: see screen). | The **Consume Stock** dialog opens with a quantity field and a **Job Card** reference field. | تُفتح نافذة استهلاك المخزون وفيها حقل للكمية وحقل مرجع «بطاقة عمل». | | Record the Arabic dialog title you see. |
| 3 | Enter quantity `2` and job card `66FCFEAB`. Check **After This Movement**. | أدخل الكمية `2` وبطاقة العمل `66FCFEAB`، وراجع «بعد هذه الحركة». | **After This Movement** reads 28. | تعرض «بعد هذه الحركة» القيمة 28. | | |
| 4 | Confirm the movement. | أكّد الحركة. | **Movement recorded** appears; **On Hand** is now 28 and the ledger lists the consumption with the job card reference. | تظهر رسالة «تم تسجيل الحركة»، ويصبح «المتوفر» 28، ويعرض السجل حركة الاستهلاك مع مرجع بطاقة العمل. | | |
| 5 | Try to consume `100` of the same part. | حاول استهلاك `100` من القطعة نفسها. | The movement is refused: only unreserved stock on hand can be consumed. On Hand stays 28. | تُرفض الحركة، إذ لا يمكن استهلاك إلا المخزون المتوفر غير المحجوز، ويبقى «المتوفر» 28. | | Copy the message into Notes. |
| 6 | Sign out. Sign in as `owner@uat.salisauto.test` and open `/workshop-qc?id=66FCFEAB`. | سجّل الخروج، ثم سجّل الدخول بحساب `owner@uat.salisauto.test` وافتح `/workshop-qc?id=66FCFEAB`. | **Quality Check** opens. **Work Summary** reads the job's billed lines; with no invoice yet it says **No billed work yet** rather than listing invented parts. | تُفتح صفحة «فحص الجودة»، ويقرأ «ملخص الأعمال» البنود المفوترة للبطاقة، وفي غياب الفاتورة يعرض «لا عمل مفوتَر بعد» بدل قائمة قطع مُختلَقة. | | |
| 7 | Sign out. Sign in as `technician@uat.salisauto.test` and open `/technician-portal/job-detail?id=66FCFEAB`. | سجّل الخروج، ثم سجّل الدخول بحساب `technician@uat.salisauto.test` وافتح `/technician-portal/job-detail?id=66FCFEAB`. | **Parts Used** is shown and explains that billed parts are visible to the office, because a technician cannot read invoices. | يظهر قسم «القطع المستخدمة» ويوضح أن القطع المفوترة مرئية للمكتب، لأن الفني لا يملك صلاحية قراءة الفواتير. | | |
| 8 | Sign back in as the owner and open **Inventory**. | سجّل الدخول مجددًا بحساب المالك وافتح «المخزون». | The hub totals and the Engine Oil row reflect 28 on hand. | تعكس إجماليات الصفحة وصف زيت المحرك الكمية المتوفرة 28. | | |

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
