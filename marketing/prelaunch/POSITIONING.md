# Positioning and messaging — SALIS AUTO (سلس أوتو)

Pre-launch edition, 2026-10-02. Evidence references point at
`brand-completion/handoff/CLAIMS_EVIDENCE.md`, numbered as follows so this file can cite them:

| Ref | CLAIMS_EVIDENCE row |
|---|---|
| CE-1 | Job cards with an enforced stage flow (check-in → inspection → estimate → repair → QC → delivery → invoiced → closed) |
| CE-2 | Appointments and online booking (reminder sending needs a messaging provider — not connected) |
| CE-3 | Estimates with role spending limits and separation of duties; customer approval screen |
| CE-4 | Vehicle inspections with findings and photos |
| CE-5 | VAT invoices, credit and debit notes, amounts in integer halalas |
| CE-6 | Parts, inventory and procurement |
| CE-7 | Double-entry ledger postings from invoices, payments and goods receipt |
| CE-8 | CRM and call centre |
| CE-9 | Customer, technician, supplier and kiosk portals |
| CE-10 | Role-based access: 14 business roles, 34 permission modules |
| CE-11 | Arabic-first, right-to-left interface (404 of 432 screens Arabic-verified) |
| INT-Z1 | ZATCA Phase 1 (QR, hash chain) — Implemented |
| INT-Z2 | ZATCA Phase 2 — Built; tested against a local mock only; pending Fatoora onboarding and tax-adviser sign-off |
| INT-MSG | SMS / OTP, WhatsApp, email — Planned |
| INT-PAY | Payment gateways — Planned |
| INT-VIN | VIN decoding — Implemented (offline) |
| INT-AI | AI assistance — Built; off by default; needs provider agreement and legal sign-off |
| INT-ACC | Accounting software — not integrated; generic CSV export only |

Product state, always: **Built and tested — pre-launch.** No production deployment. Apps not in
the stores. The public demo runs on demo data.

---

## 1. Positioning statement

### العربية

لأصحاب ورش السيارات في السعودية اللي شغلهم موزّع بين ورق الاستقبال وقروبات الواتساب وجدول الإكسل،
**سلس أوتو** نظام لإدارة الورشة يمشي فيه كل شي على **بطاقة عمل وحدة**: من استلام السيارة،
للفحص بالصور، لعرض السعر اللي يوافق عليه العميل من جواله، للإصلاح وفحص الجودة والتسليم، لين
الفاتورة الضريبية بالهللة وقيدها في الدفاتر.
مكتوب بالعربي أولاً ومن اليمين لليسار، وكل دور في الورشة يشوف ويعتمد بحدود صلاحيته.
النظام **مبني ومختبَر، وهو الحين في مرحلة ما قبل الإطلاق** — وتقدر تجربه بنفسك على بيانات تجريبية
قبل أي التزام.

### English

For Saudi workshop owners whose day is split between paper check-in sheets, WhatsApp groups
and a spreadsheet, **SALIS AUTO** is workshop management software where everything runs on
**one job card**: check-in, inspection with photos, an estimate the customer approves from
their phone, repair, quality check and delivery, through to a VAT invoice accurate to the
halala and its ledger posting.
It is written for Arabic first, right to left, and every role in the workshop sees and
approves within its own limits.
The product is **built and tested, and pre-launch** — you can try it yourself on demo data
before committing to anything.

### What we deliberately do not say

We do not say we are first, best or the only option; we do not say we are live; we do not
say anything about ZATCA beyond the sentence in §3. The positioning stands on what a workshop
can see in the demo.

---

## 2. Messaging house

### The roof — one promise

| | |
|---|---|
| **AR** | السيارة تمشي على بطاقة وحدة، والكل يشوف وين وصلت ومين وافق. |
| **EN** | One job card carries the car through the workshop, and everyone can see where it is and who said yes. |

### Three pillars

