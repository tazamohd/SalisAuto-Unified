// The home page. Field hero, a cascade of five stacking cards, the backbone tabs, the proof band,
// the thirteen domains, the AI era, audience tabs, the roadmap, what workshops report, and questions.
import { t, bez, tabs, faq, road, deck, head2 } from './components.mjs';
import { fieldHero, ctaEnd, proofBand, aiSection, domainsGrid, rail6 } from './blocks.mjs';
import {
  mockBay, mockInvoice, mockParts, mockFleet, mockPhone, mockTech,
  mockBilingual, mockHash, mockHalala, mockAudit, mockOwner, mockEstimate,
} from './mocks.mjs';

/* ---------------------------------------------------------------- the cascade */
const CARDS = [
  ['01', 'The lifecycle', 'دورة الورشة', 'Six stages. One job card. Each stage gates the next.', 'ست مراحل. بطاقة عمل واحدة. كل مرحلة تشترط سابقتها.',
    'The vehicle moves from check-in to delivery on one record. A technician cannot start work the customer has not approved, and quality control is signed by someone other than the technician who did the repair. The invoice at the end is the sum of what happened, not a list retyped from memory.',
    'تنتقل المركبة من الاستقبال إلى التسليم على سجل واحد. لا يستطيع الفني بدء عمل لم يعتمده العميل، ويوقّع مراقبة الجودة شخص غير الفني الذي أجرى الإصلاح. والفاتورة في النهاية مجموع ما حدث، لا قائمة أُعيد إدخالها من الذاكرة.',
    mockBay, 'lifecycle.html', 'Walk the six stages', 'تابع المراحل الست'],
  ['02', 'ZATCA Phase 2', 'المرحلة الثانية من الفوترة', 'The e-invoice is written by the transaction that posts the sale.', 'الفاتورة الإلكترونية تكتبها المعاملة التي ترحّل البيع.',
    'Compliance is not a module you switch on. Every issued invoice carries the TLV QR, the hash that links it to the one before it, and UBL 2.1 XML. After issue it is immutable: a correction cancels the invoice and issues a new one that references it, on the same chain.',
    'الامتثال ليس وحدة تُفعَّل. كل فاتورة صادرة تحمل رمز الاستجابة بترميز TLV، والتجزئة التي تربطها بالتي قبلها، وXML بمعيار UBL 2.1. وبعد الإصدار تصبح غير قابلة للتعديل: التصحيح يلغي الفاتورة ويصدر فاتورة جديدة تشير إليها في السلسلة نفسها.',
    mockInvoice, 'zatca.html', 'How an invoice is issued', 'كيف تصدر الفاتورة'],
  ['03', 'Parts and stock', 'القطع والمخزون', 'Stock under minimum drafts the order.', 'المخزون دون الحد يصوغ الطلب.',
    'Parts are reserved against the job card when the estimate is approved, so a bay does not open on a part that is not there. Below the minimum, a purchase request is drafted against the preferred supplier and waits for one approval. The supplier confirms it in their own portal.',
    'تُحجز القطع على بطاقة العمل عند اعتماد عرض السعر، فلا يُفتح خليج على قطعة غير موجودة. ودون الحد الأدنى يُصاغ طلب شراء للمورّد المفضل وينتظر اعتماداً واحداً. ويؤكده المورّد في بوابته.',
    mockParts, 'spare-parts.html', 'See reorder and the supplier portal', 'اطّلع على إعادة الطلب وبوابة المورّد'],
  ['04', 'Fleet contracts', 'عقود الأساطيل', 'Every contract vehicle, every branch, one board.', 'كل مركبة عقد، كل فرع، لوحة واحدة.',
    'A fleet account groups the vehicles under a contract, tracks the service level agreed, and reports utilisation and cost per vehicle across branches. All of it is computed from the job cards the workshop already writes, so there is no second system to reconcile.',
    'يجمع حساب الأسطول المركبات تحت العقد، ويتابع مستوى الخدمة المتفق عليه، ويقدّم نسبة الاستخدام والتكلفة لكل مركبة عبر الفروع. وكل ذلك محسوب من بطاقات العمل التي تكتبها الورشة أصلاً، فلا نظام ثانٍ يحتاج إلى مطابقة.',
    mockFleet, 'fleet.html', 'See the fleet board', 'اطّلع على لوحة الأسطول'],
  ['05', 'The customer and the portals', 'العميل والبوابات', 'The same record, seen from three more sides.', 'السجل نفسه، من ثلاث جهات أخرى.',
    'The customer follows the job and approves the estimate from their phone. The technician works from a phone with one hand. The supplier confirms orders and submits invoices without a call. None of them is a copy of the record: all three write to the job cards and orders the workshop already has.',
    'يتابع العميل العمل ويعتمد عرض السعر من هاتفه. ويعمل الفني من هاتفه بيد واحدة. ويؤكد المورّد الطلبات ويقدّم الفواتير دون مكالمة. ولا أحد منهم يعمل على نسخة من السجل: ثلاثتهم يكتبون في بطاقات العمل والطلبات التي تملكها الورشة أصلاً.',
    mockPhone, 'customer-app.html', 'See the customer app', 'اطّلع على تطبيق العملاء'],
];

