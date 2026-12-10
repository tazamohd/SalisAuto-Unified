#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════════
   SALIS AUTO 2030 site — the "Who it's for" pages.

   Writes, in English (app/public/2030/) and Arabic (app/public/2030/ar/):
     industries.html            the hub: every business the platform serves
     for-<slug>.html            one landing page per business
     register-<slug>.html       one registration page per business

   The pages are plain static HTML in the 2030 site's own style (os.css,
   os.js) — this script only saves writing thirty-nine near-identical files
   by hand. Edit the copy below and run:  node app/scripts/build-2030-industries.mjs

   Copy rules (VERIFIED_CLAIMS.md): capabilities and mechanisms only. No
   customer counts, no outcome percentages, no "certified", ZATCA in §5
   wording. The scenarios are described as scenarios, never as customers.

   Registration hands off to the app's real forms, linked relative to the
   page so a base path survives: register?kind=<kind>
   (the organization kinds in packages/contract) and /customer-register for
   car owners. These pages collect nothing themselves.
   ═══════════════════════════════════════════════════════════════════════ */
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const OUT = join(HERE, '..', 'public', '2030')

/* Retired 2026-12-10. app/public/2030/ now holds the rebuilt site (head boot,
   canonical/hreflang/OG tags, 404 pages, social cards, self-hosted fonts),
   and those pages are edited directly. Running this would overwrite them with
   the older layout, so it refuses unless asked explicitly. */
if (!process.argv.includes('--overwrite-rebuilt-site')) {
  console.error('build-2030-industries: retired — app/public/2030 is edited directly now.')
  console.error('Pass --overwrite-rebuilt-site only if you mean to replace the rebuilt pages.')
  process.exit(1)
}

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩'
const arNum = (s) => String(s).replace(/[0-9]/g, (d) => AR_DIGITS[+d])
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/* ── Glyphs: 24×24 line drawings, stroked with currentColor ─────────── */
const ICON = {
  garage: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
  parts: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4"/><path d="M12 11v10"/><path d="M7.5 5l9 4"/>',
  supplier: '<path d="M3 21V10l5 3v-3l5 3v-3l5 3V4h3v17z"/><path d="M7 17h2M12 17h2M17 17h2"/>',
  fleet: '<path d="M2 6h11v10H2z"/><path d="M13 9h4l4 4v3h-8z"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  insurer: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  owner: '<path d="M3 16v-4l2.2-5h13.6L21 12v4z"/><path d="M3 12h18"/><circle cx="7" cy="16.5" r="1.8"/><circle cx="17" cy="16.5" r="1.8"/>',
}
const icon = (k, cls = '') =>
  `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`

/* Decorative masthead emblem: rings, ticks and the business's glyph. */
function emblem(k) {
  const ticks = Array.from({ length: 36 }, (_, i) => {
    const a = (i / 36) * Math.PI * 2
    const r1 = i % 3 === 0 ? 86 : 90
    return `<line x1="${(100 + Math.cos(a) * r1).toFixed(1)}" y1="${(100 + Math.sin(a) * r1).toFixed(1)}" x2="${(100 + Math.cos(a) * 95).toFixed(1)}" y2="${(100 + Math.sin(a) * 95).toFixed(1)}"/>`
  }).join('')
  return `<div class="biz-emblem rise" aria-hidden="true">
      <svg viewBox="0 0 200 200" class="rings"><g class="spin-a">${ticks}</g>
        <circle cx="100" cy="100" r="72" class="ring-b"/><circle cx="100" cy="100" r="54" class="ring-c"/></svg>
      ${icon(k, 'glyph')}
    </div>`
}

