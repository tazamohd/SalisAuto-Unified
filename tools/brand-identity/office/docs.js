// SALIS AUTO editable Word templates (A4): letterheads EN/AR, quotation, tax invoice, report.
const fs = require("fs"), path = require("path");
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Header, Footer, Table, TableRow, TableCell, WidthType, AlignmentType,
  BorderStyle, ShadingType, HeadingLevel, TabStopType, PageNumber, LevelFormat, VerticalAlign,
} = require("docx");
const IMG = (f) => fs.readFileSync(path.join(__dirname, "img", f));
const NAVY = "0B1F3B", BLUE = "0A5ED7", ORANGE = "F97316", MUTED = "516079", LINE = "DEE6F0", MIST = "F3F6FB";
const CO = { web: "salisauto.app", mail: "info@salisauto.app", phone: "+966 59 020 6646", cityEn: "Riyadh, Kingdom of Saudi Arabia", cityAr: "الرياض، المملكة العربية السعودية", cr: "[CR No.]", vat: "[VAT No.]" };
const PAGE = { size: { width: 11906, height: 16838 }, margin: { top: 1900, bottom: 1500, left: 1134, right: 1134, header: 500, footer: 500 } };
const CW = 11906 - 2 * 1134;   // content width, DXA

function styles(ar) {
  const body = "Arial", head = ar ? "Noto Sans Arabic" : "Montserrat";
  return {
    default: { document: { run: { font: body, size: 21, color: NAVY, rightToLeft: ar } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: head, size: 36, bold: true, color: NAVY }, paragraph: { spacing: { before: 360, after: 160 }, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: head, size: 26, bold: true, color: BLUE }, paragraph: { spacing: { before: 280, after: 120 }, outlineLevel: 1 } },
      { id: "Muted", name: "Muted", basedOn: "Normal", run: { size: 17, color: MUTED } },
    ],
  };
}
const numbering = { config: [{ reference: "bullets", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } }] }] };

function header(ar) {
  return new Header({ children: [new Paragraph({
    alignment: AlignmentType.START, bidirectional: ar,
    border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: BLUE, space: 6 } },
    children: [new ImageRun({ type: "png", data: IMG(`logo_${ar ? "ar" : "en"}_full-colour.png`), transformation: { width: 150, height: 105 }, altText: { title: "SALIS AUTO", description: "SALIS AUTO logo", name: "logo" } })],
  })] });
}
function footer(ar) {
  const l = ar ? [`سلس اوتو · ${CO.cityAr}`, `س.ت ${CO.cr} · الرقم الضريبي ${CO.vat}`] : [`SALIS AUTO · ${CO.cityEn}`, `CR ${CO.cr} · VAT ${CO.vat}`];
  return new Footer({ children: [
    new Paragraph({ bidirectional: ar, alignment: AlignmentType.CENTER, border: { top: { style: BorderStyle.SINGLE, size: 4, color: LINE, space: 6 } },
      children: [new TextRun({ text: `${l[0]}  ·  `, size: 15, color: MUTED, rightToLeft: ar }), new TextRun({ text: `${CO.phone} · ${CO.mail} · ${CO.web}`, size: 15, color: MUTED, rightToLeft: false })] }),
    new Paragraph({ bidirectional: ar, alignment: AlignmentType.CENTER, children: [new TextRun({ text: `${l[1]}  ·  `, size: 14, color: MUTED, rightToLeft: ar }),
      new TextRun({ children: [ar ? "صفحة " : "Page ", PageNumber.CURRENT], size: 14, color: MUTED, rightToLeft: ar })] }),
  ] });
}
const P = (text, o = {}) => new Paragraph({ bidirectional: o.ar, alignment: o.align, style: o.style, heading: o.heading, spacing: o.spacing ?? { after: 160 }, numbering: o.bullet ? { reference: "bullets", level: 0 } : undefined,
  children: (Array.isArray(text) ? text : [text]).map((t) => typeof t === "string" ? new TextRun({ text: t, rightToLeft: o.ar, bold: o.bold, color: o.color, size: o.size }) : t) });

function save(name, doc) {
  const out = path.join(__dirname, "out", name);
  return Packer.toBuffer(doc).then((b) => { fs.writeFileSync(out, b); return out; });
}
const section = (ar, children) => ({ properties: { page: PAGE }, headers: { default: header(ar) }, footers: { default: footer(ar) }, children });

