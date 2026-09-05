// Every screen shown on this site is CSS and markup, drawn from illustrative rows.
// Nothing here is a screenshot and nothing here is customer data.
import { t } from './components.mjs';

const chip = (en, ar, cls = '') => `<span class="st ${cls}">${t(en, ar)}</span>`;
const foot = (en, ar) => `<div class="foot">${t(en, ar)}</div>`;
const ILL = ['Illustrative rows. Figures are examples, not customer data.', 'صفوف توضيحية. الأرقام أمثلة وليست بيانات عملاء.'];

export const mockBay = `
<div class="mock" aria-label="Bay board, illustrative">
  <div class="bar"><b>${t('Bay board · Riyadh Main', 'لوحة الخلجان · الرياض الرئيسي')}</b><span class="mono" dir="ltr">04 Sep 2026 · 09:40</span></div>
  <div class="row head"><span>${t('Bay', 'الخليج')}</span><span>${t('Job card', 'بطاقة العمل')}</span><span>${t('Plate', 'اللوحة')}</span><span class="num">${t('Amount', 'المبلغ')}</span><span>${t('Status', 'الحالة')}</span></div>
  <div class="row"><b>1</b><span class="mono" dir="ltr">JC-4F2A</span><span class="mono" dir="ltr">RUH 4821</span><span class="num mono" dir="ltr">SAR 1,245.00</span>${chip('In repair', 'قيد الإصلاح')}</div>
  <div class="row"><b>2</b><span class="mono" dir="ltr">JC-4F2B</span><span class="mono" dir="ltr">RUH 1157</span><span class="num mono" dir="ltr">SAR 380.00</span>${chip('QC', 'فحص الجودة')}</div>
  <div class="row"><b>3</b><span class="mono" dir="ltr">JC-4F2C</span><span class="mono" dir="ltr">RUH 9930</span><span class="num mono" dir="ltr">SAR 2,910.50</span>${chip('Awaiting parts', 'بانتظار القطع', 'o')}</div>
  <div class="row"><b>4</b><span class="mono" dir="ltr">JC-4F2D</span><span class="mono" dir="ltr">RUH 2204</span><span class="num mono" dir="ltr">SAR 640.00</span>${chip('Delivered', 'تم التسليم')}</div>
  ${foot(...ILL)}
</div>`;

export const mockCheckin = `
<div class="mock" aria-label="Check-in, illustrative">
  <div class="bar"><b>${t('Check-in', 'الاستقبال')} <span class="mono" dir="ltr">JC-4F2A</span></b><span class="mono" dir="ltr">09:12</span></div>
  <div class="row head"><span>${t('Field', 'الحقل')}</span><span>${t('Value', 'القيمة')}</span></div>
  <div class="row"><span>${t('Plate', 'اللوحة')}</span><span class="mono" dir="ltr">RUH 4821</span></div>
  <div class="row"><span>${t('Vehicle', 'المركبة')}</span><span>${t('Camry 2022 · 48,210 km', 'كامري ٢٠٢٢ · ٤٨٬٢١٠ كم')}</span></div>
  <div class="row"><span>${t('Customer', 'العميل')}</span><span>${t('Found by phone number', 'وُجد برقم الهاتف')}</span></div>
  <div class="row"><span>${t('Photos', 'الصور')}</span><span>${t('6 taken, 1 scratch marked', '٦ صور، خدش واحد محدد')}</span></div>
  <div class="row"><span>${t('Bay', 'الخليج')}</span><span>${t('Bay 1 · Advisor: service desk', 'الخليج ١ · المستشار: مكتب الخدمة')}</span></div>
  ${foot(...ILL)}
</div>`;

