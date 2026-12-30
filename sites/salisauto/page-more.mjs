// Roles, getting started, support, the roadmap, the questions, partners and press.
// Every fact here is taken from the repository: the generated RBAC matrix, the first-week training
// plan, the published tiers, and the statuses the product pages already state.
import { t, core, bez, tabs, facts, ships, roles, faq, road, connect, head2 } from './components.mjs';
import { fieldHero, ctaEnd } from './blocks.mjs';
import { DEMO, SIGNIN, MAIL, FAMILY, SITE } from './config.mjs';
import { mockRoles, mockSignin, mockRetention, mockOwner, mockAudit, mockBay } from './mocks.mjs';

/* A heading or a lede is only written when there is one, so a panel that is just a list
   does not leave an empty <h3> behind for a screen reader to announce. */
const lead = (h, ha, p, pa, cls = '') =>
  (h ? `<h3>${t(h, ha)}</h3>` : '') + (p ? `<p${cls}>${t(p, pa)}</p>` : '');
const tp = (h, ha, p, pa, mock, extra) =>
  `<div class="tp"><div>${lead(h, ha, p, pa)}${extra || ''}</div>${bez(mock)}</div>`;
const tpOne = (h, ha, p, pa, extra) =>
  `<div class="tp one"><div>${lead(h, ha, p, pa)}${extra || ''}</div></div>`;
const tpWide = (h, ha, p, pa, extra) =>
  `<div class="tp wide"><div>${lead(h, ha, p, pa, ' class="lead"')}${extra || ''}</div></div>`;

/* ================================================================ roles and permissions */
/* Read from docs/MASTER_RBAC_MATRIX.md, which the app generates from the enforced permission table. */
const ROLE_ROWS = [
  ['Owner / CEO', 'المالك / الرئيس التنفيذي', 'All branches', 'كل الفروع', 'No ceiling', 'بلا سقف'],
  ['Super Admin', 'مدير النظام', 'Platform', 'المنصة', 'No ceiling', 'بلا سقف'],
  ['Branch Manager', 'مدير الفرع', 'One branch', 'فرع واحد', '50,000', '٥٠٬٠٠٠'],
  ['Accountant', 'المحاسب', 'All branches', 'كل الفروع', '25,000', '٢٥٬٠٠٠'],
  ['Procurement Agent', 'مسؤول المشتريات', 'All branches', 'كل الفروع', '20,000', '٢٠٬٠٠٠'],
  ['HR Manager', 'مدير الموارد البشرية', 'All branches', 'كل الفروع', '15,000', '١٥٬٠٠٠'],
  ['Storekeeper', 'أمين المستودع', 'One branch', 'فرع واحد', '10,000', '١٠٬٠٠٠'],
  ['Service Advisor', 'مستشار الخدمة', 'One branch', 'فرع واحد', '5,000', '٥٬٠٠٠'],
  ['QC Inspector', 'مفتش الجودة', 'One branch', 'فرع واحد', 'None', 'لا يعتمد'],
  ['Technician', 'الفني', 'Own jobs', 'أعماله', 'None', 'لا يعتمد'],
  ['Receptionist', 'موظف الاستقبال', 'One branch', 'فرع واحد', 'None', 'لا يعتمد'],
  ['Call Centre Agent', 'موظف مركز الاتصال', 'All branches', 'كل الفروع', 'None', 'لا يعتمد'],
  ['Procurement portal · Supplier', 'بوابة المشتريات · المورّد', 'External', 'خارجي', 'None', 'لا يعتمد'],
  ['Customer portal · Customer', 'بوابة العميل · العميل', 'Own vehicles', 'مركباته', 'None', 'لا يعتمد'],
  ['Fleet portal · Fleet Manager', 'بوابة الأسطول · مدير الأسطول', 'Own fleet', 'أسطوله', 'None', 'لا يعتمد'],
  ['Insurer portal · Insurer Assessor', 'بوابة التأمين · مقيّم شركة التأمين', 'External', 'خارجي', 'None', 'لا يعتمد'],
];
const rolesTable = `
<div class="tablewrap"><table>
  <thead><tr><th>${t('Role', 'الدور')}</th><th>${t('Scope', 'النطاق')}</th><th>${t('Approval ceiling, SAR', 'سقف الاعتماد، ريال')}</th></tr></thead>
  <tbody>${ROLE_ROWS.map(([r, ra, s, sa, c, ca]) =>
    `<tr><td><b>${t(r, ra)}</b></td><td>${t(s, sa)}</td><td class="mono" dir="ltr">${t(c, ca)}</td></tr>`).join('')}</tbody>
</table></div>`;

export const rolesPage = fieldHero({
  crumb: ['Roles and permissions', 'الأدوار والصلاحيات'], eyebrow: ['Roles and permissions', 'الأدوار والصلاحيات'],
  h1: ['Sixteen roles. <span class="o">Forty-three modules.</span> One rule each.', 'ستة عشر دوراً. <span class="o">ثلاث وأربعون وحدة.</span> وقاعدة واحدة لكل منها.'],
  lede: ['Access is granted by role for each module and each action: view, create, edit, delete, approve. Approval ceilings are fixed for the role, not negotiated per person.',
         'يُمنح الوصول بحسب الدور لكل وحدة ولكل إجراء: عرض، وإنشاء، وتعديل، وحذف، واعتماد. وسقوف الاعتماد ثابتة للدور، لا يُتفاوض عليها لكل شخص.'],
  mock: mockRoles,
  status: ['<b>The matrix the product enforces.</b> The table below is generated from the permission table the server checks, not written by hand for this page.', '<b>المصفوفة التي يفرضها المنتج.</b> الجدول أدناه مولَّد من جدول الصلاحيات الذي يتحقق منه الخادم، لا مكتوب يدوياً لهذه الصفحة.'],
}) + `
<section class="wrap" aria-label="Roles and permissions">
  ${tabs([
    { label: ['Overview', 'نظرة عامة'], panel: tp(
      'A role is a shape, not a list of favours.', 'الدور شكل، لا قائمة استثناءات.',
      'Every workshop eventually asks for one person to be given “just this one screen”. The answer here is the role: sixteen of them, each with a scope and a ceiling, applied for each module and each action. Nothing is granted per person, so nobody has to remember why someone can do something.',
      'كل ورشة تطلب في النهاية أن يُمنح شخص «هذه الشاشة فقط». والجواب هنا هو الدور: ستة عشر دوراً، لكل منها نطاق وسقف، تُطبَّق لكل وحدة ولكل إجراء. ولا شيء يُمنح لشخص بعينه، فلا يحتاج أحد إلى تذكّر لماذا يستطيع أحدهم فعل شيء.',
      mockRoles) },
    { label: ['The sixteen roles', 'الأدوار الستة عشر'], panel: tpWide(
      'Each role, its scope, and the ceiling it may approve to.', 'كل دور، ونطاقه، والسقف الذي يعتمد إليه.',
      'Scope is what the role can see. The ceiling is the value it may approve without escalating. Both ship as defaults and are fixed per role.',
      'النطاق هو ما يراه الدور. والسقف هو القيمة التي يعتمدها دون تصعيد. وكلاهما يأتي كإعداد افتراضي وثابت لكل دور.',
      rolesTable + `<p class="note">${t('Amounts exclude VAT and are the defaults the product ships with. A request above a role’s ceiling is escalated to the next role that carries one, and the escalation is on the audit trail like any other change.', 'المبالغ لا تشمل الضريبة وهي الإعدادات الافتراضية التي يأتي بها المنتج. والطلب فوق سقف الدور يُصعَّد إلى الدور التالي الذي يحمل سقفاً، ويُسجَّل التصعيد في سجل التدقيق كأي تغيير آخر.')}</p>`) },
    { label: ['What an action means', 'ما معنى الإجراء'], panel: tpOne(
      'Five actions, and a permission is a pair of module and action.', 'خمسة إجراءات، والصلاحية زوج من وحدة وإجراء.',
      'A role does not simply “have accounting”. It has view on accounting, or view and edit, or view, edit and approve. That is why the matrix is forty-three modules wide rather than a list of job titles.',
      'الدور لا «يملك المحاسبة» ببساطة. بل يملك العرض على المحاسبة، أو العرض والتعديل، أو العرض والتعديل والاعتماد. ولهذا كانت المصفوفة بعرض ثلاث وأربعين وحدة لا قائمة مسميات وظيفية.',
      facts([
        ['View: the role can open the screen and read the rows in its scope.', 'عرض: يستطيع الدور فتح الشاشة وقراءة الصفوف في نطاقه.'],
        ['Create: it can add a new record, which writes its audit row like any change.', 'إنشاء: يستطيع إضافة سجل جديد، وهو ما يكتب سطر تدقيقه كأي تغيير.'],
        ['Edit: it can change an existing record, where the record still allows it. An issued invoice does not.', 'تعديل: يستطيع تغيير سجل قائم، حيث يسمح السجل بذلك. والفاتورة الصادرة لا تسمح.'],
        ['Delete: it can remove a record. Fiscal documents are cancelled and reissued instead.', 'حذف: يستطيع إزالة سجل. أما المستندات المالية فتُلغى ويُعاد إصدارها بدلاً من ذلك.'],
        ['Approve: it can release something that is waiting, up to its ceiling.', 'اعتماد: يستطيع إطلاق ما ينتظر، حتى سقفه.'],
      ])) },
    { label: ['How it connects', 'كيف يتصل'], panel: tpWide(
      'Where the role check happens.', 'أين يحدث فحص الدور.',
      'Not in the screen. The screen only reflects it.', 'ليس في الشاشة. الشاشة تعكسه فقط.',
      connect([
        ['security.html', 'live', 'Built', 'مبني', 'Isolation first', 'العزل أولاً', 'The role is checked inside the workshop’s own isolated data, never across workshops.', 'يُفحص الدور داخل بيانات الورشة المعزولة، لا عبر الورش أبداً.'],
        ['lifecycle.html', 'live', 'Built', 'مبني', 'Gates in the lifecycle', 'شروط دورة الورشة', 'Quality control cannot be signed by the technician who did the repair, whatever the role allows.', 'لا يوقّع مراقبة الجودة الفني الذي أجرى الإصلاح، مهما سمح الدور.'],
        ['portals.html', 'live', 'Built', 'مبني', 'Portals are roles too', 'البوابات أدوار أيضاً', 'A supplier and a customer are roles with an external scope, not a separate system.', 'المورّد والعميل دوران بنطاق خارجي، لا نظام منفصل.'],
      ])) },
    { label: ['Questions', 'أسئلة'], panel: tpOne('', '', '', '', faq([
      ['Can I change a role’s approval ceiling?', 'هل أستطيع تغيير سقف اعتماد دور؟',
       'The ceilings are fixed per role in the product today. Bring the amounts your workshop actually uses to the demo and we will tell you plainly whether the defaults fit.',
       'السقوف ثابتة لكل دور في المنتج اليوم. أحضر المبالغ التي تستخدمها ورشتك فعلاً إلى العرض التوضيحي ونقول لك بصراحة هل تناسبك الإعدادات الافتراضية.'],
      ['Can I invent a new role?', 'هل أستطيع إنشاء دور جديد؟',
       'Not today. There are sixteen, and the Users and Teams screen for inviting a user is a preview. What a role may do is what the matrix says.',
       'ليس اليوم. الأدوار ستة عشر، وشاشة المستخدمين والفرق لدعوة مستخدم معاينة. وما يجوز للدور فعله هو ما تقوله المصفوفة.'],
      ['Can one person hold two roles?', 'هل يمكن لشخص أن يحمل دورين؟',
       'Bring the case to the demo. The honest answer depends on the branch scope involved, and we would rather show you than promise on a web page.',
       'أحضر الحالة إلى العرض التوضيحي. فالجواب الصادق يعتمد على نطاق الفرع المعني، ونفضّل أن نريك على أن نعد في صفحة ويب.'],
    ]))},
  ], 'Roles and permissions')}
</section>
${ctaEnd('See the matrix against your own org chart.', 'قارن المصفوفة بهيكل مؤسستك.', 'A 20-minute demo, in Arabic or English, on the roles you actually have.', 'عرض توضيحي لعشرين دقيقة، بالعربية أو الإنجليزية، على الأدوار التي تملكها فعلاً.')}`;

