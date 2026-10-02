// Sales / company presentation (EN and AR) and the reusable PowerPoint template (.potx source).
//   node office/deck_build.mjs payload.json
// Everything is native PowerPoint: text boxes, shapes, tables and slide masters — no slide is a
// flattened picture. Product screenshots are real UI on demo data. Capability and integration
// statements follow handoff/CLAIMS_EVIDENCE.md; results and testimonials are labelled fictional.
import fs from "fs";
import path from "path";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const PptxGenJS = require("pptxgenjs");

const P = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const T = P.tokens; const SHOT = P.shots; const OUT = P.out;
const W = 13.333, H = 7.5;
const F = { en: { head: "Montserrat", body: "Inter" }, ar: { head: "Noto Sans Arabic", body: "Noto Sans Arabic" } };

const TXT = {
  en: {
    cover_kicker: "SALES PRESENTATION", cover_title: "Workshop management,\nbuilt for Saudi workshops.",
    cover_sub: "SALIS AUTO by SALISCO · Pre-launch product overview", cover_note: "Contact details in this deck are SAMPLE data.",
    over_t: "Company overview", over_lead: "SALISCO builds SALIS AUTO: one bilingual system for running an automotive workshop — from the vehicle arriving to the invoice and the ledger.",
    over_pts: [["What it is", "A web-based workshop management system with customer, technician, supplier and kiosk portals."], ["Who it is for", "Independent workshops, multi-branch service centres and fleet operators in Saudi Arabia."], ["Where it stands", "Built and tested — pre-launch. No production deployment yet; pilots are being planned."]],
    prob_t: "The problem workshops tell us about", prob_pts: [["Paper job cards", "Status lives in one person's head or on a clipboard, so the team works from different versions."], ["Constant status calls", "Customers phone to ask where their car is because nobody tells them."], ["Slow estimate approvals", "Work waits while advisors chase the customer for a yes."], ["VAT and invoicing effort", "Invoices are retyped from job cards, and every manual step is a chance for error."]],
    prob_note: "Common workshop pain points from discovery conversations — not measured statistics.",
    sol_t: "One system from check-in to invoice", sol_pts: ["Job cards that follow an enforced stage flow", "Estimates with spending limits and customer approval", "Inspections with findings and photos", "VAT invoices in integer halalas, posted to a double-entry ledger", "Parts, inventory and procurement", "Arabic-first interface, right to left by default"],
    cap_t: "Verified product capabilities", cap_h: ["Capability", "What it does", "Status"],
    cap: [["Job cards", "Enforced stages: check-in → inspection → estimate → repair → QC → delivery", "Built & tested"], ["Appointments", "Booking, bay planning, reminders (sending needs a messaging provider)", "Built & tested"], ["Estimates & approvals", "Role spending limits, separation of duties, customer approval screen", "Built & tested"], ["Inspections", "Checklists, findings and photo evidence", "Built & tested"], ["Invoicing", "VAT invoices, credit and debit notes, integer halalas", "Built & tested"], ["Inventory & procurement", "Stock, receiving, supplier orders", "Built & tested"], ["Accounting", "Double-entry postings from invoices, payments, goods receipt", "Built & tested"], ["Roles & permissions", "14 business roles across 34 permission modules", "Built & tested"]],
    cap_note: "Status is pre-launch: implemented and tested against PostgreSQL in CI; not yet running for paying customers.",
    flow_t: "Workshop workflow", flow: ["Check-in", "Inspection", "Estimate", "Repair", "Quality check", "Delivery", "Invoice"],
    flow_note: "The stage order is enforced by the system: a role cannot skip quality check, and failed QC returns the job to repair.",
    use_t: "The product, as it looks today", use_note: "Real product screens running on demo data.",
    int_t: "Integrations — verified status", int_h: ["Integration", "Status"],
    integ: [["ZATCA e-invoicing Phase 1 (QR, hash chain)", "Implemented", "ok"], ["ZATCA Phase 2 (UBL, XAdES, clearance)", "Built; tested against a mock — pending Fatoora onboarding and tax-adviser sign-off", "pending"], ["SMS / OTP", "Planned — no provider connected", "planned"], ["WhatsApp messaging", "Planned — adapter is mock only", "planned"], ["Payment gateways", "Planned — no adapter yet", "planned"], ["VIN decoding", "Implemented (offline)", "ok"], ["Accounting software", "Generic CSV export only", "planned"]],
    int_note: "No partnerships or certifications are claimed.",
    impl_t: "Implementation approach", impl: [["1 · Discovery", "Map your branches, roles, services and document numbering."], ["2 · Setup", "Configure the organisation, users, price lists; import customers, vehicles and parts."], ["3 · Pilot", "One branch runs live job cards end to end with on-site support."], ["4 · Rollout", "Remaining branches, training by role, review after 30 days."]],
    impl_note: "Proposed approach (SAMPLE). Timelines are agreed per customer.",
    res_t: "Illustrative results", res_h: ["Metric", "Before", "After"], res_label: "FICTIONAL SAMPLE — ILLUSTRATIVE SCENARIO, NOT MEASURED. REPLACE BEFORE PUBLICATION.",
    tst_t: "What a customer story could look like", tst_label: "FICTIONAL SAMPLE TESTIMONIAL — REPLACE BEFORE PUBLICATION",
    cta_t: "Talk to sales", cta_sub: "See SALIS AUTO on your own workflow, and plan a pilot branch.", cta_lines: ["Sales", "Phone", "Website"],
    slide: "Slide",
  },
  ar: {
    cover_kicker: "عرض تقديمي للمبيعات", cover_title: "إدارة ورش السيارات،\nمصمَّمة للورش السعودية.",
    cover_sub: "سلس أوتو من ساليسكو · نظرة عامة على المنتج قبل الإطلاق", cover_note: "بيانات التواصل في هذا العرض تجريبية.",
    over_t: "نبذة عن الشركة", over_lead: "تطوّر ساليسكو منتج سلس أوتو: نظام واحد ثنائي اللغة لتشغيل ورشة السيارات — من وصول المركبة إلى الفاتورة والقيود المحاسبية.",
    over_pts: [["ما هو", "نظام لإدارة الورش عبر الويب، مع بوابات للعملاء والفنيين والموردين وأجهزة الاستقبال الذاتي."], ["لمن", "الورش المستقلة، ومراكز الخدمة متعددة الفروع، ومشغّلو الأساطيل في المملكة."], ["أين نحن الآن", "مبني ومُختبَر — قبل الإطلاق. لا يوجد تشغيل إنتاجي بعد، ونخطط للتجارب الأولى."]],
    prob_t: "المشكلات التي تخبرنا بها الورش", prob_pts: [["بطاقات عمل ورقية", "الحالة في ذهن شخص واحد أو على لوح، فيعمل الفريق بنسخ مختلفة."], ["اتصالات متكررة عن الحالة", "يتصل العملاء ليسألوا عن سياراتهم لأن أحدًا لا يخبرهم."], ["بطء اعتماد التقديرات", "يتوقف العمل بينما يلاحق المستشار العميل للموافقة."], ["جهد الضريبة والفوترة", "تُعاد كتابة الفواتير من بطاقات العمل، وكل خطوة يدوية فرصة للخطأ."]],
    prob_note: "مشكلات شائعة من محادثات الاستكشاف — وليست إحصاءات مقيسة.",
    sol_t: "نظام واحد من الاستقبال إلى الفاتورة", sol_pts: ["بطاقات عمل تتبع مراحل إلزامية", "تقديرات بحدود صرف وموافقة العميل", "فحوص بالنتائج والصور", "فواتير ضريبية بالهللة، تُرحَّل إلى قيود مزدوجة", "القطع والمخزون والمشتريات", "واجهة عربية أولًا، من اليمين إلى اليسار افتراضيًا"],
    cap_t: "قدرات المنتج المتحقَّق منها", cap_h: ["القدرة", "ماذا تفعل", "الحالة"],
    cap: [["بطاقات العمل", "مراحل إلزامية: الاستقبال ثم الفحص ثم التقدير ثم الإصلاح ثم الجودة ثم التسليم", "مبني ومُختبَر"], ["المواعيد", "الحجز وتخطيط المساحات والتذكيرات (الإرسال يتطلب مزوّد رسائل)", "مبني ومُختبَر"], ["التقديرات والاعتمادات", "حدود صرف حسب الدور، وفصل المهام، وشاشة موافقة العميل", "مبني ومُختبَر"], ["الفحوص", "قوائم فحص ونتائج وصور", "مبني ومُختبَر"], ["الفوترة", "فواتير ضريبية وإشعارات دائنة ومدينة بالهللة", "مبني ومُختبَر"], ["المخزون والمشتريات", "المخزون والاستلام وطلبات الموردين", "مبني ومُختبَر"], ["المحاسبة", "قيود مزدوجة من الفواتير والمدفوعات والاستلام", "مبني ومُختبَر"], ["الأدوار والصلاحيات", "١٤ دورًا عبر ٣٤ وحدة صلاحيات", "مبني ومُختبَر"]],
    cap_note: "الحالة: قبل الإطلاق — منفَّذ ومُختبَر على PostgreSQL في التكامل المستمر، ولا يعمل لعملاء بعد.",
    flow_t: "سير العمل في الورشة", flow: ["الاستقبال", "الفحص", "التقدير", "الإصلاح", "فحص الجودة", "التسليم", "الفاتورة"],
    flow_note: "ترتيب المراحل يفرضه النظام: لا يتخطى أي دور فحص الجودة، ويعيد الفحص الفاشل العمل إلى الإصلاح.",
    use_t: "المنتج كما يبدو اليوم", use_note: "شاشات حقيقية من المنتج تعمل على بيانات تجريبية.",
    int_t: "التكاملات — الحالة المتحقَّق منها", int_h: ["التكامل", "الحالة"],
    integ: [["الفوترة الإلكترونية — المرحلة الأولى (رمز الاستجابة وسلسلة التجزئة)", "منفَّذ", "ok"], ["الفوترة الإلكترونية — المرحلة الثانية", "مبني ومُختبَر على محاكاة — بانتظار الربط مع فاتورة واعتماد مستشار ضريبي", "pending"], ["الرسائل النصية ورموز التحقق", "مخطط — لا يوجد مزوّد متصل", "planned"], ["رسائل واتساب", "مخطط — محاكاة فقط", "planned"], ["بوابات الدفع", "مخطط — لا يوجد ربط بعد", "planned"], ["فك رموز رقم الهيكل", "منفَّذ (دون اتصال)", "ok"], ["برامج المحاسبة", "تصدير CSV عام فقط", "planned"]],
    int_note: "لا نَدّعي أي شراكات أو شهادات.",
    impl_t: "منهجية التطبيق", impl: [["١ · الاستكشاف", "نرسم الفروع والأدوار والخدمات وترقيم المستندات."], ["٢ · الإعداد", "تهيئة المنشأة والمستخدمين وقوائم الأسعار، واستيراد العملاء والمركبات والقطع."], ["٣ · التجربة", "فرع واحد يشغّل بطاقات العمل كاملة بدعم ميداني."], ["٤ · التعميم", "بقية الفروع، وتدريب حسب الدور، ومراجعة بعد ٣٠ يومًا."]],
    impl_note: "منهجية مقترحة (عيّنة). يُتفق على المدد مع كل عميل.",
    res_t: "نتائج توضيحية", res_h: ["المؤشر", "قبل", "بعد"], res_label: "نموذج خيالي — سيناريو توضيحي غير مقيس. يُستبدل قبل النشر.",
    tst_t: "كيف قد تبدو قصة عميل", tst_label: "شهادة عميل خيالية — تُستبدل قبل النشر",
    cta_t: "تحدّث مع المبيعات", cta_sub: "شاهد سلس أوتو على سير عملك، وخطّط لتجربة في فرع واحد.", cta_lines: ["المبيعات", "الهاتف", "الموقع"],
    slide: "شريحة",
  },
};

