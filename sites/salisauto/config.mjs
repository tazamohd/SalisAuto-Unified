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
           'إدارة ورش السيارات بمعيار سعودي. منصة واحدة تدير الورشة من الاستقبال إلى الفاتورة، بالعربية والإنجليزية، مع فوترة إلكترونية لهيئة الزكاة والضريبة والجمارك مدمجة فيها وسجل تدقيق واحد.'] },
  { path: 'lifecycle.html', key: 'lifecycle', title: ['The workshop lifecycle', 'دورة الورشة'],
    desc: ['Six stages on one job card: check-in, inspection, estimate, repair, quality control, delivery. Each stage gates the next.',
           'ست مراحل على بطاقة عمل واحدة: الاستقبال، الفحص، عرض السعر، الإصلاح، مراقبة الجودة، التسليم. كل مرحلة تشترط سابقتها.'] },
  { path: 'features.html', key: 'features', title: ['Thirteen domains', 'ثلاثة عشر مجالاً'],
    desc: ['Workshop, registry, finance, accounting, CRM, administration, authentication, AI, parts, call centre, reports, HR and portals on one record of the job.',
           'الورشة، السجل، المالية، المحاسبة، إدارة العملاء، الإدارة، المصادقة، الذكاء الاصطناعي، القطع، مركز الاتصال، التقارير، الموارد البشرية، والبوابات على سجل واحد للعمل.'] },
  { path: 'zatca.html', key: 'zatca', title: ['ZATCA Phase 2', 'المرحلة الثانية من الفوترة الإلكترونية'],
    desc: ['How SALIS AUTO builds ZATCA e-invoices: QR, hash chain, UBL 2.1 XML, immutable after issue, seven-year retention. Phase 2 goes live after Fatoora onboarding.',
           'كيف يبني SALIS AUTO الفواتير الإلكترونية: رمز الاستجابة، سلسلة التجزئة، XML بمعيار UBL 2.1، غير قابلة للتعديل بعد الإصدار، وحفظ لسبع سنوات. وتُفعَّل المرحلة الثانية بعد التسجيل في منصة فاتورة.'] },
  { path: 'spare-parts.html', key: 'parts', title: ['Spare Parts', 'قطع الغيار'],
    desc: ['Supplier catalogue, price comparison, purchase orders, automatic reorder and the supplier portal, inside SALIS AUTO today.',
           'كتالوج الموردين، مقارنة الأسعار، أوامر الشراء، إعادة الطلب التلقائية، وبوابة الموردين، داخل SALIS AUTO اليوم.'] },
  { path: 'store.html', key: 'store', title: ['Parts shop', 'متجر قطع الغيار'],
    desc: ['The SALIS AUTO parts shop: BMW and Toyota parts, ordered online, delivered inside Riyadh, returnable within 7 days. Riyadh only at launch.',
           'متجر قطع الغيار لسلس أوتو: قطع لبي إم دبليو وتويوتا، تطلبها أونلاين، توصلك داخل الرياض، وترجعها خلال ٧ أيام. الرياض فقط عند الإطلاق.'] },
  { path: 'fleet.html', key: 'fleet', title: ['Fleet', 'الأساطيل'],
    desc: ['Fleet accounts across branches: vehicles under contract, SLA tracking, cost per vehicle and utilisation, inside SALIS AUTO today.',
           'حسابات الأساطيل عبر الفروع: المركبات تحت العقد، اتفاقيات مستوى الخدمة، التكلفة لكل مركبة، ونسبة الاستخدام، داخل SALIS AUTO اليوم.'] },
  { path: 'customer-app.html', key: 'customer', title: ['Customer app', 'تطبيق العملاء'],
    desc: ['The customer watches the job move, approves the estimate from their phone, and keeps every invoice.',
           'يتابع العميل انتقال العمل، ويعتمد عرض السعر من هاتفه، ويحتفظ بكل فاتورة.'] },
  { path: 'portals.html', key: 'portals', title: ['Technician and supplier portals', 'بوابتا الفني والمورّد'],
    desc: ['A phone-first portal for technicians and a self-service portal for suppliers, on the same job cards and orders the workshop writes.',
           'بوابة للفنيين مبنية للهاتف أولاً وبوابة خدمة ذاتية للموردين، على بطاقات العمل والطلبات نفسها التي تكتبها الورشة.'] },
  { path: 'security.html', key: 'security', title: ['Security and data', 'الأمان والبيانات'],
    desc: ['Tenant isolation at the database level, fourteen roles over thirty-eight modules, an audit row for every change, SMS one-time codes once a provider is connected, backups and seven-year retention.',
           'عزل كل ورشة على مستوى قاعدة البيانات، وأربعة عشر دوراً على ثماني وثلاثين وحدة، وسطر تدقيق لكل تغيير، ورموز تحقق برسائل نصية عند ربط مزوّد، ونسخ احتياطي وحفظ لسبع سنوات.'] },
  { path: 'roles.html', key: 'roles', title: ['Roles and permissions', 'الأدوار والصلاحيات'],
    desc: ['Fourteen roles across thirty-eight permission modules, each with its scope and its fixed approval ceiling in SAR.',
           'أربعة عشر دوراً عبر ثماني وثلاثين وحدة صلاحيات، لكل دور نطاقه وسقف اعتماده الثابت بالريال.'] },
  { path: 'onboarding.html', key: 'onboarding', title: ['Getting started', 'البدء'],
    desc: ['The first week, session by session: what each role learns on each day, the three tasks they complete, and the check that says they passed.',
           'الأسبوع الأول جلسةً جلسة: ما يتعلمه كل دور في كل يوم، والمهام الثلاث التي ينجزها، والتحقق الذي يقول إنه اجتاز.'] },
  { path: 'support.html', key: 'support', title: ['Support', 'الدعم'],
    desc: ['Response times, uptime and backup by tier, what to send when something is wrong, and where the training material lives.',
           'أزمنة الرد والتوافر والنسخ الاحتياطي بحسب الخطة، وما ترسله عند وجود خلل، وأين توجد مواد التدريب.'] },
  { path: 'roadmap.html', key: 'roadmap', title: ['Where it stands', 'أين يقف'],
    desc: ['What is built and tested, what needs a provider connected at deployment, what is a preview, and what is planned. No dates.',
           'ما هو مبني ومُختبَر، وما يحتاج مزوّداً عند النشر، وما هو معاينة، وما هو مخطط. بلا تواريخ.'] },
  { path: 'faq.html', key: 'faq', title: ['Questions', 'الأسئلة'],
    desc: ['Every question asked before a demo, in one place: buying, the product, compliance, data, and what still needs configuration.',
           'كل سؤال يُطرح قبل العرض التوضيحي في مكان واحد: الشراء، والمنتج، والامتثال، والبيانات، وما يحتاج إلى إعداد.'] },
  { path: 'partners.html', key: 'partners', title: ['Partners', 'الشركاء'],
    desc: ['Three ways to work with SALIS AUTO: referral, reseller and implementation. Terms are agreed in writing, not published.',
           'ثلاث طرق للعمل مع SALIS AUTO: الإحالة، وإعادة البيع، والتنفيذ. وتُتفق الشروط كتابةً ولا تُنشر.'] },
  { path: 'press.html', key: 'press', title: ['Press', 'الإعلام'],
    desc: ['Boilerplate in three lengths, the taglines, the logo files, the facts with their sources, and who to write to.',
           'نص تعريفي بثلاثة أطوال، والشعارات النصية، وملفات الشعار، والحقائق مع مصادرها، ولمن تكتب.'] },
  { path: 'pricing.html', key: 'pricing', title: ['Pricing', 'الأسعار'],
    desc: ['Starter, Professional and Enterprise. Monthly or annual, in SAR, with the modules each tier includes stated line by line.',
           'البداية، الاحترافية، والمؤسسات. شهرياً أو سنوياً، بالريال، مع الوحدات التي تشملها كل خطة سطراً بسطر.'] },
  { path: 'about.html', key: 'about', title: ['About SALIS AUTO', 'عن SALIS AUTO'],
    desc: ['Built in Riyadh for Saudi workshops. SALIS Garage, one of four SALISCO product lines on one backbone.',
           'مبني في الرياض للورش السعودية. SALIS Garage، واحد من أربعة خطوط منتجات ساليسكو على أساس واحد.'] },
  { path: 'founding-workshops.html', key: 'founding', title: ['Founding workshops', 'الورش المؤسِّسة'],
    desc: ['An interest list for the first workshops to run SALIS AUTO once it is in production. No price, no date, no obligation.',
           'قائمة اهتمام لأول الورش التي تشغّل SALIS AUTO حين يُطلق. بلا سعر، ولا موعد، ولا التزام.'] },
  { path: 'contact.html', key: 'contact', title: ['Contact SALIS AUTO', 'تواصل مع SALIS AUTO'],
    desc: ['Email, the demo booking page, sign-in, and the SALIS AUTO accounts on LinkedIn, X, Instagram and YouTube.',
           'البريد، صفحة حجز العرض، تسجيل الدخول، وحسابات SALIS AUTO على لينكدإن وإكس وإنستغرام ويوتيوب.'] },
];

