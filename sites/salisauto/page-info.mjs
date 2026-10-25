// Pricing, about, contact and the 404. Same chrome and the same tab pattern as the product pages.
import { t, core, bez, tabs, facts, ships, roles, faq, head2 } from './components.mjs';
import { fieldHero, ctaEnd, ARR } from './blocks.mjs';
import { DEMO, SIGNIN, MAIL, FAMILY } from './config.mjs';
import { mockOwner, mockRetention, mockHalala } from './mocks.mjs';

/* ================================================================ pricing */
const MODS = [
  ['Workshop: job cards, bays', 'الورشة: بطاقات العمل، الخلجان', 'yes', 'yes', 'yes'],
  ['Registry: vehicles, customers', 'السجل: المركبات، العملاء', 'yes', 'yes', 'yes'],
  ['Finance: invoicing, payments', 'المالية: الفوترة، المدفوعات', 'yes', 'yes', 'yes'],
  ['ZATCA Phase 2 e-invoicing', 'الفوترة الإلكترونية للمرحلة الثانية', 'basic', 'full', 'full'],
  ['Accounting', 'المحاسبة', 'basic', 'full', 'full'],
  ['Parts and inventory', 'القطع والمخزون', 'basic', 'full', 'full'],
  ['Reports and analytics', 'التقارير والتحليلات', 'basic', 'full', 'full'],
  ['Administration and RBAC', 'الإدارة والصلاحيات', 'basic', 'full', 'full'],
  ['CRM and marketing', 'إدارة العملاء والتسويق', 'no', 'yes', 'yes'],
  ['AI platform', 'منصة الذكاء الاصطناعي', 'no', 'yes', 'yes'],
  ['Call centre', 'مركز الاتصال', 'no', 'yes', 'yes'],
  ['Team and HR', 'الفريق والموارد البشرية', 'no', 'yes', 'yes'],
  ['Customer app', 'تطبيق العملاء', 'no', 'yes', 'yes'],
  ['Arabic and English', 'العربية والإنجليزية', 'yes', 'yes', 'yes'],
  ['API access', 'الوصول البرمجي', 'no', 'read', 'full'],
];
const cell = (v) => ({
  yes: `<span class="yes">${t('Included', 'مشمول')}</span>`,
  full: `<span class="yes">${t('Full', 'كامل')}</span>`,
  basic: `<span class="basic">${t('Basic', 'أساسي')}</span>`,
  read: `<span class="basic">${t('Read-only', 'قراءة فقط')}</span>`,
  no: `<span class="no" aria-label="Not included">—</span>`,
})[v];

const tiers = `
<section class="wrap" aria-label="Tiers" id="tiers">
  <div class="tiers">
    <div class="tier"><span class="cap">${t('Starter', 'البداية')}</span><h3>${t('One branch', 'فرع واحد')}</h3><div class="price" dir="ltr">SAR 999 <small>/ ${t('month', 'شهر')}</small></div><div class="annual" dir="ltr">SAR 10,190 / ${t('year', 'سنة')}</div>
      <ul><li>${t('1 branch, up to 10 users', 'فرع واحد، حتى ١٠ مستخدمين')}</li><li>${t('10 GB for documents and photos', '١٠ غيغابايت للمستندات والصور')}</li><li>${t('Simplified tax invoices', 'فواتير ضريبية مبسطة')}</li><li>${t('Basic accounting, parts and reports', 'محاسبة وقطع وتقارير أساسية')}</li><li>${t('Email support, 24-hour response', 'دعم بالبريد، رد خلال ٢٤ ساعة')}</li><li>${t('99.5% uptime target, daily backup, 14-day retention', 'هدف توافر ٩٩٫٥٪، نسخ يومي، حفظ ١٤ يوماً')}</li></ul>
      <a class="btn ghost" href="${DEMO}">${t('Book a demo', 'احجز عرضاً')}</a></div>
    <div class="tier pop"><span class="cap">${t('Professional', 'الاحترافية')}</span><h3>${t('Up to three branches', 'حتى ثلاثة فروع')}</h3><div class="price" dir="ltr">SAR 2,499 <small>/ ${t('month', 'شهر')}</small></div><div class="annual" dir="ltr">SAR 25,490 / ${t('year', 'سنة')}</div>
      <ul><li>${t('Up to 3 branches, up to 50 users', 'حتى ٣ فروع، حتى ٥٠ مستخدماً')}</li><li>${t('All thirteen domains, full access', 'المجالات الثلاثة عشر كلها، وصول كامل')}</li><li>${t('Standard and simplified tax invoices', 'فواتير ضريبية قياسية ومبسطة')}</li><li>${t('AI platform and the customer app', 'منصة الذكاء الاصطناعي وتطبيق العملاء')}</li><li>${t('Email and phone support, 4-hour response', 'دعم بالبريد والهاتف، رد خلال ٤ ساعات')}</li><li>${t('99.9% uptime target, daily backup, 30-day retention', 'هدف توافر ٩٩٫٩٪، نسخ يومي، حفظ ٣٠ يوماً')}</li></ul>
      <a class="btn" href="${DEMO}">${t('Book a demo', 'احجز عرضاً')}${ARR}</a></div>
    <div class="tier"><span class="cap">${t('Enterprise', 'المؤسسات')}</span><h3>${t('Four branches and up', 'أربعة فروع فأكثر')}</h3><div class="price">${t('Custom', 'حسب الاتفاق')}</div><div class="annual">${t('Priced per branch. Ask for a quote.', 'تُسعَّر لكل فرع. اطلب عرضاً.')}</div>
      <ul><li>${t('Unlimited branches and users', 'فروع ومستخدمون بلا حد')}</li><li>${t('Full API, custom integrations', 'وصول برمجي كامل، تكاملات مخصصة')}</li><li>${t('Dedicated infrastructure option', 'خيار بنية تحتية مخصصة')}</li><li>${t('Dedicated account manager, 1-hour response', 'مدير حساب مخصص، رد خلال ساعة')}</li><li>${t('99.95% uptime target with SLA credits, real-time replication', 'هدف توافر ٩٩٫٩٥٪ مع تعويضات، نسخ لحظي')}</li><li>${t('Scheduled deployment windows', 'نوافذ نشر مجدولة')}</li></ul>
      <a class="btn ghost" href="mailto:${MAIL}?subject=Enterprise%20pricing">${t('Ask for a quote', 'اطلب عرض سعر')}</a></div>
  </div>
</section>`;

