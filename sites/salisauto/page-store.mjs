// The parts shop: the retail store next to the workshop platform.
//
// The catalogue is read from marketing/store/catalogue.json, which
// marketing/store/build_catalogue.py generates. One source of truth for the
// catalogue, the listing sheet and this page — the site never carries a copy.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { t, facts, ships, faq, head2, connect } from './components.mjs';
import { fieldHero, ARR } from './blocks.mjs';
import { MAIL } from './config.mjs';

const CATALOGUE = JSON.parse(
  readFileSync(fileURLToPath(new URL('../../marketing/store/catalogue.json', import.meta.url)), 'utf8')
);

const BRANDS = ['BMW', 'Toyota'];
const itemsOf = (brand) => CATALOGUE.items.filter((i) => i.brand === brand);

const table = (items) => `<div class="tablewrap"><table>
  <thead><tr><th>${t('SKU', 'رمز القطعة')}</th><th>${t('Part', 'القطعة')}</th><th>${t('Fits', 'تركيبها')}</th><th>${t('Unit', 'الوحدة')}</th><th>${t('Note', 'ملاحظة')}</th></tr></thead>
  <tbody>${items.map((i) => `<tr><td class="mono" dir="ltr">${i.sku}</td><td><b>${t(i.name_en, i.name_ar)}</b></td><td>${t(i.fits_en, i.fits_ar)}</td><td>${t(i.unit, i.unit_ar)}</td><td>${i.notes ? t(i.notes_en, i.notes) : '—'}</td></tr>`).join('')}</tbody>
</table></div>`;

const COUNT = CATALOGUE.items.length;