/* ── The six audiences ──────────────────────────────────────────────── */
const BIZ = [
  {
    slug: 'garages', key: 'garage', kind: 'garage', accent: 'ember',
    en: {
      name: 'Garages & workshops', nav: 'Garages',
      short: 'Check-in to delivery on one job card, with the customer signing the estimate before work starts.',
      tag: 'For garages', h1a: 'The workshop', h1b: 'that keeps its word',
      lede: 'From the moment a car rolls in to the moment it leaves, <b>every step is a stage with a gate</b>: the customer signs the estimate before a spanner moves, a different technician checks the work, and the gate pass is issued only once the invoice is paid.',
      stats: [['Service stages', '6'], ['Quality checks', '6'], ['Roles', '14'], ['Languages', '2']],
      flowTitle: 'One car, six stages', flowIntro: 'Click a stage. This is the order every job follows — no stage can be skipped, and each one records who did it.',
      flow: [
        ['Check-in', 'Plate, VIN, mileage and photos of the car as it arrived. The VIN fills in make, model and year, so nobody types them from memory.'],
        ['Inspection', 'A structured inspection with findings and photos attached to the job, not to someone’s phone.'],
        ['Estimate', 'Parts and labour priced and sent to the customer’s phone. They approve with a one-time code or a signature — work cannot start before that.'],
        ['Repair', 'Technicians are assigned, the clock runs per job line, and parts are issued against this job card from stock.'],
        ['Quality check', 'Six standard checks, done by someone other than the technician who did the repair.'],
        ['Delivery', 'Invoice, payment, then the gate pass. Built for ZATCA Phase 2 e-invoicing, with the journal entry posted by the invoice itself.'],
      ],
      features: [
        ['Job cards and the board', 'Every car in the building on one board, by stage, bay and technician — and who is waiting on what.'],
        ['Appointments and walk-ins', 'Booked jobs and walk-ins through the same intake, with photos required either way.'],
        ['Estimates the customer signs', 'Sent to the phone, approved with a one-time code. No paper, no callback queue.'],
        ['Parts on the job', 'Stock is issued to the job card it is for, so the invoice already knows its cost.'],
        ['Invoicing and accounts', 'UBL 2.1 invoices with QR, hash chain and signature; accounting kept close to Odoo so it feels familiar.'],
        ['Branches and roles', 'Multi-branch on one tenancy, fourteen roles, and approval ceilings in riyals.'],
      ],
      cases: [
        ['A walk-in at 8:10', 'A customer arrives without a booking with a warning light on.', 'The advisor uses express intake: plate, photos, VIN-decoded details. The OBD report attaches to the job, and the estimate is on the customer’s phone before they finish their coffee.'],
        ['The part is not in stock', 'The estimate is approved, but the brake pads are not on the shelf.', 'The job card raises a parts request. The store sees it, gets supplier quotes, and the part is received against this job — the car is the thing that moves, not a slip of paper.'],
        ['A fleet car on account', 'A delivery van from a fleet customer is ready, but the fleet pays monthly.', 'The fleet approved the estimate in its own portal. The job is released on account, and the invoice joins the fleet’s monthly statement.'],
      ],
      portalTitle: 'What you see when you sign in', portalIntro: 'Your workshop, by the people who run it.',
      portal: [['Service advisor', 'Intake, estimates, customer approvals, delivery'], ['Technician', 'Assigned jobs, inspection, job timer, parts requests'], ['Workshop manager', 'Board, bays, quality checks, approvals'], ['Accountant', 'Invoices, payments, journals, VAT'], ['Owner', 'Every branch, every report, every approval ceiling']],
      faq: [
        ['Can I run more than one branch?', 'Yes. Branches share one tenancy, and stock can be transferred between them.'],
        ['Does it handle e-invoicing?', 'It is built for ZATCA Phase 2: UBL 2.1, TLV QR, hash chain and X.509 signature. Production onboarding with Fatoora is in progress.'],
        ['Can I move from Odoo?', 'Accounting follows Odoo’s shape on purpose, and an Odoo import is part of onboarding.'],
      ],
      reg: {
        lede: 'Create your workshop’s account. You become its owner, and you can invite your team once you are in.',
        need: ['Your workshop’s trading name', 'Commercial registration (CR) number', 'VAT number, for e-invoicing', 'Owner’s name, email and mobile number', 'Number of branches and bays'],
        steps: [['Create the account', 'Business name, your name, email, mobile and a password.'], ['Set up the workshop', 'Branches, bays, working hours and price lists.'], ['Invite your team', 'Advisors, technicians and the accountant, each with their role.'], ['Take the first car', 'Check it in. Everything after that follows the six stages.']],
        after: 'You land on your workshop dashboard as its owner.',
      },
    },
    ar: {
      name: 'الورش ومراكز الصيانة', nav: 'الورش',
      short: 'من الاستلام إلى التسليم على أمر عمل واحد، والعميل يوقّع التقدير قبل بدء العمل.',
      tag: 'للورش', h1a: 'ورشة', h1b: 'تفي بوعدها',
      lede: 'من لحظة دخول السيارة إلى لحظة خروجها، <b>كل خطوة مرحلة لها بوابة</b>: العميل يوقّع التقدير قبل أن يبدأ العمل، وفني آخر يفحص الإصلاح، ولا يصدر تصريح الخروج إلا بعد سداد الفاتورة.',
      stats: [['مراحل الخدمة', '6'], ['فحوصات الجودة', '6'], ['الأدوار', '14'], ['اللغات', '2']],
      flowTitle: 'سيارة واحدة، ست مراحل', flowIntro: 'اضغط على أي مرحلة. هذا هو الترتيب الذي يتبعه كل عمل — لا يمكن تخطي مرحلة، وكل مرحلة تسجّل من قام بها.',
      flow: [
        ['الاستلام', 'رقم اللوحة ورقم الهيكل والعدّاد وصور السيارة كما وصلت. رقم الهيكل يملأ الشركة والطراز والسنة، فلا يكتبها أحد من الذاكرة.'],
        ['الفحص', 'فحص منظّم بملاحظاته وصوره مرفقة بأمر العمل، لا بهاتف أحد.'],
        ['التقدير', 'القطع والعمالة مسعّرة ومرسلة إلى هاتف العميل. يوافق برمز لمرة واحدة أو بتوقيع — ولا يبدأ العمل قبل ذلك.'],
        ['الإصلاح', 'تعيين الفنيين، وتوقيت كل بند عمل، وصرف القطع من المخزون على أمر العمل نفسه.'],
        ['فحص الجودة', 'ستة فحوصات قياسية، يقوم بها شخص غير الفني الذي أنجز الإصلاح.'],
        ['التسليم', 'الفاتورة ثم السداد ثم تصريح الخروج. مبني لمتطلبات المرحلة الثانية من الفوترة الإلكترونية لهيئة الزكاة، والقيد المحاسبي تُنشئه الفاتورة نفسها.'],
      ],
      features: [
        ['أوامر العمل واللوحة', 'كل سيارة في الورشة على لوحة واحدة، حسب المرحلة والمرفق والفني — ومن ينتظر ماذا.'],
        ['المواعيد والزيارات المباشرة', 'الأعمال المحجوزة والزيارات المباشرة تمر بالاستلام نفسه، والصور مطلوبة في الحالتين.'],
        ['تقديرات يوقّعها العميل', 'تُرسل إلى الهاتف ويُوافق عليها برمز لمرة واحدة. بلا ورق ولا انتظار لمكالمة.'],
        ['القطع على أمر العمل', 'يُصرف المخزون على أمر العمل المخصص له، فتعرف الفاتورة تكلفتها مسبقًا.'],
        ['الفوترة والحسابات', 'فواتير UBL 2.1 مع رمز QR وسلسلة تجزئة وتوقيع؛ ومحاسبة قريبة من أودو لتكون مألوفة.'],
        ['الفروع والأدوار', 'فروع متعددة على حساب واحد، وأربعة عشر دورًا، وسقوف اعتماد بالريال.'],
      ],
      cases: [
        ['زيارة مباشرة الساعة ٨:١٠', 'عميل يصل دون حجز ومصباح تحذير مضاء في سيارته.', 'يستخدم مستشار الخدمة الاستلام السريع: اللوحة والصور وبيانات رقم الهيكل. يُرفق تقرير OBD بأمر العمل، ويصل التقدير إلى هاتف العميل قبل أن ينهي قهوته.'],
        ['القطعة غير متوفرة', 'تمت الموافقة على التقدير، لكن فحمات الفرامل ليست على الرف.', 'يُنشئ أمر العمل طلب قطع. يراه المستودع، ويجمع عروض الموردين، وتُستلم القطعة على هذا العمل نفسه — السيارة هي ما يتحرك، لا ورقة.'],
        ['سيارة أسطول على الحساب', 'شاحنة توصيل لعميل أسطول جاهزة، لكن الأسطول يدفع شهريًا.', 'وافق الأسطول على التقدير من بوابته. يُسلَّم العمل على الحساب، وتنضم الفاتورة إلى كشف الأسطول الشهري.'],
      ],
      portalTitle: 'ما تراه عند تسجيل الدخول', portalIntro: 'ورشتك، حسب من يديرها.',
      portal: [['مستشار الخدمة', 'الاستلام والتقديرات وموافقات العملاء والتسليم'], ['الفني', 'الأعمال المسندة والفحص والمؤقت وطلبات القطع'], ['مدير الورشة', 'اللوحة والمرافق وفحوصات الجودة والاعتمادات'], ['المحاسب', 'الفواتير والمدفوعات والقيود وضريبة القيمة المضافة'], ['المالك', 'كل فرع وكل تقرير وكل سقف اعتماد']],
      faq: [
        ['هل يمكنني إدارة أكثر من فرع؟', 'نعم. الفروع على حساب واحد، ويمكن نقل المخزون بينها.'],
        ['هل يدعم الفوترة الإلكترونية؟', 'مبني لمتطلبات المرحلة الثانية لهيئة الزكاة: UBL 2.1 ورمز TLV QR وسلسلة التجزئة وتوقيع X.509. والربط الإنتاجي مع منصة فاتورة قيد الإنجاز.'],
        ['هل يمكنني الانتقال من أودو؟', 'المحاسبة تتبع شكل أودو عن قصد، واستيراد بيانات أودو جزء من التهيئة.'],
      ],
      reg: {
        lede: 'أنشئ حساب ورشتك. تصبح مالكه، ويمكنك دعوة فريقك بعد الدخول.',
        need: ['الاسم التجاري للورشة', 'رقم السجل التجاري', 'الرقم الضريبي للفوترة الإلكترونية', 'اسم المالك وبريده ورقم جواله', 'عدد الفروع والمرافق'],
        steps: [['أنشئ الحساب', 'اسم المنشأة واسمك وبريدك وجوالك وكلمة مرور.'], ['جهّز الورشة', 'الفروع والمرافق وساعات العمل وقوائم الأسعار.'], ['ادعُ فريقك', 'مستشارو الخدمة والفنيون والمحاسب، كلٌ بدوره.'], ['استلم أول سيارة', 'سجّل دخولها. كل ما بعد ذلك يتبع المراحل الست.']],
        after: 'تصل إلى لوحة ورشتك بصفتك مالكها.',
      },
    },
  },
  {
    slug: 'parts-stores', key: 'parts', kind: 'parts_store', accent: 'cyan',
    en: {
      name: 'Spare parts stores', nav: 'Parts stores',
      short: 'Stock that adds up, quotes from suppliers, and parts issued to the job they are for.',
      tag: 'For spare parts stores', h1a: 'Stock that', h1b: 'adds up',
      lede: 'On-hand stock is <b>the sum of its movements</b>, so a discrepancy is a missing movement rather than an argument. Every request, quote, order, receipt and return is a step with a name on it.',
      stats: [['Order flow steps', '8'], ['Stock moves', 'Traced'], ['Garages per store', 'Many'], ['Languages', '2']],
      flowTitle: 'From request to returns', flowIntro: 'The eight steps a part goes through. Click one to see what happens there.',
      flow: [
        ['Request', 'A garage or a counter customer asks for a part, identified by VIN rather than by memory.'],
        ['Stock check', 'Your shelves and your other branches are checked before any supplier is.'],
        ['Supplier quotes', 'Quotes requested from your suppliers and compared side by side.'],
        ['Customer approval', 'The price is approved by whoever is paying before anything is ordered.'],
        ['Purchase order', 'A PO with approval routing, so ordering stays within each person’s ceiling.'],
        ['Receive', 'Goods received against the order, with quantities and cost checked.'],
        ['Issue', 'The part leaves stock against the job card or sale it is for.'],
        ['Returns', 'Returns to supplier or from customer, each one a movement with a reason.'],
      ],
      features: [
        ['Stock with minimums', 'Reorder points per item and per branch, so the shelf tells you before it is empty.'],
        ['Supplier quotes', 'Ask several suppliers at once and keep the comparison with the order.'],
        ['Purchase orders', 'Approval routing by amount, and goods received against the PO.'],
        ['Catalogue lookup', 'Parts identified from the vehicle, with catalogues and price lists per supplier.'],
        ['Work with many garages', 'One store account serves many garages, each seeing only its own orders.'],
        ['Invoicing', 'Counter sales and garage orders invoiced, built for ZATCA Phase 2 e-invoicing.'],
      ],
      cases: [
        ['Three garages want the same filter', 'Morning requests from three different garages for one oil filter.', 'Each request is its own line with its own garage. Stock is reserved in order, and the third triggers a reorder because the minimum was crossed.'],
        ['The cheapest quote is not the fastest', 'Two suppliers quote: one cheaper, one in stock today.', 'Both quotes sit next to the request. The garage approves the faster one, and the choice stays on the record.'],
        ['A wrong part comes back', 'A garage returns a part that did not fit.', 'The return is booked with its reason, stock goes back up, and a credit note — never an edited invoice — corrects the bill.'],
      ],
      portalTitle: 'What your team works from', portalIntro: 'Each person sees the part of the store they run.',
      portal: [['Storekeeper', 'Stock, receiving, issuing, transfers'], ['Buyer', 'Quotes, purchase orders, supplier prices'], ['Counter', 'Garage requests, counter sales, returns'], ['Accountant', 'Invoices, credit notes, supplier payments'], ['Owner', 'Branches, stock value, approval ceilings']],
      faq: [
        ['Can garages order from me directly?', 'Yes. A garage on SALIS can send you parts requests, and you answer from your own account.'],
        ['How are corrections made?', 'With credit notes. An issued invoice is never edited.'],
        ['Do I need TecDoc?', 'Catalogue lookup works with your own price lists; licensed catalogue data is connected where available.'],
      ],
      reg: {
        lede: 'Open your store’s account. SALIS reviews new store accounts before they start receiving garage requests.',
        need: ['Store trading name', 'Commercial registration (CR) number', 'VAT number', 'Owner’s name, email and mobile number', 'Branches and the brands you stock'],
        steps: [['Create the account', 'Store name, your name, email, mobile and a password.'], ['Review by SALIS', 'We confirm the business before garages can find you.'], ['Load your stock', 'Import items and opening quantities, set minimums.'], ['Answer requests', 'Garages’ parts requests start arriving in your account.']],
        after: 'You land on your store dashboard as its owner.',
      },
    },
    ar: {
      name: 'متاجر قطع الغيار', nav: 'قطع الغيار',
      short: 'مخزون مضبوط، وعروض من الموردين، وقطع تُصرف على العمل المخصصة له.',
      tag: 'لمتاجر قطع الغيار', h1a: 'مخزون', h1b: 'أرقامه صحيحة',
      lede: 'الرصيد المتوفر هو <b>مجموع حركاته</b>، فأي فرق هو حركة ناقصة لا موضوع جدال. كل طلب وعرض وأمر شراء واستلام ومرتجع خطوة يُسجّل عليها اسم.',
      stats: [['خطوات الطلب', '8'], ['حركات المخزون', 'متتبَّعة'], ['ورش لكل متجر', 'متعددة'], ['اللغات', '2']],
      flowTitle: 'من الطلب إلى المرتجعات', flowIntro: 'الخطوات الثماني التي تمر بها القطعة. اضغط على أي خطوة لترى ما يحدث فيها.',
      flow: [
        ['الطلب', 'ورشة أو عميل عند الكاونتر يطلب قطعة، تُحدَّد من رقم الهيكل لا من الذاكرة.'],
        ['فحص المخزون', 'تُفحص رفوفك وفروعك الأخرى قبل أي مورد.'],
        ['عروض الموردين', 'طلب عروض أسعار من الموردين ومقارنتها جنبًا إلى جنب.'],
        ['موافقة العميل', 'يوافق من سيدفع على السعر قبل طلب أي شيء.'],
        ['أمر الشراء', 'أمر شراء بمسار اعتماد، ليبقى الطلب ضمن سقف كل شخص.'],
        ['الاستلام', 'استلام البضاعة مقابل الأمر، مع مطابقة الكميات والتكلفة.'],
        ['الصرف', 'تخرج القطعة من المخزون على أمر العمل أو البيع المخصصة له.'],
        ['المرتجعات', 'مرتجع إلى المورد أو من العميل، وكلٌ منها حركة بسبب مسجّل.'],
      ],
      features: [
        ['مخزون بحد أدنى', 'نقاط إعادة طلب لكل صنف ولكل فرع، فيُنبهك الرف قبل أن يفرغ.'],
        ['عروض الموردين', 'اطلب من عدة موردين دفعة واحدة واحتفظ بالمقارنة مع الطلب.'],
        ['أوامر الشراء', 'مسار اعتماد حسب المبلغ، واستلام البضاعة مقابل أمر الشراء.'],
        ['البحث في الكتالوج', 'تحديد القطع من بيانات المركبة، مع كتالوجات وقوائم أسعار لكل مورد.'],
        ['العمل مع ورش متعددة', 'حساب متجر واحد يخدم ورشًا كثيرة، وكل ورشة ترى طلباتها فقط.'],
        ['الفوترة', 'فواتير لمبيعات الكاونتر وطلبات الورش، مبنية لمتطلبات المرحلة الثانية لهيئة الزكاة.'],
      ],
      cases: [
        ['ثلاث ورش تريد الفلتر نفسه', 'طلبات صباحية من ثلاث ورش مختلفة لفلتر زيت واحد.', 'كل طلب سطر مستقل بورشته. يُحجز المخزون بالترتيب، والطلب الثالث يُطلق إعادة طلب لأن الحد الأدنى تم تجاوزه.'],
        ['الأرخص ليس الأسرع', 'عرضان من موردين: أحدهما أرخص، والآخر متوفر اليوم.', 'العرضان بجانب الطلب. توافق الورشة على الأسرع، ويبقى الاختيار مسجلًا.'],
        ['قطعة خاطئة تعود', 'ورشة تُرجع قطعة لم تناسب السيارة.', 'يُسجّل المرتجع بسببه، ويرتفع المخزون، وإشعار دائن — لا تعديل فاتورة — يصحح الحساب.'],
      ],
      portalTitle: 'ما يعمل عليه فريقك', portalIntro: 'كل شخص يرى الجزء الذي يديره من المتجر.',
      portal: [['أمين المستودع', 'المخزون والاستلام والصرف والتحويلات'], ['المشتري', 'العروض وأوامر الشراء وأسعار الموردين'], ['الكاونتر', 'طلبات الورش ومبيعات الكاونتر والمرتجعات'], ['المحاسب', 'الفواتير والإشعارات الدائنة ومدفوعات الموردين'], ['المالك', 'الفروع وقيمة المخزون وسقوف الاعتماد']],
      faq: [
        ['هل يمكن للورش الطلب مني مباشرة؟', 'نعم. الورشة على سلس يمكنها إرسال طلبات القطع إليك، وترد أنت من حسابك.'],
        ['كيف تتم التصحيحات؟', 'بالإشعارات الدائنة. الفاتورة الصادرة لا تُعدّل أبدًا.'],
        ['هل أحتاج TecDoc؟', 'البحث في الكتالوج يعمل بقوائم أسعارك، وتُربط بيانات الكتالوجات المرخّصة حيث تتوفر.'],
      ],
      reg: {
        lede: 'افتح حساب متجرك. تراجع سلس حسابات المتاجر الجديدة قبل أن تبدأ باستقبال طلبات الورش.',
        need: ['الاسم التجاري للمتجر', 'رقم السجل التجاري', 'الرقم الضريبي', 'اسم المالك وبريده ورقم جواله', 'الفروع والعلامات التي تتوفر لديك'],
        steps: [['أنشئ الحساب', 'اسم المتجر واسمك وبريدك وجوالك وكلمة مرور.'], ['مراجعة سلس', 'نتأكد من المنشأة قبل أن تجدك الورش.'], ['حمّل مخزونك', 'استورد الأصناف والكميات الافتتاحية وحدد الحد الأدنى.'], ['أجب على الطلبات', 'تبدأ طلبات القطع من الورش بالوصول إلى حسابك.']],
        after: 'تصل إلى لوحة متجرك بصفتك مالكه.',
      },
    },
  },
  {
    slug: 'suppliers', key: 'supplier', kind: 'supplier', accent: 'blue',
    en: {
      name: 'Suppliers & distributors', nav: 'Suppliers',
      short: 'One account, many garages and stores: requests, quotes, orders, delivery and statements.',
      tag: 'For suppliers', h1a: 'One account,', h1b: 'every buyer',
      lede: 'Garages and parts stores on SALIS send their requests to <b>your own supplier portal</b>. You quote, confirm, deliver and get paid from one place — and each buyer sees only what is theirs.',
      stats: [['Portal', 'Your own'], ['Buyers', 'Many'], ['Approval', 'By SALIS'], ['Languages', '2']],
      flowTitle: 'A request, start to paid', flowIntro: 'What happens on your side when a buyer needs a part. Click a step.',
      flow: [
        ['Request arrives', 'A garage or store asks for a part with the vehicle details attached.'],
        ['You quote', 'Price, availability and delivery time, answered from your catalogue.'],
        ['Order confirmed', 'The buyer accepts and the request becomes a purchase order on both sides.'],
        ['Delivery', 'Dispatch and delivery tracked until the buyer receives against the order.'],
        ['Statement', 'Invoices and payments on one statement per buyer.'],
      ],
      features: [
        ['Requests inbox', 'Every request from every buyer in one queue, with the vehicle it is for.'],
        ['Catalogue and price lists', 'Your items and prices, kept current in one place.'],
        ['Orders', 'Confirmed orders with their status from confirmation to receipt.'],
        ['Delivery', 'What is out for delivery, what has arrived, and what is late.'],
        ['Finance', 'Statements, invoices and payments per buyer.'],
        ['Many buyers, one login', 'Each garage and store sees its own orders and nothing next to them.'],
      ],
      cases: [
        ['A request at closing time', 'A garage needs a gearbox mount for tomorrow morning.', 'The request arrives with the VIN. You quote with tomorrow’s delivery slot, the garage accepts, and the order is on both sides before anyone phones.'],
        ['Partial delivery', 'Only four of six items are ready.', 'You deliver four. The buyer receives four against the order, and the remaining two stay open with their own date.'],
        ['Month end', 'A store asks what it owes.', 'Its statement already lists every invoice and payment — the question is answered by a page, not a spreadsheet.'],
      ],
      portalTitle: 'Your supplier portal', portalIntro: 'Six areas, all yours.',
      portal: [['Home', 'Today’s requests, orders and deliveries'], ['Requests', 'Quote or decline'], ['Orders', 'Confirmed orders and their status'], ['Catalogue', 'Items and price lists'], ['Delivery', 'Out, arrived, late'], ['Finance', 'Statements and payments']],
      faq: [
        ['Do I need an invitation from each garage?', 'No. You register once, SALIS approves the account, and one account works with many garages and stores.'],
        ['Can buyers see each other’s prices?', 'No. Each buyer sees only its own requests, quotes and orders.'],
        ['Who approves my account?', 'SALIS reviews every supplier account before it can trade.'],
      ],
      reg: {
        lede: 'Register your supply company. SALIS reviews every supplier account before it can trade with garages and stores.',
        need: ['Company trading name', 'Commercial registration (CR) number', 'VAT number', 'Contact person’s name, email and mobile number', 'Product lines and the regions you deliver to'],
        steps: [['Create the account', 'Company name, your name, email, mobile and a password.'], ['Review by SALIS', 'We confirm the company before buyers can send requests.'], ['Load your catalogue', 'Items, prices and delivery regions.'], ['Start quoting', 'Requests from garages and stores arrive in your portal.']],
        after: 'You land on your supplier portal as its owner.',
      },
    },
    ar: {
      name: 'الموردون والموزعون', nav: 'الموردون',
      short: 'حساب واحد لورش ومتاجر كثيرة: طلبات وعروض وأوامر وتوصيل وكشوف حساب.',
      tag: 'للموردين', h1a: 'حساب واحد', h1b: 'لكل المشترين',
      lede: 'الورش ومتاجر القطع على سلس ترسل طلباتها إلى <b>بوابة المورد الخاصة بك</b>. تُسعّر وتؤكد وتوصّل وتُحصّل من مكان واحد — وكل مشترٍ يرى ما يخصه فقط.',
      stats: [['البوابة', 'خاصة بك'], ['المشترون', 'متعددون'], ['الاعتماد', 'من سلس'], ['اللغات', '2']],
      flowTitle: 'طلب، من البداية إلى السداد', flowIntro: 'ما يحدث عندك عندما يحتاج مشترٍ قطعة. اضغط على أي خطوة.',
      flow: [
        ['وصول الطلب', 'ورشة أو متجر يطلب قطعة مع بيانات المركبة.'],
        ['تقديم العرض', 'السعر والتوفر وموعد التوصيل، من كتالوجك.'],
        ['تأكيد الأمر', 'يقبل المشتري فيصبح الطلب أمر شراء لدى الطرفين.'],
        ['التوصيل', 'تتبّع الشحن والتوصيل حتى يستلم المشتري مقابل الأمر.'],
        ['كشف الحساب', 'الفواتير والمدفوعات في كشف واحد لكل مشترٍ.'],
      ],
      features: [
        ['صندوق الطلبات', 'كل طلب من كل مشترٍ في قائمة واحدة، مع المركبة المخصص لها.'],
        ['الكتالوج وقوائم الأسعار', 'أصنافك وأسعارك محدّثة في مكان واحد.'],
        ['الأوامر', 'الأوامر المؤكدة بحالتها من التأكيد إلى الاستلام.'],
        ['التوصيل', 'ما هو في الطريق، وما وصل، وما تأخر.'],
        ['المالية', 'كشوف الحساب والفواتير والمدفوعات لكل مشترٍ.'],
        ['مشترون كثر، دخول واحد', 'كل ورشة ومتجر يرى أوامره فقط.'],
      ],
      cases: [
        ['طلب وقت الإغلاق', 'ورشة تحتاج قاعدة ناقل حركة لصباح الغد.', 'يصل الطلب برقم الهيكل. تُسعّر بموعد توصيل الغد، فتقبل الورشة، ويصبح الأمر لدى الطرفين قبل أي اتصال.'],
        ['توصيل جزئي', 'أربعة أصناف فقط من ستة جاهزة.', 'تُوصّل أربعة، ويستلمها المشتري مقابل الأمر، ويبقى الصنفان الآخران مفتوحين بموعدهما.'],
        ['نهاية الشهر', 'متجر يسأل كم عليه.', 'كشف حسابه يعرض كل فاتورة وكل دفعة — الجواب صفحة، لا جدول بيانات.'],
      ],
      portalTitle: 'بوابة المورد', portalIntro: 'ستة أقسام، كلها لك.',
      portal: [['الرئيسية', 'طلبات اليوم وأوامره وتوصيلاته'], ['الطلبات', 'تسعير أو اعتذار'], ['الأوامر', 'الأوامر المؤكدة وحالتها'], ['الكتالوج', 'الأصناف وقوائم الأسعار'], ['التوصيل', 'في الطريق، وصل، متأخر'], ['المالية', 'كشوف الحساب والمدفوعات']],
      faq: [
        ['هل أحتاج دعوة من كل ورشة؟', 'لا. تسجّل مرة واحدة، وتعتمد سلس الحساب، ويعمل الحساب الواحد مع ورش ومتاجر كثيرة.'],
        ['هل يرى المشترون أسعار بعضهم؟', 'لا. كل مشترٍ يرى طلباته وعروضه وأوامره فقط.'],
        ['من يعتمد حسابي؟', 'تراجع سلس كل حساب مورد قبل أن يبدأ التعامل.'],
      ],
      reg: {
        lede: 'سجّل شركة التوريد. تراجع سلس كل حساب مورد قبل أن يتعامل مع الورش والمتاجر.',
        need: ['الاسم التجاري للشركة', 'رقم السجل التجاري', 'الرقم الضريبي', 'اسم مسؤول التواصل وبريده وجواله', 'خطوط المنتجات ومناطق التوصيل'],
        steps: [['أنشئ الحساب', 'اسم الشركة واسمك وبريدك وجوالك وكلمة مرور.'], ['مراجعة سلس', 'نتأكد من الشركة قبل أن يرسل المشترون طلباتهم.'], ['حمّل كتالوجك', 'الأصناف والأسعار ومناطق التوصيل.'], ['ابدأ التسعير', 'تصل طلبات الورش والمتاجر إلى بوابتك.']],
        after: 'تصل إلى بوابة المورد بصفتك مالكها.',
      },
    },
  },
  {
    slug: 'fleets', key: 'fleet', kind: 'fleet', accent: 'ember',
    en: {
      name: 'Fleet operators', nav: 'Fleets',
      short: 'Every vehicle, every service request and every estimate approval in your own fleet portal.',
      tag: 'For fleet operators', h1a: 'Your fleet,', h1b: 'off the road for less time',
      lede: 'Request service for any vehicle, <b>approve estimates from your own portal</b>, and pay on account at month end. One fleet account works with many garages, and you decide who may approve what.',
      stats: [['Portal', 'Your own'], ['Garages', 'Many'], ['Billing', 'On account'], ['Languages', '2']],
      flowTitle: 'A vehicle needs service', flowIntro: 'The fleet side of a job. Click a step.',
      flow: [
        ['Request', 'Pick the vehicle, describe the problem, choose a garage in your network.'],
        ['Estimate', 'The garage inspects and sends the estimate to your portal.'],
        ['Approve', 'Your approver signs it off within their limit — or sends it back.'],
        ['Repair', 'Status updates as the job moves through the garage’s stages.'],
        ['Release on account', 'The vehicle leaves without paying at the counter; the invoice joins your statement.'],
        ['Monthly billing', 'One statement per garage, every invoice traceable to an approval.'],
      ],
      features: [
        ['Vehicle register', 'Every vehicle with its plate, VIN, documents and service history.'],
        ['Service requests', 'Raise a request in a minute, to any garage in your network.'],
        ['Approvals', 'Estimates wait for your approver; nothing is fixed that you did not sign off.'],
        ['On-account billing', 'Vehicles are released on account and billed monthly.'],
        ['Maintenance schedules', 'Planned services and document expiry dates, before they are overdue.'],
        ['Fuel logs', 'Fuel records per vehicle alongside its service history.'],
      ],
      cases: [
        ['A van breaks down on a route', 'A delivery van will not start at a customer’s site.', 'Dispatch raises a request from the portal to the nearest garage in the network. The estimate comes back to the same portal, and the approver signs it from a phone.'],
        ['An estimate over the limit', 'A repair is above what the depot manager may approve.', 'The approval goes up to the person whose ceiling covers it. The garage sees "awaiting approval" until then.'],
        ['End of the month', 'Finance needs one figure per garage.', 'Each garage’s statement lists the jobs, the approvals and the invoices — every riyal traceable to a signature.'],
      ],
      portalTitle: 'Your fleet portal', portalIntro: 'Six areas, all yours.',
      portal: [['Home', 'Vehicles off the road, approvals waiting'], ['Vehicles', 'Register, documents, history'], ['Request service', 'New requests to any garage'], ['Approvals', 'Estimates waiting for you'], ['Billing', 'Statements and invoices per garage'], ['Settings', 'Approvers, limits, users']],
      faq: [
        ['Do my vehicles have to use one garage?', 'No. One fleet account works with many garages.'],
        ['Can drivers approve repairs?', 'Only the people you set as approvers, within the limits you set.'],
        ['Do we pay per job?', 'Vehicles can be released on account and billed monthly.'],
      ],
      reg: {
        lede: 'Register your fleet company. SALIS reviews fleet accounts, then you add vehicles and choose your garages.',
        need: ['Company trading name', 'Commercial registration (CR) number', 'VAT number', 'Fleet manager’s name, email and mobile number', 'Number of vehicles and the cities they run in'],
        steps: [['Create the account', 'Company name, your name, email, mobile and a password.'], ['Review by SALIS', 'We confirm the company before garages can bill it on account.'], ['Add your vehicles', 'Import plates and VINs, and attach documents.'], ['Set approvers', 'Who approves estimates, and up to how much.']],
        after: 'You land on your fleet portal as its owner.',
      },
    },
    ar: {
      name: 'شركات الأساطيل', nav: 'الأساطيل',
      short: 'كل مركبة وكل طلب صيانة وكل اعتماد تقدير في بوابة الأسطول الخاصة بك.',
      tag: 'لشركات الأساطيل', h1a: 'أسطولك', h1b: 'أقل وقتًا خارج الخدمة',
      lede: 'اطلب الصيانة لأي مركبة، <b>واعتمد التقديرات من بوابتك</b>، وادفع على الحساب في نهاية الشهر. حساب أسطول واحد يعمل مع ورش كثيرة، وأنت تحدد من يعتمد ماذا.',
      stats: [['البوابة', 'خاصة بك'], ['الورش', 'متعددة'], ['الفوترة', 'على الحساب'], ['اللغات', '2']],
      flowTitle: 'مركبة تحتاج صيانة', flowIntro: 'جانب الأسطول من العمل. اضغط على أي خطوة.',
      flow: [
        ['الطلب', 'اختر المركبة، وصِف المشكلة، واختر ورشة من شبكتك.'],
        ['التقدير', 'تفحص الورشة وترسل التقدير إلى بوابتك.'],
        ['الاعتماد', 'يعتمده المسؤول ضمن حدّه — أو يعيده.'],
        ['الإصلاح', 'تتحدث الحالة مع انتقال العمل بين مراحل الورشة.'],
        ['التسليم على الحساب', 'تخرج المركبة دون دفع عند الكاونتر؛ وتنضم الفاتورة إلى كشفك.'],
        ['الفوترة الشهرية', 'كشف واحد لكل ورشة، وكل فاتورة مرتبطة باعتماد.'],
      ],
      features: [
        ['سجل المركبات', 'كل مركبة بلوحتها ورقم هيكلها ووثائقها وسجل صيانتها.'],
        ['طلبات الصيانة', 'ارفع طلبًا في دقيقة، إلى أي ورشة في شبكتك.'],
        ['الاعتمادات', 'التقديرات تنتظر المسؤول؛ لا يُصلح شيء لم توافق عليه.'],
        ['الفوترة على الحساب', 'تُسلّم المركبات على الحساب وتُفوتر شهريًا.'],
        ['جداول الصيانة', 'الصيانة المخططة وتواريخ انتهاء الوثائق، قبل أن تتأخر.'],
        ['سجلات الوقود', 'سجلات الوقود لكل مركبة بجانب سجل صيانتها.'],
      ],
      cases: [
        ['شاحنة تتعطل على الطريق', 'شاحنة توصيل لا تعمل عند موقع عميل.', 'يرفع قسم التشغيل طلبًا من البوابة إلى أقرب ورشة في الشبكة. يعود التقدير إلى البوابة نفسها، ويعتمده المسؤول من هاتفه.'],
        ['تقدير يتجاوز الحد', 'إصلاح أعلى مما يحق لمدير الموقع اعتماده.', 'يصعد الاعتماد إلى من يغطي سقفه المبلغ. وترى الورشة "بانتظار الاعتماد" حتى ذلك الحين.'],
        ['نهاية الشهر', 'المالية تحتاج رقمًا واحدًا لكل ورشة.', 'كشف كل ورشة يعرض الأعمال والاعتمادات والفواتير — كل ريال مرتبط بتوقيع.'],
      ],
      portalTitle: 'بوابة الأسطول', portalIntro: 'ستة أقسام، كلها لك.',
      portal: [['الرئيسية', 'المركبات خارج الخدمة والاعتمادات المنتظرة'], ['المركبات', 'السجل والوثائق والتاريخ'], ['طلب صيانة', 'طلبات جديدة لأي ورشة'], ['الاعتمادات', 'تقديرات بانتظارك'], ['الفوترة', 'كشوف الحساب والفواتير لكل ورشة'], ['الإعدادات', 'المعتمدون والحدود والمستخدمون']],
      faq: [
        ['هل يجب أن تستخدم مركباتي ورشة واحدة؟', 'لا. حساب الأسطول الواحد يعمل مع ورش كثيرة.'],
        ['هل يمكن للسائقين اعتماد الإصلاحات؟', 'فقط من تحددهم كمعتمدين، وضمن الحدود التي تضعها.'],
        ['هل ندفع لكل عمل؟', 'يمكن تسليم المركبات على الحساب وفوترتها شهريًا.'],
      ],
      reg: {
        lede: 'سجّل شركة الأسطول. تراجع سلس حسابات الأساطيل، ثم تضيف مركباتك وتختار ورشك.',
        need: ['الاسم التجاري للشركة', 'رقم السجل التجاري', 'الرقم الضريبي', 'اسم مدير الأسطول وبريده وجواله', 'عدد المركبات والمدن التي تعمل فيها'],
        steps: [['أنشئ الحساب', 'اسم الشركة واسمك وبريدك وجوالك وكلمة مرور.'], ['مراجعة سلس', 'نتأكد من الشركة قبل أن تفوترها الورش على الحساب.'], ['أضف مركباتك', 'استورد اللوحات وأرقام الهياكل وأرفق الوثائق.'], ['حدد المعتمدين', 'من يعتمد التقديرات، وحتى أي مبلغ.']],
        after: 'تصل إلى بوابة الأسطول بصفتك مالكها.',
      },
    },
  },
  {
    slug: 'insurers', key: 'insurer', kind: 'insurer', accent: 'cyan',
    en: {
      name: 'Insurance companies', nav: 'Insurers',
      short: 'Motor-repair authorization between insurer and garage: survey, approve, repair, settle.',
      tag: 'For insurance companies', h1a: 'Repair claims,', h1b: 'authorized in one thread',
      lede: 'A motor claim becomes <b>one shared record between you and the garage</b>: the survey, the estimate you authorize, the repair, and the settlement. No faxed estimates, no lost photos, no second system to re-key.',
      stats: [['Portal', 'Your own'], ['Garages', 'Your network'], ['Settlement', 'On account'], ['Languages', '2']],
      flowTitle: 'From claim to settlement', flowIntro: 'The motor-repair authorization workflow. Click a step.',
      flow: [
        ['Claim', 'The claim arrives with the vehicle, the policy reference and the garage it is at.'],
        ['Survey', 'Your surveyor records damage and photos against the claim.'],
        ['Authorize estimate', 'The garage’s estimate waits for your approval, line by line.'],
        ['Repair', 'The garage repairs what was authorized, and you see each stage.'],
        ['Release', 'The vehicle is released to the policyholder on your account.'],
        ['Settle', 'The invoice matches the authorization; payment is recorded against it.'],
      ],
      features: [
        ['Claims queue', 'Every open repair claim with its garage, vehicle and stage.'],
        ['Surveys', 'Damage, photos and the surveyor’s notes on the claim itself.'],
        ['Line-by-line authorization', 'Approve, reduce or reject estimate lines, and the garage sees why.'],
        ['Garage network', 'The garages you work with, and their open claims.'],
        ['Payments', 'Settlements recorded against the invoice and the authorization.'],
        ['Audit trail', 'Who changed what, when, from what, to what — on every claim.'],
      ],
      cases: [
        ['A rear-end collision', 'A policyholder’s car is towed to a garage in your network.', 'The garage opens the claim. Your surveyor adds photos and findings the same day, and the estimate is waiting in your queue.'],
        ['One line too many', 'The estimate includes a part the survey did not find damaged.', 'You authorize every line except that one, with a note. The garage repairs what was approved.'],
        ['Settling the month', 'Finance needs to pay the network.', 'Each invoice already sits next to the authorization it came from, so settling is matching, not checking.'],
      ],
      portalTitle: 'Your insurer portal', portalIntro: 'Everything a claim needs, in seven areas.',
      portal: [['Home', 'Claims waiting for you'], ['Claims', 'Open and closed claims'], ['Claim detail', 'Survey, estimate, stages'], ['Survey', 'Damage and photos'], ['Network', 'Your garages'], ['Payments', 'Settlements'], ['Settings', 'Users and approval limits']],
      faq: [
        ['Is this a claims marketplace?', 'No. It is the repair-authorization link between you and the garages you already work with.'],
        ['Can we reduce an estimate?', 'Yes, line by line, with a reason the garage sees.'],
        ['Who is the vehicle released to?', 'The policyholder, on your account, once repair and quality check are done.'],
      ],
      reg: {
        lede: 'Register your insurance company. SALIS reviews insurer accounts before garages can open claims with you.',
        need: ['Company trading name', 'Commercial registration (CR) number', 'VAT number', 'Claims manager’s name, email and mobile number', 'The garages you already work with'],
        steps: [['Create the account', 'Company name, your name, email, mobile and a password.'], ['Review by SALIS', 'We confirm the company before claims can be opened.'], ['Build your network', 'Invite or connect the garages you work with.'], ['Set approvers', 'Surveyors and approvers, with their limits.']],
        after: 'You land on your insurer portal as its owner.',
      },
    },
    ar: {
      name: 'شركات التأمين', nav: 'التأمين',
      short: 'اعتماد إصلاح المركبات بين شركة التأمين والورشة: معاينة، اعتماد، إصلاح، تسوية.',
      tag: 'لشركات التأمين', h1a: 'مطالبات الإصلاح', h1b: 'تُعتمد في مسار واحد',
      lede: 'مطالبة المركبة تصبح <b>سجلًا واحدًا مشتركًا بينك وبين الورشة</b>: المعاينة، والتقدير الذي تعتمده، والإصلاح، والتسوية. بلا تقديرات بالفاكس، ولا صور ضائعة، ولا نظام ثانٍ لإعادة الإدخال.',
      stats: [['البوابة', 'خاصة بك'], ['الورش', 'شبكتك'], ['التسوية', 'على الحساب'], ['اللغات', '2']],
      flowTitle: 'من المطالبة إلى التسوية', flowIntro: 'مسار اعتماد إصلاح المركبات. اضغط على أي خطوة.',
      flow: [
        ['المطالبة', 'تصل المطالبة بالمركبة ورقم الوثيقة والورشة الموجودة فيها.'],
        ['المعاينة', 'يسجّل المعاين الأضرار والصور على المطالبة.'],
        ['اعتماد التقدير', 'ينتظر تقدير الورشة اعتمادك، بندًا بندًا.'],
        ['الإصلاح', 'تُصلح الورشة ما تم اعتماده، وترى كل مرحلة.'],
        ['التسليم', 'تُسلَّم المركبة لحامل الوثيقة على حسابك.'],
        ['التسوية', 'تطابق الفاتورة الاعتماد؛ ويُسجّل السداد مقابلها.'],
      ],
      features: [
        ['قائمة المطالبات', 'كل مطالبة إصلاح مفتوحة بورشتها ومركبتها ومرحلتها.'],
        ['المعاينات', 'الأضرار والصور وملاحظات المعاين على المطالبة نفسها.'],
        ['اعتماد بندًا بندًا', 'اعتمد بنود التقدير أو خفّضها أو ارفضها، وترى الورشة السبب.'],
        ['شبكة الورش', 'الورش التي تتعامل معها ومطالباتها المفتوحة.'],
        ['المدفوعات', 'التسويات مسجّلة مقابل الفاتورة والاعتماد.'],
        ['سجل التدقيق', 'من غيّر ماذا، ومتى، ومن أي قيمة، إلى أي قيمة — في كل مطالبة.'],
      ],
      cases: [
        ['اصطدام من الخلف', 'سيارة حامل وثيقة تُسحب إلى ورشة في شبكتك.', 'تفتح الورشة المطالبة. يضيف معاينك الصور والملاحظات في اليوم نفسه، والتقدير ينتظر في قائمتك.'],
        ['بند زائد', 'التقدير يتضمن قطعة لم تُظهر المعاينة تضررها.', 'تعتمد كل البنود عدا ذلك البند، مع ملاحظة. وتُصلح الورشة ما تم اعتماده.'],
        ['تسوية الشهر', 'المالية تحتاج للدفع لشبكة الورش.', 'كل فاتورة بجانب الاعتماد الذي صدرت عنه، فالتسوية مطابقة لا تدقيق.'],
      ],
      portalTitle: 'بوابة شركة التأمين', portalIntro: 'كل ما تحتاجه المطالبة، في سبعة أقسام.',
      portal: [['الرئيسية', 'مطالبات بانتظارك'], ['المطالبات', 'المفتوحة والمغلقة'], ['تفاصيل المطالبة', 'المعاينة والتقدير والمراحل'], ['المعاينة', 'الأضرار والصور'], ['الشبكة', 'ورشك'], ['المدفوعات', 'التسويات'], ['الإعدادات', 'المستخدمون وحدود الاعتماد']],
      faq: [
        ['هل هذا سوق مطالبات؟', 'لا. إنه رابط اعتماد الإصلاح بينك وبين الورش التي تتعامل معها أصلًا.'],
        ['هل يمكننا تخفيض التقدير؟', 'نعم، بندًا بندًا، مع سبب تراه الورشة.'],
        ['لمن تُسلّم المركبة؟', 'لحامل الوثيقة، على حسابك، بعد اكتمال الإصلاح وفحص الجودة.'],
      ],
      reg: {
        lede: 'سجّل شركة التأمين. تراجع سلس حسابات شركات التأمين قبل أن تفتح الورش مطالبات معك.',
        need: ['الاسم التجاري للشركة', 'رقم السجل التجاري', 'الرقم الضريبي', 'اسم مدير المطالبات وبريده وجواله', 'الورش التي تتعامل معها حاليًا'],
        steps: [['أنشئ الحساب', 'اسم الشركة واسمك وبريدك وجوالك وكلمة مرور.'], ['مراجعة سلس', 'نتأكد من الشركة قبل فتح المطالبات.'], ['ابنِ شبكتك', 'ادعُ الورش التي تتعامل معها أو اربطها.'], ['حدد المعتمدين', 'المعاينون والمعتمدون، بحدودهم.']],
        after: 'تصل إلى بوابة شركة التأمين بصفتك مالكها.',
      },
    },
  },
  {
    slug: 'car-owners', key: 'owner', kind: null, accent: 'blue',
    en: {
      name: 'Car owners', nav: 'Car owners',
      short: 'Book a garage, follow the repair, approve the estimate and pay — from your phone.',
      tag: 'For car owners', h1a: 'Your car,', h1b: 'in your pocket',
      lede: 'Pick a garage on the map, book a time, and <b>approve the estimate on your phone</b> before any work starts. You see every stage of the repair, pay when it is done, and keep the service history.',
      stats: [['Approval', 'One-time code'], ['Repair', 'Stage by stage'], ['History', 'Kept'], ['Languages', '2']],
      flowTitle: 'Your visit, step by step', flowIntro: 'What the SALIS customer app does for you. Click a step.',
      flow: [
        ['Find a garage', 'Garages on SALIS on a map, with what each one offers.'],
        ['Book', 'Choose a time, add your car and describe the problem.'],
        ['Approve', 'The estimate arrives on your phone. Nothing starts until you approve it with a one-time code.'],
        ['Track', 'See your car move through inspection, repair and quality check.'],
        ['Pay', 'Pay the invoice, then collect your car.'],
        ['Rate', 'Rate the visit. The service record stays in your history.'],
      ],
      features: [
        ['Garages near you', 'Choose from garages on SALIS, on a map.'],
        ['Bookings', 'Book, move or cancel a visit yourself.'],
        ['You approve first', 'No work starts until you approve the estimate.'],
        ['Live status', 'Know where your car is in the repair without calling.'],
        ['Invoices and payment', 'Your invoices in one place, built for ZATCA Phase 2 e-invoicing.'],
        ['Service history', 'Every visit, part and invoice for each of your cars.'],
      ],
      cases: [
        ['A noise on the way to work', 'Your car makes a new sound and you do not know a garage.', 'You open the app, pick a garage nearby with a free slot this afternoon, and describe the noise.'],
        ['The estimate is more than you hoped', 'The garage finds a second problem.', 'Both items arrive on your phone. You approve the urgent one now and leave the other for next month.'],
        ['Selling the car', 'A buyer asks how it was maintained.', 'Your service history shows every visit and invoice for that car.'],
      ],
      portalTitle: 'What is in the app', portalIntro: 'Five things, for every car you own.',
      portal: [['Book', 'Garages, times, your cars'], ['Track', 'Your car’s stage, live'], ['Approve', 'Estimates waiting for you'], ['Pay', 'Invoices and payments'], ['Rate', 'Your visits and your history']],
      faq: [
        ['Does it cost anything?', 'The account is free for car owners. You pay the garage for the work.'],
        ['Can a garage start without my approval?', 'No. Work starts only after you approve the estimate.'],
        ['Can I add more than one car?', 'Yes, each with its own history.'],
      ],
      reg: {
        lede: 'Create your free account with your mobile number, and choose the garage you want to use.',
        need: ['Your name', 'Your mobile number, for the one-time code', 'Your car’s plate number', 'The city you are in'],
        steps: [['Enter your details', 'Name and mobile number.'], ['Pick a garage', 'Choose it on the map.'], ['Confirm the code', 'A one-time code is sent to your phone.'], ['Add your car', 'Then book your first visit.']],
        after: 'You land in your customer account, ready to book.',
      },
    },
    ar: {
      name: 'ملاك السيارات', nav: 'ملاك السيارات',
      short: 'احجز ورشة، وتابع الإصلاح، ووافق على التقدير وادفع — من هاتفك.',
      tag: 'لملاك السيارات', h1a: 'سيارتك', h1b: 'في جيبك',
      lede: 'اختر ورشة على الخريطة، واحجز موعدًا، <b>ووافق على التقدير من هاتفك</b> قبل بدء أي عمل. ترى كل مرحلة من الإصلاح، وتدفع عند الانتهاء، ويبقى سجل الصيانة معك.',
      stats: [['الموافقة', 'رمز لمرة واحدة'], ['الإصلاح', 'مرحلة بمرحلة'], ['السجل', 'محفوظ'], ['اللغات', '2']],
      flowTitle: 'زيارتك خطوة بخطوة', flowIntro: 'ما يفعله لك تطبيق سلس للعملاء. اضغط على أي خطوة.',
      flow: [
        ['اعثر على ورشة', 'ورش سلس على الخريطة، مع ما تقدمه كل واحدة.'],
        ['احجز', 'اختر موعدًا، وأضف سيارتك، وصِف المشكلة.'],
        ['وافق', 'يصل التقدير إلى هاتفك. لا يبدأ شيء حتى توافق برمز لمرة واحدة.'],
        ['تابع', 'شاهد سيارتك تنتقل بين الفحص والإصلاح وفحص الجودة.'],
        ['ادفع', 'ادفع الفاتورة ثم استلم سيارتك.'],
        ['قيّم', 'قيّم الزيارة. ويبقى سجل الخدمة في تاريخك.'],
      ],
      features: [
        ['ورش قريبة منك', 'اختر من ورش سلس على الخريطة.'],
        ['الحجوزات', 'احجز زيارتك أو غيّر موعدها أو ألغها بنفسك.'],
        ['موافقتك أولًا', 'لا يبدأ أي عمل قبل موافقتك على التقدير.'],
        ['حالة مباشرة', 'اعرف أين وصلت سيارتك في الإصلاح دون اتصال.'],
        ['الفواتير والدفع', 'فواتيرك في مكان واحد، مبنية لمتطلبات المرحلة الثانية لهيئة الزكاة.'],
        ['سجل الصيانة', 'كل زيارة وقطعة وفاتورة لكل سيارة تملكها.'],
      ],
      cases: [
        ['صوت في الطريق إلى العمل', 'سيارتك تُصدر صوتًا جديدًا ولا تعرف ورشة.', 'تفتح التطبيق، وتختار ورشة قريبة لديها موعد بعد الظهر، وتصف الصوت.'],
        ['التقدير أعلى مما توقعت', 'الورشة تجد مشكلة ثانية.', 'يصل البندان إلى هاتفك. توافق على العاجل الآن وتؤجل الآخر للشهر القادم.'],
        ['بيع السيارة', 'مشترٍ يسأل كيف كانت تُصان.', 'سجل الصيانة يعرض كل زيارة وفاتورة لتلك السيارة.'],
      ],
      portalTitle: 'ما في التطبيق', portalIntro: 'خمسة أشياء، لكل سيارة تملكها.',
      portal: [['احجز', 'الورش والمواعيد وسياراتك'], ['تابع', 'مرحلة سيارتك مباشرة'], ['وافق', 'تقديرات بانتظارك'], ['ادفع', 'الفواتير والمدفوعات'], ['قيّم', 'زياراتك وسجلك']],
      faq: [
        ['هل هناك تكلفة؟', 'الحساب مجاني لملاك السيارات. تدفع للورشة مقابل العمل.'],
        ['هل تبدأ الورشة دون موافقتي؟', 'لا. يبدأ العمل فقط بعد موافقتك على التقدير.'],
        ['هل يمكنني إضافة أكثر من سيارة؟', 'نعم، ولكل سيارة سجلها.'],
      ],
      reg: {
        lede: 'أنشئ حسابك المجاني برقم جوالك، واختر الورشة التي تريد التعامل معها.',
        need: ['اسمك', 'رقم جوالك، لرمز التحقق', 'رقم لوحة سيارتك', 'المدينة التي أنت فيها'],
        steps: [['أدخل بياناتك', 'الاسم ورقم الجوال.'], ['اختر ورشة', 'من الخريطة.'], ['أكّد الرمز', 'يُرسل رمز لمرة واحدة إلى هاتفك.'], ['أضف سيارتك', 'ثم احجز زيارتك الأولى.']],
        after: 'تصل إلى حساب العميل، جاهزًا للحجز.',
      },
    },
  },
]