export const mockInspection = `
<div class="mock" aria-label="Inspection, illustrative">
  <div class="bar"><b>${t('Multi-point inspection', 'فحص متعدد النقاط')} <span class="mono" dir="ltr">JC-4F2A</span></b><span class="mono" dir="ltr">24 / 24</span></div>
  <div class="row head"><span>${t('Item', 'البند')}</span><span>${t('Finding', 'النتيجة')}</span><span>${t('Severity', 'الخطورة')}</span></div>
  <div class="row"><span>${t('Front brake pads', 'تيل الفرامل الأمامي')}</span><span>${t('2 mm left', 'بقي ٢ مم')}</span><span class="sev o">${t('Replace', 'استبدال')}</span></div>
  <div class="row"><span>${t('Engine oil', 'زيت المحرك')}</span><span>${t('Due by mileage', 'مستحق بالمسافة')}</span><span class="sev o">${t('Service', 'صيانة')}</span></div>
  <div class="row"><span>${t('Battery', 'البطارية')}</span><span>${t('12.6 V, holds charge', '١٢٫٦ فولت، تحتفظ بالشحن')}</span><span class="sev">${t('OK', 'سليم')}</span></div>
  <div class="row"><span>${t('Tyres', 'الإطارات')}</span><span>${t('5 mm, even wear', '٥ مم، تآكل منتظم')}</span><span class="sev">${t('OK', 'سليم')}</span></div>
  ${foot('Flagged items become estimate lines. Nothing is retyped.', 'البنود المحددة تصبح بنود عرض السعر. لا شيء يُعاد إدخاله.')}
</div>`;

export const mockEstimate = `
<div class="mock" aria-label="Estimate, illustrative">
  <div class="bar"><b>${t('Estimate', 'عرض سعر')} <span class="mono" dir="ltr">EST-2041</span></b>${chip('Signed by customer', 'وقّعه العميل')}</div>
  <div class="row head"><span>${t('Line', 'البند')}</span><span class="num">${t('Qty', 'الكمية')}</span><span class="num">${t('Unit', 'الوحدة')}</span><span class="num">${t('Total', 'الإجمالي')}</span></div>
  <div class="row"><span>${t('Front brake pads', 'تيل فرامل أمامي')}</span><span class="num mono" dir="ltr">1</span><span class="num mono" dir="ltr">SAR 420.00</span><span class="num mono" dir="ltr">SAR 420.00</span></div>
  <div class="row"><span>${t('Labour, brakes', 'أجرة، الفرامل')}</span><span class="num mono" dir="ltr">1.5 h</span><span class="num mono" dir="ltr">SAR 140.00</span><span class="num mono" dir="ltr">SAR 210.00</span></div>
  <div class="row"><span>${t('VAT 15%', 'ضريبة القيمة المضافة ١٥٪')}</span><span></span><span></span><span class="num mono" dir="ltr">SAR 94.50</span></div>
  <div class="row total"><span>${t('Total', 'الإجمالي')}</span><span></span><span></span><b class="num mono" dir="ltr">SAR 724.50</b></div>
  ${foot('Sent to the customer’s phone. Signed with an SMS-verified signature at 11:05.', 'أُرسل إلى هاتف العميل. وُقّع بتوقيع موثّق برسالة نصية في ١١:٠٥.')}
</div>`;

export const mockQC = `
<div class="mock" aria-label="Quality control, illustrative">
  <div class="bar"><b>${t('Quality control', 'مراقبة الجودة')} <span class="mono" dir="ltr">JC-4F2A</span></b>${chip('Signed off', 'معتمد')}</div>
  <div class="row head"><span>${t('Check', 'الفحص')}</span><span>${t('Result', 'النتيجة')}</span></div>
  <div class="row"><span>${t('Brake test, 40 km/h', 'اختبار الفرامل، ٤٠ كم/س')}</span><span class="sev">${t('Pass', 'ناجح')}</span></div>
  <div class="row"><span>${t('Torque on wheel nuts', 'عزم صواميل العجلات')}</span><span class="sev">${t('Pass', 'ناجح')}</span></div>
  <div class="row"><span>${t('Road test, 4 km', 'اختبار طريق، ٤ كم')}</span><span class="sev">${t('Pass', 'ناجح')}</span></div>
  <div class="row"><span>${t('Interior clean, no tools left', 'المقصورة نظيفة، لا أدوات متروكة')}</span><span class="sev">${t('Pass', 'ناجح')}</span></div>
  ${foot('Signed by the QC technician, not the one who did the repair.', 'وقّعه فني مراقبة الجودة، لا الفني الذي أجرى الإصلاح.')}
</div>`;

