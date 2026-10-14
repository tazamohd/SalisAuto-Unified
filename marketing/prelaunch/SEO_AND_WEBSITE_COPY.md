# SEO keywords and claim-safe website copy

For the product site generated from `sites/salisauto/` (`page-home.mjs`, `blocks.mjs`,
`config.mjs`). This file proposes copy only; it does not edit the site.

> **Applied 2026-10-02.** The claim fixes this file asks for are now in the site source (commit `b52e90f` and the commit that added this note): the results band is replaced by product facts, the workshop quotes are removed, ZATCA Phase 2 is described as pending Fatoora onboarding, Mada and "SMS-verified" are gone, "Shipping" reads "Built — pre-launch", the onboarding-speed claim is reworded, and the permission-module count is corrected to 34 (from `packages/contract/src/rbac.ts`). The stat strip uses 1 job card · 14 roles · 13 domains rather than the set proposed below. Keywords and the remaining copy suggestions are still open for the owner. Each block names the
field it replaces so the website owner can paste it into the `t(en, ar)` pairs.

---

## 1. Keywords

Rules: keywords describe what people search for, not what we promise. A compliance-related
query can be targeted only by an educational page that states the status honestly; it never
appears in a title or ad as a promise ("ZATCA-ready software", «برنامج متوافق مع…»).

### Arabic

| Keyword | Intent | Target page | Note |
|---|---|---|---|
| نظام إدارة ورش السيارات | Commercial | Home | Primary |
| برنامج ورشة سيارات | Commercial | Home | Primary; common phrasing |
| برنامج إدارة ورشة | Commercial | Home | |
| نظام ورش صيانة السيارات | Commercial | Home / lifecycle | |
| بطاقة عمل ورشة / كرت عمل ورشة | Informational → commercial | Lifecycle | "كرت" is the spoken form; use both |
| عرض سعر صيانة سيارة | Informational | Customer approval page | |
| موافقة العميل على عرض السعر | Informational | Customer approval page | |
| فحص السيارة بالصور | Informational | Lifecycle / inspection | |
| برنامج قطع غيار ومخزون للورش | Commercial | Spare parts | |
| فاتورة ضريبية للورشة | Informational | E-invoicing page | Educational only |
| الفوترة الإلكترونية للورش | Informational | E-invoicing page | Educational only; status sentence on the page |
| ضريبة القيمة المضافة ورش السيارات | Informational | Blog / guide `[to produce]` | |
| برنامج محاسبة ورشة سيارات | Commercial | Accounting / ledger section | |
| إدارة ورشة متعددة الفروع | Commercial | Roles / multi-branch | |
| صلاحيات الموظفين في الورشة | Informational | Roles | |
| بوابة الفني / تطبيق فني الورشة | Informational | Portals | Say "portal", not "app in the store" |
| نظام ورش بالعربي | Commercial | Home | |
| سلس أوتو | Brand | Home | Also «سالس أوتو» as a misspelling variant |

### English

| Keyword | Intent | Target page | Note |
|---|---|---|---|
| garage management software Saudi Arabia | Commercial | Home | Primary |
| workshop management system KSA | Commercial | Home | |
| auto repair shop software Arabic | Commercial | Home | |
| Arabic garage software | Commercial | Home | |
| job card software for workshops | Commercial | Lifecycle | |
| digital vehicle inspection with photos | Informational | Lifecycle | |
| customer estimate approval for auto repair | Informational | Customer approval page | |
| workshop parts inventory software | Commercial | Spare parts | |
| VAT invoicing for garages Saudi | Informational | E-invoicing page | Educational only |
| ZATCA e-invoicing for workshops | Informational | E-invoicing page | Educational only; never "compliant" in title/meta |
| multi-branch workshop management | Commercial | Roles / multi-branch | |
| role-based approval limits workshop | Informational | Roles | |
| SALIS AUTO | Brand | Home | |

### Do not target (as a claim)

AI garage software · real-time vehicle tracking · Mada payment workshop software · Saudi-hosted
workshop software · App Store garage app · best/only garage software in Saudi. These would
pull traffic to promises the product cannot keep yet.

---

## 2. Home page — meta and hero

### Meta (`config.mjs` → `PAGES[home].desc`)