/* ── Shared UI strings ──────────────────────────────────────────────── */
const UI = {
  en: {
    hubTitle: 'Who it’s for', hubNav: 'Industries', siteName: 'SALIS AUTO 2030',
    hubTag: 'Who it’s for', hubH1a: 'Every side', hubH1b: 'of the repair',
    hubLede: 'A repair involves more than a garage: the store with the part, the supplier behind it, the fleet or insurer paying for it, and the person who owns the car. <b>Each of them gets its own account and its own view</b>, connected to the same job.',
    hubStats: [['Business types', '5'], ['Plus', 'Car owners'], ['Accounts', 'Separate'], ['Languages', '2']],
    whoTag: '01 — Choose yours', whoH: 'Six ways in', whoP: 'Each has its own page and its own registration. Open the one that describes you.',
    explore: 'Explore', register: 'Register',
    cmpTag: '02 — Side by side', cmpH: 'What each one gets', cmpP: 'Every account is separate. Partners see only the work that involves them.',
    cmpCols: ['Own account', 'Where they work', 'Works with many garages', 'Reviewed by SALIS', 'Sign-up'],
    yes: 'Yes', no: '—', orgForm: 'Business form', ownerForm: 'Mobile + code', ownApp: 'Customer app', workshopApp: 'SALIS app', portalWord: 'Own portal',
    howTag: '03 — How it connects', howH: 'One job, many sides', howP: 'The job card is the shared record. Each party acts on its own part of it.',
    how: [['The car arrives', 'The garage opens a job card — booked by the owner, sent by a fleet, or towed in on an insurance claim.'], ['Someone approves', 'The owner, the fleet or the insurer approves the estimate from their own account.'], ['The part is found', 'A parts store or supplier quotes and delivers against the job.'], ['Everyone is billed correctly', 'The owner pays, or the invoice goes on the fleet’s or insurer’s account.']],
    tagFlow: '01 — See it work', tagFeat: '02 — What you get', tagCase: '03 — Scenarios', tagPortal: '04 — Your view', tagFaq: '05 — Questions', tagJoin: '06 — Start',
    featH: 'Features', caseH: 'How it plays out', caseP: 'Typical situations, described step by step. These are scenarios, not customer stories.',
    situation: 'Situation', withSalis: 'With SALIS', area: 'Area', what: 'What it covers',
    joinH: 'Ready to start?', joinP: 'Registration takes a few minutes. Questions first? Book a demo and talk to a person.',
    regBtn: 'Register', demoBtn: 'Book a demo', allBtn: 'All industries',
    regTag: 'Register', regNeedTag: '01 — Before you start', regNeedH: 'What you will need', regNeedP: 'Tick what you have ready. Nothing on this page is sent anywhere — it is your checklist.',
    regReady: 'ready', regStepsTag: '02 — What happens', regStepsH: 'Four steps',
    regGoTag: '03 — Continue', regGoH: 'Create your account', regGoP: 'The secure form opens in the SALIS app, with your business type already selected.',
    regContinue: 'Continue to registration', regSignIn: 'I already have an account', regBack: 'Back to the page',
    regAfter: 'After registering', regLanding: 'Read the page first',
    realFoot: 'This page describes the product as it ships today.',
    stepWord: 'Step', caseWord: 'Scenario',
  },
  ar: {
    hubTitle: 'لمن سلس', hubNav: 'القطاعات', siteName: 'سلس أوتو ٢٠٣٠',
    hubTag: 'لمن سلس', hubH1a: 'كل أطراف', hubH1b: 'عملية الإصلاح',
    hubLede: 'الإصلاح يشمل أكثر من ورشة: المتجر الذي لديه القطعة، والمورد خلفه، والأسطول أو شركة التأمين التي تدفع، وصاحب السيارة. <b>لكلٍ منهم حسابه الخاص وواجهته الخاصة</b>، مرتبطة بالعمل نفسه.',
    hubStats: [['أنواع المنشآت', '5'], ['إضافة إلى', 'ملاك السيارات'], ['الحسابات', 'منفصلة'], ['اللغات', '2']],
    whoTag: '٠١ — اختر ما يناسبك', whoH: 'ستة مداخل', whoP: 'لكلٍ منها صفحته وتسجيله. افتح ما يصفك.',
    explore: 'استكشف', register: 'سجّل',
    cmpTag: '٠٢ — جنبًا إلى جنب', cmpH: 'ما يحصل عليه كلٌ منهم', cmpP: 'كل حساب منفصل. الشركاء يرون فقط العمل الذي يخصهم.',
    cmpCols: ['حساب خاص', 'أين يعملون', 'يعمل مع ورش كثيرة', 'مراجعة من سلس', 'التسجيل'],
    yes: 'نعم', no: '—', orgForm: 'نموذج المنشأة', ownerForm: 'الجوال + رمز', ownApp: 'تطبيق العملاء', workshopApp: 'تطبيق سلس', portalWord: 'بوابة خاصة',
    howTag: '٠٣ — كيف يترابط', howH: 'عمل واحد وأطراف كثيرة', howP: 'أمر العمل هو السجل المشترك. وكل طرف يعمل على الجزء الخاص به.',
    how: [['تصل السيارة', 'تفتح الورشة أمر عمل — بحجز من المالك، أو بطلب من أسطول، أو بسحب على مطالبة تأمين.'], ['أحدهم يعتمد', 'المالك أو الأسطول أو شركة التأمين يعتمد التقدير من حسابه.'], ['تُوفَّر القطعة', 'متجر قطع أو مورد يُسعّر ويوصّل مقابل العمل.'], ['كلٌ يُفوتر بشكل صحيح', 'يدفع المالك، أو تُسجّل الفاتورة على حساب الأسطول أو شركة التأمين.']],
    tagFlow: '٠١ — شاهده يعمل', tagFeat: '٠٢ — ما تحصل عليه', tagCase: '٠٣ — سيناريوهات', tagPortal: '٠٤ — واجهتك', tagFaq: '٠٥ — أسئلة', tagJoin: '٠٦ — ابدأ',
    featH: 'المزايا', caseH: 'كيف يجري الأمر', caseP: 'مواقف معتادة موصوفة خطوة بخطوة. هذه سيناريوهات، لا قصص عملاء.',
    situation: 'الموقف', withSalis: 'مع سلس', area: 'القسم', what: 'ما يغطيه',
    joinH: 'جاهز للبدء؟', joinP: 'التسجيل يستغرق دقائق. لديك أسئلة أولًا؟ احجز عرضًا وتحدث مع شخص.',
    regBtn: 'سجّل', demoBtn: 'احجز عرضًا', allBtn: 'كل القطاعات',
    regTag: 'التسجيل', regNeedTag: '٠١ — قبل أن تبدأ', regNeedH: 'ما ستحتاجه', regNeedP: 'ضع علامة على ما هو جاهز لديك. لا يُرسل شيء من هذه الصفحة — إنها قائمتك.',
    regReady: 'جاهز', regStepsTag: '٠٢ — ما يحدث', regStepsH: 'أربع خطوات',
    regGoTag: '٠٣ — متابعة', regGoH: 'أنشئ حسابك', regGoP: 'يفتح النموذج الآمن في تطبيق سلس، ونوع منشأتك محدد مسبقًا.',
    regContinue: 'المتابعة إلى التسجيل', regSignIn: 'لدي حساب بالفعل', regBack: 'العودة إلى الصفحة',
    regAfter: 'بعد التسجيل', regLanding: 'اقرأ الصفحة أولًا',
    realFoot: 'تصف هذه الصفحة المنتج كما يُشحن اليوم.',
    stepWord: 'خطوة', caseWord: 'سيناريو',
  },
}

