// Word sources for the SALIS AUTO brand-completion package (docx-js).
//   node office/docx_build.mjs payload.json
// The payload (written by gen_office.py) carries the shared data, computed totals and image
// paths. Every document is built twice: SAMPLE (populated, watermarked, "SAMPLE — NOT FOR
// ISSUE") and TEMPLATE (descriptive placeholders shaded light blue, no sample data).
// Word does not recalculate totals: the sample totals are computed by gen_office.py (integer
// halalas) and the templates say so on the page.
import fs from "fs";
import path from "path";
import {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun, Header, Footer,
  AlignmentType, WidthType, ShadingType, BorderStyle, VerticalAlign, PageNumber, HeightRule,
  HorizontalPositionRelativeFrom, VerticalPositionRelativeFrom, HorizontalPositionAlign,
  VerticalPositionAlign, TextWrappingType, CheckBox, PageBreak, TableLayoutType,
} from "docx";

const P0 = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const T = P0.tokens;                       // colour tokens (hex without #)
const NAVY = T.navy, BLUE = T.blue, BRIGHT = T.bright, ORANGE = T.orange, MUTED = T.muted,
  BODY = T.body, BORDER = T.border, PAGE = T.page, RING = T.ring;
const FONT = { ascii: "Inter", hAnsi: "Inter", cs: "Noto Sans Arabic", eastAsia: "Inter" };
const FONT_D = { ascii: "Montserrat", hAnsi: "Montserrat", cs: "Noto Sans Arabic", eastAsia: "Montserrat" };
const FONT_M = { ascii: "JetBrains Mono", hAnsi: "JetBrains Mono", cs: "Noto Sans Arabic", eastAsia: "JetBrains Mono" };
const MM = 56.6929;                         // twips per mm
const isAr = (s) => /[؀-ۿ]/.test(s || "");
const img = (p) => fs.readFileSync(p);

let MODE = "sample";
let CW = 178;                               // content width (mm) of the page being built                         // or "template"
const S = () => MODE === "sample";

// ---------------------------------------------------------------- text helpers
function run(text, o = {}) {
  const ar = o.ar ?? isAr(text);
  const ph = o.ph && !S();
  return new TextRun({
    text: String(text ?? ""), bold: o.bold, boldComplexScript: o.bold, italics: o.italic,
    size: o.size ?? 19, sizeComplexScript: (o.size ?? 19) + (ar ? 1 : 0),
    color: o.color ?? BODY, font: o.font ?? FONT, rightToLeft: ar,
    shading: ph ? { type: ShadingType.CLEAR, color: "auto", fill: RING } : undefined,
    characterSpacing: o.spacing,
  });
}
// "English · العربية" → separate LTR and RTL runs (one run with both would be reordered)
function mixed(text, o = {}) {
  if (!isAr(text) || !/[A-Za-z]/.test(text)) return [run(text, o)];
  return text.split(/(\s·\s)/).filter((t) => t !== "").map((t) => run(t, { ...o, ar: isAr(t) }));
}
// value: sample text, or a descriptive placeholder in templates
const V = (sample, placeholder, o = {}) => S() ? run(sample, o) : run(placeholder, { ...o, ph: true });
function para(children, o = {}) {
  if (!Array.isArray(children)) children = [children];
  children = children.map((c) => (typeof c === "string" ? run(c, o) : c));
  const ar = o.ar ?? children.some((c) => c?.__ar);
  return new Paragraph({
    children, bidirectional: !!o.rtl,
    alignment: o.align ?? (o.rtl ? AlignmentType.START : AlignmentType.LEFT),
    spacing: { before: o.before ?? 0, after: o.after ?? 60, line: children.some((c) => c instanceof ImageRun) ? undefined : (o.line ?? 264) },
    keepNext: o.keepNext, keepLines: o.keepLines,
    border: o.border, shading: o.shading, indent: o.indent,
  });
}
const arPara = (children, o = {}) => para(children, { ...o, rtl: true });
// bilingual label block: EN line + AR line
const label = (en, ar, o = {}) => [
  para(run(en, { size: o.size ?? 15, color: o.color ?? MUTED, bold: o.bold ?? true }), { after: 0 }),
  arPara(run(ar, { size: (o.size ?? 15) + 1, color: o.color ?? MUTED, bold: o.bold ?? true }), { after: 40 }),
];
function cb(checked, text, o = {}) {
  const box = CheckBox
    ? new CheckBox({ checked: S() ? !!checked : false, checkedState: { value: "2612", font: "MS Gothic" }, uncheckedState: { value: "2610", font: "MS Gothic" } })
    : run(S() && checked ? "☒" : "☐", { font: { ascii: "Segoe UI Symbol", hAnsi: "Segoe UI Symbol" } });
  return [box, ...mixed(" " + text + (o.tight ? "" : "   "), { size: o.size ?? 17, color: o.color ?? BODY })];
}

// one checkbox per cell: LibreOffice mis-renders several checkbox controls in one paragraph
function cbRow(items, widthMm, o = {}) {
  const w = widthMm / items.length;
  return table([items.map(([checked, text]) => cell(para(cb(checked, text, { ...o, tight: true }), { after: 0 }), { w, borders: NOBORDERS, pad: 10, padH: 20 }))],
    items.map(() => w), { borders: NOBORDERS });
}
// ---------------------------------------------------------------- table helpers
const noBorder = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const thin = { style: BorderStyle.SINGLE, size: 4, color: BORDER };
const BORDERS = { top: thin, bottom: thin, left: thin, right: thin, insideHorizontal: thin, insideVertical: thin };
const NOBORDERS = { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder, insideHorizontal: noBorder, insideVertical: noBorder };
function cell(children, o = {}) {
  if (!Array.isArray(children)) children = [children];
  children = children.flat().map((c) => (typeof c === "string" ? para(run(c, o), { after: 0, rtl: o.rtl, align: o.align }) : c));
  return new TableCell({
    children, columnSpan: o.span, verticalAlign: o.valign ?? VerticalAlign.TOP,
    shading: o.fill ? { type: ShadingType.CLEAR, color: "auto", fill: o.fill } : undefined,
    margins: { top: o.pad ?? 70, bottom: o.pad ?? 70, left: o.padH ?? 90, right: o.padH ?? 90 },
    width: o.w ? { size: Math.round(o.w * MM), type: WidthType.DXA } : undefined,
    borders: o.borders,
  });
}
function table(rows, widthsMm, o = {}) {
  const tot = widthsMm.reduce((a, b) => a + b, 0);
  if (tot > CW + 0.5) widthsMm = widthsMm.map((w) => (w * CW) / tot);
  return new Table({
    rows: rows.map((r, i) => (r instanceof TableRow ? r : new TableRow({ children: r, tableHeader: o.header && i === 0, cantSplit: true }))),
    columnWidths: widthsMm.map((w) => Math.round(w * MM)),
    width: { size: Math.round(widthsMm.reduce((a, b) => a + b, 0) * MM), type: WidthType.DXA },
    layout: TableLayoutType.FIXED, borders: o.borders ?? BORDERS, visuallyRightToLeft: o.rtl,
  });
}
const headCell = (en, ar, w, o = {}) => cell([
  para(run(en, { size: 15, bold: true, color: "FFFFFF" }), { after: 0, align: o.align }),
  arPara(run(ar, { size: 16, bold: true, color: "FFFFFF" }), { after: 0, align: o.alignAr }),
], { fill: NAVY, w, valign: VerticalAlign.CENTER });

