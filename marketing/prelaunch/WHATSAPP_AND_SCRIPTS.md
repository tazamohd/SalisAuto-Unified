# WhatsApp Business, the 60-second pitch, and the 20-minute walkthrough

Pre-launch. Every answer here follows `POSITIONING.md`. If a prospect asks something not covered,
say "I'll check and come back to you in writing" — never improvise a capability.

---

## 1. WhatsApp Business set-up

| Field | Value |
|---|---|
| Number | `[WHATSAPP_NUMBER — to register]` |
| Display name | سلس أوتو · SALIS AUTO |
| Category | Software / Business service |
| Description (AR) | نظام لإدارة ورش السيارات، بالعربية أولاً. مبني ومختبَر — قبل الإطلاق. |
| Description (EN) | Workshop management software, Arabic first. Built and tested — pre-launch. |
| Website | `https://salisauto.app` |
| Email | `[CONTACT_EMAIL — e.g. info@salisauto.app, monitored]` |
| Hours | `[HOURS — e.g. Sun–Thu 9:00–17:00 KSA]` |
| Labels | `demo` · `walkthrough` · `waitlist` · `question-open` · `not-now` |
| Catalogue | Three cards, see `content-calendar.csv` row 2026-10-19 |

Broadcast lists: only contacts who opted in. No bought or scraped numbers.

### Greeting message

**AR**
> هلا وغلا، معك سلس أوتو.
> نظام لإدارة ورش السيارات، مكتوب بالعربي أولاً. النظام مبني ومختبَر، وما زال قبل الإطلاق.
> تقدر:
> ١) تجرّب العرض التجريبي بنفسك على بيانات تجريبية: app.salisauto.app/login
> ٢) تحجز جولة تعريفية ٢٠ دقيقة
> ٣) تسجّل في قائمة الورش المؤسِّسة
> اكتب رقم الخيار، أو اسأل اللي تبي.

**EN**
> Hello, this is SALIS AUTO.
> Workshop management software, Arabic first. Built and tested, and pre-launch.
> You can:
> 1) Try the demo yourself on demo data: app.salisauto.app/login
> 2) Book a 20-minute walkthrough
> 3) Join the founding-workshops list
> Reply with a number, or ask us anything.

### Away message

**AR**
> شكراً لرسالتك. وصلتنا خارج أوقات الدوام ([HOURS])، ونرد عليك أول ما نبدأ.
> إلى ذلك الحين العرض التجريبي مفتوح: app.salisauto.app/login

**EN**
> Thank you for your message. It reached us outside working hours ([HOURS]); we will reply as soon as we are back.
> Meanwhile the demo is open: app.salisauto.app/login

### Quick replies

| Shortcut | AR | EN |
|---|---|---|
| `/demo` | العرض التجريبي هنا: app.salisauto.app/login — اختر الدور (المالك، مستشار الخدمة، الفني، المحاسب…) وادخل بضغطة. البيانات تجريبية، فلا تدخل بيانات عملاء حقيقيين. | The demo is here: app.salisauto.app/login — pick a role (owner, service advisor, technician, accountant…) and sign in with one click. It's demo data, so please don't enter real customer details. |
| `/walk` | الجولة ٢٠ دقيقة، بالعربي أو الإنجليزي، نمشي فيها سيارة وحدة من الاستقبال للإغلاق. وش اليوم والوقت اللي يناسبك؟ وكم فرع وكم خليج عندك؟ | The walkthrough is 20 minutes, in Arabic or English, following one car from check-in to closed. Which day and time suit you? And how many branches and bays do you have? |
| `/status` | سلس أوتو مبني ومختبَر، وما زال قبل الإطلاق. ما هو منشور للتشغيل الفعلي بعد، وما عندنا عملاء نذكرهم للحين. | SALIS AUTO is built and tested, and pre-launch. It is not in production yet, and we have no customers to name yet. |
| `/zatca` | المرحلة الأولى (رمز QR وسلسلة التجزئة) منفّذة في النظام. المرحلة الثانية مبنية ومختبَرة على بيئة محاكاة محلية، وتنتظر الربط مع منصة «فاتورة» ومراجعة المستشار الضريبي قبل التشغيل. | ZATCA Phase 1 (QR code and hash chain) is implemented. Phase 2 is built and tested against a local mock, and is pending Fatoora onboarding and tax-adviser sign-off. |
| `/price` | الأسعار ما نُشرت للحين `[confirm]`. نرسلها لك مكتوبة أول ما تُعتمد. | Pricing has not been published yet `[confirm]`. We'll send it to you in writing as soon as it is approved. |
| `/app` | تطبيقات الجوال ما نُشرت في المتاجر للحين. النظام يشتغل من المتصفح على الكمبيوتر والجوال. | The mobile apps are not published in the stores yet. The system runs in the browser on a computer or phone. |
| `/sms` | إرسال الرسائل النصية والواتساب للعملاء مخطط، ويُربط المزوّد عند التشغيل. اليوم العميل يوافق على عرض السعر من شاشة الموافقة في بوابة العميل. | SMS and WhatsApp messages to customers are planned; the provider is connected at deployment. Today the customer approves the estimate on the approval screen in the customer portal. |
| `/pay` | بوابات الدفع الإلكتروني مخططة وما هي مربوطة للحين. الدفعات تُسجَّل على الفواتير وتترحّل للدفتر. | Online payment gateways are planned and not connected yet. Payments are recorded against invoices and posted to the ledger. |
| `/data` | ما تم اختيار الاستضافة للتشغيل الفعلي للحين. نوضح مكانها والجهات المعالِجة كتابةً قبل ما تدخل أي بيانات من عندك. | No production host has been chosen yet. We will state the location and the sub-processors in writing before any of your data goes in. |
| `/founding` | قائمة الورش المؤسِّسة لبرنامج تجربة مبدئي بعد النشر. الشروط قيد المراجعة القانونية، والتسجيل ما يلزمك بشي. سجّل هنا: https://salisauto.app/founding-workshops.html | The founding-workshops list is for a draft pilot programme after deployment. Terms are under legal review, and joining commits you to nothing. Sign up here: https://salisauto.app/founding-workshops.html |
| `/check` | سؤال ممتاز، خلني أتأكد وأرد عليك كتابةً. | Good question. Let me check and reply in writing. |
| `/thanks` | شكراً على وقتك. إذا جاك أي سؤال بعدين، نفس الرقم. | Thank you for your time. Same number if anything comes up later. |