| | |
|---|---|
| Title EN | SALIS AUTO — workshop management software, Arabic first (pre-launch) |
| Title AR | سلس أوتو — نظام إدارة ورش السيارات بالعربية أولاً (قبل الإطلاق) |
| Description EN | One job card carries the car from check-in to closed: inspection with photos, an estimate the customer approves from their phone, VAT invoices to the halala. Built and tested — pre-launch. Try the demo. |
| Description AR | بطاقة عمل واحدة تمشي مع السيارة من الاستقبال إلى الإغلاق: فحص بالصور، وعرض سعر يوافق عليه العميل من جواله، وفاتورة ضريبية بالهللة. مبني ومختبَر — قبل الإطلاق. جرّب العرض التجريبي. |

This replaces the current Arabic description, which describes the e-invoicing as conforming
to the authority.

### Hero (`page-home.mjs` → `fieldHero({...})`)

| Field | EN | AR |
|---|---|---|
| eyebrow | Built and tested — pre-launch | مبني ومختبَر — قبل الإطلاق |
| h1 | Workshop management,<br>`<span class="o">`on one job card.`</span>` | إدارة ورشتك<br>`<span class="o">`على بطاقة عمل واحدة.`</span>` |
| lede | Check-in, inspection with photos, an estimate the customer approves from their phone, repair, quality check, delivery and a VAT invoice to the halala — eight stages in order, on one record, in Arabic first. | الاستقبال، والفحص بالصور، وعرض سعر يوافق عليه العميل من جواله، والإصلاح، وفحص الجودة، والتسليم، وفاتورة ضريبية بالهللة — ثماني مراحل بالترتيب، على سجل واحد، وبالعربية أولاً. |
| primary CTA | Try the demo → `https://app.salisauto.app/login` | جرّب العرض التجريبي |
| secondary CTA (`cta2`) | Book a walkthrough → `DEMO` | احجز جولة تعريفية |
| status line | **Demo data, one click per role.** 8 stages · 14 roles · SAR to the halala · Arabic first. | **بيانات تجريبية، وضغطة واحدة لكل دور.** ٨ مراحل · ١٤ دوراً · الريال حتى الهللة · العربية أولاً. |

Notes for the website owner:
- `blocks.mjs` hard-codes the primary button as "Book a 20-minute demo" pointing at `DEMO`. Pre-launch, the primary action should be the open demo (`SIGNIN`), with the walkthrough second, until the book-demo form delivers leads.
- The current tagline «معيار سعودي» / "Saudi Standard" can be read as an official standard. It is not used in this copy. If the owner keeps it as a brand line, keep it away from any ZATCA sentence.
- Remove "See pricing" from the hero until pricing is approved for publication `[confirm]`.

---

## 3. Stat strip — replaces `proofBand()` in `blocks.mjs`

The current band is titled "Results from deployments" and shows three before/after figures
"measured across the workshops running SALIS AUTO". There are no deployments, so it must go.
Replace it with facts anyone can check in the demo.

| | EN | AR |
|---|---|---|
| Eyebrow | What is in the product | ما في المنتج |
| Heading | Facts you can check in the demo. | حقائق تتحقق منها في العرض التجريبي. |
| Sub | No results until there are deployments to measure them. | لا نتائج قبل أن يوجد تشغيل فعلي نقيسها عليه. |

| Big figure | Label EN | Label AR | Base line EN | Base line AR | Evidence |
|---|---|---|---|---|---|
| 8 | stages on one job card | مراحل على بطاقة عمل واحدة | Check-in to closed. A skipped stage is refused. | من الاستقبال إلى الإغلاق. ولا تُتجاوز مرحلة. | CE-1 |
| 14 | business roles | دوراً في الورشة | Each with a data scope and an approval ceiling in SAR. | لكل دور نطاق بيانات وسقف اعتماد بالريال. | CE-3, CE-10 |
| 1 halala | the unit every amount is held in | الوحدة التي يُحفظ بها كل مبلغ | Whole numbers, so nothing is rounded twice. | أعداد صحيحة، فلا يُقرَّب شيء مرتين. | CE-5 |
| 4 | portals | بوابات | Customer, technician, supplier and kiosk. | العميل، والفني، والمورّد، والكشك. | CE-9 |
| AR / EN | Arabic first | العربية أولاً | Right to left, with English beside it. | من اليمين إلى اليسار، والإنجليزية بجانبها. | CE-11 |