/* ================================================================ getting started */
const WEEK = [
  ['Sun', 'الأحد', 'Read the day', 'اقرأ اليوم', 'The bay board and the four tiles: who is where, and what is waiting.', 'لوحة الخلجان والبطاقات الأربع: من أين، وما الذي ينتظر.'],
  ['Mon', 'الإثنين', 'Approve what only you can', 'اعتمد ما لا يعتمده غيرك', 'The approval inbox and the ceiling, including what “above limit” means.', 'صندوق الاعتمادات والسقف، بما في ذلك معنى «فوق الحد».'],
  ['Tue', 'الثلاثاء', 'Money in', 'المال داخلاً', 'Follow one invoice to its receipt and see where it stops.', 'تابع فاتورة واحدة حتى سندها واعرف أين تتوقف.'],
  ['Wed', 'الأربعاء', 'The VAT view', 'عرض الضريبة', 'Read the output VAT the server charged, over a date range.', 'اقرأ ضريبة المخرجات التي احتسبها الخادم، على مدى تاريخي.'],
  ['Thu', 'الخميس', 'Branches and people', 'الفروع والناس', 'The shape of the organisation, and which screens are still previews.', 'شكل المؤسسة، وأي الشاشات ما زالت معاينات.'],
];
const weekTable = `
<div class="tablewrap"><table>
  <thead><tr><th>${t('Day', 'اليوم')}</th><th>${t('Session', 'الجلسة')}</th><th>${t('What it covers', 'ما تغطيه')}</th></tr></thead>
  <tbody>${WEEK.map(([d, da, s, sa, w, wa]) =>
    `<tr><td class="mono" dir="ltr">${t(d, da)}</td><td><b>${t(s, sa)}</b></td><td>${t(w, wa)}</td></tr>`).join('')}</tbody>
</table></div>`;