// ---------------- letterheads
function letter(ar) {
  const T = (e, a) => (ar ? a : e);
  return new Document({ creator: "SALIS AUTO", title: T("SALIS AUTO letterhead", "ورق سلس اوتو الرسمي"), styles: styles(ar), numbering, sections: [section(ar, [
    P([T("Date: ", "التاريخ: "), "____/____/______"], { ar, align: AlignmentType.END, spacing: { after: 40 } }),
    P([T("Ref: ", "المرجع: "), "SA-____-____"], { ar, align: AlignmentType.END, spacing: { after: 360 } }),
    P(T("[Recipient name]", "[اسم المرسل إليه]"), { ar, bold: true, spacing: { after: 40 } }),
    P(T("[Title, company]", "[المسمى، الجهة]"), { ar, spacing: { after: 40 } }),
    P(T("[City]", "[المدينة]"), { ar, spacing: { after: 360 } }),
    P([T("Subject: ", "الموضوع: "), T("[One line that names the matter]", "[سطر واحد يحدد الموضوع]")], { ar, bold: true, spacing: { after: 280 } }),
    P(T("Dear [Name],", "السيد/ة [الاسم] المحترم/ة،"), { ar }),
    P(T("[Opening paragraph — state the purpose in the first sentence.]", "[الفقرة الافتتاحية — اذكر الغرض في الجملة الأولى.]"), { ar }),
    P(T("[Body — the facts, the amounts and the dates the reader needs. Keep sentences short.]", "[المتن — الحقائق والمبالغ والتواريخ التي يحتاجها القارئ. اجعل الجمل قصيرة.]"), { ar }),
    P(T("[Close — what happens next and who to contact.]", "[الختام — ما الخطوة التالية ومن يُتواصل معه.]"), { ar, spacing: { after: 480 } }),
    P(T("Regards,", "مع التحية،"), { ar, spacing: { after: 720 } }),
    P(T("[Full name]", "[الاسم الكامل]"), { ar, bold: true, spacing: { after: 40 } }),
    P(T("[Job title] · SALIS AUTO", "[المسمى الوظيفي] · سلس اوتو"), { ar, color: BLUE }),
  ])] });
}

// ---------------- table helpers
const border = { style: BorderStyle.SINGLE, size: 4, color: LINE };
const borders = { top: border, bottom: border, left: border, right: border };
function cell(text, w, o = {}) {
  return new TableCell({ width: { size: w, type: WidthType.DXA }, borders, verticalAlign: VerticalAlign.CENTER,
    shading: o.fill ? { fill: o.fill, type: ShadingType.CLEAR, color: "auto" } : undefined, margins: { top: 70, bottom: 70, left: 110, right: 110 },
    children: (Array.isArray(text) ? text : [text]).map((t) => new Paragraph({ alignment: o.align, bidirectional: o.rtl, spacing: { after: 0 },
      children: [new TextRun({ text: t, bold: o.bold, color: o.color, size: o.size ?? 18, font: o.mono ? "Courier New" : undefined, rightToLeft: o.rtl })] })) });
}
function table(widths, head, rows, totals) {
  const hdr = new TableRow({ tableHeader: true, children: head.map((h, i) => cell(h, widths[i], { fill: NAVY, color: "FFFFFF", bold: true, size: 16, align: i >= 2 ? AlignmentType.RIGHT : AlignmentType.LEFT })) });
  const body = rows.map((r) => new TableRow({ height: { value: 440, rule: "atLeast" }, children: r.map((t, i) => cell(t, widths[i], { mono: i >= 2, align: i >= 2 ? AlignmentType.RIGHT : AlignmentType.LEFT })) }));
  return new Table({ width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA }, columnWidths: widths, rows: [hdr, ...body] });
}
function totalsTable(lines) {
  const w = [3200, 1800];
  return new Table({ width: { size: 5000, type: WidthType.DXA }, columnWidths: w, alignment: AlignmentType.RIGHT,
    rows: lines.map(([a, v], i) => new TableRow({ children: [cell(a, w[0], { bold: i === lines.length - 1, fill: i === lines.length - 1 ? NAVY : undefined, color: i === lines.length - 1 ? "FFFFFF" : undefined }),
      cell(v, w[1], { mono: true, align: AlignmentType.RIGHT, bold: i === lines.length - 1, fill: i === lines.length - 1 ? NAVY : undefined, color: i === lines.length - 1 ? "FFFFFF" : undefined })] })) });
}
const blankRows = (n, cols) => Array.from({ length: n }, (_, i) => [String(i + 1), ...Array(cols - 1).fill("")]);