export const pricing = fieldHero({
  crumb: ['Pricing', 'الأسعار'], eyebrow: ['Pricing', 'الأسعار'],
  h1: ['Three tiers. Prices in SAR, <span class="o">stated in full.</span>', 'ثلاث خطط. الأسعار بالريال، <span class="o">مذكورة كاملة.</span>'],
  lede: ['Monthly or annual, with the annual price 15% lower. Every tier includes Arabic and English, the workshop lifecycle, and ZATCA e-invoicing. Prices exclude VAT.',
         'شهرياً أو سنوياً، والسعر السنوي أقل بنسبة ١٥٪. كل خطة تشمل العربية والإنجليزية ودورة الورشة والفوترة الإلكترونية. الأسعار لا تشمل ضريبة القيمة المضافة.'],
  cta2: `<a class="btn ghost-dark" href="#tiers">${t('See the three tiers', 'اطّلع على الخطط الثلاث')}</a>`,
  status: ['<b>No free tier, and no hidden line.</b> What a tier includes is listed module by module below, including where it is basic rather than full.', '<b>لا خطة مجانية، ولا سطر مخفي.</b> ما تشمله الخطة مذكور وحدةً وحدة أدناه، بما في ذلك ما هو أساسي لا كامل.'],
}) + tiers + `
<section class="wrap" aria-label="Pricing detail">
  ${tabs([
    { label: ['Modules by tier', 'الوحدات بحسب الخطة'], panel: `<div class="tp wide"><div>
      <h3>${t('What each tier includes, line by line.', 'ما تشمله كل خطة، سطراً بسطر.')}</h3>
      <p class="lead">${t('Fifteen lines, three columns, and no asterisks.', 'خمسة عشر سطراً، وثلاثة أعمدة، وبلا نجوم.')}</p>
      <div class="tablewrap" style="margin-top:24px"><table class="modtable"><thead><tr><th>${t('Module', 'الوحدة')}</th><th>${t('Starter', 'البداية')}</th><th>${t('Professional', 'الاحترافية')}</th><th>${t('Enterprise', 'المؤسسات')}</th></tr></thead><tbody>${MODS.map(([en, ar, a, b, c]) => `<tr><td>${t(en, ar)}</td><td>${cell(a)}</td><td>${cell(b)}</td><td>${cell(c)}</td></tr>`).join('')}</tbody></table></div>
    </div></div>` },
    { label: ['What “basic” means', 'ما معنى «أساسي»'], panel: `<div class="tp one"><div>
      <h3>${t('Basic is a smaller version of the module, not a trial of it.', 'الأساسي نسخة أصغر من الوحدة، لا تجربة لها.')}</h3>
      <p>${t('On Starter: accounting posts invoice journals only; parts is manual stock; reports are five pre-built ones; e-invoicing covers simplified tax invoices; administration is basic user management.', 'في خطة البداية: المحاسبة ترحّل قيود الفواتير فقط؛ والقطع مخزون يدوي؛ والتقارير خمسة تقارير جاهزة؛ والفوترة الإلكترونية تشمل الفواتير المبسطة؛ والإدارة إدارة مستخدمين أساسية.')}</p>
      ${facts([
        ['Full accounting adds the chart of accounts and bank reconciliation.', 'المحاسبة الكاملة تضيف دليل الحسابات والتسوية البنكية.'],
        ['Full parts adds automated reorder and supplier catalogues.', 'القطع الكاملة تضيف إعادة الطلب التلقائية وكتالوجات الموردين.'],
        ['Full reports adds the report builder and branch comparison.', 'التقارير الكاملة تضيف منشئ التقارير ومقارنة الفروع.'],
        ['Full e-invoicing adds standard tax invoices alongside simplified ones.', 'الفوترة الكاملة تضيف الفواتير الضريبية القياسية إلى جانب المبسطة.'],
        ['Full administration adds role-based access across all thirty-eight modules with audit logging.', 'الإدارة الكاملة تضيف الوصول بحسب الدور عبر الوحدات الثماني والثلاثين مع تسجيل التدقيق.'],
      ])}
    </div></div>` },
    { label: ['Billing and limits', 'الفوترة والحدود'], panel: `<div class="tp"><div>
      <h3>${t('Monthly or annual, in riyals, per workshop.', 'شهرياً أو سنوياً، بالريال، لكل ورشة.')}</h3>
      <p>${t('The annual price is 15% below twelve monthly payments. Prices exclude VAT. Branch and user limits are the ones printed on the card, and going past them is a tier change rather than an overage charge.', 'السعر السنوي أقل بنسبة ١٥٪ من اثني عشر دفعة شهرية. والأسعار لا تشمل ضريبة القيمة المضافة. وحدود الفروع والمستخدمين هي المطبوعة على البطاقة، وتجاوزها تغيير خطة لا رسم تجاوز.')}</p>
      ${ships([
        ['live', 'Every tier', 'كل الخطط', 'Arabic and English, the six-stage lifecycle, ZATCA e-invoicing, and the audit trail.', 'العربية والإنجليزية، ودورة الورشة بمراحلها الست، والفوترة الإلكترونية، وسجل التدقيق.'],
        ['in', 'Professional', 'الاحترافية', 'All thirteen domains, the AI platform, the customer app, and read-only API access.', 'المجالات الثلاثة عشر كلها، ومنصة الذكاء الاصطناعي، وتطبيق العملاء، ووصول برمجي للقراءة.'],
        ['in', 'Enterprise', 'المؤسسات', 'Unlimited branches and users, full API, a dedicated infrastructure option and scheduled deployment windows.', 'فروع ومستخدمون بلا حد، ووصول برمجي كامل، وخيار بنية تحتية مخصصة، ونوافذ نشر مجدولة.'],
        ['cfg', 'Not included', 'غير مشمول', 'The SMS provider, the AI API and the Fatoora reporting connection are configured at deployment and billed by their own providers.', 'مزوّد الرسائل النصية والواجهة البرمجية للذكاء الاصطناعي ووصلة الإبلاغ لمنصة فاتورة تُهيَّأ عند النشر ويفوترها مزوّدوها.'],
      ])}
    </div>${bez(mockRetention)}</div>` },
    { label: ['Questions', 'أسئلة'], panel: `<div class="tp one"><div>${faq([
      ['Is there a free plan?', 'هل توجد خطة مجانية؟',
       'No. Starter is the entry tier at SAR 999 a month, and pricing beyond the published tiers is agreed with sales.',
       'لا. خطة البداية هي المدخل بسعر ٩٩٩ ريالاً شهرياً، وما بعد الخطط المنشورة يُتفق عليه مع المبيعات.'],
      ['What happens when I outgrow a tier?', 'ماذا يحدث حين أتجاوز خطة؟',
       'You move to the next tier. Limits are branch and user counts, not metered usage, so nothing is charged as an overage.',
       'تنتقل إلى الخطة التالية. الحدود عدد فروع ومستخدمين لا استخداماً محسوباً، فلا شيء يُحتسب كتجاوز.'],
      ['Do prices include VAT?', 'هل تشمل الأسعار ضريبة القيمة المضافة؟',
       'No. Prices are stated excluding VAT, and 15% VAT is added on the invoice.',
       'لا. الأسعار مذكورة دون ضريبة القيمة المضافة، وتُضاف ١٥٪ على الفاتورة.'],
      ['Which tier should I take?', 'أي خطة أختار؟',
       'Bring your branch count and user list to the demo. It ends with a recommendation and a written quote.',
       'أحضر عدد فروعك وقائمة مستخدميك إلى العرض التوضيحي. وينتهي بتوصية وعرض سعر مكتوب.'],
    ])}</div></div>` },
  ], 'Pricing detail')}
</section>
${ctaEnd('Not sure which tier? Bring your branch count and user list.', 'لست متأكداً من الخطة؟ أحضر عدد فروعك وقائمة مستخدميك.', 'A 20-minute demo ends with a recommendation and a written quote.', 'ينتهي العرض التوضيحي لعشرين دقيقة بتوصية وعرض سعر مكتوب.')}`;

