// Blocks shared by more than one page: the hero shells, the lifecycle rail, the proof band,
// the thirteen domains, the AI-era stage and its static map. Copy lives with the page that owns it.
import { t, core, head2 } from './components.mjs';
import { DEMO } from './config.mjs';

export const ARR = '<i class="arr" aria-hidden="true">&rarr;</i>';

/**
 * The field hero: navy, the drawn circuit behind it, and the first screen given to one claim.
 * `centred` is the home treatment; product pages pass `crumb` and usually a mock.
 */
export function fieldHero(o) {
  const centred = !o.mock;
  /* With a mock, the scene lives inside it and replaces it once WebGL is up. Without one,
     the scene fills the section behind the headline and takes a scrim for legibility. */
  const scene = o.scene ? `<div class="scene" data-scene="${o.scene}"${o.sceneData || ''} aria-hidden="true"></div>` : '';
  /* Only the home page takes the whole first screen. An inner page centres its opening but keeps
     the section it introduces in view. */
  const inner = centred && o.crumb ? ' inner' : '';
  return `
<section class="hero field${centred ? ' centred' + inner : ' phero'}" aria-labelledby="ph"${o.id ? ` id="${o.id}"` : ''}>
  ${o.scene && centred ? `${scene}<div class="scrim" aria-hidden="true"></div>` : ''}
  <svg class="trace anim" viewBox="0 0 400 200" style="width:900px;inset-inline-end:-320px;top:-200px"><use href="#trace"/></svg>
  ${centred ? '<svg class="trace anim late" viewBox="0 0 400 200" style="width:760px;inset-inline-start:-300px;bottom:-260px;transform:rotate(180deg)"><use href="#trace"/></svg>' : ''}
  <div class="wrap${o.mock ? ' hero-grid' : ''}">
    <div>
      ${o.crumb ? `<div class="crumbs"><a href="index.html">SALIS AUTO</a> <span aria-hidden="true">/</span> ${t(o.crumb[0], o.crumb[1])}</div>` : ''}
      <div class="eyebrow">${t(o.eyebrow[0], o.eyebrow[1])}</div>
      <h1 id="ph">${t(o.h1[0], o.h1[1])}</h1>
      <p class="lede">${t(o.lede[0], o.lede[1])}</p>
      <div class="ctas"><a class="btn on-dark" href="${DEMO}">${t('Book a 20-minute demo', 'احجز عرضاً لعشرين دقيقة')}${ARR}</a>${o.cta2 || ''}</div>
      ${o.status ? `<div class="statusline">${t(o.status[0], o.status[1])}</div>` : ''}
      ${o.down ? `<a class="down" href="${o.down}" aria-label="Scroll to the next section"><span aria-hidden="true">&darr;</span></a>` : ''}
    </div>
    ${o.mock ? `<div class="hero-mock tilt-deep">${scene}${o.mock}</div>` : ''}
  </div>
</section>`;
}

/** The closing ask. Every page ends on the same next step. */
export const ctaEnd = (h, ha, p, pa) => `
<section class="wrap cta-end" aria-label="Next step">
  <h2>${t(h, ha)}</h2>
  <p>${t(p, pa)}</p>
  <div class="ctas"><a class="btn" href="${DEMO}">${t('Book a 20-minute demo', 'احجز عرضاً لعشرين دقيقة')}${ARR}</a><a class="btn ghost" href="pricing.html">${t('See pricing', 'اطّلع على الأسعار')}</a></div>
</section>`;