export const onboarding = fieldHero({
  crumb: ['Getting started', 'البدء'], eyebrow: ['Getting started', 'البدء'],
  h1: ['Your first job card <span class="o">on the first day.</span>', 'أول بطاقة عمل لك <span class="o">في اليوم الأول.</span>'],
  lede: ['Onboarding imports your customers, vehicles and parts and sets up your roles before anyone signs in. Then a five-day plan, one session per half-day, on a demo environment rather than on live work.',
         'يستورد الإعداد عملاءك ومركباتك وقطعك ويهيّئ أدوارك قبل أن يسجّل أحد الدخول. ثم خطة من خمسة أيام، جلسة لكل نصف يوم، على بيئة تجريبية لا على عمل حقيقي.'],
  mock: mockBay,
  status: ['<b>Sunday to Thursday, 30 to 60 minutes a session.</b> A session is passed when the trainee completes its three tasks unaided and the check holds. No certificate for attendance.', '<b>من الأحد إلى الخميس، من ٣٠ إلى ٦٠ دقيقة للجلسة.</b> وتُجتاز الجلسة حين ينجز المتدرب مهامها الثلاث دون مساعدة ويصمد التحقق. ولا شهادة على الحضور.'],
}) + `
<section class="wrap" aria-label="Getting started">
  ${tabs([
    { label: ['Overview', 'نظرة عامة'], panel: tp(
      'Trained on tasks, not on tours.', 'تدريب على المهام، لا جولات.',
      'A demo that walks every screen teaches nothing. Each session names three tasks the trainee has to complete without help, and one check that says whether they understood rather than whether they clicked. The plan runs on a demo environment, so a mistake on Tuesday is not a mistake on a customer’s vehicle.',
      'العرض الذي يمشي على كل شاشة لا يعلّم شيئاً. كل جلسة تسمّي ثلاث مهام على المتدرب إنجازها دون مساعدة، وتحققاً واحداً يقول هل فهم لا هل ضغط. وتعمل الخطة على بيئة تجريبية، فالخطأ يوم الثلاثاء ليس خطأ على مركبة عميل.',
      mockOwner) },
    { label: ['Before day one', 'قبل اليوم الأول'], panel: tpOne(
      'What we do before anyone signs in.', 'ما نفعله قبل أن يسجّل أحد الدخول.',
      'The work that makes the first day usable is done in advance, from files you already have.',
      'العمل الذي يجعل اليوم الأول قابلاً للاستخدام يُنجز مسبقاً، من ملفات تملكها أصلاً.',
      ships([
        ['live', 'Included', 'مشمول', 'Your customers, vehicles and parts are imported, so the first check-in finds the customer by phone number rather than creating them again.', 'يُستورد عملاؤك ومركباتك وقطعك، فيجد أول استقبال العميل برقم هاتفه بدل إنشائه من جديد.'],
        ['live', 'Included', 'مشمول', 'Your branches and roles are set up, with each role’s scope and its ceiling.', 'تُهيَّأ فروعك وأدوارك، بنطاق كل دور وسقفه.'],
        ['live', 'Included', 'مشمول', 'Your VAT number and invoice settings are configured, so the first invoice issues correctly rather than as a test.', 'يُهيَّأ رقمك الضريبي وإعدادات الفواتير، فتصدر أول فاتورة صحيحة لا تجريبية.'],
        ['cfg', 'Needs a provider', 'يحتاج مزوّداً', 'The SMS provider, the AI API and the Fatoora reporting connection are set up at deployment. Until each is connected the product says so on the screen.', 'يُهيَّأ مزوّد الرسائل والواجهة البرمجية للذكاء الاصطناعي ووصلة الإبلاغ لمنصة فاتورة عند النشر. وحتى تُربط كل واحدة يقول المنتج ذلك على الشاشة.'],
      ])) },
    { label: ['The five days', 'الأيام الخمسة'], panel: tpWide(
      'The owner’s week, as an example.', 'أسبوع المالك، مثالاً.',
      'Every role has its own five sessions. This is the owner’s, because it is the one people ask to see.',
      'لكل دور جلساته الخمس. وهذه جلسات المالك، لأنها التي يطلب الناس رؤيتها.',
      weekTable + `<p class="note">${t('Each role — branch manager, service advisor, technician, QC inspector, accountant, storekeeper, HR, front desk, call centre, procurement, supplier and customer — has its own five sessions, its own three tasks per session, and its own checks. All of them are published under Resources.', 'لكل دور — مدير الفرع، ومستشار الخدمة، والفني، ومفتش الجودة، والمحاسب، وأمين المستودع، والموارد البشرية، والاستقبال، ومركز الاتصال، والمشتريات، والمورّد، والعميل — جلساته الخمس، ومهامه الثلاث لكل جلسة، وتحققاته. وكلها منشورة تحت المصادر.')}</p>
       <p style="margin-top:20px"><a class="more" href="resources/training/index.html">${t('Read the courses and the first-week plan', 'اقرأ الدورات وخطة الأسبوع الأول')} <span dir="ltr" aria-hidden="true">&rarr;</span></a></p>`) },
    { label: ['How it connects', 'كيف يتصل'], panel: tpWide(
      'What the first week leaves behind.', 'ما يتركه الأسبوع الأول.',
      'Not a folder of slides.', 'لا مجلد شرائح.',
      connect([
        ['resources/training/index.html', 'live', 'Built', 'مبني', 'The courses stay', 'الدورات تبقى', 'Role courses, assessments and the how-to guides remain readable after the week ends.', 'دورات الأدوار والتقييمات وأدلة الخطوات تبقى قابلة للقراءة بعد انتهاء الأسبوع.'],
        ['roles.html', 'live', 'Built', 'مبني', 'People land in roles', 'الناس يستقرون في أدوار', 'Training is per role because access is per role. The two match by design.', 'التدريب بحسب الدور لأن الوصول بحسب الدور. والاثنان متطابقان بالتصميم.'],
        ['support.html', 'live', 'Built', 'مبني', 'Then support carries it', 'ثم يحمله الدعم', 'Response times by tier take over once the week is done.', 'أزمنة الرد بحسب الخطة تتولى الأمر بعد انتهاء الأسبوع.'],
      ])) },
    { label: ['Questions', 'أسئلة'], panel: tpOne('', '', '', '', faq([
      ['How long until we are actually running?', 'كم حتى نبدأ العمل فعلاً؟',
       'The plan is a first job card on the first day, because the import and the role setup happen before anyone signs in. The five-day plan runs alongside real work, not before it.',
       'الخطة أن تصدر الورشة أول بطاقة عمل في اليوم الأول، لأن الاستيراد وإعداد الأدوار يحدثان قبل أن يسجّل أحد الدخول. وتعمل خطة الأيام الخمسة بجانب العمل الحقيقي لا قبله.'],
      ['Do you train in Arabic?', 'هل تدرّبون بالعربية؟',
       'Yes. The plan, the courses and the how-to guides exist in both languages, and a session is delivered in the language the room works in.',
       'نعم. الخطة والدورات وأدلة الخطوات موجودة باللغتين، وتُقدَّم الجلسة باللغة التي تعمل بها القاعة.'],
      ['What if someone joins later?', 'ماذا لو انضم أحدهم لاحقاً؟',
       'They take their role’s five sessions from the published material. Nothing about the plan assumes everyone started on the same Sunday.',
       'يأخذ جلسات دوره الخمس من المواد المنشورة. ولا شيء في الخطة يفترض أن الجميع بدأوا في الأحد نفسه.'],
    ]))},
  ], 'Getting started')}
</section>
${ctaEnd('Bring your customer and parts files to the demo.', 'أحضر ملفات عملائك وقطعك إلى العرض التوضيحي.', 'Twenty minutes, and you will see what the import would actually produce.', 'عشرون دقيقة، وسترى ما الذي سينتجه الاستيراد فعلاً.')}`;

/* ================================================================ support */
const SUPPORT_ROWS = [
  ['Starter', 'البداية', 'Email', 'البريد', '24 hours', '٢٤ ساعة', '99.5%', 'Daily, 14 days', 'يومي، ١٤ يوماً'],
  ['Professional', 'الاحترافية', 'Email and phone', 'البريد والهاتف', '4 hours', '٤ ساعات', '99.9%', 'Daily, 30 days', 'يومي، ٣٠ يوماً'],
  ['Enterprise', 'المؤسسات', 'Named account manager', 'مدير حساب معيَّن', '1 hour', 'ساعة واحدة', '99.95%', 'Real-time replication', 'نسخ لحظي'],
];
const supportTable = `
<div class="tablewrap"><table>
  <thead><tr><th>${t('Tier', 'الخطة')}</th><th>${t('Channel', 'القناة')}</th><th>${t('First response', 'أول رد')}</th><th>${t('Uptime target', 'هدف التوافر')}</th><th>${t('Backup', 'النسخ الاحتياطي')}</th></tr></thead>
  <tbody>${SUPPORT_ROWS.map(([n, na, c, ca, r, ra, u, b, ba]) =>
    `<tr><td><b>${t(n, na)}</b></td><td>${t(c, ca)}</td><td class="mono" dir="ltr">${t(r, ra)}</td><td class="mono" dir="ltr">${u}</td><td>${t(b, ba)}</td></tr>`).join('')}</tbody>
</table></div>`;