/* ================================================================ about */
export const about = fieldHero({
  crumb: ['About', 'عن المنتج'], eyebrow: ['About SALIS AUTO', 'عن SALIS AUTO'],
  h1: ['Built in Riyadh <span class="o">for Saudi workshops.</span>', 'مبني في الرياض <span class="o">للورش السعودية.</span>'],
  lede: ['SALIS AUTO is SALIS Garage, the first product of the SALISCO family, built, tested and pre-launch. Four assumptions from day one: Arabic, ZATCA, the riyal, and an audit trail that answers who changed what.',
         'SALIS AUTO هو SALIS Garage، أول منتجات عائلة ساليسكو، مبني ومُختبَر وقبل الإطلاق. أربعة افتراضات من اليوم الأول: العربية، والهيئة، والريال، وسجل تدقيق يجيب عن سؤال من غيّر ماذا.'],
  cta2: `<a class="btn ghost-dark" href="${FAMILY}" dir="ltr">salisco.com</a>`,
  mock: mockOwner,
  status: ['<b>One of four SALISCO lines.</b> Only SALIS AUTO is shown as built. Spare Parts and Fleet run inside it; Insurance is planned and is described as planned.', '<b>واحد من أربعة خطوط ساليسكو.</b> وحده SALIS AUTO يُعرض كمبني. قطع الغيار والأساطيل تعمل داخله؛ والتأمين مخطط ويوصف بأنه مخطط.'],
}) + `
<section class="wrap" aria-label="About SALIS AUTO">
  ${tabs([
    { label: ['The four assumptions', 'الافتراضات الأربعة'], panel: `<div class="tp"><div>
      <h3>${t('Not localisation features bolted on late.', 'ليست ميزات تعريب أُضيفت متأخرة.')}</h3>
      <p>${t('Every one of these is a decision in the data model. That is why they hold everywhere in the product rather than on the screens where somebody remembered them.', 'كل واحد منها قرار في نموذج البيانات. ولهذا تصمد في كل مكان من المنتج لا في الشاشات التي تذكّرها فيها أحدهم.')}</p>
      ${facts([
        ['Arabic first: copy is written for Arabic and rendered right to left, with English beside it. Length differences are a layout problem to solve, never a reason to abbreviate the Arabic.', 'العربية أولاً: يُكتب النص بالعربية ويُعرض من اليمين إلى اليسار، والإنجليزية بجانبه. وفروق الطول مشكلة تخطيط تُحل، لا سبباً لاختصار العربية.'],
        ['ZATCA in the core: Phase 2 e-invoicing with its QR and hash chain is generated by the same transaction that posts the sale.', 'الهيئة في النواة: الفوترة الإلكترونية للمرحلة الثانية برمزها وسلسلة تجزئتها تولدها المعاملة نفسها التي ترحّل البيع.'],
        ['SAR to the halala: money is stored as integer halalas, and rounding happens once, at the edge.', 'الريال حتى الهللة: تُخزَّن المبالغ هللات صحيحة، والتقريب يحدث مرة واحدة عند الحافة.'],
        ['One audit row per change: actor, before, after and request id, written in the same transaction as the change.', 'سطر تدقيق لكل تغيير: الفاعل والقيمة قبل وبعد ورقم الطلب، يُكتب في المعاملة نفسها مع التغيير.'],
      ])}
    </div>${bez(mockHalala)}</div>` },
    { label: ['The family', 'العائلة'], panel: `<div class="tp one"><div>
      <h3>${t('One of four SALISCO lines, on one backbone.', 'واحد من أربعة خطوط ساليسكو، على أساس واحد.')}</h3>
      <p class="lead">${t('The status on each line is what is built and tested before launch.', 'الحالة على كل سطر هي ما هو مبني ومُختبَر قبل الإطلاق.')}</p>
      ${ships([
        ['live', 'Built', 'مبني', 'SALIS Garage, this product, sold as SALIS AUTO. Built and tested; pre-launch.', 'SALIS Garage، هذا المنتج، ويُباع باسم SALIS AUTO. مبني ومُختبَر؛ قبل الإطلاق.'],
        ['in', 'Inside it today', 'داخله اليوم', 'SALIS Spare Parts: the supplier network, reorder and the supplier portal.', 'SALIS Spare Parts: شبكة الموردين وإعادة الطلب وبوابة المورّد.'],
        ['in', 'Inside it today', 'داخله اليوم', 'SALIS Fleet: contract accounts, utilisation and cost per vehicle across branches.', 'SALIS Fleet: حسابات العقود ونسبة الاستخدام والتكلفة لكل مركبة عبر الفروع.'],
        ['plan', 'Planned', 'مخطط', 'SALIS Insurance: claims and approvals on the estimate and invoice records that already exist. Not available yet, and not described as if it were.', 'SALIS Insurance: المطالبات والموافقات على سجلات عروض الأسعار والفواتير الموجودة أصلاً. غير متاح بعد، ولا يوصف كأنه متاح.'],
      ])}
      <p style="margin-top:22px"><a class="more" href="${FAMILY}" dir="ltr">salisco.com <span aria-hidden="true">&rarr;</span></a></p>
    </div></div>` },
    { label: ['How we state status', 'كيف نذكر الحالة'], panel: `<div class="tp one"><div>
      <h3>${t('Four words, and each one means something.', 'أربع كلمات، ولكل منها معنى.')}</h3>
      <p>${t('A product page is easy to write if nothing on it has to be true next month. These four labels appear throughout this site, and they are not interchangeable.', 'من السهل كتابة صفحة منتج إن لم يكن على شيء فيها أن يكون صحيحاً الشهر القادم. وتظهر هذه التسميات الأربع في هذا الموقع كله، وهي ليست مترادفة.')}</p>
      ${ships([
        ['live', 'Built', 'مبني', 'Built and tested in the product. Before launch, workshops see it in the demo and the pilot.', 'مبني ومُختبَر في المنتج. وقبل الإطلاق تراه الورش في العرض التجريبي والتجربة الأولى.'],
        ['in', 'Inside SALIS AUTO', 'داخل SALIS AUTO', 'It is built, but as part of this product rather than as one you buy separately.', 'مبني، لكن كجزء من هذا المنتج لا كمنتج يُشترى منفصلاً.'],
        ['cfg', 'Needs configuration', 'يحتاج إعداداً', 'It is built, and it needs a provider or a connection set up at deployment. The product says so on the screen until it is connected.', 'مبني، ويحتاج مزوّداً أو وصلة تُهيَّأ عند النشر. ويقول المنتج ذلك على الشاشة حتى تُربط.'],
        ['plan', 'Planned', 'مخطط', 'It is not built. It carries no date, because a date we cannot keep is worse than none.', 'غير مبني. ولا يحمل تاريخاً، لأن التاريخ الذي لا نستطيع الوفاء به أسوأ من غيابه.'],
      ])}
    </div></div>` },
    { label: ['Questions', 'أسئلة'], panel: `<div class="tp one"><div>${faq([
      ['Who is behind SALIS AUTO?', 'من خلف SALIS AUTO؟',
       'A product team in Riyadh building for Saudi workshops, under the SALISCO family of products.',
       'فريق منتج في الرياض يبني للورش السعودية، ضمن عائلة منتجات ساليسكو.'],
      ['Why does the Arabic wordmark look like a draft?', 'لماذا يبدو الشعار العربي مسودة؟',
       'Because it is one. The Latin wordmark is custom lettering; the Arabic form is typeset and fitted to the same box, and it will not be used on this site until a type designer has redrawn it.',
       'لأنه كذلك. الشعار اللاتيني حروف مرسومة خصيصاً؛ والصيغة العربية مصفوفة ومضبوطة على الإطار نفسه، ولن تُستخدم في هذا الموقع حتى يعيد مصمم خطوط رسمها.'],
      ['Are the customer quotes real?', 'هل شهادات العملاء حقيقية؟',
       'They are quoted by role and region, and they stay that way until written consent to name the workshop is on file.',
       'مقتبسة بالدور والمنطقة، وتبقى كذلك حتى يُحفظ إذن مكتوب بذكر اسم الورشة.'],
    ])}</div></div>` },
  ], 'About SALIS AUTO')}
</section>
<section class="wrap" aria-labelledby="mark-h">
  ${head2('mark-h', 'The mark', 'العلامة', 'The Arabic wordmark is a draft.', 'الشعار العربي مسودة.', 'The Latin wordmark is custom lettering. The Arabic form below is typeset in Noto Sans Arabic and fitted to the same box. It is shown as a draft and is not used on this site until a type designer has redrawn it.', 'الشعار اللاتيني حروف مرسومة خصيصاً. والصيغة العربية أدناه مصفوفة بخط Noto Sans Arabic ومضبوطة على الإطار نفسه. تُعرض كمسودة ولا تُستخدم في هذا الموقع حتى يعيد مصمم خطوط رسمها.')}
  <div class="arabic-drafts"><div style="background:#FFFFFF"><img src="assets/logo-arabic-full-colour.svg" width="500" height="500" alt="Arabic wordmark draft, full colour on white" loading="lazy"></div><div style="background:#0B1F3B"><img src="assets/logo-arabic-reversed-white.svg" width="500" height="500" alt="Arabic wordmark draft, reversed on navy" loading="lazy"></div></div>
</section>
${ctaEnd('See it on your own workshop’s numbers.', 'شاهده على أرقام ورشتك.', 'A 20-minute demo, in Arabic or English, on a job card from your floor.', 'عرض توضيحي لعشرين دقيقة، بالعربية أو الإنجليزية، على بطاقة عمل من ورشتك.')}`;