/** Numbers carry the baseline they were measured against, or they do not appear. */
export function proofBand() {
  const cell = (from, to, count, unit, prefix, what, whatAr, base, baseAr) => core(
    `<div class="pair" dir="ltr">${from ? `<span class="from">${from}</span>` : ''}<span class="to" data-count="${count}" data-from="${from ? parseInt(from, 10) : 0}" data-unit="${unit}"${prefix ? ` data-prefix="${prefix}"` : ''}>${to}</span></div>
     <div class="what">${t(what, whatAr)}</div><div class="base">${t(base, baseAr)}</div>`, 'pc');
  return `
<section id="proof" class="proof band" aria-labelledby="proof-h">
  <div class="wrap">
    ${head2('proof-h', 'Built and tested — pre-launch', 'مبني ومُختبَر — قبل الإطلاق', 'Facts about the product, not results.', 'حقائق عن المنتج، لا نتائج.', 'No workshop runs SALIS AUTO in production yet, so this site shows no measured results. They will appear with their baseline once workshops have run it and agreed to share them.', 'لا تشغّل أي ورشة SALIS AUTO في الإنتاج بعد، لذا لا يعرض هذا الموقع نتائج مقاسة. ستظهر مع أساس قياسها بعد أن تشغّله الورش وتوافق على نشرها.')}
    <div class="pgrid">
      ${cell('', '1', '1', '', '', 'Job card from check-in to invoice', 'بطاقة عمل من الاستقبال إلى الفاتورة', 'Each stage is gated by the one before it.', 'كل مرحلة مشروطة بسابقتها.')}
      ${cell('', '14', '14', '', '', 'Business roles', 'دوراً وظيفياً', 'Each with its own permissions and spending limit.', 'لكل دور صلاحياته وسقف اعتماده.')}
      ${cell('', '13', '13', '', '', 'Domains on one record', 'مجالاً على سجل واحد', 'Workshop, parts, finance, CRM, HR and more, writing to one ledger.', 'الورشة والقطع والمالية وإدارة العملاء والموارد البشرية وغيرها، في دفتر واحد.')}
    </div>
  </div>
</section>`;
}

/* ---------------------------------------------------------------- the trace symbol */
export const traceSymbol = `
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <symbol id="trace" viewBox="0 0 400 200">
    <g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="7" class="draw">
      <path d="M22 160 H118 L160 118 H262" stroke="#0BB3FF"/>
      <path d="M62 44 H140 L182 86 H300 L342 44" stroke="#0A5ED7"/>
      <path d="M204 176 H318 L362 132" stroke="#F97316"/>
      <path d="M22 100 H84" stroke="#0BB3FF"/>
    </g>
    <g class="dots">
      <circle cx="22" cy="160" r="10" fill="#0BB3FF"/>
      <circle cx="262" cy="118" r="10" fill="#0B1F3B" stroke="#0BB3FF" stroke-width="7"/>
      <circle cx="62" cy="44" r="10" fill="#F97316"/>
      <circle cx="342" cy="44" r="10" fill="#0B1F3B" stroke="#0A5ED7" stroke-width="7"/>
      <circle cx="362" cy="132" r="10" fill="#F97316"/>
      <circle cx="204" cy="176" r="10" fill="#0B1F3B" stroke="#F97316" stroke-width="7"/>
      <circle cx="84" cy="100" r="10" fill="#0B1F3B" stroke="#0BB3FF" stroke-width="7"/>
    </g>
  </symbol>
</svg>`;

/* ---------------------------------------------------------------- the six-stage rail */
export const STAGES = [
  ['lifecycle.html#checkin', 'Check-in', 'الاستقبال', 'Photos, plate, customer lookup', 'صور، لوحة، بحث عن العميل'],
  ['lifecycle.html#inspection', 'Inspection', 'الفحص', 'Multi-point, with severity', 'متعدد النقاط، بدرجات الخطورة'],
  ['lifecycle.html#estimate', 'Estimate', 'عرض السعر', 'Signed from the phone', 'يُوقَّع من الهاتف'],
  ['lifecycle.html#repair', 'Repair', 'الإصلاح', 'Bay board, parts from stock', 'لوحة الخلجان، قطع من المخزون'],
  ['lifecycle.html#qc', 'Quality control', 'مراقبة الجودة', 'A second technician signs', 'يوقّع فني ثانٍ'],
  ['lifecycle.html#delivery', 'Delivery', 'التسليم', 'Invoice, QR, e-signature', 'فاتورة، رمز استجابة، توقيع إلكتروني'],
];
export const rail6 = `<div class="rail6" role="list">${STAGES.map(([h, en, ar, sen, sar], i) => `<a role="listitem" href="${h}" data-stage="${i}"><span class="n" dir="ltr">${i + 1}</span><b>${t(en, ar)}</b><span>${t(sen, sar)}</span></a>`).join('')}</div>`;