// ---------------------------------------------------------------- page furniture
const CO = P0.company, L = CO.legal, CT = CO.contact, B = CO.brand, D = P0.docs;
const co = {
  legal_en: () => V(L.legal_name_en, "[Registered legal name]", { size: 17, bold: true, color: NAVY }),
  legal_ar: () => V(L.legal_name_ar, "[الاسم النظامي المسجل]", { size: 18, bold: true, color: NAVY }),
};
function header(o = {}) {
  const lw = CW < 150 ? 68 : 86;
  const logo = new ImageRun({ type: "png", data: img(P0.assets.logo), transformation: { width: lw, height: Math.round(lw / 1.428) } });
  const right = [
    para([co.legal_en()], { after: 0, align: AlignmentType.RIGHT }),
    arPara([co.legal_ar()], { after: 20 }),
    para([run(`${L.cr_label_en} `, { size: 15, color: MUTED }), V(L.cr_number, "[CR number]", { size: 15, font: FONT_M, color: MUTED }),
      run(`   ${L.vat_label_en} `, { size: 15, color: MUTED }), V(L.vat_number, "[VAT number]", { size: 15, font: FONT_M, color: MUTED })],
      { after: 0, align: AlignmentType.RIGHT }),
  ];
  const kids = [table([[cell(para(logo, { after: 0 }), { w: 60, borders: NOBORDERS }), cell(right, { w: 114, borders: NOBORDERS })]], [60, 114], { borders: NOBORDERS })];
  kids.push(para(run(""), { after: 0, border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: BLUE, space: 4 } } }));
  if (S() && !o.noSample) {
    kids.push(para([run(`${D.watermark_en}  ·  `, { size: 16, bold: true, color: ORANGE }), run(D.watermark_ar, { size: 17, bold: true, color: ORANGE })],
      { align: AlignmentType.CENTER, after: 0, before: 40 }));
    kids.push(para(new ImageRun({
      type: "png", data: img(P0.assets.watermark), transformation: { width: 560, height: 791 },
      floating: { horizontalPosition: { relative: HorizontalPositionRelativeFrom.PAGE, align: HorizontalPositionAlign.CENTER },
        verticalPosition: { relative: VerticalPositionRelativeFrom.PAGE, align: VerticalPositionAlign.CENTER },
        behindDocument: true, allowOverlap: true, wrap: { type: TextWrappingType.NONE } },
    }), { after: 0 }));
  }
  return new Header({ children: kids });
}
function footer(extra) {
  const line = [V(CT.address_en, "[Registered address]", { size: 14, color: MUTED }),
    run("  ·  ", { size: 14, color: MUTED }), V(CT.phone, "[Phone]", { size: 14, color: MUTED }),
    run("  ·  ", { size: 14, color: MUTED }), V(CT.email, "[Email]", { size: 14, color: MUTED }),
    run("  ·  ", { size: 14, color: MUTED }), V(CT.website, "[Website]", { size: 14, color: MUTED })];
  const kids = [
    para(run(""), { after: 0, border: { top: { style: BorderStyle.SINGLE, size: 4, color: BORDER, space: 4 } } }),
    para(line, { align: AlignmentType.CENTER, after: 0 }),
    arPara([V(CT.address_ar, "[العنوان المسجل]", { size: 15, color: MUTED })], { align: AlignmentType.CENTER, after: 0 }),
  ];
  if (extra) kids.push(para(run(extra, { size: 13, color: MUTED, italic: true }), { align: AlignmentType.CENTER, after: 0 }));
  kids.push(para(new TextRun({ children: ["Page ", PageNumber.CURRENT, " / ", PageNumber.TOTAL_PAGES], size: 14, color: MUTED, font: FONT }), { align: AlignmentType.CENTER, after: 0 }));
  return new Footer({ children: kids });
}
function doc(children, o = {}) {
  const a5 = o.size === "A5";
  const page = a5 ? { width: 8391, height: 11906 } : { width: 11906, height: 16838 };
  const m = Math.round((o.margin ?? (a5 ? 12 : 16)) * MM);
  const d = new Document({
    creator: "SALIS AUTO brand-completion", title: o.title, description: o.desc,
    styles: { default: { document: { run: { font: FONT, size: 19, color: BODY } } } },
    sections: [{
      properties: { page: { size: page, margin: { top: Math.round((a5 ? 36 : 40) * MM), bottom: Math.round((a5 ? 26 : 30) * MM), left: m, right: m, header: Math.round(7 * MM), footer: Math.round(6 * MM) } } },
      headers: { default: header(o) }, footers: { default: footer(o.footerNote) },
      children,
    }],
  });
  CW = 178;
  return d;
}
const contentW = (a5) => a5 ? 148 - 24 : 210 - 32;
function titleBlock(en, ar, refLabelEn, refLabelAr, ref, refPh, extra = []) {
  const rows = [[
    cell([para(run(en, { size: 34, bold: true, color: NAVY, font: FONT_D }), { after: 0 }),
      arPara(run(ar, { size: 32, bold: true, color: BLUE }), { after: 0 })], { w: 98, borders: NOBORDERS }),
    cell([...label(refLabelEn, refLabelAr), para(V(ref, refPh, { size: 21, bold: true, font: FONT_M, color: NAVY }), { after: 40 }),
      ...extra], { w: 80, borders: NOBORDERS }),
  ]];
  return table(rows, [98, 80], { borders: NOBORDERS });
}
const gap = (n = 120, keepNext = n <= 40) => para(run(""), { after: n, keepNext });
function kvTable(pairs, widths = [42, 47, 42, 47]) {
  // pairs: [enLabel, arLabel, runOrRuns]
  const rows = [];
  for (let i = 0; i < pairs.length; i += 2) {
    const r = [];
    for (const p of [pairs[i], pairs[i + 1]]) {
      if (!p) { r.push(cell("", { w: widths[0], fill: PAGE }), cell("", { w: widths[1] })); continue; }
      r.push(cell(label(p[0], p[1]), { w: widths[0], fill: PAGE }));
      const v = Array.isArray(p[2]) ? p[2] : [p[2]];
      r.push(cell(v.map((x) => (x instanceof Paragraph || x instanceof Table ? x : para(x, { after: 0, rtl: p[3] }))), { w: widths[1] }));
    }
    rows.push(r);
  }
  return table(rows, widths);
}
const sectionTitle = (en, ar) => para([run(en, { size: 20, bold: true, color: NAVY, font: FONT_D }), run("   "), run(ar, { size: 20, bold: true, color: BLUE })],
  { after: 40, before: 40, keepNext: true, keepLines: true, border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: BRIGHT, space: 3 } } });