| | Pillar 1 — One card, one flow | Pillar 2 — Approvals on record | Pillar 3 — Money that adds up |
|---|---|---|---|
| **AR headline** | بطاقة عمل وحدة من الاستقبال للإغلاق | الموافقة مسجّلة، والصلاحية محدّدة | فاتورة بالهللة، وقيد في الدفتر |
| **EN headline** | One job card from check-in to closed | Every yes is recorded, every limit is set | Invoices to the halala, posted to the ledger |
| **What it means** | Eight stages, in order. The system refuses a skipped stage. An estimate can go back to inspection; QC can send a car back to repair. Inspection findings carry photos. Parts and procurement sit on the same record. | The customer approves the estimate from their phone on the approval screen. Inside the workshop each role has a spending ceiling in SAR; above it, the estimate waits for someone senior. The person who did the repair cannot pass its QC. | VAT invoices, credit notes and debit notes, with every amount held as whole halalas, so totals do not drift from rounding. Invoices, payments and goods receipts post double-entry journals. |
| **Proof** | CE-1, CE-4, CE-6, CE-9 | CE-3, CE-10 | CE-5, CE-7, INT-Z1 (and INT-Z2 worded exactly as §3) |
| **Show it in the demo** | Open a job card and try to skip from check-in to repair | Sign in as service advisor, raise an estimate over the advisor's ceiling, watch it wait | Issue an invoice, open the journal it posted |

### The foundation — under every pillar

| | |
|---|---|
| **Arabic-first (CE-11)** | عربي أولاً ومن اليمين لليسار؛ الإنجليزي بجانبه. اللوحات والأرقام وأرقام الفواتير تبقى في ترتيبها داخل النص العربي. / Arabic first, right to left, English beside it. Plates, VINs and invoice numbers keep their order inside Arabic text. |
| **14 roles, 4 portals (CE-10, CE-9)** | المالك والمدير ومستشار الخدمة والفني وفحص الجودة والقطع والمحاسب والموارد البشرية والاستقبال ومركز الاتصال والمشتريات والمورّد والعميل… / Owner, manager, service advisor, technician, QC, parts, accountant, HR, front desk, call centre, procurement, supplier, customer and platform admin. Customer, technician, supplier and kiosk portals. |
| **Honest status** | مبني ومختبَر — قبل الإطلاق. / Built and tested — pre-launch. |

---

## 3. The ZATCA sentence (use verbatim; tax-adviser sign-off required before first use)

**العربية:**
> الفوترة الإلكترونية: المرحلة الأولى (رمز QR وسلسلة التجزئة) منفّذة في النظام. المرحلة الثانية
> (UBL وXAdES والاعتماد والإبلاغ) مبنية ومختبَرة على بيئة محاكاة محلية، وتنتظر الربط مع منصة
> «فاتورة» ومراجعة المستشار الضريبي قبل التشغيل.

**English:**
> E-invoicing: ZATCA Phase 1 (QR code and hash chain) is implemented. Phase 2 (UBL, XAdES,
> clearance and reporting) is built and tested against a local mock, and is pending Fatoora
> onboarding and tax-adviser sign-off.

Short form, where space is tight: **AR** «المرحلة الأولى منفّذة · الثانية مبنية بانتظار الربط مع فاتورة» /
**EN** "Phase 1 implemented · Phase 2 built, pending Fatoora onboarding".

---

## 4. Message per persona

Personas reused from `project/g/6-Marketing and Customer Engagement/01_marketing_plan_summary.md`.
Their claims were not reused.

### 4.1 Abu Faisal — independent owner (one location, 4–10 bays, Arabic-first)

| | |
|---|---|
| What keeps him up | Cars he cannot locate without walking the floor. Customers calling to ask "وين سيارتي؟". Estimates agreed by phone and disputed at the counter. An accountant who retypes invoices. |
| **Lead message — AR** | يا أبو فيصل، ورشتك كلها على بطاقة وحدة: تعرف وين كل سيارة، وعرض السعر يوافق عليه العميل من جواله قبل ما تفك أي قطعة، والفاتورة تطلع بالهللة بدون إعادة كتابة. |
| **Lead message — EN** | Your whole workshop on one job card: you know where every car is, the customer approves the estimate from their phone before a part comes off, and the invoice comes out to the halala without retyping. |
| Proof to show | CE-1, CE-3, CE-5 |
| CTA | جرّب العرض بدور «المالك» — بضغطة وحدة / Try the demo in the owner's seat |
| Do not say | That it saves him a number of hours; that it keeps him clear of ZATCA penalties. |