// ---------------- quotation
function quotation() {
  const W = [600, 4238, 900, 1400, 1100, 1400];
  return new Document({ creator: "SALIS AUTO", title: "SALIS AUTO quotation", styles: styles(false), numbering, sections: [section(false, [
    P("Quotation · عرض سعر", { heading: HeadingLevel.HEADING_1 }),
    P(["Quotation No.: ", "Q-____", "     Date: ", "____/____/______", "     Valid until: ", "____/____/______"], { size: 19 }),
    P(["Customer · العميل: ", "[Name]", "     Mobile · الجوال: ", "[05X XXX XXXX]"], { size: 19 }),
    P(["Vehicle · المركبة: ", "[Make, model, year]", "     Plate · اللوحة: ", "[ABC 1234]", "     Odometer: ", "[km]"], { size: 19, spacing: { after: 240 } }),
    table(W, ["#", "Description · الوصف", "Qty", "Unit SAR", "VAT 15%", "Total SAR"], blankRows(8, 6)),
    P("", { spacing: { after: 120 } }),
    totalsTable([["Labour · الأعمال", "0.00"], ["Parts · القطع", "0.00"], ["Subtotal · قبل الضريبة", "0.00"], ["VAT 15% · الضريبة", "0.00"], ["Total SAR · الإجمالي", "0.00"]]),
    P("Terms", { heading: HeadingLevel.HEADING_2 }),
    P("Prices include parts and labour as listed. Additional work is quoted and approved before it starts.", { bullet: true }),
    P("The customer can approve this quotation from their phone with an SMS-verified signature.", { bullet: true }),
    P("[Warranty, payment and validity terms]", { bullet: true, spacing: { after: 480 } }),
    P("Customer approval · موافقة العميل: ______________________     Service advisor · مستشار الخدمة: ______________________"),
  ])] });
}

// ---------------- tax invoice (bilingual layout guide)
function invoice() {
  const W = [600, 3838, 900, 1400, 1300, 1600];
  return new Document({ creator: "SALIS AUTO", title: "SALIS AUTO tax invoice layout", styles: styles(false), numbering, sections: [section(false, [
    P([new TextRun({ text: "Tax Invoice", font: "Montserrat", bold: true, size: 36 }), new TextRun({ text: "     فاتورة ضريبية", font: "Noto Sans Arabic", bold: true, size: 32, rightToLeft: true })]),
    P(["Invoice No. · رقم الفاتورة: ", "INV-____", "     Issue date · تاريخ الإصدار: ", "____/____/______"], { size: 19 }),
    P(["Seller · البائع: SALIS AUTO · سلس اوتو, ", CO.cityEn, " · VAT ", CO.vat, " · CR ", CO.cr], { size: 19 }),
    P(["Buyer · المشتري: ", "[Name]", " · VAT (B2B) · الرقم الضريبي: ", "[_______________]", " · Address: ", "[__________]"], { size: 19, spacing: { after: 240 } }),
    table(W, ["#", "Description · الوصف", "Qty", "Unit SAR", "VAT 15%", "Total SAR"], blankRows(10, 6)),
    P("", { spacing: { after: 120 } }),
    totalsTable([["Total excl. VAT · الإجمالي قبل الضريبة", "0.00"], ["VAT 15% · ضريبة القيمة المضافة", "0.00"], ["Total incl. VAT · الإجمالي", "SAR 0.00"]]),
    P("", { spacing: { after: 240 } }),
    P("ZATCA QR code area · منطقة رمز الاستجابة — the issuing system generates the compliant invoice, QR and XML. This file is a layout guide.", { style: "Muted" }),
  ])] });
}

// ---------------- report
function report() {
  return new Document({ creator: "SALIS AUTO", title: "SALIS AUTO report template", styles: styles(false), numbering, sections: [section(false, [
    P("[Report title]", { heading: HeadingLevel.HEADING_1 }),
    P("[Workshop / branch] · [Period] · [Author]", { style: "Muted", spacing: { after: 360 } }),
    P("Summary", { heading: HeadingLevel.HEADING_2 }),
    P("[Two or three sentences: what happened, the number that matters, and what should change.]"),
    P("Findings", { heading: HeadingLevel.HEADING_2 }),
    P("[Finding one — with its baseline, e.g. from X to Y over the period]", { bullet: true }),
    P("[Finding two]", { bullet: true }),
    P("[Finding three]", { bullet: true }),
    P("Next steps", { heading: HeadingLevel.HEADING_2 }),
    table([600, 5000, 2238, 1800], ["#", "Action", "Owner", "Due"], blankRows(4, 4)),
  ])] });
}

fs.mkdirSync(path.join(__dirname, "out"), { recursive: true });
Promise.all([
  save("SalisAuto_Letterhead_EN.docx", letter(false)), save("SalisAuto_Letterhead_AR.docx", letter(true)),
  save("SalisAuto_Quotation_EN.docx", quotation()), save("SalisAuto_Tax-Invoice-Layout_Bilingual.docx", invoice()), save("SalisAuto_Report_EN.docx", report()),
]).then((f) => console.log(f.join("\n")));