export const mockInvoice = `
<div class="mock" aria-label="Invoice with ZATCA QR, illustrative">
  <div class="bar"><b>${t('Tax invoice', 'فاتورة ضريبية')} <span class="mono" dir="ltr">INV-88120</span></b>${chip('Issued · immutable', 'صادرة · غير قابلة للتعديل')}</div>
  <div class="inv">
    <div class="meta">
      <span>${t('Seller VAT', 'الرقم الضريبي للبائع')}</span><code dir="ltr">3001234567890003</code>
      <span>${t('Issued', 'تاريخ الإصدار')}</span><code dir="ltr">2026-09-04T11:42:08+03:00</code>
      <span>${t('Previous invoice hash', 'تجزئة الفاتورة السابقة')}</span><code dir="ltr">9f2c…a71e</code>
      <span>${t('This invoice hash', 'تجزئة هذه الفاتورة')}</span><code dir="ltr">b04d…e9c2</code>
    </div>
    <div class="qr" role="img" aria-label="QR code placeholder drawn for illustration"></div>
  </div>
  <div class="row head"><span>${t('Line', 'البند')}</span><span class="num">${t('Qty', 'الكمية')}</span><span class="num">${t('Unit', 'الوحدة')}</span><span class="num">${t('Total', 'الإجمالي')}</span></div>
  <div class="row"><span>${t('Front brake pads', 'تيل فرامل أمامي')}</span><span class="num mono" dir="ltr">1</span><span class="num mono" dir="ltr">SAR 420.00</span><span class="num mono" dir="ltr">SAR 420.00</span></div>
  <div class="row"><span>${t('Labour, brakes', 'أجرة، الفرامل')}</span><span class="num mono" dir="ltr">1.5 h</span><span class="num mono" dir="ltr">SAR 140.00</span><span class="num mono" dir="ltr">SAR 210.00</span></div>
  <div class="row total"><span>${t('Total incl. VAT 15%', 'الإجمالي شامل الضريبة ١٥٪')}</span><span></span><span></span><b class="num mono" dir="ltr">SAR 724.50</b></div>
  ${foot('The QR carries seller, VAT number, timestamp, total and VAT in TLV. The hash links this invoice to the one before it.', 'يحمل رمز الاستجابة البائع والرقم الضريبي والوقت والإجمالي والضريبة بترميز TLV. وتربط التجزئة هذه الفاتورة بالتي قبلها.')}
</div>`;

export const mockParts = `
<div class="mock" aria-label="Purchase order, illustrative">
  <div class="bar"><b>${t('Purchase order', 'أمر شراء')} <span class="mono" dir="ltr">PO-10421</span></b>${chip('Awaiting approval', 'بانتظار الاعتماد', 'o')}</div>
  <div class="kv"><span>${t('Supplier', 'المورّد')}</span><b>${t('Preferred supplier, Riyadh', 'المورّد المفضل، الرياض')}</b><span>${t('Trigger', 'السبب')}</span><b>${t('Stock below minimum: 4 of 12', 'المخزون تحت الحد: ٤ من ١٢')}</b></div>
  <div class="row head"><span>${t('Part', 'القطعة')}</span><span>${t('Number', 'الرقم')}</span><span class="num">${t('Qty', 'الكمية')}</span><span class="num">${t('Unit', 'الوحدة')}</span><span class="num">${t('Line', 'الإجمالي')}</span></div>
  <div class="row"><span>${t('Front brake pads', 'تيل فرامل أمامي')}</span><span class="mono" dir="ltr">BP-2210-F</span><span class="num mono" dir="ltr">8</span><span class="num mono" dir="ltr">SAR 145.00</span><span class="num mono" dir="ltr">SAR 1,160.00</span></div>
  <div class="row"><span>${t('Oil filter', 'فلتر زيت')}</span><span class="mono" dir="ltr">OF-0090</span><span class="num mono" dir="ltr">24</span><span class="num mono" dir="ltr">SAR 28.50</span><span class="num mono" dir="ltr">SAR 684.00</span></div>
  <div class="row total"><span>${t('Total incl. VAT 15%', 'الإجمالي شامل الضريبة ١٥٪')}</span><span></span><span></span><span></span><b class="num mono" dir="ltr">SAR 2,120.60</b></div>
  ${foot('Illustrative order. Prices are examples.', 'أمر توضيحي. الأسعار أمثلة.')}
</div>`;

