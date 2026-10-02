// The product pages. Each opens on the field hero with its own mock and status line, then a five-tab
// body: Overview, What is built, Who it is for, How it connects, Questions. Page-specific sections
// follow the tabs where a page has more to show than a tab can hold.
import { t, core, bez, tabs, facts, ships, roles, faq, connect, head2 } from './components.mjs';
import { fieldHero, ctaEnd, domainsGrid, rail6 } from './blocks.mjs';
import {
  mockBay, mockCheckin, mockInspection, mockEstimate, mockQC, mockInvoice, mockParts, mockFleet,
  mockTech, mockSupplier, mockPhone, mockHash, mockAudit, mockRoles, mockSignin, mockRetention,
  mockOwner, mockHalala,
} from './mocks.mjs';

const tp = (h, ha, p, pa, mock, extra) =>
  `<div class="tp"><div><h3>${t(h, ha)}</h3><p>${t(p, pa)}</p>${extra || ''}</div>${bez(mock)}</div>`;
const tpOne = (h, ha, p, pa, extra) =>
  `<div class="tp one"><div><h3>${t(h, ha)}</h3><p>${t(p, pa)}</p>${extra || ''}</div></div>`;

/** The five-tab body every product page carries. */
function body(o) {
  return `
<section class="wrap" aria-label="${o.label}">
  ${tabs([
    { label: ['Overview', 'نظرة عامة'], panel: o.overview },
    { label: ['What is built', 'ما هو مبني'], panel: `<div class="tp one"><div><h3>${t(o.shipsH[0], o.shipsH[1])}</h3><p class="lead">${t(o.shipsP[0], o.shipsP[1])}</p>${ships(o.ships)}</div></div>` },
    { label: ['Who it is for', 'لمن هو'], panel: `<div class="tp wide"><div><h3>${t(o.whoH[0], o.whoH[1])}</h3><p class="lead">${t(o.whoP[0], o.whoP[1])}</p>${roles(o.who)}</div></div>` },
    { label: ['How it connects', 'كيف يتصل'], panel: `<div class="tp wide"><div><h3>${t(o.connectH[0], o.connectH[1])}</h3><p class="lead">${t(o.connectP[0], o.connectP[1])}</p>${connect(o.connect)}</div></div>` },
    { label: ['Questions', 'أسئلة'], panel: `<div class="tp one"><div>${faq(o.faq)}</div></div>` },
  ], o.label)}
</section>`;
}

/* ================================================================ the lifecycle */
export const lifecycle = fieldHero({
  crumb: ['The lifecycle', 'دورة الورشة'], eyebrow: ['The lifecycle', 'دورة الورشة'],
  h1: ['Check-in to delivery on <span class="o">one job card.</span>', 'من الاستقبال إلى التسليم على <span class="o">بطاقة عمل واحدة.</span>'],
  lede: ['Six stages, each gated by the one before. A technician cannot start a repair the customer has not approved, and quality control is signed by someone other than the technician who did the work.',
         'ست مراحل، كل واحدة مشروطة بسابقتها. لا يستطيع الفني بدء إصلاح لم يعتمده العميل، ويوقّع مراقبة الجودة شخص غير الفني الذي أنجز العمل.'],
  mock: mockBay,
  status: ['<b>Built and tested — pre-launch.</b> All six stages are built, with the gates enforced by the system rather than by a house rule.', '<b>مبني ومُختبَر — قبل الإطلاق.</b> المراحل الست مبنية، والشروط يفرضها النظام لا قاعدة داخلية.'],
}) + body({
  label: 'The lifecycle',
  overview: tp('The gate is the point.', 'الشرط هو المقصد.',
    'Any workshop can list six stages on a whiteboard. What changes the day is that the system will not let a stage open before the one before it closed: no repair without an approved estimate, no delivery without a signed quality check, and no invoice that is not the sum of the approved lines.',
    'أي ورشة تستطيع كتابة ست مراحل على لوح. ما يغيّر اليوم أن النظام لا يسمح بفتح مرحلة قبل إغلاق سابقتها: لا إصلاح بلا عرض سعر معتمد، ولا تسليم بلا فحص جودة موقّع، ولا فاتورة ليست مجموع البنود المعتمدة.',
    mockEstimate,
    `<p style="margin-top:14px"><a class="more" href="#stages">${t('Read the six stages in order', 'اقرأ المراحل الست بالترتيب')} <span dir="ltr" aria-hidden="true">&rarr;</span></a></p>`),
  shipsH: ['Every stage, and what enforces it.', 'كل مرحلة، وما يفرضها.'],
  shipsP: ['The status on each line is what is built and tested before launch.', 'الحالة على كل سطر هي ما هو مبني ومُختبَر قبل الإطلاق اليوم.'],
  ships: [
    ['live', 'Built', 'مبني', 'Check-in with plate, customer lookup by phone number, and photos that mark existing damage before the key changes hands.', 'استقبال باللوحة، وبحث عن العميل برقم الهاتف، وصور تحدد الأضرار القائمة قبل أن ينتقل المفتاح.'],
    ['live', 'Built', 'مبني', 'Multi-point inspection with a severity on every item; flagged items become estimate lines with the photo attached.', 'فحص متعدد النقاط بدرجة خطورة لكل بند؛ والبنود المحددة تصبح بنود عرض سعر مع الصورة المرفقة.'],
    ['cfg', 'Needs a provider', 'يحتاج مزوّداً', 'Estimate approval from the customer’s phone with a one-time code and a signature. The code needs an SMS provider connected at deployment; until then the advisor records a phone approval with the caller’s number.', 'اعتماد عرض السعر من هاتف العميل برمز تحقق وتوقيع. يحتاج الرمز إلى مزوّد رسائل مربوط عند النشر؛ وحتى ذلك يسجّل المستشار اعتماداً هاتفياً برقم المتصل.'],
    ['live', 'Built', 'مبني', 'The bay board with every bay, its job card, its amount and its status, and parts consumed from stock against the card.', 'لوحة الخلجان بكل خليج وبطاقة عمله ومبلغه وحالته، والقطع تُصرف من المخزون على البطاقة.'],
    ['live', 'Built', 'مبني', 'Quality control signed by a second technician. A failed check returns the job to repair with the reason on the card.', 'مراقبة جودة يوقّعها فني ثانٍ. والفحص الفاشل يعيد المهمة إلى الإصلاح مع السبب على البطاقة.'],
    ['live', 'Built', 'مبني', 'Delivery with the ZATCA invoice issued from the approved lines, immutable once issued.', 'تسليم بفاتورة الهيئة صادرة من البنود المعتمدة، غير قابلة للتعديل بعد الإصدار.'],
  ],
  whoH: ['Six stages, five people, one record.', 'ست مراحل، خمسة أشخاص، سجل واحد.'],
  whoP: ['Each of them touches the same job card rather than a copy of it.', 'كل منهم يلمس بطاقة العمل نفسها لا نسخة منها.'],
  who: [
    ['Service advisor', 'مستشار الخدمة', 'Opens the card, sends the estimate, and hands over at the counter.', 'يفتح البطاقة، ويرسل عرض السعر، ويسلّم عند الكاونتر.'],
    ['Technician', 'الفني', 'Works the approved lines from a phone, and requests parts from the same screen.', 'ينفّذ البنود المعتمدة من هاتفه، ويطلب القطع من الشاشة نفسها.'],
    ['Quality control', 'مراقبة الجودة', 'Signs off, or returns the job with the reason recorded.', 'يعتمد، أو يعيد المهمة مع تسجيل السبب.'],
    ['Customer', 'العميل', 'Approves from their phone, follows the stage, and keeps the invoice.', 'يعتمد من هاتفه، ويتابع المرحلة، ويحتفظ بالفاتورة.'],
  ],
  connectH: ['What the lifecycle writes into.', 'ما تكتب فيه دورة الورشة.'],
  connectP: ['A stage is not an island. Each one leaves rows the rest of the product reads.', 'المرحلة ليست جزيرة. كل واحدة تترك صفوفاً يقرؤها بقية المنتج.'],
  connect: [
    ['zatca.html', 'live', 'Built', 'مبني', 'Delivery issues the e-invoice', 'التسليم يصدر الفاتورة الإلكترونية', 'The approved lines become the invoice, its QR and its place in the hash chain.', 'البنود المعتمدة تصبح الفاتورة ورمزها وموضعها في سلسلة التجزئة.'],
    ['spare-parts.html', 'live', 'Built', 'مبني', 'Repair consumes stock', 'الإصلاح يصرف المخزون', 'A part below its minimum drafts a purchase request against the preferred supplier.', 'القطعة تحت حدها الأدنى تصوغ طلب شراء للمورّد المفضل.'],
    ['customer-app.html', 'live', 'Built', 'مبني', 'The customer sees the stage', 'العميل يرى المرحلة', 'The same card, from the other side, with the estimate to approve.', 'البطاقة نفسها من الجهة الأخرى، ومعها عرض السعر للاعتماد.'],
  ],
  faq: [
    ['What happens when extra work is found mid-repair?', 'ماذا يحدث حين يُكتشف عمل إضافي أثناء الإصلاح؟',
     'It goes back to the customer as a supplement to the estimate. The bay does not proceed on unapproved lines, and the approval lands on the same card with its timestamp.',
     'يعود إلى العميل كملحق لعرض السعر. ولا يمضي الخليج على بنود غير معتمدة، ويُسجَّل الاعتماد على البطاقة نفسها بوقته.'],
    ['Can the same technician do the repair and the quality check?', 'هل يستطيع الفني نفسه إجراء الإصلاح وفحص الجودة؟',
     'No. The rule is enforced by the system rather than requested in a manual: the quality-control signer cannot be the technician who did the work.',
     'لا. القاعدة يفرضها النظام لا يطلبها دليل: موقّع مراقبة الجودة لا يمكن أن يكون الفني الذي أنجز العمل.'],
    ['What if the customer cannot sign from a phone?', 'ماذا لو لم يستطع العميل التوقيع من هاتفه؟',
     'The advisor records an approval taken by phone, with the caller’s number, and the audit row states that this is what happened.',
     'يسجّل المستشار اعتماداً مأخوذاً هاتفياً برقم المتصل، ويذكر سطر التدقيق أن هذا ما حدث.'],
  ],
}) + `
<section class="wrap" aria-label="The six stages">
  <div class="rail-wrap"><div class="scene rail-scene" data-scene="rail" data-driver="#stages" aria-hidden="true"></div>${rail6}</div>
  <p class="scene-cap">${t('Scroll through the stages below and the job card moves with you.', 'مرّر عبر المراحل أدناه وتتحرك بطاقة العمل معك.')}</p>
</section>
<section class="wrap" aria-label="Stage by stage" style="padding-top:0" id="stages">
  <article class="stage" id="checkin"><div class="stage-text"><div class="stage-n" dir="ltr">01</div><h3>${t('Check-in', 'الاستقبال')}</h3><p>${t('The plate is typed once. The customer is found by phone number or created on the spot. Six photos and a walk-around mark existing damage before the key changes hands.', 'تُكتب اللوحة مرة واحدة. يُعثر على العميل برقم هاتفه أو يُنشأ فوراً. ست صور وجولة حول المركبة تحدد الأضرار القائمة قبل أن ينتقل المفتاح.')}</p><div class="gate">${t('Gate: plate, customer and photos before a bay is assigned.', 'الشرط: اللوحة والعميل والصور قبل إسناد خليج.')}</div></div>${mockCheckin}</article>
  <article class="stage flip" id="inspection"><div class="stage-text"><div class="stage-n" dir="ltr">02</div><h3>${t('Inspection', 'الفحص')}</h3><p>${t('A multi-point checklist with severity on each item. Flagged items become estimate lines automatically, with the photo attached, so nothing is retyped and nothing is forgotten.', 'قائمة فحص متعددة النقاط بدرجة خطورة لكل بند. تصبح البنود المحددة بنود عرض سعر تلقائياً مع الصورة المرفقة، فلا شيء يُعاد إدخاله ولا شيء يُنسى.')}</p><div class="gate">${t('Gate: every checklist item answered.', 'الشرط: الإجابة عن كل بنود القائمة.')}</div></div>${mockInspection}</article>
  <article class="stage" id="estimate"><div class="stage-text"><div class="stage-n" dir="ltr">03</div><h3>${t('Estimate', 'عرض السعر')}</h3><p>${t('Itemised parts and labour with VAT, sent to the customer’s phone. They approve it there. The approval is on the job card with its timestamp, and the job moves to Repair on its own.', 'قطع وأجرة مفصّلة بالضريبة، تُرسل إلى هاتف العميل. يعتمده من هاتفه. يُسجَّل الاعتماد على بطاقة العمل بوقته، وتنتقل المهمة إلى الإصلاح تلقائياً.')}</p><div class="gate">${t('Gate: customer signature, or the advisor records an approval by phone with the caller’s number.', 'الشرط: توقيع العميل، أو يسجّل المستشار اعتماداً هاتفياً برقم المتصل.')}</div></div>${mockEstimate}</article>
  <article class="stage flip" id="repair"><div class="stage-text"><div class="stage-n" dir="ltr">04</div><h3>${t('Repair', 'الإصلاح')}</h3><p>${t('The bay board shows every bay, its job card, its amount and its status. Parts are consumed from stock against the job card; a part under minimum drafts a purchase request. The technician works from a phone.', 'تعرض لوحة الخلجان كل خليج وبطاقة عمله ومبلغه وحالته. تُصرف القطع من المخزون على بطاقة العمل؛ والقطعة دون الحد الأدنى تصوغ طلب شراء. يعمل الفني من هاتفه.')}</p><div class="gate">${t('Gate: approved estimate lines only. Extra work goes back to the customer as a supplement.', 'الشرط: بنود عرض السعر المعتمدة فقط. أي عمل إضافي يعود إلى العميل كملحق.')}</div></div>${mockBay}</article>
  <article class="stage" id="qc"><div class="stage-text"><div class="stage-n" dir="ltr">05</div><h3>${t('Quality control', 'مراقبة الجودة')}</h3><p>${t('A post-repair checklist signed by a second technician. Brake test, torque, road test, interior. A failed check sends the job back to Repair with the reason on the card.', 'قائمة فحص بعد الإصلاح يوقّعها فني ثانٍ. اختبار الفرامل، العزم، اختبار الطريق، المقصورة. الفحص الفاشل يعيد المهمة إلى الإصلاح مع السبب على البطاقة.')}</p><div class="gate">${t('Gate: the QC signer is not the repair technician. The rule is enforced, not requested.', 'الشرط: موقّع مراقبة الجودة ليس فني الإصلاح. القاعدة مفروضة، لا مطلوبة.')}</div></div>${mockQC}</article>
  <article class="stage flip" id="delivery"><div class="stage-text"><div class="stage-n" dir="ltr">06</div><h3>${t('Delivery', 'التسليم')}</h3><p>${t('The invoice is the sum of the approved lines. It is issued with the ZATCA QR and hash chain, the customer signs on the phone or at the counter, and the vehicle is released. The invoice cannot be edited afterwards: a correction cancels it and issues a new one that references it.', 'الفاتورة هي مجموع البنود المعتمدة. تصدر برمز الهيئة وسلسلة التجزئة، يوقّع العميل على الهاتف أو عند الكاونتر، وتُسلَّم المركبة. ولا تُعدَّل الفاتورة بعد ذلك: التصحيح يلغيها ويصدر فاتورة جديدة تشير إليها.')}</p><div class="gate">${t('Gate: QC signed and payment recorded or terms agreed.', 'الشرط: توقيع مراقبة الجودة وتسجيل الدفع أو الاتفاق على الأجل.')}</div></div>${mockInvoice}</article>
</section>
${ctaEnd('See the six stages on your own jobs.', 'شاهد المراحل الست على أعمالك أنت.', 'A 20-minute demo, in Arabic or English.', 'عرض توضيحي لعشرين دقيقة، بالعربية أو الإنجليزية.')}`;