// Arabic tables: mirror the column order (first logical column on the right). Table-level RTL
// is not honoured by every renderer, so the order is explicit and each cell is right-aligned RTL.
function rtlTable(rows, colW, ar) {
  if (!ar) return { rows, colW };
  return { rows: rows.map((r) => [...r].reverse().map((c) => ({ text: c.text, options: { ...(c.options || {}), align: "right", rtlMode: true } }))), colW: [...colW].reverse() };
}
function build(lang, mode) {
  const ar = lang === "ar"; const tx = TXT[lang]; const f = F[lang];
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE"; pptx.rtlMode = ar;
  pptx.author = "SALISCO"; pptx.company = "SALISCO"; pptx.title = `SALIS AUTO — ${ar ? "عرض المبيعات" : "Sales presentation"}`;
  pptx.theme = { headFontFace: f.head, bodyFontFace: f.body };
  const X = (x, w) => (ar ? W - x - w : x);
  const al = ar ? "right" : "left";
  const base = { fontFace: f.body, color: T.body, rtlMode: ar, lang: ar ? "ar-SA" : "en-US", align: al, valign: "top" };
  // ---- masters
  pptx.defineSlideMaster({ title: "SALIS_COVER", background: { color: T.navy },
    objects: [{ rect: { x: 0, y: H - 0.12, w: W, h: 0.12, fill: { color: T.blue } } }, { rect: { x: 0, y: H - 0.12, w: W * 0.45, h: 0.12, fill: { color: T.bright } } }] });
  pptx.defineSlideMaster({ title: "SALIS_CONTENT", background: { color: "FFFFFF" },
    objects: [{ rect: { x: 0, y: 0, w: W, h: 0.09, fill: { color: T.blue } } },
      { image: { x: X(0.55, 1.05), y: H - 0.66, w: 1.05, h: 0.735, path: P.logo } },
      { line: { x: 0.55, y: H - 0.78, w: W - 1.1, h: 0, line: { color: T.border, width: 0.75 } } },
      { placeholder: { options: { name: "title", type: "title", x: X(0.55, W - 1.1), y: 0.35, w: W - 1.1, h: 0.8, fontFace: f.head, fontSize: 28, bold: true, color: T.navy, align: al, rtlMode: ar }, text: "" } }],
    slideNumber: { x: X(W - 1.2, 0.65), y: H - 0.55, w: 0.65, h: 0.3, fontFace: f.body, fontSize: 9, color: T.muted, align: ar ? "left" : "right" } });
  pptx.defineSlideMaster({ title: "SALIS_STATEMENT", background: { color: T.page },
    objects: [{ rect: { x: X(0, 0.18), y: 0, w: 0.18, h: H, fill: { color: T.orange } } }],
    slideNumber: { x: X(W - 1.2, 0.65), y: H - 0.55, w: 0.65, h: 0.3, fontFace: f.body, fontSize: 9, color: T.muted, align: ar ? "left" : "right" } });

  const C = P.company; const ph = (s, p) => (mode === "template" ? p : s);
  const label = (s, x, y, w, color, txt) => s.addText(txt, { ...base, x: X(x, w), y, w, h: 0.32, fontSize: 9.5, bold: true, color, fontFace: f.body });
  const sampleTag = (s, txt) => s.addText(txt, { ...base, x: X(0.55, W - 1.1), y: H - 1.25, w: W - 1.1, h: 0.35, fontSize: 10, bold: true, color: T.orange });

  // 1 cover
  let s = pptx.addSlide({ masterName: "SALIS_COVER" });
  s.addImage({ path: P.logo_rev, x: X(0.8, 2.6), y: 0.75, w: 2.6, h: 1.82 });
  s.addText(tx.cover_kicker, { ...base, x: X(0.8, 9), y: 3.0, w: 9, h: 0.4, fontSize: 12, bold: true, color: T.bright, charSpacing: ar ? 0 : 3 });
  s.addText(ph(tx.cover_title, ar ? "[عنوان العرض]" : "[Presentation title]"), { ...base, x: X(0.8, 11), y: 3.45, w: 11, h: 1.8, fontFace: f.head, fontSize: 40, bold: true, color: "FFFFFF" });
  s.addText(ph(tx.cover_sub, ar ? "[العنوان الفرعي]" : "[Subtitle]"), { ...base, x: X(0.8, 11), y: 5.35, w: 11, h: 0.5, fontSize: 16, color: T.ring });
  s.addText(tx.cover_note, { ...base, x: X(0.8, 11), y: 6.55, w: 11, h: 0.35, fontSize: 10, color: T.faint });
  s.addNotes("Cover. Keep the title to two lines. The logo is the original artwork — do not recolour or stretch it.");

  // 2 overview
  s = pptx.addSlide({ masterName: "SALIS_CONTENT" });
  s.addText(tx.over_t, { placeholder: "title" });
  s.addText(ph(tx.over_lead, ar ? "[جملة تعريفية]" : "[One-sentence company description]"), { ...base, x: X(0.55, 12.2), y: 1.25, w: 12.2, h: 0.95, fontSize: 18, color: T.heading });
  tx.over_pts.forEach(([h, b], i) => {
    const x = 0.55 + i * 4.15;
    s.addShape(pptx.ShapeType.roundRect, { x: X(x, 3.95), y: 2.45, w: 3.95, h: 3.6, fill: { color: T.page }, line: { color: T.border, width: 0.75 }, rectRadius: 0.12 });
    s.addShape(pptx.ShapeType.rect, { x: X(x + 0.3, 0.6), y: 2.75, w: 0.6, h: 0.08, fill: { color: i === 2 ? T.orange : T.blue }, line: { type: "none" } });
    s.addText(h, { ...base, x: X(x + 0.3, 3.35), y: 2.95, w: 3.35, h: 0.5, fontFace: f.head, fontSize: 17, bold: true, color: T.navy });
    s.addText(ph(b, ar ? "[نص]" : "[Text]"), { ...base, x: X(x + 0.3, 3.35), y: 3.5, w: 3.35, h: 2.3, fontSize: 14 });
  });

  // 3 problem
  s = pptx.addSlide({ masterName: "SALIS_CONTENT" });
  s.addText(tx.prob_t, { placeholder: "title" });
  tx.prob_pts.forEach(([h, b], i) => {
    const x = 0.55 + (i % 2) * 6.2, y = 1.45 + Math.floor(i / 2) * 2.35;
    s.addText(String(i + 1).padStart(2, "0"), { ...base, x: X(x, 0.9), y, w: 0.9, h: 0.7, fontFace: "Montserrat", fontSize: 30, bold: true, color: T.bright, align: al });
    s.addText(h, { ...base, x: X(x + 1.0, 4.9), y: y + 0.05, w: 4.9, h: 0.5, fontFace: f.head, fontSize: 18, bold: true, color: T.navy });
    s.addText(b, { ...base, x: X(x + 1.0, 4.9), y: y + 0.6, w: 4.9, h: 1.3, fontSize: 14 });
  });
  s.addText(tx.prob_note, { ...base, x: X(0.55, 12.2), y: 6.25, w: 12.2, h: 0.35, fontSize: 10, italic: true, color: T.muted });

  // 4 solution
  s = pptx.addSlide({ masterName: "SALIS_CONTENT" });
  s.addText(tx.sol_t, { placeholder: "title" });
  s.addText(tx.sol_pts.map((t) => ({ text: t, options: { bullet: { indent: 18 }, breakLine: true } })), { ...base, x: X(0.55, 5.4), y: 1.4, w: 5.4, h: 4.6, fontSize: 15, paraSpaceAfter: 9, color: T.heading });
  s.addShape(pptx.ShapeType.roundRect, { x: X(6.3, 6.5), y: 1.35, w: 6.5, h: 4.3, fill: { color: T.page }, line: { color: T.border, width: 0.75 }, rectRadius: 0.08 });
  s.addImage({ path: SHOT[lang].dashboard, x: X(6.45, 6.2), y: 1.5, w: 6.2, h: 3.875 });
  s.addText(tx.use_note, { ...base, x: X(6.3, 6.5), y: 5.75, w: 6.5, h: 0.3, fontSize: 9.5, italic: true, color: T.muted });

  // 5 capabilities table
  s = pptx.addSlide({ masterName: "SALIS_CONTENT" });
  s.addText(tx.cap_t, { placeholder: "title" });
  const hd = (t) => ({ text: t, options: { bold: true, color: "FFFFFF", fill: { color: T.navy }, fontFace: f.body, fontSize: 11 } });
  const rows = [tx.cap_h.map(hd), ...tx.cap.map(([a, b, c]) => [{ text: a, options: { bold: true, color: T.navy } }, { text: b }, { text: c, options: { color: T.blue, bold: true } }])];
  const tA = rtlTable(rows, [2.7, 7.4, 2.1], ar);
  s.addTable(tA.rows, { x: X(0.55, 12.2), y: 1.3, w: 12.2, colW: tA.colW, fontFace: f.body, fontSize: 11, color: T.body, align: al, valign: "middle",
    border: { type: "solid", pt: 0.75, color: T.border }, rowH: 0.47, fill: { color: "FFFFFF" } });
  s.addText(tx.cap_note, { ...base, x: X(0.55, 12.2), y: 6.0, w: 12.2, h: 0.5, fontSize: 10, italic: true, color: T.muted });

  // 6 workflow (native shapes + arrows)
  s = pptx.addSlide({ masterName: "SALIS_CONTENT" });
  s.addText(tx.flow_t, { placeholder: "title" });
  const n = tx.flow.length, bw = 1.5, gap = (12.2 - n * bw) / (n - 1);
  tx.flow.forEach((t, i) => {
    const x = 0.55 + i * (bw + gap);
    const last = i === n - 1;
    s.addShape(pptx.ShapeType.roundRect, { x: X(x, bw), y: 2.6, w: bw, h: 1.25, fill: { color: last ? T.orange : i % 2 ? T.blue : T.navy }, line: { type: "none" }, rectRadius: 0.1 });
    s.addText(t, { ...base, x: X(x, bw), y: 2.6, w: bw, h: 1.25, fontFace: f.head, fontSize: 13, bold: true, color: "FFFFFF", align: "center", valign: "middle" });
    s.addText(String(i + 1), { ...base, x: X(x, bw), y: 2.1, w: bw, h: 0.4, fontSize: 11, bold: true, color: T.bright, align: "center" });
    if (!last) s.addShape(pptx.ShapeType.line, { x: X(x + bw + 0.04, gap - 0.08), y: 3.225, w: gap - 0.08, h: 0, flipH: ar, line: { color: T.faint, width: 1.75, endArrowType: "triangle" } });
  });
  s.addText(tx.flow_note, { ...base, x: X(0.55, 12.2), y: 4.5, w: 12.2, h: 0.8, fontSize: 15, color: T.heading });

  // 7 product in use
  s = pptx.addSlide({ masterName: "SALIS_CONTENT" });
  s.addText(tx.use_t, { placeholder: "title" });
  s.addImage({ path: SHOT[lang].jobcards, x: X(0.55, 7.6), y: 1.35, w: 7.6, h: 4.75 });
  s.addImage({ path: SHOT[lang].customer, x: X(8.6, 2.0), y: 1.35, w: 2.0, h: 4.33 });
  s.addImage({ path: SHOT[lang].approval, x: X(10.8, 2.0), y: 1.35, w: 2.0, h: 4.33 });
  s.addText(tx.use_note, { ...base, x: X(0.55, 12.2), y: 6.2, w: 12.2, h: 0.35, fontSize: 10, italic: true, color: T.muted });

  // 8 integrations
  s = pptx.addSlide({ masterName: "SALIS_CONTENT" });
  s.addText(tx.int_t, { placeholder: "title" });
  const col = { ok: T.blue, pending: T.orange, planned: T.muted };
  const irows = [tx.int_h.map(hd), ...tx.integ.map(([a, b, k]) => [{ text: a, options: { bold: true, color: T.navy } }, { text: b, options: { color: col[k], bold: k !== "planned" } }])];
  const tB = rtlTable(irows, [5.0, 7.2], ar);
  s.addTable(tB.rows, { x: X(0.55, 12.2), y: 1.3, w: 12.2, colW: tB.colW, fontFace: f.body, fontSize: 12, color: T.body, align: al, valign: "middle", border: { type: "solid", pt: 0.75, color: T.border }, rowH: 0.55 });
  s.addText(tx.int_note, { ...base, x: X(0.55, 12.2), y: 6.0, w: 12.2, h: 0.4, fontSize: 11, bold: true, color: T.muted });

  // 9 implementation
  s = pptx.addSlide({ masterName: "SALIS_CONTENT" });
  s.addText(tx.impl_t, { placeholder: "title" });
  tx.impl.forEach(([h, b], i) => {
    const x = 0.55 + i * 3.1;
    s.addShape(pptx.ShapeType.rect, { x: X(x, 2.9), y: 1.5, w: 2.9, h: 0.1, fill: { color: [T.navy, T.blue, T.bright, T.orange][i] }, line: { type: "none" } });
    s.addText(h, { ...base, x: X(x, 2.9), y: 1.75, w: 2.9, h: 0.5, fontFace: f.head, fontSize: 17, bold: true, color: T.navy });
    s.addText(ph(b, ar ? "[وصف المرحلة]" : "[Phase description]"), { ...base, x: X(x, 2.9), y: 2.35, w: 2.9, h: 2.5, fontSize: 14 });
  });
  s.addText(tx.impl_note, { ...base, x: X(0.55, 12.2), y: 5.9, w: 12.2, h: 0.4, fontSize: 11, italic: true, color: T.orange, bold: true });

  // 10 illustrative results (labelled fictional)
  s = pptx.addSlide({ masterName: "SALIS_CONTENT" });
  s.addText(tx.res_t, { placeholder: "title" });
  s.addShape(pptx.ShapeType.rect, { x: X(0.55, 12.2), y: 1.25, w: 12.2, h: 0.5, fill: { color: "FFF4EC" }, line: { color: T.orange, width: 1 } });
  s.addText(tx.res_label, { ...base, x: X(0.7, 11.9), y: 1.25, w: 11.9, h: 0.5, fontSize: 12, bold: true, color: T.orange, valign: "middle" });
  const rr = [tx.res_h.map(hd), ...P.results.map((r) => [{ text: ar ? r.metric_ar : r.metric_en, options: { bold: true, color: T.navy } },
    { text: mode === "template" ? "[0]" : `${r.before} ${ar ? r.unit_ar : r.unit_en}` }, { text: mode === "template" ? "[0]" : `${r.after} ${ar ? r.unit_ar : r.unit_en}`, options: { bold: true, color: T.blue } }])];
  const tC = rtlTable(rr, [6.2, 3.0, 3.0], ar);
  s.addTable(tC.rows, { x: X(0.55, 12.2), y: 2.05, w: 12.2, colW: tC.colW, fontFace: f.body, fontSize: 14, align: al, valign: "middle", border: { type: "solid", pt: 0.75, color: T.border }, rowH: 0.62 });
  s.addText(ar ? P.results[0].period_ar : P.results[0].period_en, { ...base, x: X(0.55, 12.2), y: 4.8, w: 12.2, h: 0.4, fontSize: 11, italic: true, color: T.muted });

  // 11 sample testimonial
  s = pptx.addSlide({ masterName: "SALIS_STATEMENT" });
  const t0 = P.testimonials.items[0];
  s.addText(tx.tst_label, { ...base, x: X(0.9, 11.6), y: 0.6, w: 11.6, h: 0.45, fontSize: 13, bold: true, color: T.orange });
  s.addText(tx.tst_t, { ...base, x: X(0.9, 11.6), y: 1.15, w: 11.6, h: 0.6, fontFace: f.head, fontSize: 22, bold: true, color: T.navy });
  s.addText(ar ? "”" : "“", { ...base, x: X(0.9, 1.0), y: 1.9, w: 1.0, h: 1.2, fontFace: "Montserrat", fontSize: 80, bold: true, color: T.bright });
  s.addText(mode === "template" ? (ar ? "[نص الشهادة — بموافقة موثّقة]" : "[Testimonial text — with documented consent]") : (ar ? t0.quote_ar : t0.quote_en),
    { ...base, x: X(1.9, 10.5), y: 2.1, w: 10.5, h: 2.4, fontSize: 24, color: T.heading, fontFace: f.head });
  s.addText(mode === "template" ? (ar ? "[الاسم، الصفة، المنشأة]" : "[Name, role, company]") : `${ar ? t0.name_ar : t0.name_en} · ${ar ? t0.role_ar : t0.role_en}`,
    { ...base, x: X(1.9, 10.5), y: 4.7, w: 10.5, h: 0.5, fontSize: 15, bold: true, color: T.blue });

  // 12 contact / CTA
  s = pptx.addSlide({ masterName: "SALIS_COVER" });
  s.addText(tx.cta_t, { ...base, x: X(0.8, 11), y: 1.6, w: 11, h: 1.0, fontFace: f.head, fontSize: 44, bold: true, color: "FFFFFF" });
  s.addText(tx.cta_sub, { ...base, x: X(0.8, 11), y: 2.65, w: 11, h: 0.6, fontSize: 18, color: T.ring });
  const vals = [ph(C.contact.sales_email, ar ? "[بريد المبيعات]" : "[Sales email]"), ph(C.contact.phone, ar ? "[الهاتف]" : "[Phone]"), ph(C.contact.website, ar ? "[الموقع]" : "[Website]")];
  tx.cta_lines.forEach((l, i) => {
    s.addText(l, { ...base, x: X(0.8, 2.2), y: 3.8 + i * 0.6, w: 2.2, h: 0.5, fontSize: 13, bold: true, color: T.bright });
    s.addText(vals[i], { ...base, x: X(3.0, 6), y: 3.8 + i * 0.6, w: 6, h: 0.5, fontSize: 16, color: "FFFFFF", rtlMode: false, align: al });
  });
  s.addImage({ path: P.logo_rev, x: X(10.2, 2.3), y: 5.2, w: 2.3, h: 1.61 });
  s.addText(tx.cover_note, { ...base, x: X(0.8, 9), y: 6.6, w: 9, h: 0.35, fontSize: 10, color: T.faint });
  return pptx;
}

fs.mkdirSync(OUT, { recursive: true });
for (const lang of ["en", "ar"]) {
  for (const mode of ["sample", "template"]) {
    await build(lang, mode).writeFile({ fileName: path.join(OUT, `sales-presentation_${lang}_${mode}.pptx`) });
  }
}
console.log("decks written");