export const mockFleet = `
<div class="mock" aria-label="Fleet utilisation, illustrative">
  <div class="bar"><b>${t('Fleet account · Contract 2026-14', 'حساب أسطول · عقد 2026-14')}</b><span class="mono" dir="ltr">31 Aug 2026</span></div>
  <div class="row head"><span>${t('Plate', 'اللوحة')}</span><span>${t('Branch', 'الفرع')}</span><span>${t('Utilisation', 'الاستخدام')}</span><span class="num">${t('Cost / km', 'التكلفة / كم')}</span></div>
  <div class="row"><span class="mono" dir="ltr">RUH 7712</span><span>${t('Riyadh Main', 'الرياض الرئيسي')}</span><span class="util"><i style="width:82%"></i><em dir="ltr">82%</em></span><span class="num mono" dir="ltr">SAR 0.41</span></div>
  <div class="row"><span class="mono" dir="ltr">DMM 3048</span><span>${t('Dammam', 'الدمام')}</span><span class="util"><i style="width:64%"></i><em dir="ltr">64%</em></span><span class="num mono" dir="ltr">SAR 0.53</span></div>
  <div class="row"><span class="mono" dir="ltr">JED 5521</span><span>${t('Jeddah', 'جدة')}</span><span class="util"><i style="width:37%"></i><em dir="ltr">37%</em></span><span class="num mono" dir="ltr">SAR 0.88</span></div>
  <div class="row"><span class="mono" dir="ltr">RUH 0916</span><span>${t('Riyadh Main', 'الرياض الرئيسي')}</span><span class="util"><i style="width:91%"></i><em dir="ltr">91%</em></span><span class="num mono" dir="ltr">SAR 0.36</span></div>
  ${foot('Utilisation is days in service over days under contract. Illustrative figures.', 'نسبة الاستخدام هي أيام الخدمة على أيام العقد. أرقام توضيحية.')}
</div>`;

export const mockTech = `
<div class="mock" aria-label="Technician portal, illustrative">
  <div class="bar"><b>${t('My jobs · Bay 1', 'أعمالي · الخليج ١')}</b><span class="mono" dir="ltr">${t('On shift · 02:48', 'في الوردية · 02:48')}</span></div>
  <div class="row head"><span>${t('Job card', 'بطاقة العمل')}</span><span>${t('Task', 'المهمة')}</span><span>${t('Status', 'الحالة')}</span></div>
  <div class="row"><span class="mono" dir="ltr">JC-4F2A</span><span>${t('Front brake pads', 'تيل الفرامل الأمامي')}</span>${chip('In progress', 'جارٍ')}</div>
  <div class="row"><span class="mono" dir="ltr">JC-4F2A</span><span>${t('Engine oil and filter', 'زيت المحرك والفلتر')}</span>${chip('Next', 'التالي')}</div>
  <div class="row"><span class="mono" dir="ltr">JC-4F2C</span><span>${t('Waiting: BP-2210-F', 'انتظار: BP-2210-F')}</span>${chip('Parts', 'قطع', 'o')}</div>
  ${foot('Phone-first. Request parts and add a photo from the same screen.', 'مبنية للهاتف أولاً. اطلب القطع وأضف صورة من الشاشة نفسها.')}
</div>`;