### 4.2 Multi-branch operator (2–10 locations, professional manager)

| | |
|---|---|
| What keeps them up | Each branch runs its own way. Approvals happen by phone. No one record of who agreed to what. |
| **Lead message — AR** | كل فرع يشتغل بنفس المراحل على نفس النوع من البطاقة، وكل دور له سقف اعتماد بالريال ونطاق بيانات — فرعه أو المنشأة كلها. ومين نفّذ الإصلاح ما يقدر يعتمد فحص الجودة لنفسه. |
| **Lead message — EN** | Every branch runs the same stages on the same job card. Every role has an approval ceiling in SAR and a data scope — its branch or the whole organisation. The person who did the repair cannot pass its own QC. |
| Proof to show | CE-1, CE-3, CE-10 |
| CTA | Book a walkthrough on your own branch structure |
| Do not say | Consolidated results across branches "in real time"; anything about hosting location; named reference customers. |

### 4.3 Garage accountant (compliance-minded)

| | |
|---|---|
| What keeps them up | Totals that differ by a halala. Invoices edited after the customer left. VAT figures rebuilt from a spreadsheet. |
| **Lead message — AR** | كل مبلغ محفوظ بالهللة كعدد صحيح، فالمجاميع ما تختلف بسبب التقريب. الفاتورة والإشعار الدائن والمدين ترحّل قيودها في دفتر مزدوج القيد، وكذلك الدفعات واستلام البضاعة. |
| **Lead message — EN** | Every amount is held as whole halalas, so totals do not drift from rounding. Invoices, credit notes and debit notes post double-entry journals, and so do payments and goods receipts. |
| On ZATCA | Use §3 verbatim and nothing more. |
| On their existing software | Not integrated with QuickBooks, Xero or Odoo; generic CSV export only (INT-ACC). Say so before they ask. |
| Proof to show | CE-5, CE-7, INT-Z1, INT-Z2 |
| CTA | Book a walkthrough focused on invoice → journal |

### 4.4 Fleet manager (corporate or government fleet)

| | |
|---|---|
| What keeps them up | Not knowing what was done to which vehicle, at what price, approved by whom. |
| **Lead message — AR** | كل مركبة لها بطاقة عمل، وكل عرض سعر عليه موافقة مسجّلة، وكل فحص معه صور، وكل فاتورة بالهللة. السجل نفسه اللي تشتغل عليه الورشة، مو تقرير يُكتب بعدين. |
| **Lead message — EN** | Every vehicle has a job card, every estimate carries a recorded approval, every inspection has photos, and every invoice is exact to the halala. It is the record the workshop works on, not a report written afterwards. |
| Proof to show | CE-1, CE-3, CE-4, CE-5, CE-9 |
| Caution | Fleet-contract features (contract vehicles, service levels, cost per vehicle) appear on the website but are **not** listed in `CLAIMS_EVIDENCE.md`. Do not claim them until they are added there `[confirm with product]`. No predictive maintenance, no utilisation gains, no downtime figures. |
| CTA | Book a walkthrough |

### 4.5 Technicians and service advisors (mobile-first, 25–40)

| | |
|---|---|
| What they want | Clear instructions in Arabic, on a phone, without chasing approvals. |
| **Lead message — AR (dialect)** | شغلك قدامك على الجوال بالعربي: وش السيارة، وش المطلوب، والعميل موافق ولا لا. تبي قطعة؟ تطلبها من البطاقة نفسها. |
| **Lead message — EN** | Your work on your phone, in Arabic: which car, what is needed, and whether the customer has said yes. Need a part? Request it from the same card. |
| Proof to show | CE-9 (technician portal), CE-1, CE-3 |
| Note | Technicians do not buy; they decide whether it sticks. Content for them is short video, not ads. |

---

## 5. Objection handling — corrected

The old table in `project/g/4-…/03_positioning_and_differentiation.md` relied on penalty
scares, ROI figures, certification language, payment brands and superlatives. This replaces it.