export const store = fieldHero({
  crumb: ['Store', 'المتجر'],
  eyebrow: ['Parts shop · Riyadh', 'متجر قطع الغيار · الرياض'],
  h1: ['The part your bay runs out of, <span class="o">ordered online.</span>',
       'القطعة اللي تنقص خلجانك، <span class="o">تطلبها أونلاين.</span>'],
  lede: [`A parts shop from the same company that runs the workshop: ${COUNT} parts for BMW and Toyota, ordered online, delivered inside Riyadh, and returnable within 7 days.`,
         `متجر قطع غيار من نفس الشركة اللي تدير الورشة: ${COUNT} قطعة لبي إم دبليو وتويوتا، تطلبها أونلاين، توصلك داخل الرياض، وترجعها خلال ٧ أيام.`],
  cta: `<a class="btn on-dark" href="#catalogue">${t('See the catalogue', 'شوف الكتالوج')}${ARR}</a>`,
  cta2: `<a class="btn ghost-dark" href="mailto:${MAIL}?subject=Spare%20parts%20enquiry">${t('Ask for a part', 'اطلب قطعة')}</a>`,
  status: ['<b>Setting up.</b> The catalogue and the terms are published here. The Salla storefront is being set up; its link goes on this page and on our channels when it opens.',
           '<b>قيد الإعداد.</b> الكتالوج والشروط منشورين هنا. متجر سلة قيد الإعداد، ورابطه ينزل هنا وعلى حساباتنا وقت ما ينفتح.'],
}) + `
<section class="wrap" aria-labelledby="scope-h">
  ${head2('scope-h', 'Launch scope', 'نطاق الإطلاق', 'What is ready, and what is still being set up.', 'وش جاهز، ووش لسه قيد الإعداد.', 'The shop is public from the start. Two brands, one city, and a catalogue built by hand — every line below states where it really stands.', 'المتجر عام من البداية. موديلين، ومدينة واحدة، وكتالوج مبني يدوياً — وكل سطر تحت يوضّح وين هو فعلاً.')}
  ${ships([
    ['live', 'Ready', 'جاهز', `The catalogue: ${COUNT} parts for BMW and Toyota, built by hand, with the fitment confirmed before dispatch.`, `الكتالوج: ${COUNT} قطعة لبي إم دبليو وتويوتا، مبني يدوياً، والمطابقة تتأكد قبل الشحن.`],
    ['in', 'In setup', 'قيد الإعداد', 'The Salla storefront, with Salla Pay and cash on delivery up to SAR 1,000.', 'متجر سلة، مع سلة باي والدفع عند الاستلام حتى ١٬٠٠٠ ريال.'],
    ['in', 'In setup', 'قيد الإعداد', 'Moyasar, for a workshop that orders directly instead of through the storefront.', 'ميسر، للورشة اللي تطلب مباشرة بدل المتجر.'],
    ['plan', 'Planned', 'مخطط', 'Tax invoices issued by SALIS AUTO, after Fatoora onboarding and the order link from Salla.', 'فواتير ضريبية تصدر من سلس أوتو، بعد التسجيل في فاتورة وربط الطلب من سلة.'],
    ['cfg', 'Needs configuration', 'يحتاج إعداد', 'Delivery slots, the warranty period and the WhatsApp number, set before the storefront opens.', 'مواعيد التوصيل، ومدة الضمان، ورقم واتساب، تُحدد قبل ما ينفتح المتجر.'],
  ])}
  <p class="note">${t('The store link is not on this page yet, because the storefront is not open yet. When it opens, the link goes here, on our channels, and on the WhatsApp catalogue card — and nowhere before.',
                      'رابط المتجر مو موجود في هذه الصفحة بعد، لأن المتجر ما انفتح بعد. وقت ما ينفتح، الرابط ينزل هنا وعلى حساباتنا وفي بطاقة كتالوج واتساب — ولا قبل كذا.')}</p>
</section>

<section class="wrap" aria-labelledby="catalogue" style="padding-top:0">
  ${head2('catalogue', 'The catalogue', 'الكتالوج', `${COUNT} parts, two brands, one city.`, `${COUNT} قطعة، موديلين، مدينة واحدة.`, 'A hand-built catalogue, not a database: the model families we hold parts for, and the fitment confirmed against the vehicle before the part is picked.', 'كتالوج مبني يدوياً، مو قاعدة بيانات: الموديلات اللي عندنا قطع لها، والمطابقة تتأكد من السيارة قبل ما تجهز القطعة.')}
  ${BRANDS.map((brand) => `
  <h3 style="margin-top:28px">${t(brand, brand === 'BMW' ? 'بي إم دبليو' : 'تويوتا')}</h3>
  ${table(itemsOf(brand))}`).join('\n')}
  <p class="note">${t('Batteries are Riyadh only at launch. Prices are on the storefront, not on this page, and no manufacturer part number is published until the supplier confirms it.',
                      'البطاريات في الرياض فقط عند الإطلاق. الأسعار في المتجر مو هنا، ولا ينشر رقم قطعة المصنّع قبل ما يؤكده المورّد.')}</p>
</section>

<section class="wrap" aria-labelledby="order-h" style="padding-top:0">
  ${head2('order-h', 'How to order', 'كيف تطلب', 'Four steps, and a person at the end of them.', 'أربع خطوات، وفي آخرها شخص.', 'The storefront takes the order and the payment. A person confirms the fitment and dispatches inside Riyadh.', 'المتجر يستقبل الطلب والدفع. شخص يتأكد المطابقة ويرسل داخل الرياض.')}
  ${facts([
    ['Pick the part in the storefront, or write to us with your model and year and we will find it.', 'اختر القطعة من المتجر، أو راسلنا بموديل سيارتك وسنتها ونلقاها لك.'],
    ['Pay by Salla Pay in the storefront, by Moyasar for a direct order, or cash on delivery up to SAR 1,000.', 'ادفع بسلة باي في المتجر، أو بميسر للطلب المباشر، أو عند الاستلام حتى ١٬٠٠٠ ريال.'],
    ['We confirm the fitment against the vehicle before the part is picked.', 'نأكد المطابقة من السيارة قبل ما تجهز القطعة.'],
    ['It is delivered inside Riyadh. You can return it within 7 days of delivery.', 'يوصلك داخل الرياض، وتقدر ترجعه خلال ٧ أيام من الاستلام.'],
  ])}
</section>

<section class="wrap" aria-labelledby="terms-h" style="padding-top:0">
  ${head2('terms-h', 'The terms', 'الشروط', 'What you get, in writing, before you order.', 'وش تحصل عليه، مكتوب، قبل ما تطلب.', 'The terms that are decided. The ones that are still open are set before the storefront opens, and are published there.', 'الشروط المتفق عليها. واللي لسه مفتوحة تُحدد قبل ما ينفتح المتجر، وتُنشر هناك.')}
  <div class="tablewrap"><table>
    <thead><tr><th>${t('Term', 'البند')}</th><th>${t('What it says', 'ما ينص عليه')}</th></tr></thead>
    <tbody>
      <tr><td><b>${t('Delivery', 'التوصيل')}</b></td><td>${t('Inside Riyadh. The slot is confirmed at checkout.', 'داخل الرياض. والموعد يتأكد في صفحة الدفع.')}</td></tr>
      <tr><td><b>${t('Price', 'السعر')}</b></td><td>${t('The price shown includes VAT and is the final price. Nothing is added after the order is placed.', 'السعر المعروض شامل الضريبة وهو السعر النهائي. ما تُضاف رسوم بعد إتمام الطلب.')}</td></tr>
      <tr><td><b>${t('Payment', 'الدفع')}</b></td><td>${t('Salla Pay in the storefront, Moyasar for a direct workshop order, and cash on delivery up to SAR 1,000.', 'سلة باي في المتجر، وميسر للطلب المباشر من الورشة، والدفع عند الاستلام حتى ١٬٠٠٠ ريال.')}</td></tr>
      <tr><td><b>${t('Returns', 'الإرجاع')}</b></td><td>${t('7 days from delivery, with the item in its original packaging. Fluids and batteries are not returnable once the packaging is open.', '٧ أيام من الاستلام، والقطعة بحالتها الأصلية بالعبوة. السوائل والبطاريات لا تُرتجع بعد فتح العبوة.')}</td></tr>
      <tr><td><b>${t('Warranty', 'الضمان')}</b></td><td>${t('A manufacturing defect in the part. The period is set before the storefront opens.', 'عيب التصنيع في القطعة. والمدة تُحدد قبل ما ينفتح المتجر.')}</td></tr>
      <tr><td><b>${t('Batteries', 'البطاريات')}</b></td><td>${t('Riyadh only at launch, charged and tested before delivery.', 'الرياض فقط عند الإطلاق، مشحونة ومُختبَرة قبل التسليم.')}</td></tr>
      <tr><td><b>${t('Tax invoice', 'الفاتورة الضريبية')}</b></td><td>${t('Issued through Salla’s own ZATCA app until SALIS AUTO completes its Phase 2 onboarding.', 'تُصدر عبر تطبيق الفوترة في سلة، إلى أن يكمل سلس أوتو تسجيله في المرحلة الثانية.')}</td></tr>
    </tbody>
  </table></div>
  <p class="note">${t('A brand name here identifies the vehicle a part fits. It is not a partnership, an agency or a distributorship, and no manufacturer’s logo appears on any listing.', 'اسم الماركة هنا يوضّح المركبة التي تركب عليها القطعة فقط. ليس شراكة ولا وكالة ولا توزيعاً، ولا يظهر شعار أي مصنّع في أي قائمة.')}</p>
</section>

<section class="wrap" aria-labelledby="faq-h" style="padding-top:0">
  ${head2('faq-h', 'Questions', 'الأسئلة', 'What people ask before the first order.', 'ما يُسأل قبل أول طلب.', 'The questions the shop gets most, answered the way they will be answered.', 'أكثر أسئلة المتجر، والجواب بنفس الطريقة اللي بنجاوب فيها.')}
  ${faq([
    ['Is this the same as the spare-parts module inside SALIS AUTO?', 'هل هذا نفس وحدة قطع الغيار داخل سلس أوتو؟',
     'No. SALIS Spare Parts inside SALIS AUTO manages the stock and the suppliers of one workshop. This shop sells the part to the workshop, and to the owner of the car.',
     'لا. «SALIS Spare Parts» داخل سلس أوتو تدير مخزون ورشة واحدة ومورديها. هذا المتجر يبيع القطعة للورشة، ولمالك السيارة.'],
    ['Which brands do you carry?', 'أي ماركات عندكم؟',
     'BMW and Toyota at launch. A brand name identifies the vehicle a part fits — it is not a partnership, and we do not publish another brand’s logo.',
     'بي إم دبليو وتويوتا عند الإطلاق. اسم الماركة يوضّح المركبة اللي تركب عليها القطعة — مو شراكة، ولا ننشر شعار ماركة ثانية.'],
    ['How do I know the part fits my car?', 'كيف أتأكد إن القطعة تركب على سيارتي؟',
     'The catalogue names the model families we hold parts for, and the fitment is confirmed against the vehicle before the part is picked. A part that does not fit is not sent.',
     'الكتالوج يوضّح الموديلات اللي عندنا قطع لها، والمطابقة تتأكد من السيارة قبل ما تجهز القطعة. والقطعة اللي ما تركب ما ترسل.'],
    ['Can I return it?', 'أقدر أرجعه؟',
     'Within 7 days of delivery, with the item in its original packaging and everything that came with it. The refund goes back to the original payment method.',
     'خلال ٧ أيام من الاستلام، والقطعة بحالتها الأصلية بالعبوة ومعها كل ما جاء معها. والمبلغ يرجع على نفس وسيلة الدفع.'],
    ['What about the tax invoice?', 'وش الوضع مع الفاتورة الضريبية؟',
     'It is issued through Salla’s own ZATCA app until SALIS AUTO completes its Phase 2 onboarding and the order link from Salla is in place. Until then, that is exactly what we say, in every channel.',
     'تُصدر عبر تطبيق الفوترة في سلة، إلى أن يكمل سلس أوتو تسجيله في المرحلة الثانية ويكون ربط الطلب من سلة جاهز. وإلى ذلك الحين، هذا بالضبط اللي نقوله في كل قناة.'],
    ['Do you deliver outside Riyadh?', 'توصّلون خارج الرياض؟',
     'Not at launch. Everything the shop sells is delivered inside Riyadh, and batteries are Riyadh only.',
     'ليس عند الإطلاق. كل شي يبيعه المتجر يوصل داخل الرياض، والبطاريات في الرياض فقط.'],
  ])}
</section>

<section class="wrap cta-end" aria-label="Next step">
  ${connect([
    ['contact.html', 'in', 'In setup', 'قيد الإعداد', 'Ask us for a part', 'اطلب قطعة', 'Write to us with the model and the year, and we will tell you what fits and what it costs.', 'راسلنا بالموديل والسنة، ونقول لك وش تركب وش سعرها.'],
    ['spare-parts.html', 'live', 'Built', 'مبني', 'The module inside SALIS AUTO', 'الوحدة داخل سلس أوتو', 'Supplier catalogues, price comparison, purchase orders and automatic reorder, for the stock a workshop already holds.', 'كتالوجات الموردين، ومقارنة الأسعار، وأوامر الشراء، وإعادة الطلب التلقائي، لمخزون ورشتك.'],
  ])}
  <div class="ctas" style="margin-top:28px">
    <a class="btn" href="mailto:${MAIL}?subject=Spare%20parts%20enquiry">${t('Ask for a part', 'اطلب قطعة')}${ARR}</a>
    <a class="btn ghost" href="faq.html">${t('More questions', 'أسئلة أخرى')}</a>
  </div>
</section>
`;