export const mockSupplier = `
<div class="mock" aria-label="Supplier portal, illustrative">
  <div class="bar"><b>${t('Supplier portal · Orders', 'بوابة المورّد · الطلبات')}</b><span class="mono" dir="ltr">3 ${t('open', 'مفتوحة')}</span></div>
  <div class="row head"><span>${t('Order', 'الطلب')}</span><span>${t('Workshop', 'الورشة')}</span><span>${t('Status', 'الحالة')}</span></div>
  <div class="row"><span class="mono" dir="ltr">PO-10421</span><span>${t('Riyadh Main', 'الرياض الرئيسي')}</span>${chip('Confirm by 16:00', 'أكّد قبل ١٦:٠٠', 'o')}</div>
  <div class="row"><span class="mono" dir="ltr">PO-10418</span><span>${t('Dammam', 'الدمام')}</span>${chip('Dispatched', 'تم الشحن')}</div>
  <div class="row"><span class="mono" dir="ltr">PO-10402</span><span>${t('Jeddah', 'جدة')}</span>${chip('Delivered · invoiced', 'تم التسليم · مفوتر')}</div>
  ${foot('Catalogue, order acknowledgement, invoice submission and payment status, without a phone call.', 'الكتالوج، تأكيد الطلب، تقديم الفاتورة، وحالة الدفع، دون مكالمة هاتفية.')}
</div>`;

export const mockPhone = `
<div class="phone" role="img" aria-label="Customer app, illustrative">
  <div class="screen">
    <div class="top"><b>${t('Your Camry · RUH 4821', 'سيارتك كامري · RUH 4821')}</b><span>${t('Riyadh Main · Bay 1', 'الرياض الرئيسي · الخليج ١')}</span></div>
    <div class="body">
      <div class="card">
        <div class="kv2"><span>${t('Stage', 'المرحلة')}</span><b>${t('Estimate ready', 'عرض السعر جاهز')}</b></div>
        <div class="stages"><i class="on"></i><i class="on"></i><i class="now"></i><i></i><i></i><i></i></div>
        <div class="kv2"><span>${t('Ready by', 'جاهزة بحلول')}</span><b dir="ltr">16:30</b></div>
      </div>
      <div class="card">
        <div class="kv2"><span>${t('Front brake pads', 'تيل فرامل أمامي')}</span><b class="mono" dir="ltr">SAR 420.00</b></div>
        <div class="kv2"><span>${t('Labour, 1.5 h', 'أجرة، ١٫٥ ساعة')}</span><b class="mono" dir="ltr">SAR 210.00</b></div>
        <div class="kv2"><span>${t('VAT 15%', 'الضريبة ١٥٪')}</span><b class="mono" dir="ltr">SAR 94.50</b></div>
        <div class="kv2"><span>${t('Total', 'الإجمالي')}</span><b class="mono" dir="ltr">SAR 724.50</b></div>
        <div class="sig" aria-hidden="true"></div>
      </div>
    </div>
    <div class="cta">${t('Approve estimate', 'اعتمد عرض السعر')}</div>
    <div class="tabs"><span class="on">${t('Tracking', 'المتابعة')}</span><span>${t('Bookings', 'الحجوزات')}</span><span>${t('Garage', 'مركباتي')}</span><span>${t('Invoices', 'الفواتير')}</span></div>
  </div>
</div>`;

/* ---------------------------------------------------------------- the backbone details */
export const mockBilingual = `
<div class="mock" aria-label="Bilingual record, illustrative">
  <div class="bar"><b>${t('Job card', 'بطاقة العمل')} <span class="mono" dir="ltr">JC-4F2A</span></b><span class="mono" dir="ltr">ar · en</span></div>
  <div class="bi">
    <div><span class="lb" dir="ltr">English</span><span class="vl">Front brake pads, replace</span><span class="vl mono" dir="ltr">RUH 4821 · SAR 420.00</span></div>
    <div><span class="lb" dir="ltr">العربية</span><span class="vl arv">تيل الفرامل الأمامي، استبدال</span><span class="vl mono" dir="ltr">RUH 4821 · SAR 420.00</span></div>
  </div>
  ${foot('One row, two renderings. The plate and the amount stay Latin and are isolated, so the bidi algorithm never reorders a number.', 'صف واحد بعرضين. تبقى اللوحة والمبلغ لاتينيين ومعزولين، فلا تعيد خوارزمية الاتجاه ترتيب رقم.')}
</div>`;