| Objection | Old answer (do not use) | Answer now — EN | الرد — عربي |
|---|---|---|---|
| "Is it live? Who uses it?" | (implied deployments) | It is built and tested, and pre-launch. There are no customers to name yet, and we will not pretend otherwise. You can try every role yourself on demo data today, and we are forming a small group of founding workshops for the first pilots. | النظام مبني ومختبَر، وما زال قبل الإطلاق. ما عندنا عملاء نذكرهم للحين، وما راح ندّعي غير كذا. تقدر تجرب كل الأدوار بنفسك على بيانات تجريبية اليوم، ونجهّز مجموعة صغيرة من الورش المؤسِّسة لأول تجربة تشغيل. |
| "Are you ZATCA Phase 2 compliant?" | "Native Phase 2, Fatoora integration, no certification risk" | Use §3 verbatim. Then: "Your tax adviser should see the invoice output before you rely on it, and we will put that in writing." | استخدم نص §3 حرفياً، ثم: «لازم مستشارك الضريبي يشوف مخرجات الفاتورة قبل ما تعتمد عليها، وهذا نكتبه لك.» |
| "Paper works fine for us" | "Penalties start at SAR 5,000 per invoice" | It might. Where does the status of a car live right now, and who answers the customer who calls to ask? Let us put one of your real jobs on a job card in the walkthrough and you decide. | يمكن. بس وين مكتوبة حالة السيارة الحين؟ ومين يرد على العميل اللي يتصل يسأل؟ خلنا نحط شغلة حقيقية من ورشتك على بطاقة في الجولة، والقرار لك. |
| "We can't afford software" | "Payback under one month, 708% ROI" | Pricing is not published yet `[confirm pricing status]`. We will not quote savings we have not measured. The demo is open and the walkthrough takes twenty minutes, so the cost of finding out is an afternoon. | الأسعار ما نُشرت للحين `[يُؤكَّد]`. وما راح نعطيك أرقام توفير ما قسناها. العرض التجريبي مفتوح والجولة عشرين دقيقة، يعني تكلفة التجربة عصرية وحدة. |
| "We already use Odoo / Zoho / our accountant's system" | "Exports to Zoho Books, Odoo and Excel; certified partner programme" | We do not integrate with those today. The ledger inside SALIS AUTO posts double-entry journals, and data can be exported as generic CSV. If your accountant must stay on their system, tell us and we will be straight about what that means. | ما فيه ربط مع هذي الأنظمة حالياً. الدفتر داخل سلس أوتو يرحّل قيود مزدوجة، والبيانات تُصدَّر بملف CSV عام. لو محاسبك لازم يبقى على نظامه، قل لنا ونوضح لك وش يعني هذا بالضبط. |
| "International tools have more features" | "The only platform native on every row" | Possibly. Feature counts do not run a service bay. Name the five things your workshop does every day and we will show those five, in Arabic, on one job card. | ممكن. عدد الميزات ما يشغّل الورشة. قل لنا الخمس أشياء اللي تسويها ورشتك كل يوم، ونوريك إياها بالعربي على بطاقة وحدة. |
| "Does it send SMS / WhatsApp to my customers?" | "SMS-verified e-signatures" | Not yet. Messaging is planned; the provider is connected at deployment. Today the customer approves on the approval screen in the customer portal. | للحين لا. الرسائل مخططة، ويُربط المزوّد عند التشغيل. اليوم العميل يوافق من شاشة الموافقة في بوابة العميل. |
| "Can customers pay by card or link?" | "Mada, Apple Pay, STC Pay native" | Payment gateways are planned, not connected. Payments can be recorded against invoices and they post to the ledger. | بوابات الدفع مخططة وما هي مربوطة. تقدر تسجّل الدفعات على الفواتير وتترحّل للدفتر. |
| "Where is our data hosted?" | "Data stays in the Kingdom" | No production host has been chosen yet. We will state the hosting location and sub-processors in writing before any of your data goes in. | ما تم اختيار الاستضافة للتشغيل الفعلي للحين. راح نوضح مكان الاستضافة والجهات المعالِجة كتابةً قبل ما تدخل أي بيانات من عندك. |
| "Is it AI-powered?" | "GPT-powered predictive maintenance, smart scheduling" | AI assistance is built but switched off by default. It needs a provider agreement and legal sign-off before any workshop can turn it on. We do not sell on it. | فيه مساعدة بالذكاء الاصطناعي مبنية، لكنها مقفلة افتراضياً، وتحتاج اتفاقية مع المزوّد وموافقة قانونية قبل التفعيل. وما نبيع عليها. |
| "Is there an app in the store?" | (store badges) | Not yet. The iOS and Android builds are not published. The web app runs in the browser on a computer or phone. | للحين لا. تطبيقات iOS وأندرويد ما نُشرت. النظام يشتغل من المتصفح على الكمبيوتر أو الجوال. |
| "My technicians won't use it" | — | Sign in as the technician in the demo and judge the screen yourself: their jobs, the current task, request a part, add a photo. | ادخل بدور الفني في العرض وشوف بنفسك: شغله، المهمة الحالية، يطلب قطعة، يضيف صورة. |
| "Is it secure?" | "Never breached" | Each role sees only its scope, and every change is recorded with who made it. We will not make security promises beyond what we can show you. | كل دور يشوف نطاقه بس، وكل تعديل مسجّل باسم اللي سواه. وما نعطي وعود أمنية أكثر من اللي نقدر نوريك إياه. |