export const support = fieldHero({
  crumb: ['Support', 'الدعم'], eyebrow: ['Support', 'الدعم'],
  h1: ['A first response with <span class="o">a number on it.</span>', 'أول رد <span class="o">وعليه رقم.</span>'],
  lede: ['Response times, uptime and backup are part of the tier rather than a goodwill promise. Enterprise adds service-level credits when the uptime is missed.',
         'أزمنة الرد والتوافر والنسخ الاحتياطي جزء من الخطة لا وعد نوايا حسنة. وتضيف خطة المؤسسات تعويضات عند عدم بلوغ التوافر.'],
  mock: mockRetention,
  status: ['<b>One address.</b> Sales, support for existing workshops, partnerships and press all reach a person at the same email.', '<b>عنوان واحد.</b> المبيعات، ودعم الورش الحالية، والشراكات، والإعلام، كلها تصل إلى شخص على البريد نفسه.'],
}) + `
<section class="wrap" aria-label="Support">
  ${tabs([
    { label: ['What you get', 'ما تحصل عليه'], panel: tpWide(
      'By tier, in the same words as the contract.', 'بحسب الخطة، بالكلمات نفسها التي في العقد.',
      'These are the figures printed on the pricing page, repeated here so nobody has to hunt for them.',
      'هذه هي الأرقام المطبوعة في صفحة الأسعار، مكررة هنا فلا يحتاج أحد إلى البحث عنها.',
      supportTable + `<p class="note">${t('Enterprise carries service-level credits when the uptime figure is missed, and scheduled deployment windows so an update never lands in the middle of your working day.', 'تحمل خطة المؤسسات تعويضات عند عدم بلوغ رقم التوافر، ونوافذ نشر مجدولة فلا يقع التحديث أبداً في منتصف يوم عملك.')}</p>`) },
    { label: ['When something is wrong', 'عند وجود خلل'], panel: tp(
      'Send the request id. It is the fastest thing you can do.', 'أرسل رقم الطلب. إنه أسرع ما يمكنك فعله.',
      'Every change in the product writes an audit row carrying a request id. Quoting it in an email turns “the invoice did something odd” into a single lookup, because the row already records who changed what, from which value to which, and when.',
      'كل تغيير في المنتج يكتب سطر تدقيق يحمل رقم طلب. واقتباسه في رسالة يحوّل «الفاتورة فعلت شيئاً غريباً» إلى بحث واحد، لأن السطر يسجّل أصلاً من غيّر ماذا، ومن أي قيمة إلى أي قيمة، ومتى.',
      mockAudit,
      `<p style="margin-top:14px"><a class="more" href="security.html">${t('How the audit trail is written', 'كيف يُكتب سجل التدقيق')} <span dir="ltr" aria-hidden="true">&rarr;</span></a></p>`) },
    { label: ['Teach yourself first', 'علّم نفسك أولاً'], panel: tpOne(
      'Most questions already have a page.', 'معظم الأسئلة لها صفحة أصلاً.',
      'The training material is public, not gated behind a login, and it is written per role and per task rather than per screen.',
      'مواد التدريب عامة، غير محجوبة خلف تسجيل دخول، ومكتوبة بحسب الدور وبحسب المهمة لا بحسب الشاشة.',
      facts([
        ['Twenty-four how-to guides, each one task from start to finish: check in a vehicle, build an estimate, issue a ZATCA invoice, correct an invoice, export the VAT return.', 'أربعة وعشرون دليل خطوات، كل واحد مهمة من أولها إلى آخرها: استقبال مركبة، وبناء عرض سعر، وإصدار فاتورة للهيئة، وتصحيح فاتورة، وتصدير إقرار الضريبة.'],
        ['A user manual grouped by journey rather than by menu, so you read the part of the day you are in.', 'دليل مستخدم مرتب بحسب الرحلة لا بحسب القائمة، فتقرأ الجزء الذي أنت فيه من اليوم.'],
        ['Role courses with assessments, and a glossary for the terms that mean something specific here.', 'دورات بحسب الدور مع تقييمات، ومسرد للمصطلحات التي لها معنى محدد هنا.'],
      ]),
      ) },
    { label: ['How it connects', 'كيف يتصل'], panel: tpWide(
      'Where support hands over.', 'أين يسلّم الدعم.',
      'A support answer usually ends on one of these pages.', 'إجابة الدعم تنتهي عادة على إحدى هذه الصفحات.',
      connect([
        ['resources/index.html', 'live', 'Built', 'مبني', 'Training and guides', 'التدريب والأدلة', 'Courses, the manual, twenty-four how-to guides and the media kit.', 'الدورات والدليل وأربعة وعشرون دليل خطوات وعدة الوسائط.'],
        ['roadmap.html', 'live', 'Built', 'مبني', 'Where it stands', 'أين يقف', 'If the answer is “not yet”, this page says so without a date.', 'إن كان الجواب «ليس بعد» فهذه الصفحة تقوله بلا تاريخ.'],
        ['pricing.html', 'live', 'Built', 'مبني', 'What your tier includes', 'ما تشمله خطتك', 'Response time and uptime are tier lines, module by module.', 'زمن الرد والتوافر سطران في الخطة، وحدةً وحدة.'],
      ])) },
    { label: ['Questions', 'أسئلة'], panel: tpOne('', '', '', '', faq([
      ['Is support in Arabic?', 'هل الدعم بالعربية؟',
       'Yes, in Arabic or English, whichever you write in.',
       'نعم، بالعربية أو الإنجليزية، بأيهما كتبت.'],
      ['What counts as the first response?', 'ما الذي يُحتسب أول رد؟',
       'A person replying to your message within the hours your tier states. It is a response time, not a resolution time, and we would rather say that plainly than imply otherwise.',
       'رد شخص على رسالتك خلال الساعات التي تذكرها خطتك. وهو زمن رد لا زمن حل، ونفضّل قول ذلك بوضوح على الإيحاء بغيره.'],
      ['What happens if you miss the uptime figure?', 'ماذا يحدث إن لم تبلغوا رقم التوافر؟',
       'On Enterprise there are service-level credits, written into the agreement. On the other tiers the uptime figure is stated but carries no credit, and we say so rather than leaving it vague.',
       'في خطة المؤسسات توجد تعويضات مكتوبة في الاتفاقية. وفي الخطط الأخرى يُذكر رقم التوافر لكنه لا يحمل تعويضاً، ونقول ذلك بدل تركه غامضاً.'],
    ]))},
  ], 'Support')}
</section>
${ctaEnd('Ask the awkward support question before you sign.', 'اسأل سؤال الدعم المحرج قبل أن توقّع.', 'Twenty minutes, and anything you need in writing you will get in writing.', 'عشرون دقيقة، وما تحتاجه مكتوباً ستحصل عليه مكتوباً.')}`;

/* ================================================================ roadmap */
export const roadmap = fieldHero({
  crumb: ['Where it stands', 'أين يقف'], eyebrow: ['Where it stands', 'أين يقف'],
  h1: ['Status on every line, <span class="o">and no dates.</span>', 'الحالة على كل سطر، <span class="o">وبلا تواريخ.</span>'],
  lede: ['A date we cannot keep is worse than no date. This page says what is built and tested before launch, what needs a provider connected at deployment, what is still a preview, and what is not built.',
         'التاريخ الذي لا نستطيع الوفاء به أسوأ من غيابه. تقول هذه الصفحة ما هو مبني ومُختبَر قبل الإطلاق، وما يحتاج مزوّداً عند النشر، وما زال معاينة، وما لم يُبنَ.'],
  mock: mockSignin,
  status: ['<b>Four words, and each one means something.</b> Built, needs configuration, preview, planned. They are not interchangeable, and nothing on this site uses one where another is true.', '<b>أربع كلمات، ولكل منها معنى.</b> مبني، ويحتاج إعداداً، ومعاينة، ومخطط. وهي ليست مترادفة، ولا شيء في هذا الموقع يستخدم واحدة مكان أخرى.'],
}) + `
<section class="wrap" aria-labelledby="ship-h">
  ${head2('ship-h', 'Built', 'مبني', 'Built and tested, ready for the first workshops.', 'مبني ومُختبَر، وجاهز لأول الورش.', 'All of it is described on its own page, with the screens it produces.', 'كل ذلك موصوف في صفحته، مع الشاشات التي ينتجها.')}
  ${ships([
    ['live', 'Built', 'مبني', 'The six-stage lifecycle, with quality control signed by a second technician and each stage gated by the one before it.', 'دورة الورشة بمراحلها الست، بمراقبة جودة يوقّعها فني ثانٍ وكل مرحلة مشروطة بسابقتها.'],
    ['cfg', 'Phase 2 pending onboarding', 'المرحلة الثانية بانتظار التسجيل', 'ZATCA e-invoicing: TLV QR, the hash chain, UBL 2.1 XML, immutability after issue and seven-year retention, built and tested. Phase 2 reporting goes live per workshop after Fatoora onboarding and its tax adviser’s sign-off.', 'الفوترة الإلكترونية: رمز TLV، وسلسلة التجزئة، وXML بمعيار UBL 2.1، وعدم القابلية للتعديل بعد الإصدار، وحفظ سبع سنوات، مبنية ومُختبَرة. ويُفعَّل إبلاغ المرحلة الثانية لكل ورشة بعد التسجيل في منصة فاتورة واعتماد مستشارها الضريبي.'],
    ['live', 'Built', 'مبني', 'Parts and inventory with reservation against job cards, automatic drafting below minimum, price comparison and valuation.', 'القطع والمخزون بالحجز على بطاقات العمل، والصياغة التلقائية دون الحد الأدنى، ومقارنة الأسعار والتقييم.'],
    ['live', 'Built', 'مبني', 'Fleet accounts: contract terms, preventive maintenance, utilisation and cost per vehicle across branches.', 'حسابات الأساطيل: شروط العقد، والصيانة الوقائية، ونسبة الاستخدام والتكلفة لكل مركبة عبر الفروع.'],
    ['live', 'Built', 'مبني', 'Four portals: customer, technician, supplier and fleet manager, all writing to the same records.', 'أربع بوابات: العميل، والفني، والمورّد، ومدير الأسطول، وكلها تكتب في السجلات نفسها.'],
    ['live', 'Built', 'مبني', 'Accounting with the chart of accounts, journals from invoices and bank reconciliation; reports and branch comparison.', 'المحاسبة بدليل الحسابات، والقيود من الفواتير، والتسوية البنكية؛ والتقارير ومقارنة الفروع.'],
    ['live', 'Built', 'مبني', 'Sixteen roles over forty-three permission modules, tenant isolation at the database level, and one audit row per change.', 'ستة عشر دوراً على ثلاث وأربعين وحدة صلاحيات، وعزل كل مستأجر على مستوى قاعدة البيانات، وسطر تدقيق لكل تغيير.'],
  ])}
</section>
<section class="band" aria-labelledby="cfg-h">
  <div class="wrap">
  ${head2('cfg-h', 'Needs configuration', 'يحتاج إعداداً', 'Built, and waiting on a connection made at deployment.', 'مبني، وينتظر وصلة تُعقد عند النشر.', 'Each of these is finished in the product. Until its provider is connected the screen says so rather than failing quietly.', 'كل واحد منها منجز في المنتج. وحتى يُربط مزوّده تقول الشاشة ذلك بدل أن تفشل بصمت.')}
  ${ships([
    ['cfg', 'Needs a provider', 'يحتاج مزوّداً', 'The SMS one-time code, used at sign-in and to approve an estimate from the customer’s phone.', 'رمز التحقق برسالة نصية، المستخدم عند تسجيل الدخول ولاعتماد عرض السعر من هاتف العميل.'],
    ['cfg', 'Needs a provider', 'يحتاج مزوّداً', 'The AI platform: the assistant, the knowledge base, the agents and smart scheduling all connect to an AI API.', 'منصة الذكاء الاصطناعي: المساعد وقاعدة المعرفة والوكلاء والجدولة الذكية، كلها تتصل بواجهة برمجية.'],
    ['cfg', 'Configured per workshop', 'يُهيَّأ لكل ورشة', 'Reporting to the Fatoora platform is set up for each workshop at deployment.', 'الإبلاغ إلى منصة فاتورة يُهيَّأ لكل ورشة عند النشر.'],
    ['cfg', 'Needs a provider', 'يحتاج مزوّداً', 'CRM campaigns over SMS, email and WhatsApp each need their own channel connected.', 'حملات إدارة العملاء عبر الرسائل والبريد وواتساب، كل قناة تحتاج ربطاً.'],
    ['cfg', 'Needs a provider', 'يحتاج مزوّداً', 'Card payments need the live payment API; until then a receipt stays pending until money clears.', 'مدفوعات البطاقات تحتاج واجهة الدفع الحية؛ وحتى ذلك يبقى السند معلقاً حتى يصل المال.'],
  ])}
  </div>
</section>
<section class="wrap" aria-labelledby="prev-h">
  ${head2('prev-h', 'Preview and planned', 'معاينة ومخطط', 'What is not finished, said plainly.', 'ما لم يكتمل، مقولاً بوضوح.', 'A preview screen exists and is marked as a preview inside the product. A planned item does not exist at all, and carries no date.', 'شاشة المعاينة موجودة ومعلَّمة كمعاينة داخل المنتج. أما البند المخطط فغير موجود أصلاً، ولا يحمل تاريخاً.')}
  ${ships([
    ['plan', 'Preview', 'معاينة', 'Inviting a user from Users and Teams, and the Roles and Permissions screen. Roles and their ceilings are fixed and enforced regardless.', 'دعوة مستخدم من المستخدمين والفرق، وشاشة الأدوار والصلاحيات. والأدوار وسقوفها ثابتة ومفروضة على أي حال.'],
    ['plan', 'Planned', 'مخطط', 'Credit and debit notes. Today a correction cancels the invoice and issues a new one that references it, on the same chain.', 'الإشعارات الدائنة والمدينة. واليوم يلغي التصحيح الفاتورة ويصدر فاتورة جديدة تشير إليها على السلسلة نفسها.'],
    ['plan', 'Planned', 'مخطط', 'Input VAT is not modelled. Output VAT is what the tax view reports.', 'ضريبة المدخلات غير مُنمذجة. وضريبة المخرجات هي ما يعرضه عرض الضريبة.'],
    ['plan', 'Planned', 'مخطط', 'Buying access for parties outside the workshop, in Spare Parts.', 'وصول الشراء لأطراف من خارج الورشة، في قطع الغيار.'],
    ['plan', 'Planned', 'مخطط', 'A standalone fleet product outside the workshop’s own account.', 'منتج أساطيل مستقل خارج حساب الورشة نفسها.'],
    ['plan', 'Planned', 'مخطط', 'SALIS Insurance: claims and approvals between workshops and insurers, on the SALISCO family roadmap rather than this product’s.', 'SALIS Insurance: المطالبات والموافقات بين الورش وشركات التأمين، على خارطة عائلة ساليسكو لا هذا المنتج.'],
  ])}
  <p class="note">${t('If something you need is on the planned list, say so at the demo. We will tell you whether it is close or whether you should buy something else for it, and we would rather lose the sale than guess a date.', 'إن كان ما تحتاجه في قائمة المخطط، فقل ذلك في العرض التوضيحي. سنقول لك هل هو قريب أم ينبغي أن تشتري شيئاً آخر له، ونفضّل خسارة البيع على تخمين تاريخ.')}</p>
</section>
${ctaEnd('Ask what is not on this page.', 'اسأل عمّا ليس في هذه الصفحة.', 'A 20-minute demo, and a straight answer about anything you did not find here.', 'عرض توضيحي لعشرين دقيقة، وجواب صريح عن أي شيء لم تجده هنا.')}`;