// ---------------------------------------------------------------- money table (invoice / quotation / estimate)
function linesTable(t, o = {}) {
  const W = [8, 74, 14, 22, 18, 24, 18];
  const rows = [[headCell("#", "م", W[0]), headCell("Description", "الوصف", W[1]), headCell("Qty", "الكمية", W[2], { align: AlignmentType.RIGHT }),
    headCell("Unit price", "سعر الوحدة", W[3], { align: AlignmentType.RIGHT }), headCell("Discount", "الخصم", W[4], { align: AlignmentType.RIGHT }),
    headCell("Net (excl. VAT)", "الصافي قبل الضريبة", W[5], { align: AlignmentType.RIGHT }), headCell("Type", "النوع", W[6])]];
  const R = AlignmentType.RIGHT;
  const src = S() ? t.rows : Array.from({ length: o.blankRows ?? 6 }, () => null);
  src.forEach((r, i) => {
    rows.push([
      cell(para(run(String(i + 1), { size: 16, color: MUTED }), { after: 0 }), { w: W[0] }),
      cell(r ? [para(run(r.desc_en, { size: 17 }), { after: 0 }), arPara(run(r.desc_ar, { size: 18, color: MUTED }), { after: 0 })]
        : [para(run("[Description]", { ph: true, size: 17 }), { after: 0 }), arPara(run("[الوصف]", { ph: true, size: 18 }), { after: 0 })], { w: W[1] }),
      cell(para(run(r ? String(r.qty) : "", { size: 17, font: FONT_M }), { after: 0, align: R }), { w: W[2] }),
      cell(para(run(r ? r.unit : "", { size: 17, font: FONT_M }), { after: 0, align: R }), { w: W[3] }),
      cell(para(run(r ? r.disc : "", { size: 17, font: FONT_M }), { after: 0, align: R }), { w: W[4] }),
      cell(para(run(r ? r.net : "", { size: 17, font: FONT_M, bold: true }), { after: 0, align: R }), { w: W[5] }),
      cell([para(run(r ? (r.type === "labour" ? "Labour" : "Part") : "", { size: 15, color: MUTED }), { after: 0 }),
        arPara(run(r ? (r.type === "labour" ? "عمالة" : "قطعة") : "", { size: 16, color: MUTED }), { after: 0 })], { w: W[6] }),
    ]);
  });
  return table(rows, W, { header: true });
}
function totalsBlock(t, o = {}) {
  const R = AlignmentType.RIGHT, cur = P0.company.currency;
  const lines = [
    ["Subtotal (after line discounts)", "المجموع بعد خصم البنود", t.subtotal],
    ["Document discount", "خصم إضافي", t.doc_discount],
    ["Taxable amount", "المبلغ الخاضع للضريبة", t.taxable],
    [`VAT ${Math.round(cur.vat_rate * 100)}%`, `ضريبة القيمة المضافة ${Math.round(cur.vat_rate * 100)}٪`, t.vat],
    [`Total (${cur.label_en})`, `الإجمالي (${cur.label_ar})`, t.total],
  ];
  const rows = lines.map(([en, ar, v], i) => {
    const last = i === lines.length - 1;
    return [cell([para(run(en, { size: last ? 19 : 16, bold: last, color: last ? "FFFFFF" : BODY }), { after: 0 }),
      arPara(run(ar, { size: last ? 19 : 17, bold: last, color: last ? "FFFFFF" : MUTED }), { after: 0 })], { w: 56, fill: last ? NAVY : PAGE }),
    cell(para(S() ? run(v, { size: last ? 22 : 18, bold: true, font: FONT_M, color: last ? "FFFFFF" : NAVY }) : run("[enter]", { ph: true, size: 17 }), { after: 0, align: R }),
      { w: 34, fill: last ? NAVY : undefined, valign: VerticalAlign.CENTER })];
  });
  const note = S()
    ? "Sample totals were calculated by the generator script in integer halalas (VAT on the discounted subtotal, rounded half-up once). Word does not recalculate them."
    : "Word does not calculate totals. Enter them from your accounting or e-invoicing system, or calculate manually: Σ(qty × unit − discount) − document discount = taxable; VAT = taxable × rate; total = taxable + VAT.";
  return table([[cell([para(run(note, { size: 14, color: MUTED, italic: true }), { after: 0 }), ...(o.left || [])], { w: 88, borders: NOBORDERS }),
    cell([table(rows, [56, 34])], { w: 90, borders: NOBORDERS })]], [88, 90], { borders: NOBORDERS });
}
function qrPlaceholder() {
  return table([[cell([
    para(run("QR PLACEHOLDER", { size: 15, bold: true, color: MUTED }), { align: AlignmentType.CENTER, after: 0 }),
    para(run("Not a ZATCA QR. The compliant QR is generated by the e-invoicing system when the invoice is issued.", { size: 12, color: MUTED }), { align: AlignmentType.CENTER, after: 0 }),
    arPara(run("مكان رمز الاستجابة فقط — ليس رمز الهيئة. يُولِّده نظام الفوترة الإلكترونية عند الإصدار.", { size: 13, color: MUTED }), { align: AlignmentType.CENTER, after: 0 }),
  ], { w: 34, pad: 240, valign: VerticalAlign.CENTER })]], [34], { borders: { top: { style: BorderStyle.DASHED, size: 6, color: MUTED }, bottom: { style: BorderStyle.DASHED, size: 6, color: MUTED }, left: { style: BorderStyle.DASHED, size: 6, color: MUTED }, right: { style: BorderStyle.DASHED, size: 6, color: MUTED } } });
}
function signatures(items) {
  const w = 178 / items.length;
  return table([items.map(([en, ar]) => cell([gap(420), para(run("", {}), { after: 0, border: { top: { style: BorderStyle.SINGLE, size: 6, color: MUTED, space: 2 } } }),
    ...label(en, ar), para([run("Date · التاريخ: ", { size: 14, color: MUTED }), run(S() ? "" : "[__/__/____]", { ph: true, size: 14 })], { after: 0 })], { w, borders: NOBORDERS }))], items.map(() => w), { borders: NOBORDERS });
}
const C = P0.docs.customer, VH = P0.docs.vehicle;
function partyBlock(o = {}) {
  const pairs = [
    ["Customer name", "اسم العميل", [V(C.name_en, "[Customer name]"), ...(S() ? [] : [])]],
    ["Customer name (Arabic)", "اسم العميل بالعربية", V(C.name_ar, "[اسم العميل]"), true],
    ["Phone", "الجوال", V(C.phone, "[Phone]", { font: FONT_M })],
    ["Email", "البريد الإلكتروني", V(C.email, "[Email]")],
  ];
  if (o.vat) pairs.push(["Customer VAT No. (if registered)", "الرقم الضريبي للعميل", V(C.vat_number, "[VAT number, if any]", { font: FONT_M })],
    ["Address", "العنوان", V(C.address_en, "[Customer address]")]);
  return kvTable(pairs);
}
function vehicleBlock(o = {}) {
  const fuel = cbRow(["E", "¼", "½", "¾", "F"].map((f) => [VH.fuel_level === ({ "¼": "1/4", "½": "1/2", "¾": "3/4" }[f] ?? f), f]), 46, { size: 15 });
  const pairs = [
    ["Make / model / year", "الطراز / السنة", V(VH.make_model_en, "[Make, model, year]")],
    ["Plate", "رقم اللوحة", V(VH.plate, "[Plate]", { font: FONT_M, bold: true })],
    ["VIN", "رقم الهيكل", V(VH.vin, "[17-character VIN]", { font: FONT_M })],
    ["Mileage (km)", "قراءة العداد (كم)", V(VH.mileage_km, "[Odometer]", { font: FONT_M })],
  ];
  if (o.fuel) pairs.push(["Fuel level", "مستوى الوقود", fuel], ["Colour", "اللون", V(VH.colour_en, "[Colour]")]);
  return kvTable(pairs);
}