/* ── Page shell ─────────────────────────────────────────────────────── */
function shell(lang, { title, description, accent, slug, body, script = true }) {
  const ar = lang === 'ar'
  const up = ar ? '../' : ''
  const logo = ar ? '../../assets/logo-blue-orange.png' : '../assets/logo-blue-orange.png'
  return `<!doctype html>
<html lang="${lang}" dir="${ar ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
<meta name="theme-color" content="#05070E" />
<link rel="icon" href="${logo}" />
<link rel="stylesheet" href="${up}os.css" />
</head>
<body data-real${slug ? ` data-biz="${slug}"` : ''} class="acc-${accent}">

<!-- Generated by app/scripts/build-2030-industries.mjs — edit the copy there. -->
<main>
${body}
</main>

<script src="${up}os.js"></script>
${script ? `<script src="${up}p-biz.js"></script>\n` : ''}</body>
</html>
`
}

const n = (lang, s) => (lang === 'ar' ? arNum(s) : s)
const tagNum = (lang, i) => n(lang, String(i).padStart(2, '0'))
const statsHtml = (lang, stats) =>
  `<div class="stats two">${stats.map(([k, v]) => `<div><div class="k">${esc(k)}</div><div class="v${/^[0-9]+$/.test(v) ? '' : ' word'}">${esc(n(lang, v))}</div></div>`).join('')}</div>`