/* ================================================================ thirteen domains */
export const features = fieldHero({
  crumb: ['Thirteen domains', 'ثلاثة عشر مجالاً'], eyebrow: ['Thirteen domains', 'ثلاثة عشر مجالاً'],
  h1: ['Every module, <span class="o">one record</span> of the job.', 'كل الوحدات، <span class="o">سجل واحد</span> للعمل.'],
  lede: ['Thirteen domains, fourteen roles, twenty-eight permission modules. The value is not the count. It is that none of them has a seam to reconcile with the others.',
         'ثلاثة عشر مجالاً، وأربعة عشر دوراً، وثمانٍ وعشرون وحدة صلاحيات. القيمة ليست في العدد، بل في أن أياً منها لا يحتاج إلى مطابقة مع غيره.'],
  mock: mockOwner, scene: 'orbit',
  sceneData: ` data-nodes='[["Workshop","الورشة",0],["Finance","المالية",1],["Parts","القطع",2],["Portals","البوابات",0]]'`,
  status: ['<b>One record of the job.</b> An inspection line becomes an estimate line, a parts reservation, an invoice line, then a journal entry. Nothing is exported between them.', '<b>سجل واحد للعمل.</b> بند الفحص يصبح بند عرض سعر، ثم حجز قطعة، ثم بند فاتورة، ثم قيداً محاسبياً. ولا شيء يُصدَّر بينها.'],
}) + body({
  label: 'Thirteen domains',
  overview: tp('Built for this market, not translated into it.', 'مبني لهذا السوق، لا مترجم إليه.',
    'Arabic, ZATCA, the riyal and the audit trail are the assumptions the schema starts from, so the same rules hold in every domain. A number is stored the same way in the workshop and in accounting, and a change is recorded the same way whoever made it.',
    'العربية والهيئة والريال وسجل التدقيق هي الافتراضات التي يبدأ منها المخطط، فتسري القواعد نفسها في كل مجال. يُخزَّن الرقم بالطريقة نفسها في الورشة وفي المحاسبة، ويُسجَّل التغيير بالطريقة نفسها أياً كان من أحدثه.',
    mockHalala),
  shipsH: ['What each domain covers.', 'ما يغطيه كل مجال.'],
  shipsP: ['The full grid is below; these are the lines people ask about first.', 'الشبكة الكاملة أدناه؛ وهذه السطور هي ما يسأل عنه الناس أولاً.'],
  ships: [
    ['live', 'Built', 'مبني', 'Workshop, registry, finance and accounting: job cards, bays, vehicles, customers, invoicing, payments, journals and bank reconciliation.', 'الورشة والسجل والمالية والمحاسبة: بطاقات العمل، والخلجان، والمركبات، والعملاء، والفوترة، والمدفوعات، والقيود، والتسوية البنكية.'],
    ['live', 'Built', 'مبني', 'Parts and inventory, reports and analytics, administration with fourteen roles over twenty-eight modules, and the four portals.', 'القطع والمخزون، والتقارير والتحليلات، والإدارة بأربعة عشر دوراً على ثمانٍ وعشرين وحدة، والبوابات الأربع.'],
    ['cfg', 'Needs a provider', 'يحتاج مزوّداً', 'CRM campaigns over SMS, email and WhatsApp, and the SMS one-time code, each need their provider connected at deployment.', 'حملات إدارة العملاء عبر الرسائل والبريد وواتساب، ورمز التحقق برسالة، كلها تحتاج مزوّدها مربوطاً عند النشر.'],
    ['cfg', 'Needs a provider', 'يحتاج مزوّداً', 'The AI platform — assistant, knowledge base, agents and smart scheduling — connects to an AI API at deployment. Until it is connected the assistant says so.', 'منصة الذكاء الاصطناعي — المساعد وقاعدة المعرفة والوكلاء والجدولة الذكية — تتصل بواجهة برمجية عند النشر. وحتى تُربط يقول المساعد ذلك.'],
    ['plan', 'Preview', 'معاينة', 'Inviting a user from Users and Teams is a preview: roles and approval ceilings are set per role and are fixed.', 'دعوة مستخدم من المستخدمين والفرق معاينة: الأدوار وسقوف الاعتماد تُحدَّد لكل دور وهي ثابتة.'],
  ],
  whoH: ['Thirteen domains, but nobody uses thirteen.', 'ثلاثة عشر مجالاً، لكن لا أحد يستخدم ثلاثة عشر.'],
  whoP: ['Each role opens a handful, and sees only those.', 'كل دور يفتح حفنة منها، ولا يرى غيرها.'],
  who: [
    ['Owner', 'المالك', 'Reports, accounting, administration, and the branch comparison.', 'التقارير والمحاسبة والإدارة ومقارنة الفروع.'],
    ['Service advisor', 'مستشار الخدمة', 'Workshop, registry, the customer app and the call centre.', 'الورشة والسجل وتطبيق العملاء ومركز الاتصال.'],
    ['Accountant', 'المحاسب', 'Finance, accounting and the invoice archive.', 'المالية والمحاسبة وأرشيف الفواتير.'],
    ['Parts manager', 'مدير قطع الغيار', 'Parts and inventory, and the supplier portal.', 'القطع والمخزون وبوابة المورّد.'],
  ],
  connectH: ['Where a domain hands over.', 'أين يسلّم المجال.'],
  connectP: ['The hand-offs are rows in one database, not files between systems.', 'التسليمات صفوف في قاعدة بيانات واحدة، لا ملفات بين أنظمة.'],
  connect: [
    ['lifecycle.html', 'live', 'Built', 'مبني', 'Workshop to finance', 'من الورشة إلى المالية', 'The approved lines are the invoice, and the invoice posts its journal.', 'البنود المعتمدة هي الفاتورة، والفاتورة ترحّل قيدها.'],
    ['spare-parts.html', 'live', 'Built', 'مبني', 'Workshop to parts', 'من الورشة إلى القطع', 'Consumption, reservation and reorder all hang off the job card.', 'الصرف والحجز وإعادة الطلب كلها معلّقة على بطاقة العمل.'],
    ['security.html', 'live', 'Built', 'مبني', 'Every domain to the audit trail', 'من كل مجال إلى سجل التدقيق', 'One audit row per change, written in the transaction that made it.', 'سطر تدقيق واحد لكل تغيير، يُكتب في المعاملة التي أحدثته.'],
  ],
  faq: [
    ['Do I pay for domains I do not use?', 'هل أدفع مقابل مجالات لا أستخدمها؟',
     'Tiers bundle domains rather than charging per module. Starter carries the workshop, registry, finance and basic accounting, parts and reports; Professional opens all thirteen. The table on the pricing page states it line by line.',
     'تجمع الخطط المجالات بدل احتساب كل وحدة. تحمل خطة البداية الورشة والسجل والمالية والمحاسبة والقطع والتقارير الأساسية؛ وتفتح الاحترافية المجالات الثلاثة عشر. ويذكر الجدول في صفحة الأسعار ذلك سطراً بسطر.'],
    ['Can I restrict what a role sees?', 'هل أستطيع تقييد ما يراه الدور؟',
     'Access is by role for each module and each action, and approval ceilings are fixed per role. The security page shows the shape of it.',
     'الوصول بحسب الدور لكل وحدة ولكل إجراء، وسقوف الاعتماد ثابتة لكل دور. وتعرض صفحة الأمان شكل ذلك.'],
    ['Is there an API?', 'هل توجد واجهة برمجية؟',
     'Read-only API access on Professional and full access on Enterprise. Starter has none.',
     'وصول برمجي للقراءة فقط في الاحترافية ووصول كامل في المؤسسات. ولا وصول في خطة البداية.'],
  ],
}) + `
<section class="wrap" aria-label="Domains" id="domains">
  ${head2('dom-h', 'The full grid', 'الشبكة الكاملة', 'Thirteen domains and the modules under each.', 'ثلاثة عشر مجالاً والوحدات تحت كل منها.', '', '')}
  ${domainsGrid(false)}
</section>
<section class="wrap two" aria-labelledby="diff-h">
  ${head2('diff-h', 'What is different', 'ما المختلف', 'Five decisions taken in the schema, not in the marketing.', 'خمسة قرارات اتُّخذت في المخطط لا في التسويق.', '', '')}
  ${facts([
    ['Arabic is a first-class rendering, right to left, with English beside it. Plates, ids and amounts stay Latin and are isolated so the bidirectional algorithm never reorders a number.', 'العربية واجهة أصلية من اليمين إلى اليسار، والإنجليزية بجانبها. تبقى اللوحات والمعرّفات والمبالغ لاتينية ومعزولة فلا تعيد الخوارزمية ثنائية الاتجاه ترتيب رقم.'],
    ['Money is stored as integer halalas. Totals reconcile because rounding happens once.', 'تُخزَّن المبالغ بالهللة كأعداد صحيحة. تتطابق المجاميع لأن التقريب يحدث مرة واحدة.'],
    ['Each workshop is isolated at the database level. Access is by role, per module, per action.', 'كل ورشة معزولة على مستوى قاعدة البيانات. الوصول بحسب الدور، لكل وحدة، ولكل إجراء.'],
    ['Every mutation writes its audit row, with actor, before, after and request id, in the same transaction as the change.', 'كل تعديل يكتب سطر تدقيقه، بالفاعل والقيمة قبل وبعد ورقم الطلب، في المعاملة نفسها مع التغيير.'],
    ['The AI platform answers from the workshop’s own data: today’s revenue, the technician with the most open jobs, the parts due for reorder.', 'تجيب منصة الذكاء الاصطناعي من بيانات الورشة نفسها: إيراد اليوم، والفني الأكثر أعمالاً مفتوحة، والقطع المستحقة لإعادة الطلب.'],
  ])}
  <p style="margin-top:24px"><a class="more" href="index.html#ai">${t('How the AI platform changes the day', 'كيف تغيّر منصة الذكاء الاصطناعي اليوم')} <span dir="ltr" aria-hidden="true">&rarr;</span></a></p>
</section>
${ctaEnd('See the thirteen domains on one job card.', 'شاهد المجالات الثلاثة عشر على بطاقة عمل واحدة.', 'A 20-minute demo, in Arabic or English.', 'عرض توضيحي لعشرين دقيقة، بالعربية أو الإنجليزية.')}`;