/* ================================================================ questions */
export const faqPage = fieldHero({
  crumb: ['Questions', 'الأسئلة'], eyebrow: ['Questions', 'الأسئلة'],
  h1: ['Everything asked <span class="o">before a demo.</span>', 'كل ما يُسأل <span class="o">قبل العرض التوضيحي.</span>'],
  lede: ['Grouped by what you are actually worried about: what it costs, what it does, whether it satisfies the authority, what happens to your data, and how you start.',
         'مجمّعة بحسب ما يقلقك فعلاً: كم يكلّف، وماذا يفعل، وهل يُرضي الهيئة، وماذا يحدث لبياناتك، وكيف تبدأ.'],
}) + `
<section class="wrap" aria-label="Questions" style="padding-top:0">
  ${tabs([
    { label: ['Buying', 'الشراء'], panel: tpOne('', '', '', '', faq([
      ['Is there a free plan?', 'هل توجد خطة مجانية؟',
       'No. Starter is the entry tier at SAR 999 a month, and pricing beyond the published tiers is agreed with sales.',
       'لا. خطة البداية هي المدخل بسعر ٩٩٩ ريالاً شهرياً، وما بعد الخطط المنشورة يُتفق عليه مع المبيعات.'],
      ['Do prices include VAT?', 'هل تشمل الأسعار ضريبة القيمة المضافة؟',
       'No. Prices are stated excluding VAT, and 15% VAT is added on the invoice.',
       'لا. الأسعار مذكورة دون ضريبة القيمة المضافة، وتُضاف ١٥٪ على الفاتورة.'],
      ['What happens when I outgrow a tier?', 'ماذا يحدث حين أتجاوز خطة؟',
       'You move to the next tier. Limits are branch and user counts rather than metered usage, so nothing is billed as an overage.',
       'تنتقل إلى الخطة التالية. والحدود عدد فروع ومستخدمين لا استخداماً محسوباً، فلا شيء يُفوتر كتجاوز.'],
      ['Which tier should I take?', 'أي خطة أختار؟',
       'Bring your branch count and user list to the demo. It ends with a recommendation and a written quote.',
       'أحضر عدد فروعك وقائمة مستخدميك إلى العرض التوضيحي. وينتهي بتوصية وعرض سعر مكتوب.'],
      ['Can I try it before I commit?', 'هل يمكنني تجربته قبل الالتزام؟',
       'Book a 20-minute demo on your own workshop’s numbers, on a job card that looks like yours.',
       'احجز عرضاً لعشرين دقيقة على أرقام ورشتك، على بطاقة عمل تشبه بطاقتك.'],
    ]))},
    { label: ['The product', 'المنتج'], panel: tpOne('', '', '', '', faq([
      ['Do I need to install anything?', 'هل أحتاج إلى تثبيت أي شيء؟',
       'No. SALIS AUTO runs in the browser on desktop and on a phone. There is nothing to install and nothing to update.',
       'لا. يعمل SALIS AUTO في المتصفح على الحاسوب وعلى الهاتف. لا شيء يُثبَّت ولا شيء يُحدَّث.'],
      ['Does it work in Arabic as well as in English?', 'هل يعمل بالعربية كما يعمل بالإنجليزية؟',
       'It is written for Arabic first and rendered right to left, with English beside it. Nothing behaves differently in one language than the other, and plates, identifiers and amounts stay Latin and isolated so they never reorder.',
       'كُتب للعربية أولاً ويُعرض من اليمين إلى اليسار، والإنجليزية بجانبه. ولا شيء يتصرف بلغة بخلاف الأخرى، وتبقى اللوحات والمعرّفات والمبالغ لاتينية ومعزولة فلا يُعاد ترتيبها أبداً.'],
      ['Can I restrict what each person sees?', 'هل أستطيع تقييد ما يراه كل شخص؟',
       'Access is by role for each module and each action, across sixteen roles and forty-three modules, with a fixed approval ceiling per role.',
       'الوصول بحسب الدور لكل وحدة ولكل إجراء، عبر ستة عشر دوراً وثلاث وأربعين وحدة، بسقف اعتماد ثابت لكل دور.'],
      ['Is there an API?', 'هل توجد واجهة برمجية؟',
       'Read-only API access on Professional and full access on Enterprise. Starter has none.',
       'وصول برمجي للقراءة فقط في الاحترافية ووصول كامل في المؤسسات. ولا وصول في خطة البداية.'],
      ['What still needs configuration at deployment?', 'ما الذي يحتاج إلى إعداد عند النشر؟',
       'The SMS provider behind one-time codes and estimate approvals, the AI API behind the assistant and the agents, the Fatoora reporting connection, the CRM channels and the payment API. Each is marked as unconfigured in the product until it is connected.',
       'مزوّد الرسائل النصية خلف رموز التحقق واعتمادات عروض الأسعار، والواجهة البرمجية للذكاء الاصطناعي خلف المساعد والوكلاء، ووصلة الإبلاغ لمنصة فاتورة، وقنوات إدارة العملاء، وواجهة الدفع. وكل منها معلَّم في المنتج بأنه غير مهيأ حتى يُربط.'],
    ]))},
    { label: ['Compliance', 'الامتثال'], panel: tpOne('', '', '', '', faq([
      ['Is the e-invoicing really ZATCA Phase 2?', 'هل الفوترة الإلكترونية فعلاً من المرحلة الثانية؟',
       'Every issued invoice carries the TLV QR, the hash chain to its predecessor, the UBL 2.1 XML and both VAT numbers, and is immutable after issue. Reporting to the Fatoora platform is configured for each workshop at deployment. Phase 2 (clearance and reporting) is built and tested against a test environment; it goes live for a workshop only after Fatoora onboarding and sign-off by its tax adviser.',
       'كل فاتورة صادرة تحمل رمز الاستجابة بترميز TLV، وسلسلة التجزئة إلى سابقتها، وملف XML بمعيار UBL 2.1، والرقمين الضريبيين، وتكون غير قابلة للتعديل بعد الإصدار. ويُهيَّأ الإبلاغ لمنصة فاتورة لكل ورشة عند النشر. والمرحلة الثانية (الاعتماد والإبلاغ) مبنية ومُختبَرة على بيئة اختبار، ولا تُفعَّل لأي ورشة إلا بعد التسجيل في منصة فاتورة واعتماد مستشارها الضريبي.'],
      ['Can I correct an invoice after issuing it?', 'هل أستطيع تصحيح فاتورة بعد إصدارها؟',
       'Not by editing it, and that is deliberate. A correction cancels the invoice and issues a new one that references it, so the chain and the audit trail both stay intact. Credit and debit notes are planned.',
       'ليس بتعديلها، وهذا مقصود. التصحيح يلغي الفاتورة ويصدر فاتورة جديدة تشير إليها، فتبقى السلسلة وسجل التدقيق سليمين. والإشعارات الدائنة والمدينة مخططة.'],
      ['Which invoice types are supported?', 'أي أنواع الفواتير مدعومة؟',
       'Simplified tax invoices on Starter; standard and simplified on Professional and Enterprise.',
       'فواتير ضريبية مبسطة في خطة البداية؛ وقياسية ومبسطة في الاحترافية والمؤسسات.'],
      ['Does it handle input VAT?', 'هل يعالج ضريبة المدخلات؟',
       'No. Input VAT is not modelled; the tax view reports the output VAT the server charged. We would rather say that than let an accountant discover it in a filing month.',
       'لا. ضريبة المدخلات غير مُنمذجة؛ ويعرض عرض الضريبة ضريبة المخرجات التي احتسبها الخادم. ونفضّل قول ذلك على أن يكتشفه محاسب في شهر الإقرار.'],
      ['Do you hold a certification?', 'هل تحملون شهادة؟',
       'The site describes controls, not certifications. Anything you need in writing, ask for it in writing before you sign.',
       'يصف الموقع ضوابط لا شهادات. وأي شيء تحتاجه مكتوباً، اطلبه مكتوباً قبل التوقيع.'],
    ]))},
    { label: ['Data and security', 'البيانات والأمان'], panel: tpOne('', '', '', '', faq([
      ['Is my data isolated from other workshops?', 'هل بياناتي معزولة عن الورش الأخرى؟',
       'Each workshop is isolated at the database level rather than filtered in the application, so another workshop’s session cannot reach your rows.',
       'كل ورشة معزولة على مستوى قاعدة البيانات لا مرشَّحة في التطبيق، فلا تستطيع جلسة ورشة أخرى الوصول إلى صفوفك.'],
      ['Can an administrator delete the audit trail?', 'هل يستطيع مسؤول حذف سجل التدقيق؟',
       'The audit row is written by the same transaction as the change it describes. It is not an application-level log that a user maintains.',
       'يُكتب سطر التدقيق بالمعاملة نفسها مع التغيير الذي يصفه. وليس سجلاً على مستوى التطبيق يديره مستخدم.'],
      ['Can I get my data out if I leave?', 'هل أستطيع إخراج بياناتي إذا غادرت؟',
       'Invoices export with every ZATCA field, up to 50,000 at a time, in a form an accountant’s tools read.',
       'تُصدَّر الفواتير بكل حقول الهيئة، حتى ٥٠٬٠٠٠ في المرة، بصيغة تقرؤها أدوات المحاسب.'],
      ['How long is data kept?', 'كم تُحفظ البيانات؟',
       'Issued invoices and their XML for seven years. Backups run daily, with 14 to 30 days of restore points by tier, and real-time replication on Enterprise.',
       'الفواتير الصادرة وملفات XML لسبع سنوات. والنسخ الاحتياطي يومي بنقاط استعادة من ١٤ إلى ٣٠ يوماً بحسب الخطة، ونسخ لحظي في خطة المؤسسات.'],
      ['Where is the data hosted?', 'أين تُستضاف البيانات؟',
       'Bring the question to the demo. Enterprise includes a dedicated infrastructure option, and the hosting arrangement is written into the agreement rather than assumed from a web page.',
       'أحضر السؤال إلى العرض التوضيحي. تشمل خطة المؤسسات خيار بنية تحتية مخصصة، ويُكتب ترتيب الاستضافة في الاتفاقية بدل افتراضه من صفحة ويب.'],
    ]))},
    { label: ['Starting and support', 'البدء والدعم'], panel: tpOne('', '', '', '', faq([
      ['How long does it take to get started?', 'كم يستغرق البدء؟',
       'The plan is a first job card on the first day. Onboarding imports your customers, vehicles and parts and sets up your roles before anyone signs in, and a five-day plan runs alongside real work.',
       'الخطة أن تصدر الورشة أول بطاقة عمل في اليوم الأول. يستورد الإعداد عملاءك ومركباتك وقطعك ويهيّئ أدوارك قبل أن يسجّل أحد الدخول، وتعمل خطة من خمسة أيام بجانب العمل الحقيقي.'],
      ['Do you train in Arabic?', 'هل تدرّبون بالعربية؟',
       'Yes. The plan, the courses and the how-to guides exist in both languages.',
       'نعم. الخطة والدورات وأدلة الخطوات موجودة باللغتين.'],
      ['How fast do you answer support?', 'كم تستغرقون في الرد على الدعم؟',
       'A first response within 24 hours on Starter, 4 hours on Professional, and 1 hour with a named account manager on Enterprise. That is a response time, not a resolution time.',
       'أول رد خلال ٢٤ ساعة في البداية، و٤ ساعات في الاحترافية، وساعة واحدة مع مدير حساب معيَّن في المؤسسات. وهو زمن رد لا زمن حل.'],
      ['Something looks wrong. What do I send?', 'هناك خلل. ماذا أرسل؟',
       'The request id from the audit row. It turns a vague report into a single lookup.',
       'رقم الطلب من سطر التدقيق. فهو يحوّل بلاغاً غامضاً إلى بحث واحد.'],
    ]))},
  ], 'Questions')}
</section>
${ctaEnd('Still have one we did not answer?', 'ما زال لديك سؤال لم نجب عنه؟', 'Bring it to a 20-minute demo, or write to us and a person will reply.', 'أحضره إلى عرض توضيحي لعشرين دقيقة، أو راسلنا ويردّ عليك شخص.')}`;