export const mockHash = `
<div class="mock" aria-label="Hash chain, illustrative">
  <div class="bar"><b>${t('Invoice chain', 'سلسلة الفواتير')}</b>${chip('Immutable', 'غير قابلة للتعديل')}</div>
  <div class="kv">
    <span>${t('QR', 'رمز الاستجابة')}</span><b>${t('TLV: seller, VAT number, timestamp, total, VAT', 'TLV: البائع، الرقم الضريبي، الوقت، الإجمالي، الضريبة')}</b>
    <span>${t('This invoice', 'هذه الفاتورة')}</span><b class="mono" dir="ltr">INV-88120 · b04d…e9c2</b>
    <span>${t('Links to', 'ترتبط بـ')}</span><b class="mono" dir="ltr">INV-88119 · 9f2c…a71e</b>
    <span>${t('After issue', 'بعد الإصدار')}</span><b>${t('A correction cancels the invoice and issues a new one that references it.', 'التصحيح يلغي الفاتورة ويصدر فاتورة جديدة تشير إليها.')}</b>
  </div>
  ${foot('Break one link and the chain shows it. That is the point of the chain.', 'اكسر حلقة واحدة فتُظهر السلسلة ذلك. وهذا هو الغرض من السلسلة.')}
</div>`;

export const mockHalala = `
<div class="mock" aria-label="Halala arithmetic, illustrative">
  <div class="bar"><b>${t('How a total is computed', 'كيف يُحسب الإجمالي')}</b><span class="mono" dir="ltr">SAR · halalas</span></div>
  <div class="row head"><span>${t('Step', 'الخطوة')}</span><span class="num">${t('Stored', 'المخزَّن')}</span><span class="num">${t('Shown', 'المعروض')}</span></div>
  <div class="row"><span>${t('Parts line', 'بند القطع')}</span><span class="num mono" dir="ltr">42000</span><span class="num mono" dir="ltr">SAR 420.00</span></div>
  <div class="row"><span>${t('Labour, 1.5 h', 'أجرة، ١٫٥ ساعة')}</span><span class="num mono" dir="ltr">21000</span><span class="num mono" dir="ltr">SAR 210.00</span></div>
  <div class="row"><span>${t('VAT 15%', 'ضريبة القيمة المضافة ١٥٪')}</span><span class="num mono" dir="ltr">9450</span><span class="num mono" dir="ltr">SAR 94.50</span></div>
  <div class="row total"><span>${t('Invoice total', 'إجمالي الفاتورة')}</span><b class="num mono" dir="ltr">72450</b><b class="num mono" dir="ltr">SAR 724.50</b></div>
  ${foot('Integers until the moment of display. Rounding happens once, at the edge, so the VAT return adds up.', 'أعداد صحيحة حتى لحظة العرض. التقريب يحدث مرة واحدة عند الحافة، فيتطابق إقرار الضريبة.')}
</div>`;