/* ================================================================ ZATCA */
export const zatca = fieldHero({
  crumb: ['ZATCA Phase 2', 'الفوترة الإلكترونية'],
  eyebrow: ['هيئة الزكاة والضريبة والجمارك · ZATCA Phase 2', 'هيئة الزكاة والضريبة والجمارك · المرحلة الثانية'],
  h1: ['E-invoicing written by the <span class="o">same transaction</span> that posts the sale.', 'فوترة إلكترونية تكتبها <span class="o">المعاملة نفسها</span> التي ترحّل البيع.'],
  lede: ['E-invoicing is not a module you switch on. Every issued invoice carries the QR, the hash chain and the XML, and it cannot be edited afterwards.',
         'الفوترة الإلكترونية ليست وحدة تُفعَّل. كل فاتورة صادرة تحمل رمز الاستجابة وسلسلة التجزئة وملف XML، ولا يمكن تعديلها بعد ذلك.'],
  mock: mockInvoice, scene: 'invoice',
  status: ['<b>Plain statement of scope.</b> Data model, QR, hash chain, XML, immutability and retention are in the product. Reporting to the Fatoora platform is configured for each workshop at deployment. Phase 2 (clearance and reporting) is built and tested against a test environment; it goes live for a workshop only after Fatoora onboarding and sign-off by its tax adviser.', '<b>بيان صريح للنطاق.</b> نموذج البيانات ورمز الاستجابة وسلسلة التجزئة وملف XML وعدم القابلية للتعديل والحفظ كلها في المنتج. ويُهيَّأ الإبلاغ لمنصة فاتورة لكل ورشة عند النشر. والمرحلة الثانية (الاعتماد والإبلاغ) مبنية ومُختبَرة على بيئة اختبار، ولا تُفعَّل لأي ورشة إلا بعد التسجيل في منصة فاتورة واعتماد مستشارها الضريبي.'],
}) + body({
  label: 'ZATCA Phase 2',
  overview: tp('The chain is the guarantee.', 'السلسلة هي الضمان.',
    'Each invoice carries a hash of the one before it. Delete or alter a single invoice and the chain no longer joins up, visibly, which is the whole point of storing it that way. The QR carries seller, VAT number, timestamp, total and VAT in TLV encoding, so a customer can check it at the counter.',
    'كل فاتورة تحمل تجزئة التي قبلها. احذف فاتورة واحدة أو عدّلها فلا تلتئم السلسلة، على نحو ظاهر، وهذا هو الغرض كله من تخزينها بهذه الطريقة. ويحمل رمز الاستجابة البائع والرقم الضريبي والوقت والإجمالي والضريبة بترميز TLV، فيستطيع العميل التحقق عند الكاونتر.',
    mockHash),
  shipsH: ['What every issued invoice carries.', 'ما تحمله كل فاتورة صادرة.'],
  shipsP: ['Stated as scope, so nobody discovers a gap during an audit.', 'مذكور كنطاق، فلا يكتشف أحد فجوة أثناء التدقيق.'],
  ships: [
    ['live', 'Built', 'مبني', 'A QR in TLV encoding: seller name, VAT number, timestamp, total with VAT and the VAT amount.', 'رمز استجابة بترميز TLV: اسم البائع، والرقم الضريبي، والوقت، والإجمالي بالضريبة، ومبلغ الضريبة.'],
    ['live', 'Built', 'مبني', 'A hash that links each invoice to its predecessor, so an alteration breaks the chain visibly.', 'تجزئة تربط كل فاتورة بسابقتها، فيكسر أي تعديل السلسلة على نحو ظاهر.'],
    ['live', 'Built', 'مبني', 'XML in the UBL 2.1 form, with both VAT numbers, and 15% VAT computed on the server rather than in the browser.', 'ملف XML بصيغة UBL 2.1، بالرقمين الضريبيين، وضريبة ١٥٪ تُحسب على الخادم لا في المتصفح.'],
    ['live', 'Built', 'مبني', 'Immutable after issue, seven-year retention, and an export of up to 50,000 invoices with every ZATCA field.', 'غير قابلة للتعديل بعد الإصدار، وحفظ لسبع سنوات، وتصدير حتى ٥٠٬٠٠٠ فاتورة بكل حقول الهيئة.'],
    ['cfg', 'Configured per workshop', 'يُهيَّأ لكل ورشة', 'Reporting to the Fatoora platform is set up for each workshop at deployment.', 'الإبلاغ إلى منصة فاتورة يُهيَّأ لكل ورشة عند النشر.'],
    ['plan', 'Planned', 'مخطط', 'Credit and debit notes. Today a correction cancels the invoice and issues a new one that references it.', 'الإشعارات الدائنة والمدينة. واليوم يلغي التصحيح الفاتورة ويصدر فاتورة جديدة تشير إليها.'],
  ],
  whoH: ['Who relies on it.', 'من يعتمد عليه.'],
  whoP: ['Four people, one document, and no second version of it anywhere.', 'أربعة أشخاص، ومستند واحد، ولا نسخة ثانية منه في أي مكان.'],
  who: [
    ['Accountant', 'المحاسب', 'The VAT return reconciles from the invoice table, not from a spreadsheet beside it.', 'يتطابق إقرار الضريبة من جدول الفواتير، لا من جدول بجانبه.'],
    ['Owner', 'المالك', 'No invoice can quietly change after the customer left.', 'لا فاتورة تتغير بهدوء بعد مغادرة العميل.'],
    ['Service advisor', 'مستشار الخدمة', 'The invoice issues in the same motion as delivery. Two minutes, not fifteen.', 'تصدر الفاتورة في الحركة نفسها مع التسليم. دقيقتان، لا خمس عشرة.'],
    ['Auditor', 'المدقق', 'Actor, before, after and request id on every change to every fiscal document.', 'الفاعل والقيمة قبل وبعد ورقم الطلب على كل تغيير في كل مستند مالي.'],
  ],
  connectH: ['Where the invoice comes from and goes.', 'من أين تأتي الفاتورة وإلى أين تذهب.'],
  connectP: ['It is never typed. It is assembled from rows that already exist.', 'لا تُكتب أبداً. بل تُجمَّع من صفوف موجودة أصلاً.'],
  connect: [
    ['lifecycle.html', 'live', 'Built', 'مبني', 'From the approved lines', 'من البنود المعتمدة', 'Delivery turns the approved estimate into the invoice, with nothing retyped.', 'التسليم يحوّل عرض السعر المعتمد إلى فاتورة، دون إعادة إدخال شيء.'],
    ['features.html', 'live', 'Built', 'مبني', 'To the journal', 'إلى القيد المحاسبي', 'Issuing an invoice posts its accounting entry in the same movement.', 'إصدار الفاتورة يرحّل قيدها المحاسبي في الحركة نفسها.'],
    ['security.html', 'live', 'Built', 'مبني', 'Into the archive', 'إلى الأرشيف', 'Seven-year retention in an archive that can prove its own integrity.', 'حفظ لسبع سنوات في أرشيف يثبت سلامته بنفسه.'],
  ],
  faq: [
    ['Does this cover standard as well as simplified invoices?', 'هل يشمل هذا الفواتير القياسية والمبسطة؟',
     'Simplified tax invoices on Starter; standard and simplified on Professional and Enterprise.',
     'فواتير ضريبية مبسطة في خطة البداية؛ وقياسية ومبسطة في الاحترافية والمؤسسات.'],
    ['What happens if I need to cancel an invoice?', 'ماذا لو احتجت إلى إلغاء فاتورة؟',
     'The invoice is cancelled and a new one is issued that references it. The original stays in the chain, which is what makes the chain worth having.',
     'تُلغى الفاتورة وتصدر فاتورة جديدة تشير إليها. ويبقى الأصل في السلسلة، وهذا ما يجعل السلسلة ذات قيمة.'],
    ['Can my accountant get the data out?', 'هل يستطيع محاسبي إخراج البيانات؟',
     'Yes. Export up to 50,000 invoices with every ZATCA field, in a form their own tools read.',
     'نعم. تصدير حتى ٥٠٬٠٠٠ فاتورة بكل حقول الهيئة، بصيغة تقرؤها أدواتهم.'],
  ],
}) + ctaEnd('See an invoice issue with its QR and hash.', 'شاهد فاتورة تصدر برمزها وتجزئتها.', 'A 20-minute demo, in Arabic or English, on your own VAT number.', 'عرض توضيحي لعشرين دقيقة، بالعربية أو الإنجليزية، على رقمك الضريبي.');