const cascade = `
<section class="wrap stack" id="stack" aria-labelledby="stack-h">
  ${head2('stack-h', 'What it runs', 'ما الذي يديره', 'Five things the workshop stops doing twice.', 'خمسة أشياء تتوقف الورشة عن فعلها مرتين.', 'Each card is one part of the day, and the screen it produces. They share a ledger, not an integration.', 'كل بطاقة جزء من اليوم، والشاشة التي ينتج عنه. تتشارك دفتراً واحداً، لا تكاملاً.')}
  <div class="cards">
    ${CARDS.map(([n, en, ar, hen, har, pen, par, mock, href, len, lar], i) => `
    <article class="card bezel" data-i="${i}">
      <div class="core">
        <div class="txt">
          <span class="eyebrow" dir="ltr">${n} / 05</span>
          <span class="st in" style="margin-top:10px">${t(en, ar)}</span>
          <h3>${t(hen, har)}</h3>
          <p>${t(pen, par)}</p>
          <a class="more" href="${href}">${t(len, lar)} <span dir="ltr" aria-hidden="true">&rarr;</span></a>
        </div>
        <div class="cmock">${mock}</div>
      </div>
    </article>`).join('')}
  </div>
</section>`;

/* ---------------------------------------------------------------- the four assumptions */
const tp = (h, ha, p, pa, extra, mock) =>
  `<div class="tp"><div><h3>${t(h, ha)}</h3><p>${t(p, pa)}</p>${extra || ''}</div>${bez(mock)}</div>`;

const backbone = `
<section class="wrap" id="backbone" aria-labelledby="bb-h">
  ${head2('bb-h', 'One backbone', 'أساس واحد', 'Four assumptions the product starts from.', 'أربعة افتراضات يبدأ منها المنتج.', 'Each tab is one assumption and the screen detail it produces. None of them was added late.', 'كل تبويب افتراض واحد وتفصيل الشاشة الناتج عنه. ولا واحد منها أُضيف متأخراً.')}
  ${tabs([
    { label: ['Arabic first', 'العربية أولاً'], panel: tp(
      'Written for Arabic, with English beside it.', 'تُكتب بالعربية والإنجليزية بجانبها.',
      'Arabic is a first-class rendering, right to left, not a translation layer over an English screen. Plates, identifiers and amounts stay Latin and are isolated, so the bidirectional algorithm never reorders a number. Where Arabic runs longer than English, the layout gives way; the Arabic is not abbreviated to fit.',
      'العربية واجهة أصلية من اليمين إلى اليسار، لا طبقة ترجمة فوق شاشة إنجليزية. تبقى اللوحات والمعرّفات والمبالغ لاتينية ومعزولة، فلا تعيد الخوارزمية ثنائية الاتجاه ترتيب رقم. وحين تطول العربية عن الإنجليزية يتنازل التخطيط؛ ولا تُختصر العربية لتناسبه.',
      '', mockBilingual) },
    { label: ['ZATCA in the core', 'الهيئة في النواة'], panel: tp(
      'The invoice and its chain are written in one transaction.', 'الفاتورة وسلسلتها تُكتبان في معاملة واحدة.',
      'Every issued invoice carries the TLV QR, the hash that links it to its predecessor, UBL 2.1 XML and both VAT numbers. Reporting to the Fatoora platform is configured for each workshop at deployment.',
      'كل فاتورة صادرة تحمل رمز الاستجابة بترميز TLV، والتجزئة التي تربطها بسابقتها، وXML بمعيار UBL 2.1، والرقمين الضريبيين. ويُهيَّأ الإبلاغ لمنصة فاتورة لكل ورشة عند النشر.',
      `<p style="margin-top:14px"><a class="more" href="zatca.html">${t('The full ZATCA scope', 'نطاق الفوترة الإلكترونية كاملاً')} <span dir="ltr" aria-hidden="true">&rarr;</span></a></p>`, mockHash) },
    { label: ['SAR to the halala', 'الريال حتى الهللة'], panel: tp(
      'Money is stored as integer halalas. Rounding happens once.', 'تُخزَّن المبالغ هللات صحيحة. والتقريب يحدث مرة واحدة.',
      'A line total, a VAT amount and an invoice total are integers until the moment they are shown. Totals reconcile because nothing is rounded twice, and the VAT return adds up from the invoice table rather than from a spreadsheet beside it.',
      'إجمالي البند ومبلغ الضريبة وإجمالي الفاتورة أعداد صحيحة حتى لحظة العرض. تتطابق المجاميع لأن لا شيء يُقرَّب مرتين، ويُجمع إقرار الضريبة من جدول الفواتير لا من جدول بجانبه.',
      '', mockHalala) },
    { label: ['One audit row per change', 'سطر تدقيق لكل تغيير'], panel: tp(
      'Actor, before, after and request id, in the same transaction as the change.', 'الفاعل والقيمة قبل وبعد ورقم الطلب، في المعاملة نفسها مع التغيير.',
      'Traceability is enforced by the database, not promised by the copy. Every mutation across every domain writes its audit row in the transaction that made it, so “who changed this” always has an answer and a request id to quote.',
      'التتبع تفرضه قاعدة البيانات لا يعِد به النص. كل تعديل عبر كل مجال يكتب سطر تدقيقه في المعاملة نفسها التي أحدثته، فلسؤال «من غيّر هذا» جواب دائماً ورقم طلب يُقتبس.',
      `<p style="margin-top:14px"><a class="more" href="security.html">${t('Isolation, roles and the audit trail', 'العزل والأدوار وسجل التدقيق')} <span dir="ltr" aria-hidden="true">&rarr;</span></a></p>`, mockAudit) },
  ], 'The four assumptions')}
</section>`;