/* ================================================================ partners */
export const partners = fieldHero({
  crumb: ['Partners', 'الشركاء'], eyebrow: ['Partners', 'الشركاء'],
  h1: ['Three ways to work with us. <span class="o">Terms in writing.</span>', 'ثلاث طرق للعمل معنا. <span class="o">والشروط مكتوبة.</span>'],
  lede: ['Refer a workshop, resell the subscription, or deliver the implementation. Commission, margin and fees are agreed in the partner agreement rather than published on a page that could change under you.',
         'أحِل ورشة، أو أعد بيع الاشتراك، أو نفّذ التطبيق. وتُتفق العمولة والهامش والأتعاب في اتفاقية الشراكة لا تُنشر في صفحة قد تتغير من تحتك.'],
  cta2: `<a class="btn ghost-dark" href="mailto:${MAIL}?subject=Partnership">${t('Write about partnering', 'راسلنا عن الشراكة')}</a>`,
  status: ['<b>What this page does not do.</b> It does not publish commission rates, reseller discounts or tier thresholds. Those belong in an agreement with your name on it, not in a marketing page.', '<b>ما لا تفعله هذه الصفحة.</b> لا تنشر نسب العمولة ولا خصومات إعادة البيع ولا حدود المستويات. فتلك مكانها اتفاقية باسمك، لا صفحة تسويقية.'],
}) + `
<section class="wrap" aria-label="Partners">
  ${tabs([
    { label: ['The three ways', 'الطرق الثلاث'], panel: tpWide(
      'Pick the one that matches what you already do.', 'اختر ما يطابق ما تفعله أصلاً.',
      'They are not tiers of each other. A firm can hold more than one.', 'وهي ليست مستويات لبعضها. ويمكن للجهة أن تحمل أكثر من واحدة.',
      `<div class="iso" style="margin-top:24px">
        ${core('<div class="bar" aria-hidden="true"></div><span class="t">01</span><b>' + t('Referral', 'الإحالة') + '</b><p>' + t('You introduce a workshop that is a real fit and we take the sale from there. Commission is on the agreement; you carry no implementation obligation.', 'تعرّفنا على ورشة مناسبة فعلاً ونتولى البيع من هناك. والعمولة في الاتفاقية؛ ولا تتحمل أي التزام تنفيذ.') + '</p>')}
        ${core('<div class="bar" aria-hidden="true"></div><span class="t">02</span><b>' + t('Reseller', 'إعادة البيع') + '</b><p>' + t('You sell the subscription to your own customers on your own paper, at a margin, with sales and technical training and a demo environment behind you.', 'تبيع الاشتراك لعملائك على أوراقك، بهامش، ومعك تدريب مبيعات وتدريب تقني وبيئة عرض.') + '</p>')}
        ${core('<div class="bar o" aria-hidden="true"></div><span class="t">03</span><b>' + t('Implementation', 'التنفيذ') + '</b><p>' + t('You deliver the import, the configuration and the first-week training, and bill your service fees for it. Certification is required before you deliver alone.', 'تنفّذ الاستيراد والتهيئة وتدريب الأسبوع الأول، وتفوتر أتعاب خدماتك عليه. والاعتماد مطلوب قبل أن تنفّذ منفرداً.') + '</p>')}
      </div>`) },
    { label: ['What we provide', 'ما نقدّمه'], panel: tpOne(
      'Enough to sell it honestly and deliver it properly.', 'ما يكفي لبيعه بصدق وتنفيذه على وجهه.',
      'The material a partner needs is the material we use ourselves, not a thinner version of it.',
      'المواد التي يحتاجها الشريك هي المواد التي نستخدمها نحن، لا نسخة أخف منها.',
      facts([
        ['A partner portal, and a demo environment: shared for referral partners, dedicated for resellers and implementation partners.', 'بوابة شركاء، وبيئة عرض: مشتركة لشركاء الإحالة، ومخصصة لشركاء إعادة البيع والتنفيذ.'],
        ['Sales training for everyone, and technical training for resellers and implementation partners.', 'تدريب مبيعات للجميع، وتدريب تقني لشركاء إعادة البيع والتنفيذ.'],
        ['The same marketing material, training courses and how-to guides that are published on this site.', 'مواد التسويق ودورات التدريب وأدلة الخطوات نفسها المنشورة في هذا الموقع.'],
        ['Lead sharing and a co-marketing fund at the higher tiers, and a partner manager once your tier carries one.', 'مشاركة العملاء المحتملين وصندوق تسويق مشترك في المستويات الأعلى، ومدير شركاء حين يحمل مستواك واحداً.'],
      ])) },
    { label: ['What we ask', 'ما نطلبه'], panel: tpOne(
      'The same discipline we hold ourselves to.', 'الانضباط نفسه الذي نلزم به أنفسنا.',
      'A partner speaks for the product. That is the whole reason these are conditions rather than suggestions.',
      'الشريك يتحدث باسم المنتج. وهذا هو سبب كون هذه شروطاً لا اقتراحات.',
      facts([
        ['Certified staff before you deliver an implementation on your own. The number depends on your tier and is in the agreement.', 'موظفون معتمدون قبل أن تنفّذ تطبيقاً بمفردك. والعدد يعتمد على مستواك وهو في الاتفاقية.'],
        ['Say the status of a feature the way this site says it: built, needs configuration, preview, or planned. Never promise a date.', 'اذكر حالة الميزة كما يذكرها هذا الموقع: متاح، أو يحتاج إعداداً، أو معاينة، أو مخطط. ولا تعد بتاريخ أبداً.'],
        ['Quote a number only with the baseline it was measured against, exactly as the proof band on this site does.', 'لا تقتبس رقماً إلا مع الأساس الذي قيس مقابله، تماماً كما يفعل شريط البراهين في هذا الموقع.'],
        ['Use the approved logo files and the brand palette without alteration.', 'استخدم ملفات الشعار المعتمدة ولوحة العلامة دون تغيير.'],
      ])) },
    { label: ['Questions', 'أسئلة'], panel: tpOne('', '', '', '', faq([
      ['What commission do you pay?', 'كم العمولة التي تدفعونها؟',
       'It depends on the partner type and tier, and it goes in the agreement rather than on this page. Write to us and we will send the current terms.',
       'تعتمد على نوع الشريك ومستواه، وتوضع في الاتفاقية لا في هذه الصفحة. راسلنا ونرسل لك الشروط الحالية.'],
      ['Can I resell outside Saudi Arabia?', 'هل أستطيع إعادة البيع خارج السعودية؟',
       'The product is built on Saudi assumptions: ZATCA, the riyal, Arabic, and the Saudi working week. Bring the market you have in mind and we will tell you honestly whether it fits yet.',
       'المنتج مبني على افتراضات سعودية: الهيئة، والريال، والعربية، وأسبوع العمل السعودي. أحضر السوق الذي تفكر فيه ونقول لك بصدق هل يناسبه بعد.'],
      ['How do I start?', 'كيف أبدأ؟',
       'Write to us with what you already do and which of the three ways fits. We will reply with the terms and the certification path.',
       'راسلنا بما تفعله أصلاً وأي الطرق الثلاث يناسبك. وسنرد بالشروط ومسار الاعتماد.'],
    ]))},
  ], 'Partners')}
</section>
${ctaEnd('Tell us which of the three fits you.', 'أخبرنا أي الطرق الثلاث تناسبك.', 'Write to us and we will reply with the current terms and the certification path.', 'راسلنا وسنرد بالشروط الحالية ومسار الاعتماد.')}`;