/* ---------------------------------------------------------------- the AI era */
/* Hand-placed landmass polygons (lon, lat), no external map data. Approximate on purpose. */
export const MAP = {
  step: 0.9,
  polys: [
    [[34.8,29.3],[37,29.9],[39,32],[41.5,31.3],[44.5,29.2],[47.9,29.9],[48.6,28.5],[49.5,27],[50.2,26.4],[51.6,25.2],[51.2,24.6],[52.6,24.2],[54.4,24.4],[56.2,26.2],[56.5,24.8],[58.6,23.6],[59.8,22.5],[58.8,20.6],[57.8,19],[56.1,17.9],[54,17],[52.2,16.4],[49.4,14.6],[45.2,13],[43.4,12.7],[42.8,14.8],[42.3,16.8],[40.8,19.6],[39.1,22.3],[38.6,24.4],[36.9,26.2],[35.5,28]],
    [[34.5,29.5],[34.9,32.9],[35.9,34.6],[36.5,36.8],[41,37.1],[42.4,37.3],[44.8,37.1],[46.1,35],[47.7,32.4],[48.5,30],[47.9,29.9],[44.5,29.2],[41.5,31.3],[39,32],[37,29.9]],
    [[25,31.6],[31,31.5],[34.2,31.2],[34.9,29.4],[34.2,27.8],[33.5,27],[35,24.5],[36.9,22],[31.5,22],[25,22]],
    [[44.8,37.1],[48.5,38.5],[53,37],[56,37.5],[61.2,36.6],[61,31],[61.6,25.2],[57.3,25.7],[56.3,27.1],[54,26.6],[51.5,27.9],[50,30.2],[48.5,30],[47.7,32.4],[46.1,35]],
  ],
  /* name, lon, lat, ring: 0 Riyadh, 1 Kingdom, 2 Gulf, 3 region */
  cities: [['riyadh',46.7,24.7,0],['jeddah',39.2,21.5,1],['dammam',50.1,26.4,1],['madinah',39.6,24.5,1],['abha',42.5,18.2,1],['kuwait',48,29.4,2],['manama',50.6,26.2,2],['doha',51.5,25.3,2],['abudhabi',54.4,24.5,2],['dubai',55.3,25.2,2],['muscat',58.5,23.6,2],['amman',35.9,31.9,3],['cairo',31.2,30,3],['baghdad',44.4,33.3,3]],
  links: [['riyadh','jeddah'],['riyadh','dammam'],['riyadh','madinah'],['riyadh','abha'],['riyadh','kuwait'],['dammam','manama'],['manama','doha'],['doha','abudhabi'],['abudhabi','dubai'],['dubai','muscat'],['madinah','amman'],['amman','cairo'],['kuwait','baghdad']],
};
function mapSvg() {
  const W = 1000, H = 560, cx = 46, cy = 25.5, k = 24;
  const X = (lon) => W / 2 + (lon - cx) * k, Y = (lat) => H / 2 - (lat - cy) * k;
  const inside = (poly, x, y) => { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) r = !r; } return r; };
  let dots = '';
  for (let lat = 12; lat <= 38; lat += MAP.step) for (let lon = 24; lon <= 62; lon += MAP.step) {
    if (MAP.polys.some((p) => inside(p, lon, lat))) dots += `<circle cx="${X(lon).toFixed(0)}" cy="${Y(lat).toFixed(0)}" r="2.2"/>`;
  }
  const cities = MAP.cities.map(([n, lon, lat, ring]) => ring === 0
    ? `<circle cx="${X(lon).toFixed(0)}" cy="${Y(lat).toFixed(0)}" r="7" fill="#F97316"/><circle cx="${X(lon).toFixed(0)}" cy="${Y(lat).toFixed(0)}" r="14" fill="none" stroke="#F97316" stroke-width="2" opacity=".6"/>`
    : `<circle cx="${X(lon).toFixed(0)}" cy="${Y(lat).toFixed(0)}" r="3.5" fill="${ring === 3 ? '#0BB3FF' : '#0A5ED7'}" opacity=".5"/>`).join('');
  return `<svg class="map-fallback" viewBox="0 0 ${W} ${H}" aria-hidden="true"><g fill="#0A5ED7" opacity=".5">${dots}</g>${cities}</svg>`;
}
const aiCards = [
  ['AI Assistant', 'المساعد الذكي', 'Natural-language questions over the workshop’s own data.', 'أسئلة بلغة طبيعية على بيانات الورشة نفسها.'],
  ['Smart Scheduling', 'الجدولة الذكية', 'Predictive bay allocation and technician scheduling.', 'توزيع تنبؤي للخلجان وجدولة الفنيين.'],
  ['AI Agents', 'الوكلاء الأذكياء', 'Routine administrative tasks run by the system, with the audit row written like any other change.', 'مهام إدارية روتينية ينفذها النظام، مع صف تدقيق يُكتب ككل تغيير آخر.'],
];
export const aiSection = `
<section class="ai-era" id="ai" aria-labelledby="ai-h">
  <div class="wrap">
    <div class="sec-head">
      <div class="eyebrow bright">${t('The AI era', 'عصر الذكاء الاصطناعي')}</div>
      <h2 id="ai-h">${t('Reinventing auto service for the AI era.', 'إعادة تعريف خدمة السيارات لعصر الذكاء الاصطناعي.')}</h2>
      <p>${t('Saudi Arabia first, then the Gulf and the region. Less retyping, less waiting, less guessing: the system drafts, schedules and reconciles, and people decide. Built to lead by removing friction, not by adding features.', 'السعودية أولاً، ثم الخليج والمنطقة. إعادة إدخال أقل، وانتظار أقل، وتخمين أقل: النظام يصوغ ويجدول ويطابق، والناس يقررون. بُني ليتصدر بإزالة الاحتكاك لا بإضافة الميزات.')}</p>
    </div>
    <div class="ai-stage" data-driver="#ai">
      ${mapSvg()}
      <div class="scene" data-scene="map" data-driver="#ai" data-map='${JSON.stringify(MAP)}' aria-hidden="true"></div>
      <div class="ai-overlay" aria-hidden="true">
        <div class="fold">
          <div class="paper p1"></div><div class="paper p2"></div><div class="paper p3"></div>
          <div class="slab"><b dir="ltr">JC-4F2A</b><span>${t('One job card', 'بطاقة عمل واحدة')}</span><i></i></div>
        </div>
        <span class="orb-label l1">${t('Assistant', 'المساعد')}</span>
        <span class="orb-label l2">${t('Scheduling', 'الجدولة')}</span>
        <span class="orb-label l3">${t('Agents', 'الوكلاء')}</span>
      </div>
    </div>
    <p class="scene-cap ai-cap">${t('Illustrative. Regions light as the network grows; no customer locations are shown.', 'رسم توضيحي. تضيء المناطق مع نمو الشبكة؛ لا تُعرض مواقع عملاء.')}</p>
    <div class="roles ai-cards">${aiCards.map(([en, ar, den, dar]) => `<div><b>${t(en, ar)}</b><p>${t(den, dar)}</p></div>`).join('')}</div>
    <p class="fine">${t('Requires configuration: the AI features connect to an AI API at deployment. Until it is connected, the assistant shows “Connect the API”.', 'يتطلب إعداداً: تتصل ميزات الذكاء الاصطناعي بواجهة برمجية عند النشر. وحتى يتم الربط، يعرض المساعد «اربط الواجهة البرمجية».')}</p>
  </div>
</section>`;