Implementation note: the `cell()` helper animates from a "from" value. Pass an empty `from` for
every cell; there is no "before" to show.

Optional sixth cell, only after checking: **34** permission modules (CE-10). The site's
`roles.html` and `security.html` descriptions say twenty-eight modules, and the old press kit
says 32. Resolve the count against `packages/contract/src/rbac.ts` before publishing any of them.

---

## 4. ZATCA / e-invoicing section

Every place on the site that mentions ZATCA uses the same status. Replacements:

### 4.1 Menu label and page meta (`config.mjs`)

| Field | Current | Replace with EN | Replace with AR |
|---|---|---|---|
| `PAGES[zatca].title` | ZATCA Phase 2 | E-invoicing (ZATCA): where it stands | الفوترة الإلكترونية: أين تقف |
| `PAGES[zatca].desc` | How SALIS AUTO issues ZATCA Phase 2 e-invoices… | Phase 1 (QR code and hash chain) is implemented. Phase 2 (UBL, XAdES, clearance and reporting) is built and tested against a local mock, pending Fatoora onboarding and tax-adviser sign-off. | المرحلة الأولى (رمز QR وسلسلة التجزئة) منفّذة. المرحلة الثانية (UBL وXAdES والاعتماد والإبلاغ) مبنية ومختبَرة على بيئة محاكاة محلية، بانتظار الربط مع منصة «فاتورة» ومراجعة المستشار الضريبي. |
| `PRODUCT_MENU` label | ZATCA Phase 2 / الفوترة الإلكترونية | E-invoicing | الفوترة الإلكترونية |
| `PRODUCT_MENU` sub | QR, hash chain, retention | Phase 1 in, Phase 2 pending onboarding | الأولى منفّذة، والثانية بانتظار الربط |

### 4.2 Home cascade card 02 (`CARDS[1]`)

| | EN | AR |
|---|---|---|
| Tag | E-invoicing | الفوترة الإلكترونية |
| Heading | The invoice comes from the job, not from a second system. | الفاتورة تخرج من العمل نفسه، لا من نظام ثانٍ. |
| Body | Every VAT invoice is built from the job card's lines, held in whole halalas, and posts its own journal. A correction is a credit or debit note, not an edit. ZATCA Phase 1 (QR code and hash chain) is implemented. Phase 2 (UBL, XAdES, clearance and reporting) is built and tested against a local mock, and is pending Fatoora onboarding and tax-adviser sign-off. | كل فاتورة ضريبية تُبنى من بنود بطاقة العمل، بمبالغ محفوظة بالهللة، وترحّل قيدها بنفسها. والتصحيح يكون بإشعار دائن أو مدين، لا بتعديل الفاتورة. المرحلة الأولى (رمز QR وسلسلة التجزئة) منفّذة. المرحلة الثانية (UBL وXAdES والاعتماد والإبلاغ) مبنية ومختبَرة على بيئة محاكاة محلية، وتنتظر الربط مع منصة «فاتورة» ومراجعة المستشار الضريبي. |
| Link | Where e-invoicing stands | أين تقف الفوترة الإلكترونية |

`[confirm]` that a correction in the current build is a credit/debit note (CLAIMS_EVIDENCE CE-5
lists them as implemented); the current site FAQ says credit and debit notes are planned and that
a correction cancels and reissues. The two must agree before either is published.

### 4.3 Backbone tab "ZATCA in the core"

| | EN | AR |
|---|---|---|
| Tab label | E-invoicing | الفوترة الإلكترونية |
| Heading | Phase 1 is in. Phase 2 is built and waiting on onboarding. | المرحلة الأولى منفّذة. والثانية مبنية بانتظار الربط. |
| Body | Use §4.2 body, last two sentences, verbatim. | استخدم آخر جملتين من نص §4.2 كما هما. |

### 4.4 Roadmap row (currently "ZATCA Phase 2 e-invoicing — Shipping")

| Status chip | EN | AR |
|---|---|---|
| `cfg` "Pending onboarding" / «بانتظار الربط» | Phase 1 (QR, hash chain) implemented. Phase 2 built and tested against a local mock; pending Fatoora onboarding and tax-adviser sign-off. | المرحلة الأولى منفّذة. والثانية مبنية ومختبَرة على محاكاة محلية، بانتظار الربط مع «فاتورة» ومراجعة المستشار الضريبي. |