/* App routes are linked relative to the page, never from '/': the app may be
   served under a base path (GitHub Pages builds set VITE_BASE_PATH=/<repo>/),
   and the 2030 site always sits one folder (EN) or two (AR) below the app's
   root — the same reason os.js links '../../login' rather than '/login'. */
const appRoot = (lang) => (lang === 'ar' ? '../../' : '../')
function regHref(b, lang) {
  return appRoot(lang) + (b.kind ? `register?kind=${b.kind}` : 'customer-register')
}

/* ── Hub ────────────────────────────────────────────────────────────── */
function hub(lang) {
  const u = UI[lang]
  const tiles = BIZ.map((b, i) => {
    const c = b[lang]
    return `    <article class="panel biz-tile acc-${b.accent} rise">
      <i class="corner tl"></i><i class="corner br"></i>
      <div class="biz-tile-head">${icon(b.key, 'biz-ico')}<span class="tag">${tagNum(lang, i + 1)}</span></div>
      <h3>${esc(c.name)}</h3>
      <p>${esc(c.short)}</p>
      <div class="biz-tile-actions">
        <a class="btn" href="for-${b.slug}.html">${esc(u.explore)} <span aria-hidden="true">${lang === 'ar' ? '&larr;' : '&rarr;'}</span></a>
        <a class="btn ghost" href="register-${b.slug}.html">${esc(u.register)}</a>
      </div>
    </article>`
  }).join('\n')

  const portalYes = (b) => (b.kind && b.kind !== 'garage' && b.kind !== 'parts_store' ? u.portalWord : b.kind ? u.workshopApp : u.ownApp)
  const rows = BIZ.map((b) => {
    const c = b[lang]
    const many = b.kind && b.kind !== 'garage' ? u.yes : u.no
    const reviewed = b.kind && b.kind !== 'garage' ? u.yes : u.no
    return `<tr><th><a href="for-${b.slug}.html">${esc(c.name)}</a></th><td>${u.yes}</td><td>${esc(portalYes(b))}</td><td>${many}</td><td>${reviewed}</td><td>${esc(b.kind ? u.orgForm : u.ownerForm)}</td></tr>`
  }).join('\n          ')

  const body = `
<section id="top" data-label="${esc(u.hubTitle.toUpperCase())}" class="masthead">
  <div class="masthead-grid">
    <div>
      <span class="tag rise">${esc(u.hubTag)}</span>
      <h1 class="rise"><span class="thin">${esc(u.hubH1a)}</span> ${esc(u.hubH1b)}</h1>
      <p class="lede rise">${u.hubLede}</p>
    </div>
    <div class="rise">${statsHtml(lang, u.hubStats)}</div>
  </div>
</section>

<div class="rule"></div>

<section id="who" data-label="${esc(u.whoH.toUpperCase())}">
  <div class="sec-head rise">
    <span class="tag">${esc(u.whoTag)}</span>
    <h2>${esc(u.whoH)}</h2>
    <p>${esc(u.whoP)}</p>
  </div>
  <div class="biz-tiles">
${tiles}
  </div>
</section>

<div class="rule"></div>

<section id="compare" data-label="${esc(u.cmpH.toUpperCase())}">
  <div class="sec-head rise">
    <span class="tag">${esc(u.cmpTag)}</span>
    <h2>${esc(u.cmpH)}</h2>
    <p>${esc(u.cmpP)}</p>
  </div>
  <div class="matrix-wrap rise">
    <table class="matrix">
      <thead><tr><th></th>${u.cmpCols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead>
      <tbody>
          ${rows}
      </tbody>
    </table>
  </div>
</section>

<div class="rule"></div>

<section id="connect" data-label="${esc(u.howH.toUpperCase())}">
  <div class="sec-head rise">
    <span class="tag">${esc(u.howTag)}</span>
    <h2>${esc(u.howH)}</h2>
    <p>${esc(u.howP)}</p>
  </div>
  <div class="steps rise">
${u.how.map(([t, p], i) => `    <div><div class="n">${tagNum(lang, i + 1)}</div><h4>${esc(t)}</h4><p>${esc(p)}</p></div>`).join('\n')}
  </div>
</section>
`
  return shell(lang, {
    title: `${u.hubTitle} — ${u.siteName}`,
    description: lang === 'ar' ? 'الورش ومتاجر قطع الغيار والموردون والأساطيل وشركات التأمين وملاك السيارات — لكلٍ حسابه وصفحته.' : 'Garages, parts stores, suppliers, fleets, insurers and car owners — each with its own account and page.',
    accent: 'cyan', slug: null, body,
  })
}