/* ================================================================ spare parts */
export const parts = fieldHero({
  crumb: ['Spare Parts', 'قطع الغيار'], eyebrow: ['SALIS Spare Parts · inside SALIS AUTO today', 'SALIS Spare Parts · داخل SALIS AUTO اليوم'],
  h1: ['Stock under minimum <span class="o">drafts the order.</span>', 'المخزون دون الحد <span class="o">يصوغ الطلب.</span>'],
  lede: ['Supplier catalogues with part-number cross-references, price comparison before the order is placed, purchase orders, receiving, and the supplier’s own portal to confirm and invoice.',
         'كتالوجات الموردين بمراجع أرقام القطع، ومقارنة الأسعار قبل إرسال الطلب، وأوامر الشراء، والاستلام، وبوابة المورّد للتأكيد والفوترة.'],
  mock: mockParts, scene: 'stock',
  status: ['<b>Status.</b> Built and tested inside SALIS AUTO for the workshop’s own purchasing; pre-launch. Access for buyers outside the workshop is planned, and is described as planned.', '<b>الحالة.</b> مبني ومُختبَر داخل SALIS AUTO لمشتريات الورشة نفسها؛ قبل الإطلاق. والوصول لمشترين من خارج الورشة مخطط، ويوصف بأنه مخطط.'],
}) + body({
  label: 'Spare Parts',
  overview: tp('One order, not three copies of it.', 'طلب واحد، لا ثلاث نسخ منه.',
    'Minimum and maximum levels are held per part per location. Below the minimum, a purchase request is drafted against the preferred supplier and waits for a single approval. Parts are reserved against the job card when the estimate is approved, so a bay never opens on a part that is not on the shelf.',
    'الحدان الأدنى والأقصى محفوظان لكل قطعة في كل موقع. ودون الحد الأدنى يُصاغ طلب شراء للمورّد المفضل وينتظر اعتماداً واحداً. وتُحجز القطع على بطاقة العمل عند اعتماد عرض السعر، فلا يُفتح خليج على قطعة ليست على الرف.',
    mockParts),
  shipsH: ['What is built.', 'ما هو مبني.'],
  shipsP: ['Purchasing for the workshop itself. Anything beyond that says so.', 'المشتريات للورشة نفسها. وما تجاوز ذلك يُذكر بوضوح.'],
  ships: [
    ['live', 'Built', 'مبني', 'Minimum and maximum levels per part per location, with automatic drafting of the purchase request below the minimum.', 'حدان أدنى وأقصى لكل قطعة في كل موقع، مع صياغة تلقائية لطلب الشراء دون الحد الأدنى.'],
    ['live', 'Built', 'مبني', 'Reservation against job cards on estimate approval, and consumption recorded against the card.', 'حجز على بطاقات العمل عند اعتماد عرض السعر، وتسجيل الصرف على البطاقة.'],
    ['live', 'Built', 'مبني', 'Price comparison across suppliers with lead time, then a purchase order the supplier acknowledges in their portal.', 'مقارنة أسعار عبر الموردين مع مدة التوريد، ثم أمر شراء يؤكده المورّد في بوابته.'],
    ['live', 'Built', 'مبني', 'Barcode and QR scanning in and out of stock from a phone, with a movement history per part.', 'مسح الباركود ورمز الاستجابة داخل المخزون وخارجه من الهاتف، مع سجل حركات لكل قطعة.'],
    ['live', 'Built', 'مبني', 'FIFO or weighted-average valuation, and cost of goods carried on every invoice line.', 'تقييم بطريقة الوارد أولاً أو المتوسط المرجّح، وتكلفة البضاعة محمولة على كل بند فاتورة.'],
    ['plan', 'Planned', 'مخطط', 'Buying access for parties outside the workshop.', 'وصول الشراء لأطراف من خارج الورشة.'],
  ],
  whoH: ['Four people around one shelf.', 'أربعة أشخاص حول رف واحد.'],
  whoP: ['The order exists once, and each of them sees the part of it that is theirs.', 'الطلب موجود مرة واحدة، ويرى كل منهم الجزء الذي يخصه.'],
  who: [
    ['Parts manager', 'مدير قطع الغيار', 'Stock under minimum drafts the request. The approval is the only manual step.', 'المخزون دون الحد يصوغ الطلب. الاعتماد هو الخطوة اليدوية الوحيدة.'],
    ['Purchaser', 'مسؤول المشتريات', 'Price comparison before the order, not after the invoice.', 'مقارنة الأسعار قبل الطلب، لا بعد الفاتورة.'],
    ['Supplier', 'المورّد', 'A portal to publish the catalogue, confirm orders and submit invoices without phone calls.', 'بوابة لنشر الكتالوج وتأكيد الطلبات وتقديم الفواتير دون مكالمات هاتفية.'],
    ['Technician', 'الفني', 'Request a part from the job card and see when it lands.', 'اطلب قطعة من بطاقة العمل وشاهد متى تصل.'],
  ],
  connectH: ['What the shelf is joined to.', 'بماذا يرتبط الرف.'],
  connectP: ['Stock is not a separate ledger. It moves because a job card moved.', 'المخزون ليس دفتراً منفصلاً. يتحرك لأن بطاقة عمل تحركت.'],
  connect: [
    ['lifecycle.html', 'live', 'Built', 'مبني', 'To the job card', 'إلى بطاقة العمل', 'Approval reserves the part; repair consumes it; the invoice carries its cost.', 'الاعتماد يحجز القطعة، والإصلاح يصرفها، والفاتورة تحمل تكلفتها.'],
    ['portals.html', 'live', 'Built', 'مبني', 'To the supplier portal', 'إلى بوابة المورّد', 'The order is acknowledged, dispatched and invoiced without a phone call.', 'يُؤكَّد الطلب ويُشحن ويُفوتر دون مكالمة هاتفية.'],
    ['features.html', 'live', 'Built', 'مبني', 'To accounting', 'إلى المحاسبة', 'Valuation and cost of goods land in the same ledger as the sale.', 'التقييم وتكلفة البضاعة تصلان الدفتر نفسه مع البيع.'],
  ],
  faq: [
    ['Does it order automatically?', 'هل يطلب تلقائياً؟',
     'It drafts. A purchase request is written against the preferred supplier when stock falls below the minimum, and a person approves it before it is sent.',
     'يصوغ فقط. يُكتب طلب شراء للمورّد المفضل حين يهبط المخزون دون الحد الأدنى، ويعتمده شخص قبل إرساله.'],
    ['Can I compare suppliers on price and lead time?', 'هل أستطيع مقارنة الموردين بالسعر ومدة التوريد؟',
     'Yes, before the order is placed rather than after the invoice arrives.',
     'نعم، قبل إرسال الطلب لا بعد وصول الفاتورة.'],
    ['How is stock valued?', 'كيف يُقيَّم المخزون؟',
     'FIFO or weighted average, chosen per workshop, with cost of goods carried on every invoice line.',
     'الوارد أولاً أو المتوسط المرجّح، يُختار لكل ورشة، مع تكلفة البضاعة على كل بند فاتورة.'],
  ],
}) + ctaEnd('See reorder run on your own stock list.', 'شاهد إعادة الطلب تعمل على قائمة مخزونك.', 'A 20-minute demo, in Arabic or English.', 'عرض توضيحي لعشرين دقيقة، بالعربية أو الإنجليزية.');