export const mockAudit = `
<div class="mock" aria-label="Audit rows, illustrative">
  <div class="bar"><b>${t('Audit log', 'سجل التدقيق')} <span class="mono" dir="ltr">JC-4F2A</span></b><span class="mono" dir="ltr">3 ${t('changes', 'تغييرات')}</span></div>
  <div class="audit">
    <div class="ar-row"><i dir="ltr">11:05</i><div><b>${t('Estimate approved', 'اعتماد عرض السعر')}</b><span>${t('Actor: customer, SMS-verified · before: sent · after: approved', 'الفاعل: العميل، موثّق برسالة · قبل: مُرسل · بعد: معتمد')}</span><span class="mono" dir="ltr">req 7c41-9b02</span></div></div>
    <div class="ar-row"><i dir="ltr">11:22</i><div><b>${t('Part consumed from stock', 'صرف قطعة من المخزون')}</b><span>${t('Actor: technician · before: 12 · after: 11', 'الفاعل: الفني · قبل: ١٢ · بعد: ١١')}</span><span class="mono" dir="ltr">req 7c41-9b18</span></div></div>
    <div class="ar-row"><i dir="ltr">15:48</i><div><b>${t('Invoice issued', 'إصدار الفاتورة')}</b><span>${t('Actor: service advisor · before: draft · after: issued, immutable', 'الفاعل: مستشار الخدمة · قبل: مسودة · بعد: صادرة، غير قابلة للتعديل')}</span><span class="mono" dir="ltr">req 7c41-9c07</span></div></div>
  </div>
  ${foot('Every row is written in the same transaction as the change it describes.', 'كل سطر يُكتب في المعاملة نفسها مع التغيير الذي يصفه.')}
</div>`;

/* ---------------------------------------------------------------- security */
export const mockRoles = `
<div class="mock" aria-label="Roles and modules, illustrative">
  <div class="bar"><b>${t('Access by role', 'الوصول بحسب الدور')}</b><span class="mono" dir="ltr">14 ${t('roles', 'دوراً')} · 28 ${t('modules', 'وحدة')}</span></div>
  <div class="row head"><span>${t('Role', 'الدور')}</span><span>${t('Module', 'الوحدة')}</span><span>${t('Actions', 'الإجراءات')}</span></div>
  <div class="row"><span>${t('Owner', 'المالك')}</span><span>${t('Accounting', 'المحاسبة')}</span>${chip('View, edit, post', 'عرض، تعديل، ترحيل')}</div>
  <div class="row"><span>${t('Service advisor', 'مستشار الخدمة')}</span><span>${t('Accounting', 'المحاسبة')}</span>${chip('No access', 'بلا وصول', 'o')}</div>
  <div class="row"><span>${t('Technician', 'الفني')}</span><span>${t('Job cards', 'بطاقات العمل')}</span>${chip('View, update own', 'عرض، تحديث الخاص')}</div>
  <div class="row"><span>${t('Accountant', 'المحاسب')}</span><span>${t('Invoices', 'الفواتير')}</span>${chip('View, issue', 'عرض، إصدار')}</div>
  ${foot('Permission is per role, per module, per action. Approval ceilings are fixed for each role.', 'الصلاحية بحسب الدور، ولكل وحدة، ولكل إجراء. وسقوف الاعتماد ثابتة لكل دور.')}
</div>`;

export const mockSignin = `
<div class="mock" aria-label="Sign-in controls, illustrative">
  <div class="bar"><b>${t('Sign-in and sessions', 'تسجيل الدخول والجلسات')}</b>${chip('Per workshop', 'لكل ورشة')}</div>
  <div class="row head"><span>${t('Control', 'الضابط')}</span><span>${t('Setting', 'الإعداد')}</span><span>${t('State', 'الحالة')}</span></div>
  <div class="row"><span>${t('Password policy', 'سياسة كلمات المرور')}</span><span>${t('Length, complexity, reuse', 'الطول، التعقيد، إعادة الاستخدام')}</span>${chip('Enforced', 'مفروضة')}</div>
  <div class="row"><span>${t('SMS one-time code', 'رمز التحقق برسالة')}</span><span>${t('Sign-in and estimate approval', 'تسجيل الدخول واعتماد عرض السعر')}</span>${chip('Needs a provider', 'يحتاج مزوّداً', 'o')}</div>
  <div class="row"><span>${t('Session control', 'التحكم في الجلسات')}</span><span>${t('Expiry, revoke a device', 'الانتهاء، إلغاء جهاز')}</span>${chip('Enforced', 'مفروضة')}</div>
  ${foot('The one-time code needs an SMS provider connected at deployment; until then it is shown as unconfigured.', 'يحتاج رمز التحقق إلى مزوّد رسائل مربوط عند النشر؛ وحتى ذلك يُعرض بأنه غير مهيأ.')}
</div>`;