/* ================================================================ contact */
export const contact = fieldHero({
  crumb: ['Contact', 'تواصل'], eyebrow: ['Contact', 'تواصل'],
  h1: ['Write, book the demo, <span class="o">or sign in.</span>', 'راسلنا، احجز العرض، <span class="o">أو سجّل الدخول.</span>'],
  lede: ['No form on this page. An email reaches a person, the demo link opens the booking page inside the product, and sign-in takes existing workshops straight to work.',
         'لا نموذج في هذه الصفحة. البريد يصل إلى شخص، ورابط العرض يفتح صفحة الحجز داخل المنتج، وتسجيل الدخول يأخذ الورش الحالية إلى العمل مباشرة.'],
  cta2: `<a class="btn ghost-dark" href="${SIGNIN}">${t('Sign in', 'تسجيل الدخول')}</a>`,
}) + `
<section class="wrap" aria-label="Contact channels">
  <div class="channels">
    <a class="channel bezel" href="mailto:${MAIL}"><div class="core"><span class="k">${t('Email', 'البريد')}</span><b dir="ltr">${MAIL}</b><span>${t('Sales, support for existing workshops, partnerships and press.', 'المبيعات، ودعم الورش الحالية، والشراكات، والإعلام.')}</span></div></a>
    <a class="channel bezel" href="${DEMO}"><div class="core"><span class="k">${t('Demo', 'العرض التوضيحي')}</span><b>${t('Book a 20-minute demo', 'احجز عرضاً لعشرين دقيقة')}</b><span>${t('In Arabic or English, on a job card from your floor.', 'بالعربية أو الإنجليزية، على بطاقة عمل من ورشتك.')}</span></div></a>
    <a class="channel bezel" href="${SIGNIN}"><div class="core"><span class="k">${t('Existing workshops', 'الورش الحالية')}</span><b>${t('Sign in', 'تسجيل الدخول')}</b><span dir="ltr">app.salisauto.app</span></div></a>
  </div>
</section>
<section class="wrap" aria-label="Which door" style="padding-top:0">
  ${tabs([
    { label: ['Buying', 'الشراء'], panel: `<div class="tp one"><div>
      <h3>${t('Bring your branch count and your user list.', 'أحضر عدد فروعك وقائمة مستخدميك.')}</h3>
      <p>${t('A demo runs twenty minutes on a job card that looks like yours, in the language you work in. It ends with a recommended tier and a written quote, not a follow-up sequence.', 'يستغرق العرض عشرين دقيقة على بطاقة عمل تشبه بطاقتك، باللغة التي تعمل بها. وينتهي بتوصية بالخطة وعرض سعر مكتوب، لا بسلسلة متابعات.')}</p>
      <div class="ctas" style="margin-top:24px"><a class="btn" href="${DEMO}">${t('Book a demo', 'احجز عرضاً')}${ARR}</a><a class="btn ghost" href="pricing.html">${t('See pricing first', 'اطّلع على الأسعار أولاً')}</a></div>
    </div></div>` },
    { label: ['Already a workshop', 'ورشة حالية'], panel: `<div class="tp one"><div>
      <h3>${t('Sign in, or write to the same address.', 'سجّل الدخول، أو راسل العنوان نفسه.')}</h3>
      <p>${t('Support response times are part of the tier: 24 hours on Starter, four hours on Professional, one hour with a named account manager on Enterprise. Training material and how-to guides are on the resources pages.', 'أزمنة الرد على الدعم جزء من الخطة: ٢٤ ساعة في البداية، وأربع ساعات في الاحترافية، وساعة واحدة مع مدير حساب معيَّن في المؤسسات. ومواد التدريب وأدلة الخطوات في صفحات المصادر.')}</p>
      <div class="ctas" style="margin-top:24px"><a class="btn" href="${SIGNIN}">${t('Sign in', 'تسجيل الدخول')}${ARR}</a><a class="btn ghost" href="resources/index.html">${t('Training and guides', 'التدريب والأدلة')}</a></div>
    </div></div>` },
    { label: ['Press and partnerships', 'الإعلام والشراكات'], panel: `<div class="tp one"><div>
      <h3>${t('Same address, and a straight answer about status.', 'العنوان نفسه، وجواب صريح عن الحالة.')}</h3>
      <p>${t('Every number we publish carries the baseline it was measured against, and every feature carries its status. If you need something for publication that is not on this site, ask and we will say whether it is true yet.', 'كل رقم ننشره يحمل الأساس الذي قيس مقابله، وكل ميزة تحمل حالتها. وإن احتجت شيئاً للنشر ليس في هذا الموقع، فاسأل ونقول لك هل صار صحيحاً بعد.')}</p>
      <div class="ctas" style="margin-top:24px"><a class="btn" href="mailto:${MAIL}?subject=Press">${t('Email us', 'راسلنا')}${ARR}</a><a class="btn ghost" href="about.html">${t('How we state status', 'كيف نذكر الحالة')}</a></div>
    </div></div>` },
  ], 'Which door')}
</section>
<section class="wrap" aria-labelledby="acc-h" style="padding-top:0">
  ${head2('acc-h', 'Accounts', 'الحسابات', 'SALIS AUTO on four platforms.', 'SALIS AUTO على أربع منصات.', 'Releases, proof points with their baselines, tips from the floor, and open roles. We post in both languages.', 'الإصدارات، والأرقام مع أساس قياسها، ونصائح من أرض الورشة، والوظائف المتاحة. وننشر باللغتين.')}
  <div class="tablewrap">
    <table>
      <thead><tr><th>${t('Platform', 'المنصة')}</th><th>${t('Handle', 'المعرّف')}</th><th>${t('What it carries', 'ما تحمله')}</th></tr></thead>
      <tbody>
        <tr><td><b>LinkedIn</b></td><td class="mono"><a href="https://www.linkedin.com/company/salisauto" dir="ltr">linkedin.com/company/salisauto</a></td><td>${t('Industry insight, product releases, hiring. Proof points with baselines.', 'رؤى القطاع، وإصدارات المنتج، والتوظيف. والأرقام مع أساس قياسها.')}</td></tr>
        <tr><td><b>X</b></td><td class="mono"><a href="https://x.com/SalisAuto" dir="ltr">@SalisAuto</a></td><td>${t('News, short tips, replies within the working day.', 'الأخبار، ونصائح قصيرة، وردود خلال يوم العمل.')}</td></tr>
        <tr><td><b>Instagram</b></td><td class="mono"><a href="https://www.instagram.com/salisauto" dir="ltr">@salisauto</a></td><td>${t('Product screens, the workshop floor, customer stories with consent.', 'شاشات المنتج، وأرض الورشة، وقصص العملاء بإذنهم.')}</td></tr>
        <tr><td><b>YouTube</b></td><td class="mono"><a href="https://www.youtube.com/@salisauto" dir="ltr">youtube.com/@salisauto</a></td><td>${t('Demos, role guides and recorded webinars, in both languages.', 'عروض توضيحية، وأدلة الأدوار، وندوات مسجلة، باللغتين.')}</td></tr>
      </tbody>
    </table>
  </div>
</section>`;