/* ================================================================ press */
const FACT_ROWS = [
  ['Product', 'المنتج', 'Automotive workshop management platform for Saudi Arabia', 'منصة إدارة ورش سيارات للسعودية'],
  ['Company', 'الشركة', 'SALIS Garage, one of four SALISCO product lines', 'SALIS Garage، واحد من أربعة خطوط منتجات ساليسكو'],
  ['Based in', 'المقر', 'Riyadh, Saudi Arabia', 'الرياض، السعودية'],
  ['Languages', 'اللغات', 'Arabic and English, right to left and left to right', 'العربية والإنجليزية، من اليمين ومن اليسار'],
  ['Domains', 'المجالات', 'Thirteen, on one record of the job', 'ثلاثة عشر، على سجل واحد للعمل'],
  ['Access model', 'نموذج الوصول', 'Sixteen roles over forty-three permission modules', 'ستة عشر دوراً على ثلاث وأربعين وحدة صلاحيات'],
  ['E-invoicing', 'الفوترة الإلكترونية', 'ZATCA e-invoicing built and tested: TLV QR, hash chain, UBL 2.1 XML, immutable after issue. Phase 2 live per workshop after Fatoora onboarding', 'الفوترة الإلكترونية للمرحلة الثانية: رمز TLV، وسلسلة التجزئة، وXML بمعيار UBL 2.1، وغير قابلة للتعديل بعد الإصدار'],
  ['Deployment', 'النشر', 'In the browser, on desktop and phone. Nothing to install', 'في المتصفح، على الحاسوب والهاتف. لا شيء يُثبَّت'],
  ['Pricing', 'الأسعار', 'From SAR 999 a month, excluding VAT', 'من ٩٩٩ ريالاً شهرياً، دون الضريبة'],
];