Also change the lifecycle row from "Shipping / متاح" to "Built and tested — pre-launch /
مبني ومختبَر — قبل الإطلاق". Nothing is shipping to customers yet.

### 4.5 FAQ — "Is the e-invoicing really ZATCA Phase 2?"

| | EN | AR |
|---|---|---|
| Q | Where does ZATCA e-invoicing stand? | أين تقف الفوترة الإلكترونية؟ |
| A | Phase 1 (QR code and hash chain) is implemented. Phase 2 (UBL, XAdES, clearance and reporting) is built and tested against a local mock, and is pending Fatoora onboarding and tax-adviser sign-off. We will say more only when that is done, and your tax adviser should review the invoice output before you rely on it. | المرحلة الأولى (رمز QR وسلسلة التجزئة) منفّذة. المرحلة الثانية (UBL وXAdES والاعتماد والإبلاغ) مبنية ومختبَرة على بيئة محاكاة محلية، وتنتظر الربط مع منصة «فاتورة» ومراجعة المستشار الضريبي. لن نقول أكثر حتى يكتمل ذلك، ونوصي بأن يراجع مستشارك الضريبي مخرجات الفاتورة قبل الاعتماد عليها. |

---

## 5. Customer approval section

Replaces: `config.mjs` `PAGES[customer].desc` (which promises a signature verified by text
message), the home audience tab "Service advisor", and home cascade card 05.

### 5.1 Page meta (`PAGES[customer]`)

| | EN | AR |
|---|---|---|
| Title | Customer approval | موافقة العميل |
| Desc | The customer sees the estimate on the approval screen in the customer portal and approves it from their phone before work starts. The approval is recorded on the job card. Text-message delivery is planned. | يرى العميل عرض السعر في شاشة الموافقة ببوابة العميل، ويوافق عليه من جواله قبل بدء العمل، وتُسجَّل موافقته على بطاقة العمل. وإرسال الرسائل النصية مخطط. |

Rename the menu entry "Customer app / تطبيق العملاء" to "Customer portal / بوابة العميل" while
the native apps are unpublished.

### 5.2 Section copy

| | EN | AR |
|---|---|---|
| Eyebrow | Customer approval | موافقة العميل |
| Heading | Work starts after a yes. | لا يبدأ العمل إلا بعد الموافقة. |
| Body | The service advisor builds the estimate from the inspection findings. The customer opens it on the approval screen in the customer portal, sees the lines and the price, and approves from their phone. The approval is recorded on the job card with its time. Inside the workshop, a second check applies: an estimate above a role's SAR ceiling waits for someone with the authority. | يبني مستشار الخدمة عرض السعر من نتائج الفحص. ويفتحه العميل في شاشة الموافقة ببوابة العميل، ويرى البنود والسعر، ويوافق من جواله. وتُسجَّل الموافقة على بطاقة العمل بوقتها. وداخل الورشة تحقق ثانٍ: العرض الذي يتجاوز سقف الدور بالريال ينتظر من صلاحيته أعلى. |
| Status note (small type, not a warning colour) | Sending the approval link by SMS or WhatsApp, and a one-time-code signature, are planned and need a messaging provider. | إرسال رابط الموافقة برسالة نصية أو واتساب، والتوقيع برمز لمرة واحدة، مخططان ويحتاجان مزوّد رسائل. |
| Label under screenshot | Real product screen · demo data | شاشة حقيقية من المنتج · بيانات تجريبية |

### 5.3 Home audience tab "Service advisor"

| | EN | AR |
|---|---|---|
| Heading | Speed at the counter, and the customer's yes on record. | سرعة عند الكاونتر، وموافقة العميل مسجّلة. |
| Body | Inspection findings become estimate lines with the photo attached. The customer approves on the approval screen from their phone, and the approval lands on the job card with its time, so the repair starts without a second argument at the counter. | نتائج الفحص تصبح بنود عرض سعر مع الصورة المرفقة. ويوافق العميل من جواله في شاشة الموافقة، وتُسجَّل الموافقة على بطاقة العمل بوقتها، فيبدأ الإصلاح دون خلاف ثانٍ عند الكاونتر. |

`[confirm]` that estimate lines carry the inspection photo in the current build; if not, drop
"with the photo attached / مع الصورة المرفقة".

---

## 6. Other blocks on the home page that must change before posts go out