---

## 6. Words to use and words to avoid

### Use

| EN | AR | Why |
|---|---|---|
| Built and tested — pre-launch | مبني ومختبَر — قبل الإطلاق | Approved status wording |
| Try it on demo data | جرّبه على بيانات تجريبية | True and specific |
| One job card | بطاقة عمل وحدة / بطاقة عمل واحدة | The core idea |
| Eight stages, in order | ثماني مراحل بالترتيب | CE-1 |
| The customer approves from their phone | العميل يوافق من جواله | CE-3 (approval screen) |
| Approval ceiling in SAR | سقف اعتماد بالريال | CE-3 |
| To the halala | بالهللة | CE-5 |
| Double-entry ledger | دفتر مزدوج القيد | CE-7 |
| Arabic first, right to left | عربي أولاً، من اليمين لليسار | CE-11 |
| Planned | مخطط | Integrations |
| Founding workshops (draft programme) | الورش المؤسِّسة (برنامج مبدئي) | Pilot, terms pending |
| Walkthrough | جولة تعريفية | Honest CTA |

### Avoid

| EN | AR | Why |
|---|---|---|
| Live, deployed, available now, general availability | متاح الآن، مُطلق، يعمل لدى | No production deployment |
| ZATCA compliant / certified / approved; Phase 2 compliant; compliant from day one | متوافق مع الزكاة والضريبة، معتمد من الهيئة، مُعتمد من فاتورة | Phase 2 pending onboarding and sign-off |
| Fatoora integration | ربط مع منصة فاتورة (كأمر قائم) | Not connected |
| Trusted by, used by, workshops report | تثق به الورش، تستخدمه الورش | No customers |
| The only, first, best, leading, number one | الوحيد، الأول، الأفضل، الرائد | Unverifiable superlatives |
| AI-powered, smart, intelligent (as live features) | بالذكاء الاصطناعي، ذكي | AI is off by default |
| Real-time tracking, live status | تتبّع لحظي، مباشر، لحظة بلحظة | Not a live service |
| SMS-verified signature, OTP signature | توقيع موثّق برسالة نصية، رمز تحقق | SMS not connected |
| Any percentage, hours saved, ROI, payback | أي نسبة، ساعات توفير، عائد استثمار | Nothing measured |
| Saudi-hosted, data stays in the Kingdom | استضافة سعودية، بياناتك داخل المملكة | No host chosen |
| Mada, Apple Pay, STC Pay | مدى، أبل باي، STC Pay | Gateways planned |
| Bank-grade, unbreakable, never breached | أمان مطلق، لا يُخترق | Security superlatives |
| Download on the App Store / Get it on Google Play | حمّله من المتجر | Apps not published |
| Seamless, revolutionary, game-changing, cutting-edge | ثوري، نقلة نوعية، الأحدث | Brand voice |
| Don't miss out, limited time, last chance | لا تفوّت، لفترة محدودة، آخر فرصة | No false urgency; no unapproved promotions |

## 7. Visual reminder

Blue and orange only. No green ticks for "done", no red banners for urgency, no amber
warning strips. Emphasis comes from type size, weight and position. Screens shown are real
product screens on demo data and must say so («شاشة حقيقية · بيانات تجريبية»).