/* ================================================================ fleet */
export const fleet = fieldHero({
  crumb: ['Fleet', 'الأساطيل'], eyebrow: ['SALIS Fleet · inside SALIS AUTO today', 'SALIS Fleet · داخل SALIS AUTO اليوم'],
  h1: ['Every contract vehicle, <span class="o">every branch,</span> one board.', 'كل مركبة عقد، <span class="o">كل فرع،</span> لوحة واحدة.'],
  lede: ['Fleet accounts group the vehicles under a contract, track the service level agreed, and report utilisation and cost per vehicle from the same job cards the workshop already writes.',
         'تجمع حسابات الأساطيل المركبات تحت العقد، وتتابع مستوى الخدمة المتفق عليه، وتقدّم نسبة الاستخدام والتكلفة لكل مركبة من بطاقات العمل نفسها التي تكتبها الورشة.'],
  mock: mockFleet,
  status: ['<b>Status.</b> Built and tested inside SALIS AUTO; pre-launch. A fleet-manager product of its own is planned.', '<b>الحالة.</b> مبني ومُختبَر داخل SALIS AUTO؛ قبل الإطلاق. ومنتج مستقل لمديري الأساطيل مخطط.'],
}) + body({
  label: 'Fleet',
  overview: tp('Computed, not re-entered.', 'محسوبة، لا معادة الإدخال.',
    'Utilisation is days in service over days under contract, and cost per vehicle is the sum of the job cards that vehicle generated. Both come out of work the workshop was doing anyway, which is why the numbers agree with the invoices instead of approximating them.',
    'نسبة الاستخدام هي أيام الخدمة على أيام العقد، وتكلفة المركبة هي مجموع بطاقات العمل التي ولّدتها. وكلاهما يخرج من عمل كانت الورشة تؤديه أصلاً، ولذلك تتطابق الأرقام مع الفواتير بدل أن تقاربها.',
    mockFleet),
  shipsH: ['What a fleet account holds.', 'ماذا يحمل حساب الأسطول.'],
  shipsP: ['A contract is a customer with rules, inside the system.', 'العقد عميل له قواعد، داخل النظام.'],
  ships: [
    ['live', 'Built', 'مبني', 'Contract terms per account: covered services, the service level agreed, the billing cycle, and the branches that may serve it.', 'شروط العقد لكل حساب: الخدمات المشمولة، ومستوى الخدمة المتفق عليه، ودورة الفوترة، والفروع التي يجوز لها الخدمة.'],
    ['live', 'Built', 'مبني', 'Preventive maintenance by mileage and by date, with the next due date on every vehicle.', 'صيانة وقائية بالمسافة وبالتاريخ، مع موعد الاستحقاق التالي على كل مركبة.'],
    ['live', 'Built', 'مبني', 'Utilisation and cost per vehicle and per kilometre, across branches, without exporting to a spreadsheet.', 'نسبة الاستخدام والتكلفة لكل مركبة ولكل كيلومتر، عبر الفروع، دون تصدير إلى جدول.'],
    ['live', 'Built', 'مبني', 'Contract invoices carrying the same ZATCA e-invoice and audit trail as every other sale.', 'فواتير العقود تحمل الفاتورة الإلكترونية نفسها وسجل التدقيق نفسه ككل عملية بيع أخرى.'],
    ['live', 'Built', 'مبني', 'A fleet-manager portal with vehicle status, the maintenance schedule and service-level compliance.', 'بوابة لمدير الأسطول بحالة المركبات وجدول الصيانة والالتزام بمستوى الخدمة.'],
    ['plan', 'Planned', 'مخطط', 'A standalone fleet product outside the workshop’s own account.', 'منتج أساطيل مستقل خارج حساب الورشة نفسها.'],
  ],
  whoH: ['Four readings of the same contract.', 'أربع قراءات للعقد نفسه.'],
  whoP: ['They differ in what they need from it, not in where it lives.', 'يختلفون فيما يحتاجونه منه، لا في مكان وجوده.'],
  who: [
    ['Fleet manager', 'مدير الأسطول', 'Utilisation and cost per vehicle across branches on one board.', 'نسبة الاستخدام والتكلفة لكل مركبة عبر الفروع على لوحة واحدة.'],
    ['Branch manager', 'مدير الفرع', 'Which contract vehicles are due, in the bay, or overdue.', 'أي مركبات العقود مستحقة، أو في الخليج، أو متأخرة.'],
    ['Finance', 'المالية', 'Contract billing on the same ledger as counter sales.', 'فوترة العقود على الدفتر نفسه مع مبيعات الكاونتر.'],
    ['Owner', 'المالك', 'Whether the contract is worth renewing, from its own numbers.', 'هل يستحق العقد التجديد، من أرقامه هو.'],
  ],
  connectH: ['What feeds the board.', 'ما الذي يغذّي اللوحة.'],
  connectP: ['Every figure on it is a sum of records made elsewhere in the product.', 'كل رقم عليها مجموع سجلات صُنعت في مواضع أخرى من المنتج.'],
  connect: [
    ['lifecycle.html', 'live', 'Built', 'مبني', 'From the job cards', 'من بطاقات العمل', 'Days in service, work done and cost per vehicle come from the cards themselves.', 'أيام الخدمة والعمل المنجز وتكلفة المركبة تأتي من البطاقات نفسها.'],
    ['zatca.html', 'live', 'Built', 'مبني', 'To contract invoices', 'إلى فواتير العقود', 'Billing a contract issues the same e-invoice as any sale.', 'فوترة العقد تصدر الفاتورة الإلكترونية نفسها كأي بيع.'],
    ['spare-parts.html', 'live', 'Built', 'مبني', 'To parts and cost', 'إلى القطع والتكلفة', 'Parts consumed on a contract vehicle carry into its cost per kilometre.', 'القطع المصروفة على مركبة عقد تنتقل إلى تكلفتها لكل كيلومتر.'],
  ],
  faq: [
    ['Can one contract be served by several branches?', 'هل يمكن أن تخدم عدة فروع عقداً واحداً؟',
     'Yes. The account names the branches that may serve it, and the board reports across all of them.',
     'نعم. الحساب يسمّي الفروع التي يجوز لها الخدمة، وتقدّم اللوحة التقارير عبرها جميعاً.'],
    ['How is utilisation defined?', 'كيف تُعرَّف نسبة الاستخدام؟',
     'Days in service over days under contract. The definition is stated on the board so nobody has to guess what the percentage means.',
     'أيام الخدمة على أيام العقد. والتعريف مذكور على اللوحة فلا يحتاج أحد إلى تخمين معنى النسبة.'],
    ['Is there a separate fleet product?', 'هل يوجد منتج أساطيل منفصل؟',
     'Not today. Fleet runs inside SALIS AUTO; a standalone product is planned and described as planned.',
     'ليس اليوم. تعمل الأساطيل داخل SALIS AUTO؛ والمنتج المستقل مخطط ويوصف بأنه مخطط.'],
  ],
}) + ctaEnd('See your contract vehicles on one board.', 'شاهد مركبات عقودك على لوحة واحدة.', 'A 20-minute demo, in Arabic or English.', 'عرض توضيحي لعشرين دقيقة، بالعربية أو الإنجليزية.');

