// SALIS AUTO site — addresses and the page list. One place to change a domain or add a page.
export const SITE = 'https://salisauto.app';
export const APP = 'https://app.salisauto.app';
export const DEMO = `${APP}/public-portal/book-demo`;
export const SIGNIN = `${APP}/login`;
export const FAMILY = 'https://salisco.com';
export const MAIL = 'info@salisauto.app';

export const PAGES = [
  { path: 'index.html', key: 'home', title: ['SALIS AUTO', 'SALIS AUTO'],
    desc: ['Workshop management, Saudi standard. One platform runs the workshop from check-in to invoice, in Arabic and English, with ZATCA e-invoicing built in and one audit trail.',
           'إدارة ورش السيارات بمعيار سعودي. منصة واحدة تدير الورشة من الاستقبال إلى الفاتورة، بالعربية والإنجليزية، مع فوترة إلكترونية متوافقة مع الهيئة وسجل تدقيق واحد.'] },
  { path: 'lifecycle.html', key: 'lifecycle', title: ['The workshop lifecycle', 'دورة الورشة'],
    desc: ['Six stages on one job card: check-in, inspection, estimate, repair, quality control, delivery. Each stage gates the next.',
           'ست مراحل على بطاقة عمل واحدة: الاستقبال، الفحص، عرض السعر، الإصلاح، مراقبة الجودة، التسليم. كل مرحلة تشترط سابقتها.'] },
  { path: 'features.html', key: 'features', title: ['Thirteen domains', 'ثلاثة عشر مجالاً'],
    desc: ['Workshop, registry, finance, accounting, CRM, administration, authentication, AI, parts, call centre, reports, HR and portals on one record of the job.',
           'الورشة، السجل، المالية، المحاسبة، إدارة العملاء، الإدارة، المصادقة، الذكاء الاصطناعي، القطع، مركز الاتصال، التقارير، الموارد البشرية، والبوابات على سجل واحد للعمل.'] },
  { path: 'zatca.html', key: 'zatca', title: ['ZATCA Phase 2', 'المرحلة الثانية من الفوترة الإلكترونية'],
    desc: ['How SALIS AUTO issues ZATCA Phase 2 e-invoices: QR, hash chain, UBL 2.1 XML, immutable after issue, seven-year retention.',
           'كيف يصدر SALIS AUTO فواتير المرحلة الثانية: رمز الاستجابة، سلسلة التجزئة، XML بمعيار UBL 2.1، غير قابلة للتعديل بعد الإصدار، وحفظ لسبع سنوات.'] },
  { path: 'spare-parts.html', key: 'parts', title: ['Spare Parts', 'قطع الغيار'],
    desc: ['Supplier catalogue, price comparison, purchase orders, automatic reorder and the supplier portal, inside SALIS AUTO today.',
           'كتالوج الموردين، مقارنة الأسعار، أوامر الشراء، إعادة الطلب التلقائية، وبوابة الموردين، داخل SALIS AUTO اليوم.'] },
  { path: 'fleet.html', key: 'fleet', title: ['Fleet', 'الأساطيل'],
    desc: ['Fleet accounts across branches: vehicles under contract, SLA tracking, cost per vehicle and utilisation, inside SALIS AUTO today.',
           'حسابات الأساطيل عبر الفروع: المركبات تحت العقد، اتفاقيات مستوى الخدمة، التكلفة لكل مركبة، ونسبة الاستخدام، داخل SALIS AUTO اليوم.'] },
  { path: 'customer-app.html', key: 'customer', title: ['Customer app', 'تطبيق العملاء'],
    desc: ['The customer watches the job move, approves the estimate from their phone with an SMS-verified signature, and keeps every invoice.',
           'يتابع العميل انتقال العمل، ويعتمد عرض السعر من هاتفه بتوقيع موثّق برسالة نصية، ويحتفظ بكل فاتورة.'] },
  { path: 'portals.html', key: 'portals', title: ['Technician and supplier portals', 'بوابتا الفني والمورّد'],
    desc: ['A phone-first portal for technicians and a self-service portal for suppliers, on the same job cards and orders the workshop writes.',
           'بوابة للفنيين مبنية للهاتف أولاً وبوابة خدمة ذاتية للموردين، على بطاقات العمل والطلبات نفسها التي تكتبها الورشة.'] },
  { path: 'security.html', key: 'security', title: ['Security and data', 'الأمان والبيانات'],
    desc: ['Tenant isolation at the database level, fourteen roles over twenty-eight modules, an audit row for every change, SMS one-time codes, backups and seven-year retention.',
           'عزل كل ورشة على مستوى قاعدة البيانات، وأربعة عشر دوراً على ثمانٍ وعشرين وحدة، وسطر تدقيق لكل تغيير، ورموز تحقق برسائل نصية، ونسخ احتياطي وحفظ لسبع سنوات.'] },
  { path: 'pricing.html', key: 'pricing', title: ['Pricing', 'الأسعار'],
    desc: ['Starter, Professional and Enterprise. Monthly or annual, in SAR, with the modules each tier includes stated line by line.',
           'البداية، الاحترافية، والمؤسسات. شهرياً أو سنوياً، بالريال، مع الوحدات التي تشملها كل خطة سطراً بسطر.'] },
  { path: 'about.html', key: 'about', title: ['About SALIS AUTO', 'عن SALIS AUTO'],
    desc: ['Built in Riyadh for Saudi workshops. SALIS Garage, one of four SALISCO product lines on one backbone.',
           'مبني في الرياض للورش السعودية. SALIS Garage، واحد من أربعة خطوط منتجات ساليسكو على أساس واحد.'] },
  { path: 'contact.html', key: 'contact', title: ['Contact SALIS AUTO', 'تواصل مع SALIS AUTO'],
    desc: ['Email, the demo booking page, sign-in, and the SALIS AUTO accounts on LinkedIn, X, Instagram and YouTube.',
           'البريد، صفحة حجز العرض، تسجيل الدخول، وحسابات SALIS AUTO على لينكدإن وإكس وإنستغرام ويوتيوب.'] },
];

export const PRODUCT_KEYS = ['lifecycle', 'features', 'zatca', 'parts', 'fleet', 'customer', 'portals', 'security'];
export const PRODUCT_MENU = [
  ['lifecycle.html', 'lifecycle', 'The lifecycle', 'دورة الورشة', 'Check-in to delivery', 'من الاستقبال إلى التسليم'],
  ['features.html', 'features', 'Thirteen domains', 'ثلاثة عشر مجالاً', 'Every module, one record', 'كل الوحدات، سجل واحد'],
  ['zatca.html', 'zatca', 'ZATCA Phase 2', 'الفوترة الإلكترونية', 'QR, hash chain, retention', 'رمز الاستجابة، سلسلة التجزئة، الحفظ'],
  ['spare-parts.html', 'parts', 'Spare Parts', 'قطع الغيار', 'Supplier network and reorder', 'شبكة الموردين وإعادة الطلب'],
  ['fleet.html', 'fleet', 'Fleet', 'الأساطيل', 'Contract vehicles across branches', 'مركبات العقود عبر الفروع'],
  ['customer-app.html', 'customer', 'Customer app', 'تطبيق العملاء', 'Approve from the phone', 'الاعتماد من الهاتف'],
  ['portals.html', 'portals', 'Portals', 'البوابات', 'Technician and supplier', 'الفني والمورّد'],
  ['security.html', 'security', 'Security and data', 'الأمان والبيانات', 'Isolation, roles, audit', 'العزل، الأدوار، التدقيق'],
];