/* ---------------------------------------------------------------- who it is for */
const audience = `
<section class="wrap" id="who" aria-labelledby="who-h">
  ${head2('who-h', 'Who it is for', 'لمن هذا المنتج', 'Judged on whether it survives 09:40 with a queue behind the counter.', 'يُحكم عليه بما إذا كان يصمد في ٩:٤٠ وخلف الكاونتر طابور.', 'Five people use it for five different reasons. Each tab is what that person opens first.', 'خمسة أشخاص يستخدمونه لخمسة أسباب. كل تبويب هو ما يفتحه ذلك الشخص أولاً.')}
  ${tabs([
    { label: ['Owner', 'المالك'], panel: tp(
      'Revenue, VAT and stock reconcile without redoing the month.', 'الإيراد والضريبة والمخزون تتطابق دون إعادة الشهر.',
      'The day’s figures are read from the rows the counter already wrote. The VAT return comes out of the invoice table, the parts that need reordering are named, and the branches can be compared without exporting anything.',
      'أرقام اليوم تُقرأ من الصفوف التي كتبها الكاونتر أصلاً. إقرار الضريبة يخرج من جدول الفواتير، والقطع التي تحتاج إعادة طلب مذكورة بالاسم، وتُقارن الفروع دون تصدير أي شيء.',
      '', mockOwner) },
    { label: ['Service advisor', 'مستشار الخدمة'], panel: tp(
      'Speed at the counter, and an estimate signed from the customer’s phone.', 'سرعة عند الكاونتر، وعرض سعر يُوقَّع من هاتف العميل.',
      'Inspection findings become estimate lines with the photo attached. The estimate goes to the customer’s phone in the language they read, and the approval lands on the job card with its timestamp, so the repair starts without a second phone call.',
      'نتائج الفحص تصبح بنود عرض سعر مع الصورة المرفقة. ويذهب العرض إلى هاتف العميل باللغة التي يقرؤها، ويُسجَّل الاعتماد على بطاقة العمل بوقته، فيبدأ الإصلاح دون مكالمة ثانية.',
      '', mockEstimate) },
    { label: ['Technician', 'الفني'], panel: tp(
      'Short, unambiguous instructions on a phone, in Arabic, with one hand.', 'تعليمات قصيرة لا لبس فيها على الهاتف، بالعربية، بيد واحدة.',
      'My jobs in order, the current task and the next one, large targets and short labels. Request a part or add a photo from the job screen and the advisor sees it on the card.',
      'أعمالي بالترتيب، المهمة الحالية والتالية، أهداف كبيرة وعناوين قصيرة. اطلب قطعة أو أضف صورة من شاشة العمل فيراها المستشار على البطاقة.',
      '', mockTech) },
    { label: ['Accountant', 'المحاسب'], panel: tp(
      'ZATCA correctness, and an answer to who changed this and when.', 'صحة الامتثال للهيئة، وجواب عن من غيّر هذا ومتى.',
      'Invoices post their journals as they are issued. Nothing is re-keyed, no invoice changes quietly after the customer has left, and every fiscal document carries the actor and the request id of every change made to it.',
      'الفواتير ترحّل قيودها لحظة إصدارها. لا شيء يُعاد إدخاله، ولا فاتورة تتغير بهدوء بعد مغادرة العميل، وكل مستند مالي يحمل الفاعل ورقم الطلب لكل تغيير جرى عليه.',
      '', mockAudit) },
    { label: ['Fleet manager', 'مدير الأسطول'], panel: tp(
      'Utilisation and cost per vehicle across branches, on one board.', 'نسبة الاستخدام والتكلفة لكل مركبة عبر الفروع، على لوحة واحدة.',
      'Vehicles under contract, the service level agreed, what is due and what is overdue. A fleet contract is a customer with rules inside the system, not a spreadsheet beside it.',
      'المركبات تحت العقد، ومستوى الخدمة المتفق عليه، وما هو مستحق وما تأخر. عقد الأسطول عميل له قواعد داخل النظام، لا جدول بجانبه.',
      '', mockFleet) },
  ], 'Who it is for')}
</section>`;