/* ================================================================ customer app */
export const customer = fieldHero({
  crumb: ['Customer app', 'تطبيق العملاء'], eyebrow: ['Customer app', 'تطبيق العملاء'],
  h1: ['The customer approves <span class="o">from their phone.</span>', 'يعتمد العميل <span class="o">من هاتفه.</span>'],
  lede: ['A mobile portal for the customer: the job’s stage, the estimate with its lines and approval, service history and every invoice. The phone rings less, and when it does, it is not about status.',
         'بوابة للعميل على الهاتف: مرحلة العمل، وعرض السعر ببنوده واعتماده، وسجل الخدمة وكل فاتورة. يرن الهاتف أقل، وحين يرن لا يكون السؤال عن الحالة.'],
  mock: mockPhone,
  status: ['<b>Built and tested — pre-launch, with one dependency.</b> The one-time code behind the signature needs an SMS provider connected at deployment.', '<b>مبني ومُختبَر — قبل الإطلاق، بتبعية واحدة.</b> رمز التحقق خلف التوقيع يحتاج إلى مزوّد رسائل مربوط عند النشر.'],
}) + body({
  label: 'Customer app',
  overview: tp('The same job card, from the other side.', 'بطاقة العمل نفسها، من الجهة الأخرى.',
    'The customer is not looking at a status page that someone updates. They are looking at the job card, so the stage they see is the stage the bay is on, and the estimate they approve is the estimate the technician will work from.',
    'العميل لا ينظر إلى صفحة حالة يحدّثها أحد. بل ينظر إلى بطاقة العمل، فالمرحلة التي يراها هي مرحلة الخليج، وعرض السعر الذي يعتمده هو العرض الذي سيعمل منه الفني.',
    mockPhone),
  shipsH: ['What the customer can do.', 'ما الذي يستطيع العميل فعله.'],
  shipsP: ['Everything here is theirs to see; nothing here is theirs to change except the approval.', 'كل ما هنا له أن يراه؛ ولا شيء هنا له أن يغيّره سوى الاعتماد.'],
  ships: [
    ['live', 'Built', 'مبني', 'The live stage of the job, from check-in to delivery, with the time the vehicle is expected to be ready.', 'مرحلة العمل لحظياً، من الاستقبال إلى التسليم، مع الوقت المتوقع لجاهزية المركبة.'],
    ['cfg', 'Needs a provider', 'يحتاج مزوّداً', 'The estimate, line by line with VAT, approved with an SMS one-time code and a drawn signature.', 'عرض السعر بنداً بنداً بالضريبة، يُعتمد برمز تحقق برسالة نصية وتوقيع مرسوم.'],
    ['live', 'Built', 'مبني', 'Service history per vehicle, and reminders for the next service by mileage and by date.', 'سجل الخدمة لكل مركبة، وتذكيرات بالخدمة التالية بالمسافة وبالتاريخ.'],
    ['live', 'Built', 'مبني', 'Every invoice with its QR, downloadable, with the payment status beside it.', 'كل فاتورة برمزها، قابلة للتنزيل، وحالة الدفع بجانبها.'],
    ['live', 'Built', 'مبني', 'Direct messages to the service advisor, on the job itself rather than in a separate chat app.', 'رسائل مباشرة إلى مستشار الخدمة، على العمل نفسه لا في تطبيق دردشة منفصل.'],
  ],
  whoH: ['Who benefits when the customer can see it.', 'من يستفيد حين يستطيع العميل الرؤية.'],
  whoP: ['The answer is usually the counter, not the customer.', 'الجواب عادة هو الكاونتر، لا العميل.'],
  who: [
    ['Customer', 'العميل', 'Approves in a minute from wherever they are, in the language they read.', 'يعتمد في دقيقة من حيث كان، باللغة التي يقرؤها.'],
    ['Service advisor', 'مستشار الخدمة', 'Fewer status calls, and an approval that arrives with a timestamp.', 'مكالمات حالة أقل، واعتماد يصل بوقته.'],
    ['Technician', 'الفني', 'Starts sooner, because the approval reaches the card and not a notepad.', 'يبدأ أبكر، لأن الاعتماد يصل البطاقة لا دفتر ملاحظات.'],
    ['Owner', 'المالك', 'An approval trail that shows who agreed to what, and when.', 'أثر اعتماد يبيّن من وافق على ماذا ومتى.'],
  ],
  connectH: ['What the app writes to.', 'إلى أين يكتب التطبيق.'],
  connectP: ['One approval, and three things move.', 'اعتماد واحد، وثلاثة أشياء تتحرك.'],
  connect: [
    ['lifecycle.html', 'live', 'Built', 'مبني', 'To the job card', 'إلى بطاقة العمل', 'The approval opens the repair stage with its timestamp on the card.', 'الاعتماد يفتح مرحلة الإصلاح بوقته على البطاقة.'],
    ['zatca.html', 'live', 'Built', 'مبني', 'To the invoice', 'إلى الفاتورة', 'The approved lines are what the invoice is made of.', 'البنود المعتمدة هي ما تتكوّن منه الفاتورة.'],
    ['security.html', 'live', 'Built', 'مبني', 'To the audit trail', 'إلى سجل التدقيق', 'Actor, before, after and request id, for the approval like any other change.', 'الفاعل والقيمة قبل وبعد ورقم الطلب، للاعتماد كأي تغيير آخر.'],
  ],
  faq: [
    ['Does the customer need to install an app?', 'هل يحتاج العميل إلى تثبيت تطبيق؟',
     'No. It opens in the phone’s browser from a link, in Arabic or English.',
     'لا. يفتح في متصفح الهاتف من رابط، بالعربية أو الإنجليزية.'],
    ['What if the SMS provider is not connected yet?', 'ماذا لو لم يُربط مزوّد الرسائل بعد؟',
     'The advisor records an approval taken by phone with the caller’s number, and the audit row says that is what happened.',
     'يسجّل المستشار اعتماداً مأخوذاً هاتفياً برقم المتصل، ويذكر سطر التدقيق أن هذا ما حدث.'],
    ['Can a customer see another customer’s vehicle?', 'هل يستطيع عميل رؤية مركبة عميل آخر؟',
     'No. Access is scoped to the customer’s own vehicles inside the workshop’s isolated data.',
     'لا. الوصول محصور بمركبات العميل نفسه داخل بيانات الورشة المعزولة.'],
  ],
}) + ctaEnd('See an estimate approved from a phone.', 'شاهد عرض سعر يُعتمد من هاتف.', 'A 20-minute demo, in Arabic or English.', 'عرض توضيحي لعشرين دقيقة، بالعربية أو الإنجليزية.');