export const PRODUCT_KEYS = ['lifecycle', 'features', 'zatca', 'parts', 'fleet', 'customer', 'portals', 'security', 'roles'];
export const START_KEYS = ['onboarding', 'support', 'roadmap', 'faq', 'founding', 'resources'];
export const COMPANY_KEYS = ['about', 'partners', 'press', 'contact'];
export const PRODUCT_MENU = [
  ['lifecycle.html', 'lifecycle', 'The lifecycle', 'دورة الورشة', 'Check-in to delivery', 'من الاستقبال إلى التسليم'],
  ['features.html', 'features', 'Thirteen domains', 'ثلاثة عشر مجالاً', 'Every module, one record', 'كل الوحدات، سجل واحد'],
  ['zatca.html', 'zatca', 'ZATCA Phase 2', 'الفوترة الإلكترونية', 'QR, hash chain, retention', 'رمز الاستجابة، سلسلة التجزئة، الحفظ'],
  ['spare-parts.html', 'parts', 'Spare Parts', 'قطع الغيار', 'Supplier network and reorder', 'شبكة الموردين وإعادة الطلب'],
  ['fleet.html', 'fleet', 'Fleet', 'الأساطيل', 'Contract vehicles across branches', 'مركبات العقود عبر الفروع'],
  ['customer-app.html', 'customer', 'Customer app', 'تطبيق العملاء', 'Approve from the phone', 'الاعتماد من الهاتف'],
  ['portals.html', 'portals', 'Portals', 'البوابات', 'Technician and supplier', 'الفني والمورّد'],
  ['security.html', 'security', 'Security and data', 'الأمان والبيانات', 'Isolation, roles, audit', 'العزل، الأدوار، التدقيق'],
  ['roles.html', 'roles', 'Roles and permissions', 'الأدوار والصلاحيات', 'Fourteen roles, fixed ceilings', 'أربعة عشر دوراً، وسقوف ثابتة'],
];