// ---------------------------------------------------------------- documents
const W = contentW(false);
function letterhead(lang) {
  const ar = lang === "ar";
  const P = ar ? arPara : para;
  const kids = [
    gap(80),
    P([run(ar ? "التاريخ: " : "Date: ", { size: 18, color: MUTED }), V(ar ? D.date_ar : D.date_en, ar ? "[التاريخ]" : "[Date]", { size: 18 })], { after: 20 }),
    P([run(ar ? "المرجع: " : "Ref: ", { size: 18, color: MUTED }), V("SAMPLE-REF-0001", ar ? "[رقم المرجع]" : "[Reference]", { size: 18, font: FONT_M })], { after: 240 }),
    P(V(ar ? C.name_ar : C.name_en, ar ? "[اسم المستلم]" : "[Recipient name]", { size: 19, bold: true }), { after: 20 }),
    P(V(ar ? C.address_ar : C.address_en, ar ? "[عنوان المستلم]" : "[Recipient address]", { size: 18, color: MUTED }), { after: 280 }),
    P(V(ar ? "الموضوع: رسالة تجريبية لاختبار ترويسة الخطابات" : "Subject: Sample letter to test the letterhead layout",
      ar ? "[الموضوع]" : "[Subject]", { size: 21, bold: true, color: NAVY }), { after: 200 }),
  ];
  const body = ar
    ? ["السلام عليكم ورحمة الله وبركاته،", "هذه رسالة تجريبية لاختبار الترويسة: الهوامش، وتدفق النص من اليمين إلى اليسار، وطول الأسطر، والانتقال إلى صفحة ثانية. لا تحتوي على أي التزام أو عرض فعلي.",
      "يُكتب نص الرسالة هنا بخط Noto Sans Arabic بحجم ١٠ نقاط، مع مسافات مريحة بين الفقرات. تبقى الأرقام اللاتينية مثل SAMPLE-CR-0000 والبريد الإلكتروني info@example.com في اتجاهها الصحيح داخل النص العربي.",
      "وتفضلوا بقبول فائق الاحترام والتقدير،"]
    : ["Dear [Recipient],", "This is a sample letter that tests the letterhead: margins, line length, paragraph spacing and the move to a second page. It makes no offer and carries no commitment.",
      "Body text is set in Inter at 9.5 pt with 1.3 line spacing. Keep letters to one subject, put the action the reader must take in the first paragraph, and sign with a name and title.",
      "Yours sincerely,"];
  const tpl = ar ? "[نص الرسالة]" : "[Letter body]";
  if (S()) body.forEach((t) => kids.push(P(run(t, { size: 19 }), { after: 160, line: 300 })));
  else kids.push(P(run(tpl, { ph: true, size: 19 }), { after: 1600 }));
  kids.push(gap(500));
  kids.push(P(V(ar ? P0.staff0.name_ar : P0.staff0.name_en, ar ? "[اسم الموقِّع]" : "[Signatory name]", { size: 19, bold: true }), { after: 0 }));
  kids.push(P(V(ar ? P0.staff0.title_ar : P0.staff0.title_en, ar ? "[المسمى الوظيفي]" : "[Title]", { size: 17, color: MUTED }), { after: 0 }));
  return doc(kids, { title: `Letterhead ${lang.toUpperCase()}` });
}