/* ---------------------------------------------------------------- roadmap and questions */
const roadmap = `
<section class="wrap" id="roadmap" aria-labelledby="rm-h">
  ${head2('rm-h', 'Where it stands', 'أين يقف', 'Status on every line, and no dates.', 'الحالة على كل سطر، وبلا تواريخ.', 'A date we cannot keep is worse than no date. What a workshop can sign in to today is marked as such; everything else says what it is.', 'التاريخ الذي لا نستطيع الوفاء به أسوأ من غيابه. ما تستطيع الورشة تسجيل الدخول إليه اليوم مُعلَّم كذلك، وما عداه يقول ما هو.')}
  ${road([
    ['lifecycle.html', 'The workshop lifecycle', 'دورة الورشة', 'live', 'Shipping', 'متاح', 'Check-in to delivery, with quality control signed by a second technician.', 'من الاستقبال إلى التسليم، بمراقبة جودة يوقّعها فني ثانٍ.'],
    ['zatca.html', 'ZATCA Phase 2 e-invoicing', 'الفوترة الإلكترونية للمرحلة الثانية', 'live', 'Shipping', 'متاح', 'QR, hash chain, XML and retention are in the product. Reporting to Fatoora is configured per workshop.', 'رمز الاستجابة وسلسلة التجزئة وXML والحفظ في المنتج. والإبلاغ لمنصة فاتورة يُهيَّأ لكل ورشة.'],
    ['features.html', 'The AI platform', 'منصة الذكاء الاصطناعي', 'cfg', 'Needs configuration', 'يحتاج إعداداً', 'The assistant, smart scheduling and agents connect to an AI API at deployment.', 'المساعد والجدولة الذكية والوكلاء تتصل بواجهة برمجية عند النشر.'],
    [null, 'Credit and debit notes', 'الإشعارات الدائنة والمدينة', 'plan', 'Planned', 'مخطط', 'Today a correction cancels the invoice and reissues it on the same chain.', 'اليوم يلغي التصحيح الفاتورة ويعيد إصدارها على السلسلة نفسها.'],
  ])}
</section>`;

