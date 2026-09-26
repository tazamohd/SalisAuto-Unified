// SALIS AUTO editable company-profile deck (EN + AR) with brand slide masters.
const pptxgen = require("pptxgenjs");
const path = require("path");
const IMG = (f) => path.join(__dirname, "img", f);
const NAVY = "0B1F3B", BLUE = "0A5ED7", BRIGHT = "0BB3FF", ORANGE = "F97316", MIST = "F3F6FB", INK = "0B1F3B", MUTED = "516079", LINE = "DEE6F0", PALE = "9DB4D6";
const WEB = "salisauto.app", MAIL = "info@salisauto.app", PHONE = "+966 59 020 6646";

const COPY = {
  en: {
    title: "Workshop Management.", title2: "Saudi Standard.", presenter: "Presenter name · Role · Date",
    agendaT: "Agenda", agenda: ["The workshop today", "One platform, every bay", "How a job moves", "Next steps"],
    beforeT: "The workshop today", beforeH: "Paper, phone calls, spreadsheets", afterH: "One record, from check-in to invoice",
    before: ["Job cards on paper", "Estimates approved by phone call", "Parts tracked in a spreadsheet", "VAT reconciled at month end"],
    after: ["Digital job card per vehicle", "Customer signs the estimate by SMS", "Stock moves with every job", "ZATCA invoice issued from the job"],
    featT: "One platform, every bay",
    feats: [["receipt-text", "ZATCA e-invoicing", "Phase 1 and 2, QR and 15% VAT on every invoice"], ["file-check-2", "Phone approvals", "SMS-verified customer signature"],
            ["wrench", "Job cards", "Every bay and technician on one record"], ["layers", "Parts & inventory", "Stock moves with every job"],
            ["building-2", "Every branch", "One view across locations"], ["shield-check", "Audit trail", "Who changed what, and when"]],
    statT: "Built for this market", stats: [["13", "domains on one record"], ["2", "languages, Arabic first"], ["15%", "VAT built into every invoice"], ["1", "audit trail for every change"]],
    flowT: "How a job moves", flow: [["car", "Check-in"], ["file-check-2", "Estimate"], ["smartphone", "Approval"], ["wrench", "Work"], ["receipt-text", "Invoice"]],
    flowSub: ["Plate, odometer, photos", "Parts and labour, VAT", "Customer signs by SMS", "Bay, technician, time", "ZATCA-compliant"],
    quoteT: "Customer voice", quote: "Add a customer quote here — one or two sentences, in their words.", quoteBy: "Name · Role, Workshop, City",
    sectionN: "04", sectionT: "Next steps",
    thanks: "Thank you.", cta: "Book a demo", city: "Riyadh, Kingdom of Saudi Arabia", foot: "SALIS AUTO · Company profile",
  },
  ar: {
    title: "إدارة ورش السيارات.", title2: "معيار سعودي.", presenter: "اسم المقدم · المسمى · التاريخ",
    agendaT: "المحاور", agenda: ["الورشة اليوم", "منصة واحدة لكل مساحة عمل", "كيف يتحرك أمر العمل", "الخطوات التالية"],
    beforeT: "الورشة اليوم", beforeH: "ورق واتصالات وجداول", afterH: "سجل واحد من الاستقبال إلى الفاتورة",
    before: ["بطاقات عمل ورقية", "اعتماد التقديرات عبر الاتصال", "تتبع القطع في جداول", "تسوية الضريبة في نهاية الشهر"],
    after: ["بطاقة عمل رقمية لكل مركبة", "العميل يوقّع التقدير برسالة نصية", "المخزون يتحرك مع كل عمل", "فاتورة متوافقة مع الهيئة من أمر العمل"],
    featT: "منصة واحدة لكل مساحة عمل",
    feats: [["receipt-text", "الفوترة الإلكترونية", "المرحلتان الأولى والثانية، رمز الاستجابة وضريبة ١٥٪"], ["file-check-2", "الاعتماد من الهاتف", "توقيع العميل موثّق برسالة نصية"],
            ["wrench", "بطاقات العمل", "كل مساحة عمل وكل فني في سجل واحد"], ["layers", "القطع والمخزون", "المخزون يتحرك مع كل عمل"],
            ["building-2", "كل الفروع", "رؤية واحدة لكل المواقع"], ["shield-check", "سجل التدقيق", "من غيّر ماذا، ومتى"]],
    statT: "صُمّم لهذا السوق", stats: [["١٣", "مجالاً في سجل واحد"], ["٢", "لغتان، العربية أولاً"], ["١٥٪", "ضريبة مدمجة في كل فاتورة"], ["١", "سجل تدقيق لكل تغيير"]],
    flowT: "كيف يتحرك أمر العمل", flow: [["car", "الاستقبال"], ["file-check-2", "التقدير"], ["smartphone", "الاعتماد"], ["wrench", "التنفيذ"], ["receipt-text", "الفاتورة"]],
    flowSub: ["اللوحة والعداد والصور", "القطع والأعمال والضريبة", "توقيع برسالة نصية", "المساحة والفني والوقت", "متوافقة مع الهيئة"],
    quoteT: "صوت العميل", quote: "أضف اقتباس العميل هنا، في جملة أو جملتين وبكلماته.", quoteBy: "الاسم · المسمى، الورشة، المدينة",
    sectionN: "٠٤", sectionT: "الخطوات التالية",
    thanks: "شكراً لكم.", cta: "احجز عرضاً توضيحياً", city: "الرياض، المملكة العربية السعودية", foot: "سلس اوتو · ملف الشركة",
  },
};