/* ── Landing ────────────────────────────────────────────────────────── */
function landing(b, lang) {
  const u = UI[lang]
  const c = b[lang]
  const arrow = lang === 'ar' ? '&larr;' : '&rarr;'
  const flowBtns = c.flow.map(([t, d], i) =>
    `        <li><button type="button" class="flow-step${i === 0 ? ' on' : ''}" aria-pressed="${i === 0}" data-detail="${esc(d)}"><span class="n">${tagNum(lang, i + 1)}</span><span class="t">${esc(t)}</span></button></li>`).join('\n')

  const body = `
<section id="top" data-label="${esc(c.nav.toUpperCase())}" class="masthead biz-mast">
  <div class="masthead-grid">
    <div>
      <span class="tag rise">${icon(b.key, 'tag-ico')} ${esc(c.tag)}</span>
      <h1 class="rise"><span class="thin">${esc(c.h1a)}</span> ${esc(c.h1b)}</h1>
      <p class="lede rise">${c.lede}</p>
      <div class="hero-actions rise">
        <a class="btn ember" href="register-${b.slug}.html">${esc(u.regBtn)} ${arrow}</a>
        <a class="btn ghost" href="#flow">${esc(c.flowTitle)}</a>
      </div>
    </div>
    <div class="biz-side">
      ${emblem(b.key)}
      <div class="rise">${statsHtml(lang, c.stats)}</div>
    </div>
  </div>
</section>

<div class="rule"></div>

<section id="flow" data-label="${esc(u.tagFlow.replace(/^.*— /, '').toUpperCase())}">
  <div class="sec-head rise">
    <span class="tag">${esc(u.tagFlow)}</span>
    <h2>${esc(c.flowTitle)}</h2>
    <p>${esc(c.flowIntro)}</p>
  </div>
  <div class="panel flow rise" data-flow>
    <i class="corner tl"></i><i class="corner tr"></i><i class="corner bl"></i><i class="corner br"></i>
    <ol class="flow-track" style="--count:${c.flow.length}">
${flowBtns}
    </ol>
    <div class="flow-bar" aria-hidden="true"><i></i></div>
    <div class="flow-detail" aria-live="polite">
      <span class="tag"><span data-flow-n>${tagNum(lang, 1)}</span> / ${tagNum(lang, c.flow.length)}</span>
      <h3 data-flow-t>${esc(c.flow[0][0])}</h3>
      <p data-flow-d>${esc(c.flow[0][1])}</p>
    </div>
  </div>
</section>

<div class="rule"></div>

<section id="features" data-label="${esc(u.featH.toUpperCase())}">
  <div class="sec-head rise">
    <span class="tag">${esc(u.tagFeat)}</span>
    <h2>${esc(u.featH)}</h2>
  </div>
  <div class="cards">
${c.features.map(([t, p], i) => `    <article class="panel card rise">
      <i class="corner tl"></i><i class="corner br"></i>
      <div class="idx"><span>${tagNum(lang, i + 1)}</span><b>${esc(c.nav)}</b></div>
      <h3>${esc(t)}</h3>
      <p>${esc(p)}</p>
    </article>`).join('\n')}
  </div>
</section>

<div class="rule"></div>

<section id="cases" data-label="${esc(u.tagCase.replace(/^.*— /, '').toUpperCase())}">
  <div class="sec-head rise">
    <span class="tag">${esc(u.tagCase)}</span>
    <h2>${esc(u.caseH)}</h2>
    <p>${esc(u.caseP)}</p>
  </div>
  <div class="cases">
${c.cases.map(([t, s, h], i) => `    <article class="panel case rise">
      <i class="corner tl"></i><i class="corner br"></i>
      <span class="tag">${esc(u.caseWord)} ${tagNum(lang, i + 1)}</span>
      <h3>${esc(n(lang, t))}</h3>
      <dl>
        <dt>${esc(u.situation)}</dt><dd>${esc(s)}</dd>
        <dt class="em">${esc(u.withSalis)}</dt><dd>${esc(h)}</dd>
      </dl>
    </article>`).join('\n')}
  </div>
</section>

<div class="rule"></div>

<section id="portal" data-label="${esc(u.tagPortal.replace(/^.*— /, '').toUpperCase())}">
  <div class="sec-head rise">
    <span class="tag">${esc(u.tagPortal)}</span>
    <h2>${esc(c.portalTitle)}</h2>
    <p>${esc(c.portalIntro)}</p>
  </div>
  <div class="matrix-wrap rise">
    <table class="matrix">
      <thead><tr><th>${esc(u.area)}</th><th>${esc(u.what)}</th></tr></thead>
      <tbody>
${c.portal.map(([a, w]) => `        <tr><th>${esc(a)}</th><td style="text-align:start">${esc(w)}</td></tr>`).join('\n')}
      </tbody>
    </table>
  </div>
</section>

<div class="rule"></div>

<section id="faq" data-label="${esc(u.tagFaq.replace(/^.*— /, '').toUpperCase())}">
  <div class="sec-head rise">
    <span class="tag">${esc(u.tagFaq)}</span>
  </div>
  <div class="qa rise">
${c.faq.map(([q, a]) => `    <details><summary>${esc(q)}</summary><div class="a">${esc(a)}</div></details>`).join('\n')}
  </div>
</section>

<div class="rule"></div>

<section id="join" data-label="${esc(u.tagJoin.replace(/^.*— /, '').toUpperCase())}">
  <div class="panel cta-panel rise">
    <i class="corner tl"></i><i class="corner tr"></i><i class="corner bl"></i><i class="corner br"></i>
    <div>
      <span class="tag">${esc(u.tagJoin)}</span>
      <h2>${esc(u.joinH)}</h2>
      <p>${esc(u.joinP)}</p>
    </div>
    <div class="hero-actions">
      <a class="btn ember" href="register-${b.slug}.html">${esc(u.regBtn)} ${arrow}</a>
      <a class="btn ghost" href="${appRoot(lang)}public-portal/book-demo">${esc(u.demoBtn)}</a>
      <a class="btn ghost" href="industries.html">${esc(u.allBtn)}</a>
    </div>
  </div>
</section>
`
  return shell(lang, { title: `${c.name} — ${u.siteName}`, description: c.short, accent: b.accent, slug: b.slug, body })
}