const quotes = `
<section class="band" aria-labelledby="q-h">
  <div class="wrap">
    ${head2('q-h', 'What workshops report', 'ما تقوله الورش', 'Quoted by role and region until consent to name is on file.', 'مقتبس بالدور والمنطقة حتى يُحفظ الإذن بذكر الاسم.', '', '')}
    ${deck([
      ['Workshop owner · Eastern Province, three branches', 'صاحب ورشة · المنطقة الشرقية، ثلاثة فروع', 'The accountant stopped re-keying invoices.', 'توقف المحاسب عن إعادة إدخال الفواتير.', 'The VAT return reconciled in the first month, from the invoice table rather than from a spreadsheet beside it.', 'تطابق إقرار الضريبة من الشهر الأول، من جدول الفواتير لا من جدول بجانبه.'],
      ['Operations manager · Jeddah, single bay', 'مدير عمليات · جدة، خليج واحد', 'Two days on paper became the same afternoon.', 'يومان على الورق صارا العصر نفسه.', 'Estimates are signed from the customer’s phone, and the repair starts without a second call to chase the approval.', 'تُوقَّع عروض الأسعار من هاتف العميل، ويبدأ الإصلاح دون مكالمة ثانية لملاحقة الاعتماد.'],
      ['Service advisor · Riyadh, fleet accounts', 'مستشار خدمة · الرياض، حسابات أساطيل', 'The phone rings less, and not about status.', 'يرن الهاتف أقل، ولا يكون عن الحالة.', 'Customers watch the job move from the bay to delivery, so the call that does come is about the work itself.', 'يتابع العملاء انتقال العمل من الخليج إلى التسليم، فالمكالمة التي تأتي تكون عن العمل نفسه.'],
    ])}
  </div>
</section>`;

const questions = `
<section class="wrap" aria-labelledby="faq-h">
  ${head2('faq-h', 'Questions', 'أسئلة', 'Asked before every demo.', 'تُسأل قبل كل عرض.', '', '')}
  ${faq([
    ['How long does it take to get started?', 'كم يستغرق البدء؟',
     'Most workshops run their first job card within a day. Onboarding imports your customers, vehicles and parts, and sets up your roles before you start.',
     'تُصدر معظم الورش أول بطاقة عمل خلال يوم. يستورد الإعداد عملاءك ومركباتك وقطعك، ويهيّئ أدوارك قبل أن تبدأ.'],
    ['Do I need to install anything?', 'هل أحتاج إلى تثبيت أي شيء؟',
     'No. SALIS AUTO runs in the browser on desktop and on a phone. There is nothing to install and nothing to update.',
     'لا. يعمل SALIS AUTO في المتصفح على الحاسوب وعلى الهاتف. لا شيء يُثبَّت ولا شيء يُحدَّث.'],
    ['Is my data isolated from other workshops?', 'هل بياناتي معزولة عن الورش الأخرى؟',
     'Yes. Each workshop is isolated at the database level, access is by role for each module and each action, and every change records who made it and when.',
     'نعم. كل ورشة معزولة على مستوى قاعدة البيانات، والوصول بحسب الدور لكل وحدة ولكل إجراء، وكل تغيير يسجّل من قام به ومتى.'],
    ['Is the e-invoicing really ZATCA Phase 2?', 'هل الفوترة الإلكترونية فعلاً من المرحلة الثانية؟',
     'Every issued invoice carries the TLV QR, the hash chain to its predecessor, the UBL 2.1 XML and both VAT numbers, and is immutable after issue. Reporting to the Fatoora platform is configured for each workshop at deployment.',
     'كل فاتورة صادرة تحمل رمز الاستجابة بترميز TLV، وسلسلة التجزئة إلى سابقتها، وملف XML بمعيار UBL 2.1، والرقمين الضريبيين، وتكون غير قابلة للتعديل بعد الإصدار. ويُهيَّأ الإبلاغ لمنصة فاتورة لكل ورشة عند النشر.'],
    ['Can I correct an invoice after issuing it?', 'هل أستطيع تصحيح فاتورة بعد إصدارها؟',
     'Not by editing it, and that is deliberate. A correction cancels the invoice and issues a new one that references it, so the chain and the audit trail both stay intact. Credit and debit notes are planned.',
     'ليس بتعديلها، وهذا مقصود. التصحيح يلغي الفاتورة ويصدر فاتورة جديدة تشير إليها، فتبقى السلسلة وسجل التدقيق سليمين. والإشعارات الدائنة والمدينة مخططة.'],
    ['Does it work in Arabic as well as it does in English?', 'هل يعمل بالعربية كما يعمل بالإنجليزية؟',
     'It is written for Arabic first and rendered right to left, with English beside it. Nothing behaves differently in one language than the other, and numbers, plates and identifiers stay Latin and isolated so they never reorder.',
     'كُتب للعربية أولاً ويُعرض من اليمين إلى اليسار، والإنجليزية بجانبه. لا شيء يتصرف بلغة بخلاف الأخرى، وتبقى الأرقام واللوحات والمعرّفات لاتينية ومعزولة فلا يُعاد ترتيبها أبداً.'],
    ['What still needs configuration at deployment?', 'ما الذي يحتاج إلى إعداد عند النشر؟',
     'The SMS provider behind one-time codes and estimate approvals, the AI API behind the assistant and the agents, and the Fatoora reporting connection. Each is stated as unconfigured in the product until it is connected.',
     'مزوّد الرسائل النصية خلف رموز التحقق واعتمادات عروض الأسعار، والواجهة البرمجية للذكاء الاصطناعي خلف المساعد والوكلاء، ووصلة الإبلاغ لمنصة فاتورة. وكل منها يُذكر في المنتج بأنه غير مهيأ حتى يُربط.'],
    ['Can I try it before I commit?', 'هل يمكنني تجربته قبل الالتزام؟',
     'Book a 20-minute demo on your own workshop’s numbers. It ends with a recommended tier and a written quote.',
     'احجز عرضاً لعشرين دقيقة على أرقام ورشتك. وينتهي بتوصية بالخطة وعرض سعر مكتوب.'],
  ])}
</section>`;