function build(lang) {
  const c = COPY[lang], rtl = lang === "ar";
  const HF = rtl ? "Noto Sans Arabic" : "Montserrat";   // headings
  const BF = rtl ? "Arial" : "Arial";                   // body (ships with Office, full Arabic)
  const pres = new pptxgen();
  pres.layout = "LAYOUT_WIDE";                           // 13.333 x 7.5 in
  pres.author = "SALIS AUTO"; pres.company = "SALIS AUTO"; pres.title = rtl ? "سلس اوتو — ملف الشركة" : "SALIS AUTO — Company profile";
  if (rtl) pres.rtlMode = true;
  const W = 13.333, H = 7.5, M = 0.6;
  const A = rtl ? "right" : "left";
  const X = (x, w) => (rtl ? W - x - w : x);             // mirror horizontal positions for Arabic
  const logoW = (w) => ({ w, h: w * 278.5 / 397.75 });
  const T = (o) => Object.assign({ isTextBox: true, fontFace: BF, color: INK, margin: 0, rtlMode: rtl, align: A }, o);

  // ---- slide masters (appear as layouts in PowerPoint) ----
  pres.defineSlideMaster({ title: "SALIS · Title (navy)", background: { path: IMG("bg_navy.jpg") },
    objects: [{ image: { path: IMG(`logo_${lang}_reversed.png`), x: X(M, 3.2), y: 0.55, ...logoW(3.2) } }] });
  pres.defineSlideMaster({ title: "SALIS · Content", background: { color: "FFFFFF" },
    objects: [{ image: { path: IMG(`logo_${lang}_full-colour.png`), x: X(W - M - 1.15, 1.15), y: 0.38, ...logoW(1.15) } },
              { text: { text: c.foot, options: T({ x: X(M, 7), y: H - 0.45, w: 7, h: 0.3, fontSize: 9, color: MUTED }) } }],
    slideNumber: { x: rtl ? M : W - M - 0.6, y: H - 0.45, w: 0.6, h: 0.3, fontFace: BF, fontSize: 9, color: MUTED, align: rtl ? "left" : "right" } });
  pres.defineSlideMaster({ title: "SALIS · Content (mist)", background: { color: MIST },
    objects: [{ image: { path: IMG(`logo_${lang}_full-colour.png`), x: X(W - M - 1.15, 1.15), y: 0.38, ...logoW(1.15) } },
              { text: { text: c.foot, options: T({ x: X(M, 7), y: H - 0.45, w: 7, h: 0.3, fontSize: 9, color: MUTED }) } }],
    slideNumber: { x: rtl ? M : W - M - 0.6, y: H - 0.45, w: 0.6, h: 0.3, fontFace: BF, fontSize: 9, color: MUTED, align: rtl ? "left" : "right" } });
  pres.defineSlideMaster({ title: "SALIS · Section (blue)", background: { path: IMG("bg_blue.jpg") }, objects: [] });
  pres.defineSlideMaster({ title: "SALIS · Closing (navy)", background: { path: IMG("bg_navy.jpg") }, objects: [] });

  const heading = (s, text, y = 0.5) => s.addText(text, T({ x: X(M, 9.5), y, w: 9.5, h: 0.8, fontFace: HF, fontSize: 32, bold: true }));

  // 1. Title
  let s = pres.addSlide({ masterName: "SALIS · Title (navy)" });
  s.addText([{ text: c.title, options: { color: "FFFFFF", breakLine: true } }, { text: c.title2, options: { color: BRIGHT } }],
    T({ x: X(M, 10), y: 3.2, w: 10, h: 2.2, fontFace: HF, fontSize: 50, bold: true, valign: "top" }));
  s.addText(c.presenter, T({ x: X(M, 8), y: 5.7, w: 8, h: 0.4, fontSize: 16, color: PALE }));
  s.addText(WEB, T({ x: X(M, 4), y: H - 0.8, w: 4, h: 0.35, fontFace: "Courier New", fontSize: 13, color: PALE }));
  s.addNotes("Title slide. Replace the presenter line. Background and logo come from the 'SALIS · Title (navy)' layout.");

  // 2. Agenda
  s = pres.addSlide({ masterName: "SALIS · Content" });
  heading(s, c.agendaT);
  c.agenda.forEach((a, i) => {
    const y = 1.75 + i * 1.18;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: X(M, 11.9), y, w: 11.9, h: 0.98, fill: { color: MIST }, rectRadius: 0.12, line: { color: MIST } });
    s.addText(rtl ? ["٠١", "٠٢", "٠٣", "٠٤"][i] : `0${i + 1}`, T({ x: X(M + 0.35, 1.1), y, w: 1.1, h: 0.98, fontFace: HF, fontSize: 30, bold: true, color: BLUE, valign: "middle" }));
    s.addText(a, T({ x: X(M + 1.6, 9.8), y, w: 9.8, h: 0.98, fontSize: 22, bold: true, valign: "middle" }));
  });

  // 3. Before / after
  s = pres.addSlide({ masterName: "SALIS · Content" });
  heading(s, c.beforeT);
  const col = (x, dark, head, items) => {
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: X(x, 5.85), y: 1.7, w: 5.85, h: 4.9, fill: { color: dark ? NAVY : MIST }, rectRadius: 0.15, line: { color: dark ? NAVY : MIST } });
    s.addText(head, T({ x: X(x + 0.4, 5.05), y: 1.95, w: 5.05, h: 0.9, fontFace: HF, fontSize: 20, bold: true, color: dark ? "FFFFFF" : INK, valign: "top" }));
    s.addText(items.map((t, i) => ({ text: t, options: { bullet: { indent: 18 }, breakLine: i < items.length - 1 } })),
      T({ x: X(x + 0.4, 5.05), y: 3.05, w: 5.05, h: 3.2, fontSize: 17, color: dark ? "FFFFFF" : INK, paraSpaceAfter: 12, valign: "top" }));
  };
  col(M, false, c.beforeH, c.before); col(M + 6.05, true, c.afterH, c.after);

  // 4. Feature grid 3x2
  s = pres.addSlide({ masterName: "SALIS · Content (mist)" });
  heading(s, c.featT);
  c.feats.forEach(([ic, t, d], i) => {
    const cx = M + (i % 3) * 4.05, cy = 1.75 + Math.floor(i / 3) * 2.45;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: X(cx, 3.85), y: cy, w: 3.85, h: 2.25, fill: { color: "FFFFFF" }, rectRadius: 0.12, line: { color: LINE }, shadow: { type: "outer", color: "0B1F3B", opacity: 0.08, blur: 8, offset: 2, angle: 90 } });
    s.addShape(pres.shapes.OVAL, { x: X(cx + 0.3, 0.7), y: cy + 0.3, w: 0.7, h: 0.7, fill: { color: BLUE }, line: { color: BLUE } });
    s.addImage({ path: IMG(`ic_${ic}_w.png`), x: X(cx + 0.45, 0.4), y: cy + 0.45, w: 0.4, h: 0.4 });
    s.addText(t, T({ x: X(cx + 0.3, 3.3), y: cy + 1.1, w: 3.3, h: 0.45, fontSize: 17, bold: true }));
    s.addText(d, T({ x: X(cx + 0.3, 3.3), y: cy + 1.55, w: 3.3, h: 0.6, fontSize: 12.5, color: MUTED, valign: "top" }));
  });

  // 5. Stat callouts
  s = pres.addSlide({ masterName: "SALIS · Content" });
  heading(s, c.statT);
  c.stats.forEach(([n, l], i) => {
    const cx = M + i * 3.05;
    s.addText(n, T({ x: X(cx, 2.85), y: 2.3, w: 2.85, h: 1.5, fontFace: HF, fontSize: 72, bold: true, color: i === 2 ? ORANGE : BLUE }));
    s.addText(l, T({ x: X(cx, 2.7), y: 3.9, w: 2.7, h: 1.0, fontSize: 16, color: MUTED, valign: "top" }));
  });
  s.addText(rtl ? "الأرقام تصف المنتج، لا نتائج العملاء. أضف نتائج العملاء مع خط الأساس فقط." : "Figures describe the product, not customer results. Add customer results only with their baseline.",
    T({ x: X(M, 11.5), y: 5.6, w: 11.5, h: 0.4, fontSize: 11, color: MUTED, italic: true }));

  // 6. Process flow
  s = pres.addSlide({ masterName: "SALIS · Content" });
  heading(s, c.flowT);
  c.flow.forEach(([ic, t], i) => {
    const cx = M + 0.2 + i * 2.45;
    s.addShape(pres.shapes.OVAL, { x: X(cx + 0.45, 1.3), y: 2.3, w: 1.3, h: 1.3, fill: { color: i === 4 ? NAVY : BLUE }, line: { color: i === 4 ? NAVY : BLUE } });
    s.addImage({ path: IMG(`ic_${ic}_w.png`), x: X(cx + 0.8, 0.6), y: 2.65, w: 0.6, h: 0.6 });
    s.addText(t, T({ x: X(cx, 2.2), y: 3.85, w: 2.2, h: 0.5, fontSize: 18, bold: true, align: "center" }));
    s.addText(c.flowSub[i], T({ x: X(cx, 2.2), y: 4.35, w: 2.2, h: 0.8, fontSize: 12.5, color: MUTED, align: "center", valign: "top" }));
    if (i < 4) s.addText(rtl ? "←" : "→", T({ x: X(cx + 1.95, 0.5), y: 2.6, w: 0.5, h: 0.7, fontSize: 28, color: ORANGE, align: "center", bold: true }));
  });

  // 7. Quote
  s = pres.addSlide({ masterName: "SALIS · Content (mist)" });
  s.addText(c.quoteT, T({ x: X(M, 8), y: 0.5, w: 8, h: 0.5, fontSize: 14, bold: true, color: BLUE }));
  s.addText(rtl ? "«" : "“", T({ x: X(M + 0.4, 1.5), y: 1.3, w: 1.5, h: 1.6, fontFace: HF, fontSize: 120, bold: true, color: BLUE }));
  s.addText(c.quote, T({ x: X(M + 0.4, 11), y: 2.7, w: 11, h: 2.0, fontFace: HF, fontSize: 30, bold: true, valign: "top" }));
  s.addText(c.quoteBy, T({ x: X(M + 0.4, 11), y: 4.9, w: 11, h: 0.5, fontSize: 16, color: MUTED }));

  // 8. Section divider
  s = pres.addSlide({ masterName: "SALIS · Section (blue)" });
  s.addText(c.sectionN, T({ x: X(M, 6), y: 1.9, w: 6, h: 1.8, fontFace: HF, fontSize: 110, bold: true, color: "FFFFFF", transparency: 45 }));
  s.addText(c.sectionT, T({ x: X(M, 11), y: 3.8, w: 11, h: 1.2, fontFace: HF, fontSize: 48, bold: true, color: "FFFFFF" }));

  // 9. Closing
  s = pres.addSlide({ masterName: "SALIS · Closing (navy)" });
  s.addImage({ path: IMG(`logo_${lang}_reversed.png`), x: (W - 4.2) / 2, y: 0.9, ...logoW(4.2) });
  s.addText(c.thanks, T({ x: 0, y: 4.1, w: W, h: 0.9, fontFace: HF, fontSize: 40, bold: true, color: "FFFFFF", align: "center" }));
  s.addText(c.cta, T({ x: (W - 3.6) / 2, y: 5.15, w: 3.6, h: 0.6, fontSize: 18, bold: true, color: "FFFFFF", align: "center", valign: "middle", fill: { color: ORANGE } }));
  s.addText(`${WEB}  ·  ${MAIL}  ·  ${PHONE}`, T({ x: 0, y: 6.05, w: W, h: 0.4, fontSize: 14, color: PALE, align: "center", rtlMode: false }));
  s.addText(c.city, T({ x: 0, y: 6.45, w: W, h: 0.4, fontSize: 12, color: PALE, align: "center" }));

  return pres.writeFile({ fileName: path.join(__dirname, "out", `SalisAuto_Company-Profile_${lang.toUpperCase()}.pptx`) });
}

require("fs").mkdirSync(path.join(__dirname, "out"), { recursive: true });
Promise.all([build("en"), build("ar")]).then((f) => console.log("wrote", f));