/* ================================================================ portals */
export const portals = fieldHero({
  crumb: ['Portals', 'البوابات'], eyebrow: ['Technician and supplier portals', 'بوابتا الفني والمورّد'],
  h1: ['Two more sides of <span class="o">the same record.</span>', 'جهتان أخريان <span class="o">للسجل نفسه.</span>'],
  lede: ['The technician works from a phone with one hand. The supplier confirms orders and submits invoices without a phone call. Both write to the job cards and orders the workshop already has.',
         'يعمل الفني من هاتفه بيد واحدة. ويؤكد المورّد الطلبات ويقدّم الفواتير دون مكالمة. كلاهما يكتب في بطاقات العمل والطلبات التي تملكها الورشة أصلاً.'],
  mock: mockTech, scene: 'orbit',
  sceneData: ` data-nodes='[["Technician","الفني",0],["Supplier","المورّد",1],["Customer","العميل",2],["Fleet manager","مدير الأسطول",0]]'`,
  status: ['<b>Built and tested — pre-launch.</b> Four portals are built: customer, technician, supplier and fleet manager. None of them holds a copy of the record.', '<b>مبني ومُختبَر — قبل الإطلاق.</b> أربع بوابات مبنية: العميل، والفني، والمورّد، ومدير الأسطول. ولا واحدة منها تحمل نسخة من السجل.'],
}) + body({
  label: 'The portals',
  overview: tp('A portal is a view, not a copy.', 'البوابة عرض، لا نسخة.',
    'Each portal writes into the same rows the workshop reads. That is the difference between a portal and a shared spreadsheet: when a supplier marks an order dispatched, the parts manager is not told about it later, the order simply is dispatched.',
    'كل بوابة تكتب في الصفوف نفسها التي تقرؤها الورشة. وهذا هو الفرق بين البوابة والجدول المشترك: حين يسجّل المورّد شحن طلب، لا يُبلَّغ مدير القطع لاحقاً، بل يصبح الطلب مشحوناً ببساطة.',
    mockSupplier),
  shipsH: ['The four portals.', 'البوابات الأربع.'],
  shipsP: ['Each with its own role, its own screen, and the same underlying rows.', 'لكل منها دورها وشاشتها، والصفوف نفسها تحتها.'],
  ships: [
    ['live', 'Built', 'مبني', 'Technician: my jobs in order, clock in and out, time per card estimated against actual, and inspection checklists with severity.', 'الفني: أعمالي بالترتيب، وتسجيل الحضور والانصراف، والوقت لكل بطاقة مقدّراً مقابل الفعلي، وقوائم الفحص بدرجات الخطورة.'],
    ['live', 'Built', 'مبني', 'Technician: request a part or add a photo from the job screen; the advisor sees it on the card.', 'الفني: اطلب قطعة أو أضف صورة من شاشة العمل؛ فيراها المستشار على البطاقة.'],
    ['live', 'Built', 'مبني', 'Supplier: publish and update the catalogue with part numbers and lead times.', 'المورّد: انشر الكتالوج وحدّثه بأرقام القطع ومدد التوريد.'],
    ['live', 'Built', 'مبني', 'Supplier: acknowledge orders by a deadline, mark dispatch, submit the invoice against the order, and see payment status.', 'المورّد: أكّد الطلبات قبل الموعد، وسجّل الشحن، وقدّم الفاتورة على الطلب، واطّلع على حالة الدفع.'],
    ['live', 'Built', 'مبني', 'Fleet manager: vehicle status, the maintenance schedule and service-level compliance.', 'مدير الأسطول: حالة المركبات، وجدول الصيانة، والالتزام بمستوى الخدمة.'],
    ['live', 'Built', 'مبني', 'Customer: the stage, the estimate to approve, the service history and every invoice.', 'العميل: المرحلة، وعرض السعر للاعتماد، وسجل الخدمة، وكل فاتورة.'],
  ],
  whoH: ['Who is on the other side.', 'من على الجهة الأخرى.'],
  whoP: ['Nobody outside the workshop sees more than their own rows.', 'لا أحد من خارج الورشة يرى أكثر من صفوفه.'],
  who: [
    ['Technician', 'الفني', 'Phone-first, in Arabic, large targets, short labels, one hand.', 'مبنية للهاتف أولاً، بالعربية، أهداف كبيرة وعناوين قصيرة، بيد واحدة.'],
    ['Supplier', 'المورّد', 'Confirm, dispatch, invoice and get paid, without the phone call.', 'أكّد واشحن وفوتر واستلم، دون المكالمة الهاتفية.'],
    ['Fleet manager', 'مدير الأسطول', 'Their contract’s vehicles, and nothing else in the workshop.', 'مركبات عقده، ولا شيء غيرها في الورشة.'],
    ['Service advisor', 'مستشار الخدمة', 'Sees all of it land on the card without chasing anyone.', 'يرى ذلك كله يصل البطاقة دون ملاحقة أحد.'],
  ],
  connectH: ['Where the portals write.', 'أين تكتب البوابات.'],
  connectP: ['Three surfaces, one set of rows underneath.', 'ثلاثة أسطح، ومجموعة صفوف واحدة تحتها.'],
  connect: [
    ['lifecycle.html', 'live', 'Built', 'مبني', 'The job card', 'بطاقة العمل', 'Tasks, time and photos from the technician land on the card itself.', 'المهام والوقت والصور من الفني تصل البطاقة نفسها.'],
    ['spare-parts.html', 'live', 'Built', 'مبني', 'The purchase order', 'أمر الشراء', 'The supplier acknowledges and invoices against the order the workshop raised.', 'يؤكد المورّد ويفوتر على الطلب الذي أصدرته الورشة.'],
    ['security.html', 'live', 'Built', 'مبني', 'Role and audit', 'الدور والتدقيق', 'A portal user is a role like any other, with the same audit row per change.', 'مستخدم البوابة دور كأي دور آخر، بسطر التدقيق نفسه لكل تغيير.'],
  ],
  faq: [
    ['Do suppliers see other suppliers’ prices?', 'هل يرى المورّدون أسعار غيرهم؟',
     'No. A supplier sees their own catalogue, their own orders and their own invoices.',
     'لا. يرى المورّد كتالوجه وطلباته وفواتيره فقط.'],
    ['Does the technician portal work offline?', 'هل تعمل بوابة الفني دون اتصال؟',
     'It is built for a phone on the workshop’s network. Work is recorded against the card when the phone is connected.',
     'مبنية لهاتف على شبكة الورشة. ويُسجَّل العمل على البطاقة حين يكون الهاتف متصلاً.'],
    ['Is a portal user counted as a user in my tier?', 'هل يُحسب مستخدم البوابة ضمن مستخدمي خطتي؟',
     'Bring the question to the demo with your branch count and user list; the session ends with a written quote that states it.',
     'أحضر السؤال إلى العرض التوضيحي مع عدد فروعك وقائمة مستخدميك؛ وينتهي اللقاء بعرض سعر مكتوب يذكر ذلك.'],
  ],
}) + `
<section class="wrap two-col" aria-label="The two workshop-side portals">
  <div>${head2('tech-h', 'Technician portal', 'بوابة الفني', 'Phone-first, in Arabic, with one hand.', 'مبنية للهاتف أولاً، بالعربية، بيد واحدة.', '', '')}${mockTech}</div>
  <div>${head2('sup-h', 'Supplier portal', 'بوابة المورّد', 'Confirm, dispatch, invoice, get paid.', 'أكّد، اشحن، فوتر، واستلم.', '', '')}${mockSupplier}</div>
</section>
${ctaEnd('See the portals on your own job cards.', 'شاهد البوابات على بطاقات عملك.', 'A 20-minute demo, in Arabic or English.', 'عرض توضيحي لعشرين دقيقة، بالعربية أو الإنجليزية.')}`;