/* ================================================================ 404 */
export const notFound = () => `
<section class="wrap nf" aria-labelledby="nf-h">
  <div class="eyebrow">${t('Not found', 'غير موجود')}</div>
  <div class="code" dir="ltr">404</div>
  <h1 id="nf-h">${t('That page is not here.', 'هذه الصفحة ليست هنا.')}</h1>
  <p>${t('The address may have changed, or the link was typed by hand. The product pages, pricing and contact are one step away.', 'ربما تغيّر العنوان، أو كُتب الرابط يدوياً. صفحات المنتج والأسعار والتواصل على بُعد خطوة.')}</p>
  <div class="ctas"><a class="btn" href="/">${t('Go to the home page', 'انتقل إلى الصفحة الرئيسية')}${ARR}</a><a class="btn ghost" href="/contact.html">${t('Contact SALIS AUTO', 'تواصل مع SALIS AUTO')}</a></div>
</section>`;

/* ================================================================ founding workshops (interest list) */
/* No backend on this site, so joining is an email with the questions and the consent line
   already written. Nothing here is an offer: no price, no date, no seat count, no discount. */
const JOIN_SUBJECT = 'Founding workshops — interest list | الورش المؤسِّسة — قائمة الاهتمام';
const JOIN_BODY = [
  'اسم الورشة / Workshop name:',
  'المدينة / City:',
  'عدد الفروع / Branches:',
  'عدد الخلجان / Bays:',
  'اسمك ودورك / Your name and role:',
  'رقم الجوال (اختياري) / Mobile (optional):',
  'النظام الحالي (ورق، إكسل، برنامج…) / Current system (paper, Excel, software…):',
  '',
  'أوافق أن تتواصل معي سلس أوتو بخصوص تجربة الورش المؤسِّسة فقط. سياسة الخصوصية: https://app.salisauto.app/privacy-policy',
  'I agree that SALIS AUTO may contact me about the founding-workshops pilot only. Privacy policy: https://app.salisauto.app/privacy-policy',
].join('\n');
const JOIN = `mailto:${MAIL}?subject=${encodeURIComponent(JOIN_SUBJECT)}&body=${encodeURIComponent(JOIN_BODY)}`;