export const home = fieldHero({
  eyebrow: ['Built in Riyadh for Saudi workshops', 'مبني في الرياض للورش السعودية'],
  h1: ['Workshop Management.<br><span class="o">Saudi Standard.</span>', 'إدارة ورش السيارات.<br><span class="o">معيار سعودي.</span>'],
  lede: ['One platform runs the workshop from check-in to invoice, in Arabic and English, with ZATCA Phase 2 e-invoicing written by the same transaction that posts the sale. Every change is on the audit trail.',
         'منصة واحدة تدير الورشة من الاستقبال إلى الفاتورة، بالعربية والإنجليزية، مع فوترة إلكترونية للمرحلة الثانية تكتبها المعاملة نفسها التي ترحّل البيع. وكل تغيير مسجَّل في سجل التدقيق.'],
  cta2: `<a class="btn ghost-dark" href="pricing.html">${t('See pricing', 'اطّلع على الأسعار')}</a>`,
  status: ['<b>Single bay to multi-branch.</b> Thirteen domains, fourteen roles, SAR to the halala, one audit trail.', '<b>من خليج واحد إلى فروع متعددة.</b> ثلاثة عشر مجالاً، وأربعة عشر دوراً، والريال حتى الهللة، وسجل تدقيق واحد.'],
  scene: 'hero', down: '#stack',
}) + cascade + `
<section class="wrap" aria-labelledby="life-h" id="life">
  ${head2('life-h', 'The rail', 'السكة', 'One job card, and it is the only thing that moves.', 'بطاقة عمل واحدة، وهي الشيء الوحيد الذي يتحرك.', 'Scroll, and the card travels the six stages. Each stage is gated by the one before it.', 'مرّر، فتقطع البطاقة المراحل الست. كل مرحلة مشروطة بسابقتها.')}
  <div class="rail-wrap"><div class="scene rail-scene" data-scene="rail" data-driver="#life" aria-hidden="true"></div>${rail6}</div>
  <p class="scene-cap">${t('Illustrative. The stages are the product’s own, the vehicle is not.', 'رسم توضيحي. المراحل من المنتج نفسه، والمركبة ليست كذلك.')}</p>
</section>
${backbone}
${proofBand()}
<section class="wrap" aria-labelledby="dom-h">
  ${head2('dom-h', 'Thirteen domains', 'ثلاثة عشر مجالاً', 'Workshop, parts, finance, CRM, HR and AI on one backbone.', 'الورشة والقطع والمالية وإدارة العملاء والموارد البشرية والذكاء الاصطناعي على أساس واحد.', 'No seams to reconcile. Every domain writes to the same ledger and the same audit trail.', 'لا فواصل تحتاج إلى مطابقة. كل مجال يكتب في الدفتر نفسه وسجل التدقيق نفسه.')}
  ${domainsGrid(true)}
  <p style="margin-top:24px"><a class="more" href="features.html">${t('Every module under every domain', 'كل الوحدات تحت كل مجال')} <span dir="ltr" aria-hidden="true">&rarr;</span></a></p>
</section>
${aiSection}
${audience}
${roadmap}
${quotes}
${questions}
${ctaEnd('See it on your own workshop’s numbers.', 'شاهده على أرقام ورشتك.', 'A 20-minute demo, in Arabic or English, on a job card from your floor.', 'عرض توضيحي لعشرين دقيقة، بالعربية أو الإنجليزية، على بطاقة عمل من ورشتك.')}`;