/* ---------------------------------------------------------------- the thirteen domains */
export const DOMAINS = [
  ['Workshop', 'الورشة', ['Job cards', 'بطاقات العمل'], ['Bay board', 'لوحة الخلجان'], ['Inspection', 'الفحص'], ['Technician assignment', 'إسناد الفنيين']],
  ['Registry', 'السجل', ['Vehicles, VIN decoding', 'المركبات، فك رقم الهيكل'], ['Customers', 'العملاء'], ['Service history', 'سجل الخدمة'], ['Fleet accounts', 'حسابات الأساطيل']],
  ['Finance', 'المالية', ['ZATCA Phase 2 e-invoicing', 'الفوترة الإلكترونية للمرحلة الثانية'], ['VAT 15%', 'ضريبة القيمة المضافة ١٥٪'], ['Payments', 'المدفوعات'], ['Receivables', 'الذمم المدينة']],
  ['Accounting', 'المحاسبة', ['Chart of accounts', 'دليل الحسابات'], ['Journals from invoices', 'قيود من الفواتير'], ['Statements', 'القوائم المالية'], ['Bank reconciliation', 'التسوية البنكية']],
  ['CRM and marketing', 'إدارة العملاء والتسويق', ['Service reminders', 'تذكيرات الخدمة'], ['Campaigns: SMS, email, WhatsApp', 'حملات: رسائل، بريد، واتساب'], ['Loyalty', 'الولاء'], ['Leads', 'العملاء المحتملون']],
  ['Administration', 'الإدارة', ['Organisation, branch, user', 'المنشأة، الفرع، المستخدم'], ['14 roles, 28 modules', '١٤ دوراً، ٢٨ وحدة'], ['Branch settings', 'إعدادات الفرع'], ['Audit log', 'سجل التدقيق']],
  ['Authentication', 'المصادقة', ['Password policy', 'سياسة كلمات المرور'], ['SMS OTP', 'رمز التحقق برسالة'], ['Session control', 'التحكم في الجلسات']],
  ['AI platform', 'منصة الذكاء الاصطناعي', ['Assistant', 'المساعد'], ['Knowledge base', 'قاعدة المعرفة'], ['Agents', 'الوكلاء'], ['Smart scheduling', 'الجدولة الذكية']],
  ['Parts and inventory', 'القطع والمخزون', ['Stock, minimums', 'المخزون، الحدود الدنيا'], ['Purchase orders', 'أوامر الشراء'], ['Supplier catalogues', 'كتالوجات الموردين'], ['Reservation, valuation', 'الحجز، التقييم']],
  ['Call centre', 'مركز الاتصال', ['Call logging', 'تسجيل المكالمات'], ['Appointments', 'المواعيد'], ['Follow-ups', 'المتابعات']],
  ['Reports and analytics', 'التقارير والتحليلات', ['Role dashboards', 'لوحات بحسب الدور'], ['Custom reports', 'تقارير مخصصة'], ['KPIs, alerts', 'المؤشرات، التنبيهات'], ['Branch comparison', 'مقارنة الفروع']],
  ['Team and HR', 'الفريق والموارد البشرية', ['Employee records, Iqama', 'سجلات الموظفين، الإقامة'], ['Attendance', 'الحضور'], ['Performance', 'الأداء'], ['Shifts', 'الورديات']],
  ['Portals', 'البوابات', ['Customer app', 'تطبيق العملاء'], ['Technician portal', 'بوابة الفني'], ['Supplier portal', 'بوابة المورّد'], ['Fleet manager', 'مدير الأسطول']],
];
export const domainsGrid = (compact = false) => `<div class="domains">${DOMAINS.map(([en, ar, ...mods], i) => `<div><span class="k" dir="ltr">${String(i + 1).padStart(2, '0')} / 13</span><b>${t(en, ar)}</b><ul>${mods.slice(0, compact ? 3 : 4).map(([m, ma]) => `<li>${t(m, ma)}</li>`).join('')}</ul></div>`).join('')}
  <div class="wide"><span class="k">${t('The rule', 'القاعدة')}</span><b>${t('One record of the job', 'سجل واحد للعمل')}</b><p>${t('An inspection line becomes an estimate line, becomes a parts reservation, becomes an invoice line, becomes a journal entry. Nothing is exported, reconciled or retyped between domains, and every change writes its audit row in the same transaction.', 'بند الفحص يصبح بند عرض سعر، ثم حجز قطعة، ثم بند فاتورة، ثم قيداً محاسبياً. لا شيء يُصدَّر أو يُطابَق أو يُعاد إدخاله بين المجالات، وكل تغيير يكتب سطر تدقيقه في المعاملة نفسها.')}</p></div>
</div>`;