export const founding = fieldHero({
  crumb: ['Founding workshops', 'الورش المؤسِّسة'], eyebrow: ['Founding workshops · pre-launch', 'الورش المؤسِّسة · قبل الإطلاق'],
  h1: ['An interest list, <span class="o">not a commitment.</span>', 'قائمة اهتمام، <span class="o">لا التزام.</span>'],
  lede: ['SALIS AUTO is built and tested, and not yet in production with customers. Founding workshops are the first to run it on real work once it is. Join the list and we will write to you when pilots open. No price, no date and no obligation.',
         'سلس أوتو مبني ومُختبَر، ولم يُشغَّل بعد لدى العملاء. الورش المؤسِّسة هي أول من يشغّله على شغلها الحقيقي حين يُطلق. انضم للقائمة ونراسلك حين تبدأ التجارب. بلا سعر، ولا موعد، ولا أي التزام.'],
  cta2: `<a class="btn ghost-dark" href="${JOIN}">${t('Join the interest list', 'انضم لقائمة الاهتمام')}</a>`,
  status: ['<b>Draft.</b> Pilot terms will be written and reviewed before any pilot starts. Nothing on this page is an offer.', '<b>مسودة.</b> شروط التجربة تُكتب وتُراجع قبل أن تبدأ أي تجربة. لا شيء في هذه الصفحة عرض.'],
}) + `
<section class="wrap" aria-label="Founding workshops">
  ${tabs([
    { label: ['How joining works', 'كيف تنضم'], panel: `<div class="tp one"><div>
      <h3>${t('One email, written for you.', 'رسالة وحدة، مكتوبة لك.')}</h3>
      <p>${t('The button opens an email to ' + MAIL + ' with seven short questions and a consent line. Answer what you can and send it. A person reads it and replies from the same address.', 'الزر يفتح رسالة إلى ' + MAIL + ' فيها سبعة أسئلة قصيرة وسطر موافقة. جاوب على اللي تقدر عليه وأرسلها. يقرأها شخص ويرد من نفس العنوان.')}</p>
      ${facts([
        ['Workshop name, city, branches and bays, so we know the size of the work.', 'اسم الورشة والمدينة وعدد الفروع والخلجان، عشان نعرف حجم الشغل.'],
        ['Your name, role and, if you want, a mobile number.', 'اسمك ودورك، ورقم جوالك إذا حبيت.'],
        ['What you use today: paper, Excel or another system.', 'وش تستخدم اليوم: ورق، إكسل، أو نظام ثاني.'],
        ['A consent line: we contact you about the pilot only. Reply “remove” and we delete your details.', 'سطر موافقة: نتواصل معك بخصوص التجربة فقط. ردّ بكلمة «احذف» ونمسح بياناتك.'],
      ])}
      <div class="ctas" style="margin-top:24px"><a class="btn" href="${JOIN}">${t('Join the interest list', 'انضم لقائمة الاهتمام')}${ARR}</a><a class="btn ghost" href="https://app.salisauto.app/privacy-policy">${t('Privacy policy', 'سياسة الخصوصية')}</a></div>
      <p class="note">${t('If the button does not open your email app, write to ' + MAIL + ' with the subject “Founding workshops”.', 'إذا ما فتح الزر تطبيق البريد، راسلنا على ' + MAIL + ' بعنوان «الورش المؤسِّسة».')}</p>
    </div></div>` },
    { label: ['What a pilot is', 'وش هي التجربة'], panel: `<div class="tp one"><div>
      <h3>${t('Your real work, on the product, with us close by.', 'شغلك الحقيقي على المنتج، وإحنا قريبين منك.')}</h3>
      <p>${t('A pilot starts only after SALIS AUTO is in production. A founding workshop runs its own job cards on it and tells us what slows the floor down. The scope, length and terms of each pilot are agreed in writing before it starts.', 'التجربة ما تبدأ إلا بعد ما يكون سلس أوتو في الإنتاج. الورشة المؤسِّسة تشغّل بطاقات عملها عليه وتقول لنا وش اللي يبطّئ الشغل. نطاق كل تجربة ومدتها وشروطها تُتفق كتابةً قبل ما تبدأ.')}</p>
      ${facts([
        ['Built and tested today: job cards through every stage, customer approval of estimates, inspections, VAT invoices, parts and inventory, and the customer and technician portals.', 'المبني والمُختبَر اليوم: بطاقات العمل بكل مراحلها، واعتماد العميل لعرض السعر، والفحص، والفواتير الضريبية، والقطع والمخزون، وبوابتا العميل والفني.'],
        ['Not yet connected: SMS, WhatsApp, payment gateways and email delivery. ZATCA Phase 2 goes live per workshop after Fatoora onboarding.', 'ما انربط بعد: الرسائل النصية، وواتساب، وبوابات الدفع، وإرسال البريد. والمرحلة الثانية من الفوترة تُفعَّل لكل ورشة بعد التسجيل في منصة فاتورة.'],
        ['What it shows on screen now is demo data. Try the demo before you join.', 'اللي يظهر على الشاشة الآن بيانات تجريبية. جرّب العرض التجريبي قبل ما تنضم.'],
      ])}
      <div class="ctas" style="margin-top:24px"><a class="btn ghost" href="roadmap.html">${t('Where it stands', 'أين يقف')}</a><a class="btn ghost" href="https://app.salisauto.app/login">${t('Try the demo', 'جرّب العرض التجريبي')}</a></div>
    </div></div>` },
    { label: ['What we will not do', 'وش ما راح نسوي'], panel: `<div class="tp one"><div>
      <h3>${t('No pressure, no sharing, no surprises.', 'بلا ضغط، بلا مشاركة، بلا مفاجآت.')}</h3>
      ${facts([
        ['No price, discount, deadline or seat count on this list. If that changes, it will be in writing first.', 'لا سعر ولا خصم ولا موعد نهائي ولا عدد مقاعد في هذه القائمة. وإذا تغيّر شيء، يكون مكتوباً أولاً.'],
        ['Your details stay with SALIS AUTO and are used to contact you about the pilot only.', 'بياناتك تبقى عند سلس أوتو، وتُستخدم للتواصل معك بخصوص التجربة فقط.'],
        ['Joining the list does not commit you to anything, and you can leave it with one reply.', 'الانضمام للقائمة ما يلزمك بشي، وتقدر تطلع منها برد واحد.'],
      ])}
    </div></div>` },
  ], 'Founding workshops')}
</section>
${ctaEnd('Want to see it first?', 'تبي تشوفه أول؟', 'The demo runs on demo data in Arabic or English. Join the interest list when you are ready.', 'العرض التجريبي يشتغل على بيانات تجريبية بالعربي أو الإنجليزي. وانضم لقائمة الاهتمام لما تكون جاهز.')}`;
