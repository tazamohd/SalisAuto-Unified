# UAT-03 — Mobile customer booking

**حجز العميل عبر الجوال**

| Field / الحقل | Value / القيمة |
|---|---|
| Script ID | UAT-03 |
| Golden path | Mobile customer booking (Golden Path 3) |
| Spec reference | `app/e2e/mobile-customer-booking.spec.ts` (runs at a 390 px phone width) |
| Roles and logins | Customer: `customer@uat.salisauto.test` (role `customer`; demo-database equivalent `ahmed@example.sa`). Check on the workshop side: `frontdesk@uat.salisauto.test` (role `frontdesk`; demo equivalent `frontdesk@salisauto.sa`). |
| Password | The shared UAT password from the UAT coordinator. |
| Data used (seed 1) | The portal login is linked to the synthetic customer **Turki Al-Wahmi**, whose vehicle is **UAT 2388** Nissan Patrol 2016. |
| Device | A real phone (iOS or Android browser, or the SALIS AUTO app if the pilot uses it). Record the model in Notes. |
| Time needed | About 10 minutes |

## Preconditions / الشروط المسبقة

- EN: The phone can reach the UAT address. Notifications to the customer go through whatever messaging provider the staging host has configured; no real customer receives anything, because every phone number in the tenant is synthetic.
- AR: يمكن للجوال الوصول إلى عنوان بيئة الاختبار. تُرسل إشعارات العميل عبر مزوّد الرسائل المُعدّ في بيئة الاختبار، ولن يتلقى أي عميل حقيقي شيئًا لأن جميع أرقام الهواتف في البيئة وهمية.

## Steps / الخطوات

| # | Step (EN) | الخطوة (AR) | Expected result (EN) | النتيجة المتوقعة (AR) | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| 1 | On the phone, open the UAT address and sign in as `customer@uat.salisauto.test`. | على الجوال، افتح عنوان بيئة الاختبار وسجّل الدخول بحساب `customer@uat.salisauto.test`. | The customer portal opens and greets the customer; **My Vehicles** shows UAT 2388. | تُفتح بوابة العميل وتُرحّب به، ويعرض قسم «مركباتي» المركبة UAT 2388. | | Phone model: |
| 2 | Select **Book Appointment**. | اختر «حجز موعد». | **Book Appointment** opens with the **Select Vehicle** and **Select Service** pickers; nothing is selected yet. **Confirm Booking** is disabled. | تُفتح صفحة «حجز موعد» وفيها قائمتا «اختر المركبة» و«اختر الخدمة» دون أي اختيار بعد، ويكون زر «تأكيد الحجز» معطّلًا. | | |
| 3 | Under **Select Vehicle**, tap the Nissan Patrol (UAT 2388). | ضمن «اختر المركبة»، اضغط على نيسان باترول (UAT 2388). | The vehicle shows as **Selected** and the step indicator moves on. | تظهر المركبة بحالة «محدد» وينتقل مؤشر الخطوات إلى الخطوة التالية. | | |
| 4 | Under **Select Service**, tap a service (for example Oil Change). | ضمن «اختر الخدمة»، اضغط على خدمة (مثل تغيير الزيت). | The service is marked selected; the list shows the workshop's own services, not invented ones. | تُحدَّد الخدمة، وتعرض القائمة خدمات الورشة الفعلية لا خدمات مُختلَقة. | | |
| 5 | Under **Date & Time**, tap the second day shown, then tap the first open slot under **Select Time**. | ضمن «التاريخ والوقت»، اضغط على اليوم الثاني المعروض، ثم اضغط على أول موعد متاح ضمن «اختر الوقت». | The day and the time are both marked selected. Slots that are already booked cannot be tapped. | يُحدَّد اليوم والوقت، ولا يمكن الضغط على المواعيد المحجوزة مسبقًا. | | |
| 6 | Tap a different day. | اضغط على يوم آخر. | The time you chose is cleared, because the slots belong to the day. Choose a time again. | يُلغى اختيار الوقت السابق لأن المواعيد مرتبطة باليوم، فاختر وقتًا من جديد. | | |
| 7 | Type `Please check the AC, it is not cooling well.` in **Notes**. | اكتب «يرجى فحص المكيف، فهو لا يبرّد جيدًا.» في حقل «الملاحظات». | The note is kept in the field. **Confirm Booking** is now enabled. | يبقى النص في الحقل، ويصبح زر «تأكيد الحجز» مفعّلًا. | | |
| 8 | Tap **Confirm Booking**. | اضغط «تأكيد الحجز». | **Booking confirmed** appears with «Your appointment is on the workshop calendar.», showing the vehicle, service and status. | تظهر رسالة «تم تأكيد الحجز» مع «موعدك مُثبَت في تقويم الورشة.»، وتعرض المركبة والخدمة والحالة. | | If you see «That slot was just taken — pick another time.», note it and pick another slot. |
| 9 | Go back to the portal home and open the customer app's bookings (**My Bookings**, `/customer-app/appointments`). | ارجع إلى الصفحة الرئيسية للبوابة وافتح حجوزات تطبيق العميل («حجوزاتي»، `/customer-app/appointments`). | The new booking is listed with the date and time you chose. | يظهر الحجز الجديد بالتاريخ والوقت اللذين اخترتهما. | | |
| 10 | On a desktop, sign in as `frontdesk@uat.salisauto.test` and open **Appointments**. Go to the booked day. | على الحاسوب، سجّل الدخول بحساب `frontdesk@uat.salisauto.test` وافتح «المواعيد»، ثم انتقل إلى يوم الحجز. | The booking appears for Turki Al-Wahmi with the service, time and the note. | يظهر الحجز للعميل Turki Al-Wahmi بالخدمة والوقت والملاحظة. | | |
| 11 | On the phone, switch the language (button **English** / **عربي**) and open **Book Appointment** again. | على الجوال، بدّل اللغة (زر «English» / «عربي») وافتح «حجز موعد» مرة أخرى. | Every label is translated and the layout mirrors; buttons stay large enough to tap with a thumb. | تُترجَم جميع التسميات وينعكس التخطيط، وتبقى الأزرار كبيرة بما يكفي للضغط عليها بالإبهام. | | |

## Result / النتيجة

| Field / الحقل | Value / القيمة |
|---|---|
| Tester / المختبِر | |
| Date / التاريخ | |
| Build / commit / الإصدار | |
| Environment URL / عنوان البيئة | |
| Device / الجهاز | |
| Language(s) run / اللغة | AR / EN |
| Overall / النتيجة العامة | Pass / Fail / Blocked |
| Defects raised (issue links or DEF ids) / العيوب المُبلَّغ عنها | |

Report each failed step through the [UAT feedback form](../FEEDBACK_TRIAGE.md). / أبلغ عن كل خطوة فاشلة عبر [نموذج ملاحظات اختبار القبول](../FEEDBACK_TRIAGE.md).