function invoice(t, o = {}) {
  const extra = [...label("Issue date", "تاريخ الإصدار"), para(V(D.date_en, "[Issue date]", { size: 18 }), { after: 30 }),
    ...label("Due date", "تاريخ الاستحقاق"), para(V(D.due_en, "[Due date]", { size: 18 }), { after: 0 })];
  const kids = [
    titleBlock("Invoice", "فاتورة", "Invoice No.", "رقم الفاتورة", o.number ?? CO.numbering.invoice, "[Invoice number]", extra),
    para(run("Layout template only. Issue legal tax invoices from a ZATCA-compliant e-invoicing system; this Word document is not one and produces no compliant QR or XML.", { size: 14, italic: true, color: MUTED }), { after: 0 }),
    arPara(run("نموذج تخطيط فقط. تُصدر الفواتير الضريبية النظامية من نظام فوترة إلكترونية متوافق مع الهيئة؛ هذا المستند ليس كذلك ولا يُنتج رمزًا أو ملفًا متوافقًا.", { size: 15, italic: true, color: MUTED }), { after: 160 }),
    sectionTitle("Bill to", "فاتورة إلى"), gap(40), partyBlock({ vat: true }), gap(120),
  ];
  if (o.vehicle) kids.push(sectionTitle("Vehicle", "المركبة"), gap(40), vehicleBlock(), gap(120));
  kids.push(sectionTitle("Items", "البنود"), gap(40), linesTable(t, { blankRows: 8 }), gap(120),
    totalsBlock(t, { left: [gap(80), qrPlaceholder()] }), gap(160),
    sectionTitle("Payment", "الدفع"), gap(40),
    kvTable([["Bank", "البنك", V(CO.bank.bank_name_en, "[Bank name]")], ["IBAN", "الآيبان", V(CO.bank.iban, "[IBAN]", { font: FONT_M })],
      ["Account name", "اسم الحساب", V(CO.bank.account_name_en, "[Account name]")], ["Terms", "شروط الدفع", V("SAMPLE: payment due within 14 days", "[Payment terms]")]]));
  return doc(kids, { title: "Invoice", footerNote: S() ? "SAMPLE — NOT FOR ISSUE. Not a tax invoice." : "" });
}

function quotation(t, kind) {
  const ws = kind === "workshop";
  const extra = [...label("Date", "التاريخ"), para(V(D.date_en, "[Date]", { size: 18 }), { after: 30 }),
    ...label("Valid until", "صالح حتى"), para(V("SAMPLE: 14 days from date", "[Validity]", { size: 18 }), { after: 0 })];
  const kids = [
    titleBlock(ws ? "Repair estimate" : "Quotation", ws ? "تقدير تكلفة الإصلاح" : "عرض سعر", ws ? "Estimate No." : "Quotation No.", ws ? "رقم التقدير" : "رقم العرض",
      ws ? "EST-SAMPLE-0001" : CO.numbering.quotation, ws ? "[Estimate number]" : "[Quotation number]", extra),
    gap(80), sectionTitle(ws ? "Customer" : "Prepared for", ws ? "العميل" : "مُعدّ لـ"), gap(40), partyBlock({ vat: !ws }), gap(120),
  ];
  if (ws) {
    kids.push(sectionTitle("Vehicle", "المركبة"), gap(40), vehicleBlock(), gap(120),
      sectionTitle("Reported concern", "الشكوى"), gap(40),
      para(V(D.concern_en, "[Customer's description of the problem]"), { after: 20 }), arPara(V(D.concern_ar, "[وصف العميل للمشكلة]"), { after: 120 }));
  }
  kids.push(sectionTitle(ws ? "Labour and parts" : "Scope and pricing", ws ? "العمالة والقطع" : "النطاق والأسعار"), gap(40), linesTable(t, { blankRows: 8 }), gap(120), totalsBlock(t), gap(160));
  kids.push(sectionTitle("Conditions", "الشروط"), gap(40));
  const cond = ws
    ? [["SAMPLE: Prices are valid for 14 days. Parts availability is confirmed on approval.", "عيّنة: الأسعار صالحة ١٤ يومًا. يُؤكَّد توفر القطع عند الاعتماد."],
       ["SAMPLE: Any additional work found during repair is quoted separately and needs your approval before it starts.", "عيّنة: أي عمل إضافي يُكتشف أثناء الإصلاح يُسعَّر منفصلًا ويحتاج موافقتك قبل البدء."]]
    : [["SAMPLE: Pricing is indicative until a signed order. Talk to sales for a formal proposal.", "عيّنة: الأسعار استرشادية حتى توقيع الطلب. تواصل مع المبيعات لعرض رسمي."]];
  cond.forEach(([en, ar]) => { kids.push(para(V(en, "[Condition]", { size: 17 }), { after: 0 }), arPara(V(ar, "[الشرط]", { size: 18, color: MUTED }), { after: 80 })); });
  kids.push(gap(120), signatures(ws ? [["Customer approval", "موافقة العميل"], ["Service advisor", "مستشار الخدمة"]] : [["Accepted by (customer)", "قبول العميل"], ["Prepared by", "أعدّه"]]));
  return doc(kids, { title: ws ? "Repair estimate" : "Quotation" });
}