/** "Getting started": what a workshop reads once it is interested. */
export const START_MENU = [
  ['onboarding.html', 'onboarding', 'Getting started', 'البدء', 'The first week, day by day', 'الأسبوع الأول يوماً بيوم'],
  ['support.html', 'support', 'Support', 'الدعم', 'Response times and uptime', 'أزمنة الرد والتوافر'],
  ['roadmap.html', 'roadmap', 'Where it stands', 'أين يقف', 'Status on every line, no dates', 'الحالة على كل سطر، بلا تواريخ'],
  ['faq.html', 'faq', 'Questions', 'الأسئلة', 'Everything asked before a demo', 'كل ما يُسأل قبل العرض'],
  ['founding-workshops.html', 'founding', 'Founding workshops', 'الورش المؤسِّسة', 'Join the interest list', 'انضم لقائمة الاهتمام'],
  ['resources/index.html', 'resources', 'Resources', 'المصادر', 'Training, manuals, media kit', 'التدريب، والأدلة، وعدة الوسائط'],
];

/** "Company": who we are and how to work with us. */
export const COMPANY_MENU = [
  ['about.html', 'about', 'About', 'عن المنتج', 'Built in Riyadh, one of four lines', 'مبني في الرياض، واحد من أربعة خطوط'],
  ['partners.html', 'partners', 'Partners', 'الشركاء', 'Referral, reseller, implementation', 'الإحالة، وإعادة البيع، والتنفيذ'],
  ['press.html', 'press', 'Press', 'الإعلام', 'Boilerplate, logos, the facts', 'النص التعريفي، والشعارات، والحقائق'],
  ['contact.html', 'contact', 'Contact', 'تواصل', 'Email, demo, sign in', 'البريد، والعرض، وتسجيل الدخول'],
];