| Block | Problem | Replacement |
|---|---|---|
| `quotes` — "What workshops report" | Three quotes attributed to workshops; there are no customers | Remove the section. If a section is wanted, use: **EN** "Founding workshops — We are looking for a small number of workshops to run the first pilots with us. The programme is a draft and its terms are under legal review." **AR** «الورش المؤسِّسة — نبحث عن عدد محدود من الورش لتشغيل التجارب الأولى معنا. البرنامج مبدئي وشروطه قيد المراجعة القانونية.» CTA: Join the list / سجّل في القائمة |
| FAQ "How long does it take to get started?" | "Most workshops run their first job card within a day" implies deployments | **EN** "In the demo, you can open a job card as soon as you sign in. For a real workshop, onboarding is planned per site with the first pilots; we will publish what it takes once we have done it." **AR** «في العرض التجريبي تفتح بطاقة عمل بمجرد الدخول. أما للورشة الفعلية فالإعداد يُخطط لكل موقع مع التجارب الأولى، وسننشر ما يتطلبه بعد أن ننفّذه.» |
| FAQ "Can I try it before I commit?" | Points only at a booked demo "ending with a written quote" | **EN** "Yes. The demo is open: pick a role and sign in with one click, on demo data. If you want a guided session, book a 20-minute walkthrough." **AR** «نعم. العرض التجريبي مفتوح: اختر الدور وادخل بضغطة، على بيانات تجريبية. وإن أردت جلسة موجهة، احجز جولة تعريفية لعشرين دقيقة.» |
| FAQ "What still needs configuration at deployment?" | Good in spirit; also needs payments, email and hosting | Add: "…payment gateways and email delivery (planned), and the production host, which has not been chosen yet." / «…وبوابات الدفع والبريد الإلكتروني (مخططة)، والاستضافة للتشغيل الفعلي التي لم تُختر بعد.» |
| `aiSection` and domains grid "AI" | AI presented as a domain of the product | Label it "Built, off by default — needs a provider agreement and legal sign-off" / «مبني ومقفل افتراضياً — يحتاج اتفاقية مع المزوّد وموافقة قانونية». Do not lead with it. |
| `fleet` card and page | Fleet-contract capabilities are not listed in `CLAIMS_EVIDENCE.md` | Hold, or add evidence rows first `[confirm with product]` |
| `security.html` desc | Lists SMS one-time codes as present | Change to "one-time codes (SMS delivery planned)" / «رموز لمرة واحدة (الإرسال بالرسائل النصية مخطط)» |

---

## 7. Pre-launch boilerplate (for the press page and any partner who asks)

Replaces the boilerplates in `docs/marketing/press-kit.md`, which carry prohibited claims.

**30 words — EN**
SALIS AUTO, a SALISCO product, is workshop management software for Saudi garages. One job card
carries each car from check-in to closed, in Arabic first. Built and tested — pre-launch.

**٣٠ كلمة — AR**
سلس أوتو، من منتجات SALISCO، نظام لإدارة ورش السيارات في السعودية. بطاقة عمل واحدة تمشي مع كل
سيارة من الاستقبال إلى الإغلاق، بالعربية أولاً. مبني ومختبَر — قبل الإطلاق.

**75 words — EN**
SALIS AUTO, a SALISCO product, is workshop management software for Saudi garages. One job card
carries each car through eight stages in order, from check-in to closed. Inspections carry photos,
the customer approves the estimate from their phone, every role has an approval ceiling in SAR,
and VAT invoices are held to the halala and post double-entry journals. Arabic first, with
English beside it, and 14 business roles. The product is built and tested, and pre-launch.

**٧٥ كلمة — AR**
سلس أوتو، من منتجات SALISCO، نظام لإدارة ورش السيارات في السعودية. بطاقة عمل واحدة تمشي مع كل
سيارة في ثماني مراحل بالترتيب، من الاستقبال إلى الإغلاق. الفحص موثّق بالصور، والعميل يوافق على
عرض السعر من جواله، ولكل دور سقف اعتماد بالريال، والفواتير الضريبية محفوظة بالهللة وترحّل قيوداً
مزدوجة. بالعربية أولاً والإنجليزية بجانبها، مع ١٤ دوراً في الورشة. المنتج مبني ومختبَر، وما زال
قبل الإطلاق.

Media contact: `[PRESS_CONTACT_NAME]` · `[PRESS_CONTACT_EMAIL]`.