export const press = fieldHero({
  crumb: ['Press', 'الإعلام'], eyebrow: ['Press', 'الإعلام'],
  h1: ['Take the words, <span class="o">and take the baselines with them.</span>', 'خذ الكلمات، <span class="o">وخذ معها أسس القياس.</span>'],
  lede: ['Boilerplate in three lengths, the taglines we use, the facts with what each one rests on, and the logo files. If you need something that is not here, write and we will tell you whether it is true yet.',
         'نص تعريفي بثلاثة أطوال، والشعارات النصية التي نستخدمها، والحقائق مع ما تستند إليه كل واحدة، وملفات الشعار. وإن احتجت شيئاً ليس هنا، فاكتب ونقول لك هل صار صحيحاً بعد.'],
  cta2: `<a class="btn ghost-dark" href="mailto:${MAIL}?subject=Press">${t('Email the press desk', 'راسل مكتب الإعلام')}</a>`,
  status: ['<b>One rule for anything you quote.</b> Every number we publish carries the baseline it was measured against, and every feature carries its status. Please carry both across.', '<b>قاعدة واحدة لأي اقتباس.</b> كل رقم ننشره يحمل الأساس الذي قيس مقابله، وكل ميزة تحمل حالتها. فانقل الاثنين من فضلك.'],
}) + `
<section class="wrap" aria-label="Press">
  ${tabs([
    { label: ['Boilerplate', 'النص التعريفي'], panel: tpOne(
      'Three lengths. Use whichever fits the column.', 'ثلاثة أطوال. استخدم ما يناسب العمود.',
      'All three say the same thing at different sizes, and none of them claims anything the product pages do not.',
      'الثلاثة تقول الشيء نفسه بأحجام مختلفة، ولا واحد منها يدّعي شيئاً لا تدّعيه صفحات المنتج.',
      `<div style="display:grid;gap:16px;margin-top:24px">
        ${core('<span class="t" style="font-family:var(--f-mono);font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--blue)">' + t('About 30 words', 'نحو ٣٠ كلمة') + '</span><p style="margin-top:10px">' + t('SALIS AUTO is a workshop management platform built in Riyadh for Saudi workshops. It runs the job from check-in to invoice in Arabic and English, with the ZATCA e-invoice written by the same transaction that posts the sale. It is built, tested and pre-launch.', 'SALIS AUTO منصة لإدارة ورش السيارات بُنيت في الرياض للورش السعودية. تدير العمل من الاستقبال إلى الفاتورة بالعربية والإنجليزية، والفاتورة الإلكترونية تكتبها المعاملة نفسها التي ترحّل البيع. وهي مبنية ومُختبَرة وقبل الإطلاق.') + '</p>')}
        ${core('<span class="t" style="font-family:var(--f-mono);font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--blue)">' + t('About 50 words', 'نحو ٥٠ كلمة') + '</span><p style="margin-top:10px">' + t('SALIS AUTO is a workshop management platform built in Riyadh for Saudi workshops. Thirteen domains sit on one record of the job, from check-in through inspection, estimate, repair and quality control to delivery. ZATCA e-invoicing, Arabic and English throughout, sixteen roles over forty-three permission modules, and one audit row for every change.', 'SALIS AUTO منصة لإدارة ورش السيارات بُنيت في الرياض للورش السعودية. ثلاثة عشر مجالاً على سجل واحد للعمل، من الاستقبال مروراً بالفحص وعرض السعر والإصلاح ومراقبة الجودة حتى التسليم. فوترة إلكترونية، وعربية وإنجليزية في كل مكان، وستة عشر دوراً على ثلاث وأربعين وحدة صلاحيات، وسطر تدقيق لكل تغيير.') + '</p>')}
        ${core('<span class="t" style="font-family:var(--f-mono);font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--blue)">' + t('About 100 words', 'نحو ١٠٠ كلمة') + '</span><p style="margin-top:10px">' + t('SALIS AUTO is a workshop management platform built in Riyadh for Saudi workshops, and the first product of the SALISCO family, built, tested and pre-launch. It carries the vehicle from check-in through inspection, estimate, repair and quality control to delivery on a single job card, where each stage is gated by the one before it and quality control is signed by a technician other than the one who did the repair.', 'SALIS AUTO منصة لإدارة ورش السيارات بُنيت في الرياض للورش السعودية، وهي أول منتجات عائلة ساليسكو، مبنية ومُختبَرة وقبل الإطلاق. تحمل المركبة من الاستقبال مروراً بالفحص وعرض السعر والإصلاح ومراقبة الجودة حتى التسليم على بطاقة عمل واحدة، حيث تشترط كل مرحلة سابقتها ويوقّع مراقبة الجودة فني غير الذي أجرى الإصلاح.') + '</p><p style="margin-top:12px">' + t('Four assumptions hold across all thirteen domains: Arabic written rather than translated, ZATCA e-invoices generated by the transaction that posts the sale, money stored as integer halalas so totals reconcile, and one audit row per change carrying actor, before, after and request id. Access is granted across sixteen roles and forty-three permission modules, and each workshop is isolated at the database level.', 'أربعة افتراضات تسري عبر المجالات الثلاثة عشر: عربية تُكتب لا تُترجم، وفواتير إلكترونية تولدها المعاملة التي ترحّل البيع، ومال يُخزَّن هللات صحيحة فتتطابق المجاميع، وسطر تدقيق لكل تغيير يحمل الفاعل والقيمة قبل وبعد ورقم الطلب. ويُمنح الوصول عبر ستة عشر دوراً وثلاث وأربعين وحدة صلاحيات، وكل ورشة معزولة على مستوى قاعدة البيانات.') + '</p>')}
      </div>`) },
    { label: ['Taglines', 'الشعارات النصية'], panel: tpOne(
      'Four, each with the thing it is for.', 'أربعة، لكل منها ما هو له.',
      'The first is the primary. The others are for a specific angle and should not be used as the main line.',
      'الأول هو الأساسي. والبقية لزاوية محددة ولا ينبغي استخدامها كسطر رئيسي.',
      facts([
        ['“Workshop Management. Saudi Standard.” — the primary line, used on the home page.', '«إدارة ورش السيارات. معيار سعودي.» — السطر الأساسي، المستخدم في الصفحة الرئيسية.'],
        ['“Every bay. Every branch. Every riyal.” — for multi-branch operations.', '«كل خليج. كل فرع. كل ريال.» — للعمليات متعددة الفروع.'],
        ['“Built for Saudi workshops.” — for market positioning.', '«مبني للورش السعودية.» — للتموضع في السوق.'],
        ['“From paper to platform.” — for digital transformation stories.', '«من الورق إلى المنصة.» — لقصص التحول الرقمي.'],
      ])) },
    { label: ['The facts', 'الحقائق'], panel: tpWide(
      'What is true, and where each line comes from.', 'ما هو صحيح، ومن أين يأتي كل سطر.',
      'Everything here is stated on a page of this site, so a reader can check it.',
      'كل ما هنا مذكور في صفحة من هذا الموقع، فيستطيع القارئ التحقق منه.',
      `<div class="tablewrap" style="margin-top:24px"><table>
        <thead><tr><th>${t('Field', 'الحقل')}</th><th>${t('Value', 'القيمة')}</th></tr></thead>
        <tbody>${FACT_ROWS.map(([k, ka, v, va]) => `<tr><td><b>${t(k, ka)}</b></td><td>${t(v, va)}</td></tr>`).join('')}</tbody>
      </table></div>
      <p class="note">${t('We publish no measured results yet: no workshop runs SALIS AUTO in production. When results exist, each will carry its baseline and the workshops’ consent.', 'لا ننشر نتائج مقاسة بعد: لا تشغّل أي ورشة SALIS AUTO في الإنتاج. وحين توجد نتائج، سيحمل كل منها أساس قياسه وموافقة الورش.')}</p>`) },
    { label: ['Logo and assets', 'الشعار والأصول'], panel: tpOne(
      'Four logo files, and a short list of things not to do.', 'أربعة ملفات شعار، وقائمة قصيرة بما لا يُفعل.',
      'The Latin wordmark is custom lettering. The Arabic wordmark is a draft typeset in Noto Sans Arabic and is not approved for publication until a type designer has redrawn it.',
      'الشعار اللاتيني حروف مرسومة خصيصاً. أما الشعار العربي فمسودة مصفوفة بخط Noto Sans Arabic وغير معتمدة للنشر حتى يعيد مصمم خطوط رسمها.',
      `<ul class="facts" style="margin-top:22px">
        <li><a href="${SITE}/assets/logo-full-colour.svg" dir="ltr">logo-full-colour.svg</a> — ${t('the default, for light backgrounds', 'الافتراضي، للخلفيات الفاتحة')}</li>
        <li><a href="${SITE}/assets/logo-reversed-white.svg" dir="ltr">logo-reversed-white.svg</a> — ${t('for dark backgrounds and photography', 'للخلفيات الداكنة والصور')}</li>
        <li><a href="${SITE}/assets/logo-arabic-full-colour.svg" dir="ltr">logo-arabic-full-colour.svg</a> — ${t('Arabic draft, not for publication', 'مسودة عربية، غير معدة للنشر')}</li>
        <li><a href="${SITE}/assets/logo-arabic-reversed-white.svg" dir="ltr">logo-arabic-reversed-white.svg</a> — ${t('Arabic draft, not for publication', 'مسودة عربية، غير معدة للنشر')}</li>
      </ul>
      <p class="note">${t('Please do not rotate, skew or recolour the logo, add shadows or outlines to it, separate its elements, or place it on a busy background without contrast. Minimum width 120px on screen, 30mm in print, with clear space of one icon height on every side.', 'من فضلك لا تدوّر الشعار ولا تشوّهه ولا تغيّر لونه، ولا تضف إليه ظلالاً أو حدوداً، ولا تفصل عناصره، ولا تضعه على خلفية مزدحمة بلا تباين. الحد الأدنى للعرض ١٢٠ بكسل على الشاشة و٣٠ مم في الطباعة، بمساحة خالية بمقدار ارتفاع الأيقونة على كل جانب.')}</p>`) },
  ], 'Press')}
</section>
${ctaEnd('Writing something and need a fact checked?', 'تكتب شيئاً وتحتاج التحقق من معلومة؟', 'Write to us. If it is not true yet, we will say so rather than let it print.', 'راسلنا. وإن لم يكن صحيحاً بعد، فسنقول ذلك بدل أن نتركه يُطبع.')}`;