function jobCard(t) {
  const st = ["Check-in", "Inspection", "Estimate", "Repair", "QC", "Delivery"];
  const stAr = ["الاستقبال", "الفحص", "التقدير", "الإصلاح", "مراقبة الجودة", "التسليم"];
  const kids = [
    titleBlock("Job card", "بطاقة عمل", "Job card No.", "رقم بطاقة العمل", CO.numbering.job_card, "[Job card number]",
      [...label("Date in / promised", "تاريخ الاستلام / الموعد"), para(V(`${D.date_en} · 17:00`, "[Date in] · [Promised time]", { size: 18 }), { after: 0 })]),
    gap(60), sectionTitle("Customer", "العميل"), gap(40), partyBlock(), gap(100),
    sectionTitle("Vehicle", "المركبة"), gap(40), vehicleBlock({ fuel: true }), gap(100),
    sectionTitle("Reported concern and requested work", "الشكوى والعمل المطلوب"), gap(40),
    kvTable([["Reported concern", "الشكوى", [para(V(D.concern_en, "[In the customer's words]"), { after: 0 }), arPara(V(D.concern_ar, "[بكلمات العميل]"), { after: 0 })]],
      ["Requested work", "العمل المطلوب", [para(V(D.requested_work_en, "[Work requested]"), { after: 0 }), arPara(V(D.requested_work_ar, "[العمل المطلوب]"), { after: 0 })]]], [30, 59, 30, 59]),
    gap(100), sectionTitle("Existing damage at check-in", "الأضرار الموجودة عند الاستلام"), gap(40),
    para(new ImageRun({ type: "png", data: img(S() ? P0.assets.damage_sample : P0.assets.damage_blank), transformation: { width: 600, height: 338 } }), { align: AlignmentType.CENTER, after: 40 }),
  ];
  if (S()) D.damage_marks.forEach((m, i) => kids.push(para([run(`${i + 1}. `, { bold: true, color: ORANGE }), run(m.label_en, { size: 17 }), run("   ·   "), run(m.label_ar, { size: 18, color: MUTED })], { after: 20 })));
  else kids.push(para(run("1. [Damage description]   2. [Damage description]", { ph: true, size: 17 }), { after: 20 }));
  kids.push(gap(100), sectionTitle("Labour and parts", "العمالة والقطع"), gap(40), linesTable(t, { blankRows: 6 }), gap(80), totalsBlock(t), gap(100),
    sectionTitle("Authorisation", "التفويض"), gap(40),
    para(run("I authorise the work above at the estimated cost. Additional work needs my separate approval below.", { size: 17 }), { after: 0 }),
    arPara(run("أفوّض بتنفيذ العمل أعلاه بالتكلفة المقدَّرة. يحتاج أي عمل إضافي إلى موافقتي المنفصلة أدناه.", { size: 18 }), { after: 80 }),
    signatures([["Customer signature", "توقيع العميل"], ["Service advisor", "مستشار الخدمة"]]), gap(120),
    sectionTitle("Additional work approval", "الموافقة على عمل إضافي"), gap(40),
    table([[headCell("Additional work found", "العمل الإضافي المكتشف", 80), headCell("Cost (SAR)", "التكلفة", 26), headCell("Approved?", "موافقة؟", 34), headCell("Customer initials / time", "توقيع العميل / الوقت", 38)],
      ...[0, 1, 2].map((i) => [cell(para(i === 0 ? V("SAMPLE: Condenser seal replacement (leak found)", "[Description]", { size: 16 }) : run(""), { after: 0 }), { w: 80 }),
        cell(para(i === 0 ? V("240.00", "[0.00]", { size: 16, font: FONT_M }) : run(""), { after: 0, align: AlignmentType.RIGHT }), { w: 26 }),
        cell([para(cb(i === 0, "Yes · نعم", { size: 15 }), { after: 0 }), para(cb(false, "No · لا", { size: 15 }), { after: 0 })], { w: 34 }), cell("", { w: 38 })])],
      [80, 26, 34, 38], { header: true }), gap(120),
    sectionTitle("Assignment, status and completion", "الإسناد والحالة والإنجاز"), gap(40),
    kvTable([["Assigned technician", "الفني المسؤول", V(D.technician_en, "[Technician]")], ["Service advisor", "مستشار الخدمة", V(D.advisor_en, "[Advisor]")],
      ["Stage", "المرحلة", st.map((s, i) => para(cb(S() && i === 3, `${s} · ${stAr[i]}`, { size: 15 }), { after: 0 }))], ["Status", "الحالة", V(D.status_en + " · " + D.status_ar, "[Status]")]]),
    gap(60),
    table([[headCell("Completion check", "فحص الإنجاز", 110), headCell("Done", "تم", 26), headCell("By / initials", "بواسطة", 42)],
      ...[["Work completed as authorised", "تم العمل كما فُوِّض"], ["Road test", "تجربة على الطريق"], ["Quality check (QC)", "فحص الجودة"],
        ["Old parts offered to customer", "عُرضت القطع القديمة على العميل"], ["Vehicle cleaned and protective covers removed", "نُظِّفت المركبة وأُزيلت الأغطية الواقية"]]
        .map(([en, ar], i) => [cell([para(run(en, { size: 16 }), { after: 0 }), arPara(run(ar, { size: 17, color: MUTED }), { after: 0 })], { w: 110 }),
          cell(para(cb(S() && i < 2, ""), { after: 0 }), { w: 26 }), cell("", { w: 42 })])], [110, 26, 42], { header: true }));
  return doc(kids, { title: "Job card" });
}