/* ── Registration ───────────────────────────────────────────────────── */
function registration(b, lang) {
  const u = UI[lang]
  const c = b[lang]
  const r = c.reg
  const arrow = lang === 'ar' ? '&larr;' : '&rarr;'
  const body = `
<section id="top" data-label="${esc(u.regTag.toUpperCase())}" class="masthead biz-mast">
  <div class="masthead-grid">
    <div>
      <span class="tag rise">${icon(b.key, 'tag-ico')} ${esc(u.regTag)} — ${esc(c.name)}</span>
      <h1 class="rise"><span class="thin">${esc(u.regTag)}</span> ${esc(c.name)}</h1>
      <p class="lede rise">${esc(r.lede)}</p>
      <div class="hero-actions rise">
        <a class="btn ember" href="${regHref(b, lang)}">${esc(u.regContinue)} ${arrow}</a>
        <a class="btn ghost" href="for-${b.slug}.html">${esc(u.regLanding)}</a>
      </div>
    </div>
    <div class="biz-side">${emblem(b.key)}</div>
  </div>
</section>

<div class="rule"></div>

<section id="need" data-label="${esc(u.regNeedH.toUpperCase())}">
  <div class="sec-head rise">
    <span class="tag">${esc(u.regNeedTag)}</span>
    <h2>${esc(u.regNeedH)}</h2>
    <p>${esc(u.regNeedP)}</p>
  </div>
  <div class="panel checklist rise" data-checklist>
    <i class="corner tl"></i><i class="corner br"></i>
    <ul>
${r.need.map((item, i) => `      <li><label class="check"><input type="checkbox" id="need${i + 1}" /><span>${esc(item)}</span></label></li>`).join('\n')}
    </ul>
    <p class="check-count mono" aria-live="polite"><b data-check-done>${n(lang, '0')}</b> / ${n(lang, String(r.need.length))} ${esc(u.regReady)}</p>
  </div>
</section>

<div class="rule"></div>

<section id="steps" data-label="${esc(u.regStepsH.toUpperCase())}">
  <div class="sec-head rise">
    <span class="tag">${esc(u.regStepsTag)}</span>
    <h2>${esc(u.regStepsH)}</h2>
  </div>
  <div class="steps rise">
${r.steps.map(([t, p], i) => `    <div><div class="n">${esc(u.stepWord)} ${tagNum(lang, i + 1)}</div><h4>${esc(t)}</h4><p>${esc(p)}</p></div>`).join('\n')}
  </div>
</section>

<div class="rule"></div>

<section id="go" data-label="${esc(u.regGoH.toUpperCase())}">
  <div class="panel cta-panel rise">
    <i class="corner tl"></i><i class="corner tr"></i><i class="corner bl"></i><i class="corner br"></i>
    <div>
      <span class="tag">${esc(u.regGoTag)}</span>
      <h2>${esc(u.regGoH)}</h2>
      <p>${esc(u.regGoP)}</p>
      <p class="form-note">${esc(u.regAfter)}: <b>${esc(r.after)}</b></p>
    </div>
    <div class="hero-actions">
      <a class="btn ember" href="${regHref(b, lang)}">${esc(u.regContinue)} ${arrow}</a>
      <a class="btn ghost" href="${appRoot(lang)}login">${esc(u.regSignIn)}</a>
      <a class="btn ghost" href="for-${b.slug}.html">${esc(u.regBack)}</a>
    </div>
  </div>
</section>
`
  return shell(lang, { title: `${u.regTag} — ${c.name} — ${u.siteName}`, description: r.lede, accent: b.accent, slug: b.slug, body })
}

/* ── Write ──────────────────────────────────────────────────────────── */
let written = 0
for (const lang of ['en', 'ar']) {
  const dir = lang === 'ar' ? join(OUT, 'ar') : OUT
  mkdirSync(dir, { recursive: true })
  const put = (name, html) => { writeFileSync(join(dir, name), html); written++ }
  put('industries.html', hub(lang))
  for (const b of BIZ) {
    put(`for-${b.slug}.html`, landing(b, lang))
    put(`register-${b.slug}.html`, registration(b, lang))
  }
}
console.log(`build-2030-industries: wrote ${written} pages to ${OUT}`)