export const mockRetention = `
<div class="mock" aria-label="Retention and backup, illustrative">
  <div class="bar"><b>${t('Keeping the record', 'حفظ السجل')}</b><span class="mono" dir="ltr">7 ${t('years', 'سنوات')}</span></div>
  <div class="row head"><span>${t('What', 'ماذا')}</span><span>${t('How long', 'كم')}</span><span>${t('Where', 'أين')}</span></div>
  <div class="row"><span>${t('Issued invoices and their XML', 'الفواتير الصادرة وملفات XML')}</span><span>${t('Seven years', 'سبع سنوات')}</span>${chip('Archive', 'الأرشيف')}</div>
  <div class="row"><span>${t('Audit rows', 'أسطر التدقيق')}</span><span>${t('Life of the account', 'عمر الحساب')}</span>${chip('Primary', 'الأساسي')}</div>
  <div class="row"><span>${t('Daily backup', 'النسخ اليومي')}</span><span>${t('14 to 30 days by tier', '١٤ إلى ٣٠ يوماً بحسب الخطة')}</span>${chip('Restorable', 'قابل للاستعادة')}</div>
  ${foot('Export up to 50,000 invoices with every ZATCA field for the accountant’s own tools.', 'تصدير حتى ٥٠٬٠٠٠ فاتورة بكل حقول الهيئة لأدوات المحاسب.')}
</div>`;

/* ---------------------------------------------------------------- CRM, reports, HR */
export const mockReminder = `
<div class="mock" aria-label="Reminders, illustrative">
  <div class="bar"><b>${t('Service reminders', 'تذكيرات الخدمة')}</b><span class="mono" dir="ltr">4 ${t('due', 'مستحقة')}</span></div>
  <div class="row head"><span>${t('Customer', 'العميل')}</span><span>${t('Due', 'الاستحقاق')}</span><span>${t('Channel', 'القناة')}</span></div>
  <div class="row"><span class="mono" dir="ltr">RUH 4821</span><span>${t('Oil, by mileage', 'الزيت، بالمسافة')}</span>${chip('SMS', 'رسالة نصية')}</div>
  <div class="row"><span class="mono" dir="ltr">RUH 1157</span><span>${t('Brakes, by date', 'الفرامل، بالتاريخ')}</span>${chip('WhatsApp', 'واتساب')}</div>
  <div class="row"><span class="mono" dir="ltr">JED 5521</span><span>${t('Contract service', 'خدمة العقد')}</span>${chip('Email', 'بريد')}</div>
  ${foot('Written from the vehicle’s own service history. Requires configuration: each channel needs its provider connected.', 'تُكتب من سجل خدمة المركبة نفسه. يتطلب إعداداً: كل قناة تحتاج إلى مزوّدها مربوطاً.')}
</div>`;

export const mockOwner = `
<div class="mock" aria-label="Owner dashboard, illustrative">
  <div class="bar"><b>${t('Today · Riyadh Main', 'اليوم · الرياض الرئيسي')}</b><span class="mono" dir="ltr">04 Sep 2026</span></div>
  <div class="kv">
    <span>${t('Invoiced today', 'المفوتر اليوم')}</span><b class="mono" dir="ltr">SAR 18,430.00</b>
    <span>${t('VAT collected', 'الضريبة المحصلة')}</span><b class="mono" dir="ltr">SAR 2,404.30</b>
    <span>${t('Open job cards', 'بطاقات عمل مفتوحة')}</span><b class="mono" dir="ltr">11</b>
    <span>${t('Parts below minimum', 'قطع تحت الحد الأدنى')}</span><b class="mono" dir="ltr">4 / 12</b>
  </div>
  ${foot('Read from the same rows the counter writes. Nothing is re-keyed into a spreadsheet at day’s end.', 'تُقرأ من الصفوف نفسها التي يكتبها الكاونتر. لا شيء يُعاد إدخاله في جدول نهاية اليوم.')}
</div>`;