---

## 2. The 60-second pitch (phone or at the counter)

Rules: let them talk first; ask one question; never mention a number we have not measured;
end by putting the phone with the demo in their hand.

### Saudi dialect (for an owner like "Abu Faisal")

> السلام عليكم، أنا [NAME] من سلس أوتو. ما راح آخذ من وقتك إلا دقيقة.
>
> سؤال واحد: الحين لو أسألك وين سيارة فلان، تعرف من مكانك ولا لازم تنزل للورشة؟
>
> *(يجاوب)*
>
> سلس أوتو نظام لإدارة الورشة، بالعربي. كل سيارة على بطاقة عمل وحدة، تمشي بالترتيب: استقبال،
> فحص بالصور، عرض سعر، إصلاح، فحص جودة، تسليم، فاتورة، إغلاق. والنظام ما يخليك تقفز مرحلة.
> العميل يوافق على عرض السعر من جواله قبل ما تفك أي قطعة، وكل موظف عنده حد صلاحية بالريال.
> والفاتورة تطلع بالهللة وتنزل قيدها في الدفتر بدون ما أحد يعيد كتابتها.
>
> وبصراحة: النظام مبني ومختبَر، بس لسه قبل الإطلاق. ما عندي لك عملاء أقول لك روح اسألهم.
> اللي عندي إنك تجربه بنفسك الحين.
>
> *(يمد الجوال على صفحة الدخول)* اختر «المالك» واضغط. هذا هو.
>
> لو عجبك، نسوي جولة عشرين دقيقة على سيارة من ورشتك، ولو تبي تكون من أول الورش اللي نجرب
> معها، أسجّل اسمك في القائمة — بدون أي التزام.

### English

> Hello, I'm [NAME] from SALIS AUTO. One minute, no more.
>
> One question: if I asked you right now where a particular customer's car is, could you say
> from where you're standing, or would you walk out to the bays?
>
> *(They answer.)*
>
> SALIS AUTO is workshop management software, in Arabic. Every car is on one job card that moves
> in order: check-in, inspection with photos, estimate, repair, quality check, delivery,
> invoice, closed. The system won't let anyone skip a stage. The customer approves the estimate
> from their phone before a part comes off, and every member of staff has an approval limit in
> SAR. The invoice comes out to the halala and posts its own journal; nobody retypes it.
>
> To be straight with you: it's built and tested, but it's pre-launch. I can't send you to
> customers to ask. What I can do is let you try it yourself, now.
>
> *(Hand over the phone on the sign-in page.)* Pick "owner" and tap. That's it.
>
> If you like it, we'll do a 20-minute walkthrough on a car from your workshop, and if you'd like
> to be one of the first workshops we pilot with, I'll put your name on the list — no commitment.

---

## 3. The 20-minute walkthrough script