function inspection() {
  const res = { ok: ["OK", "سليم"], attention: ["Attention", "يحتاج متابعة"], urgent: ["Urgent", "عاجل"], not_checked: ["N/A", "لم يُفحص"] };
  const W2 = [62, 18, 22, 18, 16, 42];
  const rows = [[headCell("Area", "البند", W2[0]), headCell("OK", "سليم", W2[1]), headCell("Attention", "متابعة", W2[2]), headCell("Urgent", "عاجل", W2[3]), headCell("N/A", "—", W2[4]), headCell("Notes", "ملاحظات", W2[5])]];
  const items = P0.docs.inspection_items;
  items.forEach((it) => rows.push([
    cell([para(run(it.area_en, { size: 16, bold: true }), { after: 0 }), arPara(run(it.area_ar, { size: 17, color: MUTED }), { after: 0 })], { w: W2[0] }),
    ...["ok", "attention", "urgent", "not_checked"].map((k, i) => cell(para(cb(it.result === k, ""), { after: 0, align: AlignmentType.CENTER }), { w: W2[i + 1], valign: VerticalAlign.CENTER })),
    cell(S() ? [para(run(it.note_en, { size: 15 }), { after: 0 }), arPara(run(it.note_ar, { size: 16, color: MUTED }), { after: 0 })] : [para(run(""), { after: 0 })], { w: W2[5] }),
  ]));
  const tyres = table([[headCell("Tyre", "الإطار", 44), headCell("Tread (mm)", "عمق النقشة", 44), headCell("Pressure (psi)", "الضغط", 45), headCell("Condition", "الحالة", 45)],
    ...[["Front left", "أمامي أيسر", "6", "35"], ["Front right", "أمامي أيمن", "6", "35"], ["Rear left", "خلفي أيسر", "5", "33"], ["Rear right", "خلفي أيمن", "5", "33"], ["Spare", "الاحتياطي", "7", "—"]]
      .map(([en, ar, t, p]) => [cell([para(run(en, { size: 16 }), { after: 0 }), arPara(run(ar, { size: 17, color: MUTED }), { after: 0 })], { w: 44 }),
        cell(para(S() ? run(t, { font: FONT_M, size: 16 }) : run(""), { after: 0, align: AlignmentType.CENTER }), { w: 44 }),
        cell(para(S() ? run(p, { font: FONT_M, size: 16 }) : run(""), { after: 0, align: AlignmentType.CENTER }), { w: 45 }), cell("", { w: 45 })])], [44, 44, 45, 45], { header: true });
  const kids = [
    titleBlock("Vehicle inspection checklist", "قائمة فحص المركبة", "Inspection No.", "رقم الفحص", CO.numbering.inspection, "[Inspection number]",
      [...label("Job card", "بطاقة العمل"), para(V(CO.numbering.job_card, "[Job card number]", { font: FONT_M, size: 18 }), { after: 0 })]),
    gap(60), vehicleBlock({ fuel: true }), gap(100),
    para([run("Result key: ", { bold: true, size: 15 }), run("OK — no action · Attention — monitor or plan · Urgent — fix before driving · N/A — not checked", { size: 15, color: MUTED })], { after: 0 }),
    arPara(run("دليل النتائج: سليم — لا إجراء · متابعة — مراقبة أو جدولة · عاجل — يُصلح قبل القيادة · — لم يُفحص", { size: 16, color: MUTED }), { after: 80 }),
    table(rows, W2, { header: true }), gap(120),
    sectionTitle("Tyres", "الإطارات"), gap(40), tyres, gap(120),
    sectionTitle("Photos and evidence", "الصور والأدلة"), gap(40),
    para(V("SAMPLE: 6 photos attached in the job record (front brakes ×2, condenser ×2, odometer, VIN plate).", "[Photo references]", { size: 16 }), { after: 120 }),
    signatures([["Technician", "الفني"], ["Service advisor", "مستشار الخدمة"]]),
  ];
  return doc(kids, { title: "Vehicle inspection checklist" });
}

function handover(t) {
  const kids = [
    titleBlock("Delivery / handover note", "سند تسليم المركبة", "Handover No.", "رقم التسليم", CO.numbering.handover, "[Handover number]",
      [...label("Job card / invoice", "بطاقة العمل / الفاتورة"), para(V(`${CO.numbering.job_card} / ${CO.numbering.invoice}`, "[Job card] / [Invoice]", { font: FONT_M, size: 17 }), { after: 0 })]),
    gap(60), partyBlock(), gap(80), vehicleBlock({ fuel: true }), gap(100),
    sectionTitle("Work completed", "الأعمال المنجزة"), gap(40),
  ];
  const done = S() ? P0.docs.lines.filter((l) => l.type === "labour") : [null, null, null];
  done.forEach((l) => kids.push(para(l ? [run("• " + l.desc_en, { size: 17 })] : [run("• [Completed work]", { ph: true, size: 17 })], { after: 0 }),
    arPara(l ? run(l.desc_ar, { size: 18, color: MUTED }) : run("[العمل المنجز]", { ph: true, size: 18 }), { after: 60 })));
  kids.push(gap(80), sectionTitle("Returned to customer", "ما سُلِّم للعميل"), gap(40),
    cbRow([[true, "Keys · المفاتيح"], [true, "Registration · الاستمارة"], [true, "Old parts · القطع القديمة"], [false, "Wheel tools · عدة الإطار"]], 178, { size: 15 }), gap(80),
    sectionTitle("Checks at handover", "فحوص عند التسليم"), gap(40),
    cbRow([[true, "Work explained · شُرح العمل"], [true, "Invoice explained · شُرحت الفاتورة"]], 178, { size: 15 }),
    cbRow([[true, "No new damage · لا أضرار جديدة"], [true, "Warning lights off · لا لمبات تحذير"]], 178, { size: 15 }), gap(80),
    kvTable([["Mileage at handover", "العداد عند التسليم", V("84,262", "[Odometer]", { font: FONT_M })], ["Next service due", "الصيانة القادمة", V("SAMPLE: 94,250 km or 6 months", "[Next service]")]]),
    gap(120), sectionTitle("Customer acknowledgment", "إقرار العميل"), gap(40),
    para(run("I have received the vehicle and the items listed above in satisfactory condition.", { size: 17 }), { after: 0 }),
    arPara(run("استلمت المركبة والمذكور أعلاه بحالة مرضية.", { size: 18 }), { after: 80 }),
    signatures([["Customer", "العميل"], ["Delivered by", "سلّمها"]]));
  return doc(kids, { title: "Handover note" });
}

