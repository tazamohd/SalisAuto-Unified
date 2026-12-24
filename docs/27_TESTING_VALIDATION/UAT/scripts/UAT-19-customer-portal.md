# UAT-19 — Customer portal

**بوابة العميل**

| Field / الحقل | Value / القيمة |
|---|---|
| Script ID | UAT-19 |
| Golden path | Customer portal (Golden Path 19) |
| Spec reference | `app/e2e/customer-portal.spec.ts`; live lane: `app/e2e-live/portals-customer.spec.ts` |
| Roles and logins | `customer@uat.salisauto.test` (role `customer`; demo-database equivalent `ahmed@example.sa`) |
| Password | The shared UAT password from the UAT coordinator. |
| Data used (seed 1) | The portal login is the synthetic customer **Turki Al-Wahmi**: vehicle **UAT 2388** Nissan Patrol 2016, active job card **B7E2D834**, approved estimate EST-0002. Job card **66FCFEAB** belongs to a different customer (Saud Al-Namoothaji). |
| Device | A phone, plus a desktop browser for step 11. |
| Time needed | About 15 minutes |

## Preconditions / الشروط المسبقة

- EN: Push notifications depend on the staging host's push configuration; the in-app inbox works either way.
- AR: تعتمد الإشعارات الفورية على إعداد بيئة الاختبار، أما صندوق الإشعارات داخل التطبيق فيعمل في كل الأحوال.

## Steps / الخطوات

| # | Step (EN) | الخطوة (AR) | Expected result (EN) | النتيجة المتوقعة (AR) | Pass/Fail | Notes |
|---|---|---|---|---|---|---|
| 1 | Sign in as `customer@uat.salisauto.test` and open **Customer Portal** (`/customer-portal`). | سجّل الدخول بحساب `customer@uat.salisauto.test` وافتح «بوابة العميل» (`/customer-portal`). | The portal greets the customer and shows **Active Service** with job card **B7E2D834**, and **My Vehicles** with UAT 2388. The name greeted and the vehicle shown belong to the same customer. | تُرحّب البوابة بالعميل وتعرض «خدمة نشطة» ببطاقة العمل **B7E2D834**، و«مركباتي» بالمركبة UAT 2388، والاسم والمركبة يعودان إلى العميل نفسه. | | |
| 2 | In Arabic, read the greeting line at the top of the portal. | في الواجهة العربية، اقرأ عبارة الترحيب أعلى البوابة. | The greeting is a welcome (for example «مرحبًا»), not an unrelated phrase. | عبارة الترحيب ترحيبٌ فعلًا (مثل «مرحبًا») لا عبارة لا علاقة لها بالترحيب. | | Write what you see. |
| 3 | Open **Book Appointment** (`/customer-portal/booking`). | افتح «حجز موعد» (`/customer-portal/booking`). | **Book Appointment** opens with **Select Vehicle** offering UAT 2388. (The full booking is UAT-03.) | تُفتح «حجز موعد» وتعرض «اختر المركبة» المركبة UAT 2388 (الحجز الكامل في UAT-03). | | |
| 4 | Open the customer app home (`/customer-app/home`). | افتح الصفحة الرئيسية لتطبيق العميل (`/customer-app/home`). | **Welcome back** and **My Vehicles** are shown. | تظهر «مرحبًا بعودتك» و«مركباتي». | | |
| 5 | Open **My Garage** (`/customer-app/garage`). | افتح «مرآبي» (`/customer-app/garage`). | The vehicle is listed and the page says «Vehicles are registered by the workshop. Ask them to add one and it appears here.» There is no **Add Vehicle** button. | تظهر المركبة، وتوضح الصفحة «تُسجَّل المركبات من قبل الورشة. اطلب منهم إضافة مركبة وستظهر هنا.» ولا يوجد زر «إضافة مركبة». | | |
| 6 | Open **Service Tracking** (`/customer-app/service-tracking`). | افتح «تتبع الخدمة» (`/customer-app/service-tracking`). | **Active Service** with **Progress** shows the six real workshop stages starting at **Check-In**, with the current stage of B7E2D834 highlighted. | تعرض «خدمة نشطة» مع «التقدّم» مراحل الورشة الست الفعلية بدءًا من «التسجيل»، مع إبراز المرحلة الحالية للبطاقة B7E2D834. | | Stage shown: |
| 7 | Open **Wallet** (`/customer-app/wallet`). | افتح «المحفظة» (`/customer-app/wallet`). | A customer with store credit sees the balance and its history. A customer who never had any sees no figure: the page says «No wallet balance is shown: there is no store credit recorded for you here.». | العميل الذي له رصيد يرى الرصيد وسجله. ومن لا رصيد له لا يرى أي رقم، وتوضح الصفحة «لا يُعرض رصيد للمحفظة: لا يوجد رصيد مسجَّل لك لدى هذه الورشة.». | | |
| 8 | Open **My Orders** (`/customer-app/orders`). | افتح «طلباتي» (`/customer-app/orders`). | **Service jobs** lists the customer's own job cards (B7E2D834), estimates and invoices only. | يعرض قسم «أعمال الصيانة» بطاقات عمل العميل (B7E2D834) وعروض أسعاره وفواتيره فقط. | | |
| 9 | Open **Notifications** (`/customer-app/notifications`). | افتح «الإشعارات» (`/customer-app/notifications`). | The in-app inbox opens. If push is not configured it says «Notifications arrive here when you open the app. Push alerts to your phone are not set up yet.» | يُفتح صندوق الإشعارات داخل التطبيق، وإن لم تكن الإشعارات الفورية مُعدّة تظهر عبارة «تصل الإشعارات هنا عند فتح التطبيق. لم تُفعَّل التنبيهات الفورية على هاتفك بعد.» | | |
| 10 | Open **Profile** (`/customer-app/profile`). | افتح «الملف الشخصي» (`/customer-app/profile`). | **Wallet**, **My Orders** and **Logout** are offered. | تظهر خيارات «المحفظة» و«طلباتي» و«تسجيل الخروج». | | |
| 11 | On a desktop browser signed in as the same customer, type `/job-card-detail?id=66FCFEAB` (another customer's job card). | على متصفح الحاسوب وبحساب العميل نفسه، اكتب `/job-card-detail?id=66FCFEAB` (بطاقة عمل عميل آخر). | Nothing of that job card is shown: the page says **Job card not found** (or the customer is sent to **Unauthorized**). It never shows another customer's data. | لا يظهر أي شيء من تلك البطاقة: تعرض الصفحة «بطاقة العمل غير موجودة» (أو يُحوَّل العميل إلى «غير مصرح»)، ولا تُعرض أبدًا بيانات عميل آخر. | | |
| 12 | Select **Logout**. | اختر «تسجيل الخروج». | The customer is signed out and returned to the sign-in page. | يُسجَّل خروج العميل ويعود إلى صفحة تسجيل الدخول. | | |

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

Report each failed step through the [UAT feedback form](../FEEDBACK_TRIAGE.md). Step 11 is a tenant-isolation check: a failure there is graded P0. / أبلغ عن كل خطوة فاشلة عبر [نموذج ملاحظات اختبار القبول](../FEEDBACK_TRIAGE.md). الخطوة 11 فحص لعزل البيانات، وأي إخفاق فيها يُصنَّف P0.