/* ================================================================ security and data */
export const security = fieldHero({
  crumb: ['Security and data', 'الأمان والبيانات'], eyebrow: ['Security and data', 'الأمان والبيانات'],
  h1: ['Your workshop’s data is <span class="o">isolated, not just filtered.</span>', 'بيانات ورشتك <span class="o">معزولة، لا مُرشَّحة فقط.</span>'],
  lede: ['Isolation at the database level, fourteen roles over twenty-eight modules, an audit row for every change written in the same transaction, and a retention policy that outlives the invoice.',
         'عزل على مستوى قاعدة البيانات، وأربعة عشر دوراً على ثمانٍ وعشرين وحدة، وسطر تدقيق لكل تغيير يُكتب في المعاملة نفسها، وسياسة حفظ تتجاوز عمر الفاتورة.'],
  mock: mockAudit,
  status: ['<b>What this page is.</b> A plain description of the controls in the product, not a certification claim. Ask for anything here in writing before you sign.', '<b>ما هذه الصفحة.</b> وصف صريح للضوابط الموجودة في المنتج، لا ادعاء شهادة. اطلب أياً مما هنا كتابةً قبل التوقيع.'],
}) + body({
  label: 'Security and data',
  overview: tp('The guarantee is in the schema, not in the copy.', 'الضمان في المخطط، لا في النص.',
    'Two claims are easy to make and hard to keep: that workshops cannot see each other, and that every change can be traced. Both are enforced where the data lives rather than in the screens on top of it, which is why they hold for an API call as much as for a button.',
    'ادعاءان سهل قولهما وصعب الوفاء بهما: أن الورش لا يرى بعضها بعضاً، وأن كل تغيير قابل للتتبع. وكلاهما مفروض حيث تعيش البيانات لا في الشاشات فوقها، ولذلك يصمدان لنداء برمجي كما يصمدان لزر.',
    mockRoles),
  shipsH: ['The controls, stated plainly.', 'الضوابط، مذكورة بوضوح.'],
  shipsP: ['Where something needs configuring at deployment, the line says so.', 'وحيث يحتاج شيء إلى إعداد عند النشر، يذكر السطر ذلك.'],
  ships: [
    ['live', 'Built', 'مبني', 'Tenant isolation at the database level: a workshop’s rows are not reachable from another workshop’s session.', 'عزل كل مستأجر على مستوى قاعدة البيانات: صفوف الورشة غير قابلة للوصول من جلسة ورشة أخرى.'],
    ['live', 'Built', 'مبني', 'Fourteen roles across twenty-eight permission modules, by module and by action, with approval ceilings fixed per role.', 'أربعة عشر دوراً عبر ثمانٍ وعشرين وحدة صلاحيات، بحسب الوحدة وبحسب الإجراء، وسقوف اعتماد ثابتة لكل دور.'],
    ['live', 'Built', 'مبني', 'One audit row per change: actor, value before, value after and the request id, written in the same transaction as the change.', 'سطر تدقيق واحد لكل تغيير: الفاعل، والقيمة قبل، والقيمة بعد، ورقم الطلب، يُكتب في المعاملة نفسها مع التغيير.'],
    ['live', 'Built', 'مبني', 'Password policy and session control, including expiry and revoking a device.', 'سياسة كلمات المرور والتحكم في الجلسات، بما فيه الانتهاء وإلغاء جهاز.'],
    ['cfg', 'Needs a provider', 'يحتاج مزوّداً', 'The SMS one-time code, used at sign-in and for estimate approval, needs an SMS provider connected at deployment.', 'رمز التحقق برسالة نصية، المستخدم عند تسجيل الدخول ولاعتماد عروض الأسعار، يحتاج مزوّد رسائل مربوطاً عند النشر.'],
    ['live', 'Built', 'مبني', 'Daily backup with 14 to 30 days of restore points by tier, and seven-year retention for issued invoices and their XML.', 'نسخ احتياطي يومي بنقاط استعادة من ١٤ إلى ٣٠ يوماً بحسب الخطة، وحفظ لسبع سنوات للفواتير الصادرة وملفات XML.'],
  ],
  whoH: ['Who asks for this page.', 'من يسأل عن هذه الصفحة.'],
  whoP: ['Usually before the contract, occasionally during an audit.', 'عادة قبل العقد، وأحياناً أثناء تدقيق.'],
  who: [
    ['Owner', 'المالك', 'Whether a departing employee can take, or quietly change, the record.', 'هل يستطيع موظف مغادر أخذ السجل أو تغييره بهدوء.'],
    ['Accountant', 'المحاسب', 'Whether a fiscal document can be altered after the fact. It cannot.', 'هل يمكن تعديل مستند مالي بعد وقوعه. لا يمكن.'],
    ['Auditor', 'المدقق', 'Who changed what, when, and under which request.', 'من غيّر ماذا ومتى وتحت أي طلب.'],
    ['IT', 'تقنية المعلومات', 'Where the data sits, how long it is kept, and how it comes back.', 'أين تجلس البيانات، وكم تُحفظ، وكيف تعود.'],
  ],
  connectH: ['What these controls sit under.', 'تحت ماذا تجلس هذه الضوابط.'],
  connectP: ['They are not a module. They apply to every row in the product.', 'ليست وحدة. بل تسري على كل صف في المنتج.'],
  connect: [
    ['zatca.html', 'live', 'Built', 'مبني', 'Fiscal documents', 'المستندات المالية', 'Immutable after issue, chained by hash, retained for seven years.', 'غير قابلة للتعديل بعد الإصدار، مسلسلة بالتجزئة، محفوظة سبع سنوات.'],
    ['features.html', 'live', 'Built', 'مبني', 'Every domain', 'كل مجال', 'The same audit row and the same role check in all thirteen.', 'سطر التدقيق نفسه وفحص الدور نفسه في الثلاثة عشر جميعاً.'],
    ['portals.html', 'live', 'Built', 'مبني', 'Everyone outside', 'كل من في الخارج', 'A portal user is a role, scoped to their own rows.', 'مستخدم البوابة دور، محصور بصفوفه هو.'],
  ],
  faq: [
    ['Where is the data hosted?', 'أين تُستضاف البيانات؟',
     'Bring the question to the demo. Enterprise includes a dedicated infrastructure option, and the hosting arrangement is written into the agreement rather than assumed from a web page.',
     'أحضر السؤال إلى العرض التوضيحي. تشمل خطة المؤسسات خيار بنية تحتية مخصصة، ويُكتب ترتيب الاستضافة في الاتفاقية بدل افتراضه من صفحة ويب.'],
    ['Can I get my data out if I leave?', 'هل أستطيع إخراج بياناتي إذا غادرت؟',
     'Yes. Invoices export with every ZATCA field, up to 50,000 at a time, in a form an accountant’s tools read.',
     'نعم. تُصدَّر الفواتير بكل حقول الهيئة، حتى ٥٠٬٠٠٠ في المرة، بصيغة تقرؤها أدوات المحاسب.'],
    ['Can an administrator delete the audit trail?', 'هل يستطيع مسؤول حذف سجل التدقيق؟',
     'The audit row is written by the same transaction as the change it describes; it is not an application-level log that a user maintains.',
     'يُكتب سطر التدقيق بالمعاملة نفسها مع التغيير الذي يصفه؛ وليس سجلاً على مستوى التطبيق يديره مستخدم.'],
    ['Do you hold a certification?', 'هل تحملون شهادة؟',
     'This page describes controls, not certifications. Anything you need in writing, ask for it in writing before you sign.',
     'تصف هذه الصفحة ضوابط لا شهادات. وأي شيء تحتاجه مكتوباً، اطلبه مكتوباً قبل التوقيع.'],
  ],
}) + `
<section class="wrap" aria-labelledby="iso-h">
  ${head2('iso-h', 'Three layers', 'ثلاث طبقات', 'Isolation, permission, and the record of what happened.', 'العزل، والصلاحية، وسجل ما حدث.', 'Each layer holds on its own. A failure in one is not a way through the next.', 'كل طبقة تصمد وحدها. والخلل في واحدة ليس منفذاً إلى التالية.')}
  <div class="iso">
    ${core('<div class="bar" aria-hidden="true"></div><span class="t">01</span><b>' + t('Isolation', 'العزل') + '</b><p>' + t('A workshop’s rows are separated at the database level, not filtered in the application. Another workshop’s session cannot reach them.', 'صفوف الورشة مفصولة على مستوى قاعدة البيانات، لا مرشَّحة في التطبيق. ولا تستطيع جلسة ورشة أخرى الوصول إليها.') + '</p>')}
    ${core('<div class="bar" aria-hidden="true"></div><span class="t">02</span><b>' + t('Permission', 'الصلاحية') + '</b><p>' + t('Fourteen roles over twenty-eight modules, by module and by action, with approval ceilings fixed for each role rather than set per person.', 'أربعة عشر دوراً على ثمانٍ وعشرين وحدة، بحسب الوحدة وبحسب الإجراء، وسقوف اعتماد ثابتة لكل دور لا تُضبط لكل شخص.') + '</p>')}
    ${core('<div class="bar o" aria-hidden="true"></div><span class="t">03</span><b>' + t('The record', 'السجل') + '</b><p>' + t('One audit row per change, with actor, before, after and request id, written in the transaction that made the change.', 'سطر تدقيق واحد لكل تغيير، بالفاعل والقيمة قبل وبعد ورقم الطلب، يُكتب في المعاملة التي أحدثت التغيير.') + '</p>')}
  </div>
</section>
<section class="wrap two-col" aria-label="Sign-in and retention">
  <div>${head2('si-h', 'Getting in', 'الدخول', 'Password policy, one-time codes, session control.', 'سياسة كلمات المرور، ورموز التحقق، والتحكم في الجلسات.', '', '')}${mockSignin}</div>
  <div>${head2('rt-h', 'Keeping the record', 'حفظ السجل', 'Backups, retention, and getting the data back out.', 'النسخ الاحتياطي، والحفظ، وإخراج البيانات.', '', '')}${mockRetention}</div>
</section>
${ctaEnd('Bring the security questions to the demo.', 'أحضر أسئلة الأمان إلى العرض التوضيحي.', 'Twenty minutes, in Arabic or English, and anything you need in writing you will get in writing.', 'عشرون دقيقة، بالعربية أو الإنجليزية، وما تحتاجه مكتوباً ستحصل عليه مكتوباً.')}`;