function warranty() {
  CW = 124;
  const w = CO.warranty_sample_terms;
  const kids = [
    titleBlock("Warranty card", "بطاقة الضمان", "Warranty No.", "رقم الضمان", CO.numbering.warranty, "[Warranty number]"),
    para(run("SAMPLE TERMS — replace with terms reviewed by a legal adviser. No warranty programme is implied by this template.", { size: 14, bold: true, color: ORANGE }), { after: 0 }),
    arPara(run("شروط تجريبية — تُستبدل بشروط راجعها مستشار قانوني. لا يعني هذا النموذج وجود برنامج ضمان.", { size: 15, bold: true, color: ORANGE }), { after: 80 }),
    kvTable([["Customer", "العميل", V(C.name_en, "[Customer name]")], ["Vehicle / plate", "المركبة / اللوحة", V(`${VH.make_model_en} · ${VH.plate}`, "[Vehicle] · [Plate]")],
      ["Invoice", "الفاتورة", V(CO.numbering.invoice, "[Invoice number]", { font: FONT_M })], ["Start date", "تاريخ البدء", V(D.date_en, "[Start date]")]], [26, 36, 26, 36]),
    gap(80), sectionTitle("Duration", "المدة"), gap(30),
    para(V(w.duration_en, "[Duration / distance]", { size: 17 }), { after: 0 }), arPara(V(w.duration_ar, "[المدة / المسافة]", { size: 18 }), { after: 80 }),
    sectionTitle("Covered", "يشمل"), gap(30),
  ];
  w.scope_en.forEach((s, i) => kids.push(para(V("• " + s, "• [Covered item]", { size: 16 }), { after: 0 }), arPara(V(w.scope_ar[i], "[بند مشمول]", { size: 17, color: MUTED }), { after: 40 })));
  kids.push(sectionTitle("Not covered", "لا يشمل"), gap(30));
  w.exclusions_en.forEach((s, i) => kids.push(para(V("• " + s, "• [Exclusion]", { size: 16 }), { after: 0 }), arPara(V(w.exclusions_ar[i], "[استثناء]", { size: 17, color: MUTED }), { after: 40 })));
  kids.push(sectionTitle("How to claim", "طريقة المطالبة"), gap(30),
    para(V("SAMPLE: Bring this card and the invoice to the issuing branch. Do not have the item repaired elsewhere first.", "[Claim procedure]", { size: 16 }), { after: 0 }),
    arPara(V("عيّنة: أحضر هذه البطاقة والفاتورة إلى الفرع المُصدِر، ولا تُصلح القطعة في مكان آخر أولًا.", "[إجراء المطالبة]", { size: 17, color: MUTED }), { after: 60 }),
    para(run(w.legal_note_en, { size: 13, italic: true, color: MUTED }), { after: 0 }), arPara(run(w.legal_note_ar, { size: 14, italic: true, color: MUTED }), { after: 80 }),
    signatures([["Workshop stamp / signature", "ختم وتوقيع الورشة"]]));
  return doc(kids, { title: "Warranty card", size: "A5" });
}

function feedback() {
  CW = 124;
  const qs = [["Ease of booking", "سهولة الحجز"], ["Clarity of the estimate", "وضوح التقدير"], ["Quality of the work", "جودة العمل"], ["Time to complete", "مدة الإنجاز"], ["Communication about status", "التواصل بشأن الحالة"]];
  const rows = [[headCell("Please rate", "قيّم من فضلك", 52), ...[1, 2, 3, 4, 5].map((n) => headCell(String(n), ["١", "٢", "٣", "٤", "٥"][n - 1], 14.4, { align: AlignmentType.CENTER, alignAr: AlignmentType.CENTER }))]];
  qs.forEach(([en, ar], i) => rows.push([cell([para(run(en, { size: 15 }), { after: 0 }), arPara(run(ar, { size: 16, color: MUTED }), { after: 0 })], { w: 52 }),
    ...[1, 2, 3, 4, 5].map((n) => cell(para(cb(S() && n === [5, 4, 5, 4, 5][i], ""), { after: 0, align: AlignmentType.CENTER }), { w: 14.4, valign: VerticalAlign.CENTER }))]));
  const kids = [
    titleBlock("Customer feedback", "رأي العميل", "Job card No.", "رقم بطاقة العمل", CO.numbering.job_card, "[Job card number]"),
    para(run("1 = poor · 5 = excellent", { size: 14, color: MUTED }), { after: 0 }), arPara(run("١ = ضعيف · ٥ = ممتاز", { size: 15, color: MUTED }), { after: 60 }),
    table(rows, [52, 14.4, 14.4, 14.4, 14.4, 14.4], { header: true }), gap(80),
    ...label("What should we improve?", "ما الذي ينبغي أن نحسّنه؟", { size: 16, color: NAVY }),
    table([[cell([para(V("SAMPLE: A text message when the car is ready would help.", "", { size: 16 }), { after: 0 }), gap(500)], { w: 124 })]], [124]), gap(80),
    para([...cb(false, "You may contact me about this feedback · يمكنكم التواصل معي بخصوص هذا الرأي", { size: 15 })], { after: 20 }),
    para([...cb(false, "You may quote my comment publicly (separate consent) · يمكنكم نشر تعليقي (موافقة منفصلة)", { size: 15 })], { after: 60 }),
    para(run("Comments are only published with this separate consent, and never with a name unless you agree.", { size: 13, italic: true, color: MUTED }), { after: 0 }),
    arPara(run("لا يُنشر أي تعليق إلا بهذه الموافقة المنفصلة، ولا يُذكر الاسم إلا بموافقتك.", { size: 14, italic: true, color: MUTED }), { after: 0 }),
  ];
  return doc(kids, { title: "Customer feedback card", size: "A5" });
}

// ---------------------------------------------------------------- build
const OUT = P0.out;
fs.mkdirSync(OUT, { recursive: true });
const builders = {
  "letterhead_en": () => letterhead("en"), "letterhead_ar": () => letterhead("ar"),
  "invoice": () => invoice(P0.totals.invoice), "invoice_long-multipage-test": () => invoice(P0.totals.invoice_long, { number: "INV-SAMPLE-0002" }),
  "quotation": () => quotation(P0.totals.quotation, "business"), "workshop-estimate": () => quotation(P0.totals.invoice, "workshop"),
  "job-card": () => jobCard(P0.totals.invoice), "vehicle-inspection-checklist": () => inspection(),
  "delivery-handover-note": () => handover(P0.totals.invoice), "warranty-card": () => warranty(), "customer-feedback-card": () => feedback(),
};
const written = [];
for (const mode of ["sample", "template"]) {
  MODE = mode;
  for (const [name, fn] of Object.entries(builders)) {
    if (mode === "template" && name.includes("long")) continue;
    const buf = await Packer.toBuffer(fn());
    const f = path.join(OUT, `${name}_${mode}.docx`);
    fs.writeFileSync(f, buf); written.push(f);
  }
}
console.log(`docx: ${written.length} files`);
fs.writeFileSync(path.join(OUT, ".written.json"), JSON.stringify(written, null, 1));