**Setup.** Demo at `https://app.salisauto.app/login`, Arabic UI first (switch to English on
request). Two browser windows: one staff role, one customer portal. Phone in hand for the
technician view. Prepare one job card that resembles their typical car `[confirm demo data has
a suitable vehicle]`.

**Say at the start and mean it:** «النظام مبني ومختبَر وقبل الإطلاق، وهذي بيانات تجريبية.» /
"Built and tested, pre-launch, demo data."

| Time | Stage | Role on screen | Show | Say (AR / EN) | Do not say |
|---|---|---|---|---|---|
| 0:00–2:00 | Open | — | Nothing yet | Ask three questions: how many bays and branches; where a car's status is written today; who approves an estimate above a normal amount. / Same three, in English. Write the answers down. | Anything about results other workshops got |
| 2:00–3:30 | The board | Owner | The job-card list: every car and its stage | «كل سيارة لها بطاقة، وكل بطاقة لها مرحلة وحدة.» / "Every car has a card; every card is at one stage." | "Real-time", "live" |
| 3:30–5:30 | **1 · Check-in** | Front desk (or kiosk portal) | Create a job card; VIN decoded inside the system (offline decoder, no external service); appointment from the customer portal if relevant | «الاستقبال يفتح البطاقة، ورقم الهيكل يُفكّ داخل النظام بدون خدمة خارجية.» / "Check-in opens the card; the VIN is decoded inside the system, with no outside service." | That booking reminders are sent (messaging is planned) |
| 5:30–7:30 | **2 · Inspection** | Service advisor / technician | Findings with photos attached to the card | «الملاحظة والصورة على نفس البطاقة، فما فيه نقاش بعدين على خدش كان موجود.» / "The finding and the photo sit on the same card." | — |
| 7:30–11:00 | **3 · Estimate** | Service advisor → customer portal | Build the estimate from the findings. Raise one above the advisor's ceiling: it waits. Switch to the manager to approve. Then switch to the customer portal and approve on the approval screen. Show the estimate can go back to inspection. | «موافقة العميل وموافقة الورشة سجلّان مختلفان، وكلاهما على البطاقة.» / "The customer's yes and the workshop's approval are two records, both on the card." | "SMS-verified", "the customer gets a text", "OTP signature" — the approval link is not sent by SMS/WhatsApp yet |
| 11:00–13:00 | **4 · Repair** | Technician (on the phone) + parts | The technician's job list in Arabic; the parts side: stock and a purchase order | «الفني يشوف شغله على الجوال، والقطع والمشتريات على نفس النظام.» / "The technician works from the phone; parts and procurement are in the same system." | Any OBD or diagnostic-tool connection (mock only) |
| 13:00–14:00 | **5 · QC** | QC inspector | Try to pass QC as the technician who did the repair: refused. Send the car back to repair once. | «اللي صلّح ما يعتمد فحص الجودة لشغله.» / "Whoever did the repair can't pass its QC." | "AI vision QC" (mock only) |
| 14:00–14:30 | **6 · Delivery** | Service advisor | Move to delivery | «التسليم بعد الجودة، مو قبلها.» / "Delivery after QC, never before." | — |
| 14:30–16:30 | **7 · Invoiced** | Accountant | Issue the VAT invoice; amounts in halalas; open the journal it posted; show a credit note | Use the ZATCA sentence from `POSITIONING.md` §3 only if asked or if the accountant is present. | "Phase 2 compliant", "Fatoora-integrated", "certified"; any penalty talk |
| 16:30–17:00 | **8 · Closed** | Owner | The card closes; the record stays | «البطاقة تنقفل، والسجل يبقى.» / "The card closes; the record stays." | — |
| 17:00–18:30 | What is planned | — | Read the list plainly: SMS/OTP, WhatsApp, email and payment gateways planned; AI built but off by default; accounting-software links not integrated (CSV export); hosting not yet chosen; apps not in the stores | «نقول لك وش اللي مو جاهز قبل ما تسأل.» / "We tell you what isn't ready before you ask." | Dates for any of these |
| 18:30–20:00 | Next step | — | One of: founding-workshops list (draft terms), a second session with their accountant, or "not now" | «وش أكثر شي شفته يفرق معك؟ ووش اللي ناقص؟» / "What made the most difference to you, and what is missing?" | Prices, discounts, deadlines, "only a few places left" |

**After the call (same day):** log the three opening answers, every objection verbatim, and the
agreed next step. Send one follow-up message with the demo link and, if agreed, the waitlist
link. Nothing else.

**If they ask "who else uses it?"** — «ما عندنا عملاء للحين، النظام قبل الإطلاق. ولهذا نبحث
عن ورش مؤسِّسة.» / "No one yet; it's pre-launch. That's why we're looking for founding workshops."
