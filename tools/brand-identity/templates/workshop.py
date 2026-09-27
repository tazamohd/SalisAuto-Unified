"""Workshop operation documents, customer extras, events and parent-brand lockup."""
from common import page, logo, icon, pattern, CO

B = 3.0
C_OPS, C_CX, C_EVT = "14_workshop-forms", "15_customer-extras", "16_events"

def trim(w, h, inner):
    return f'<div class="abs" style="left:{B}mm;top:{B}mm;width:{w}mm;height:{h}mm">{inner}</div>'

WHITE = '<div class="fill" style="background:#fff"></div>'
FORM_CSS = (".f{border:.3mm solid #C9D3E0;border-radius:1.2mm;padding:1.6mm 2mm;min-height:9mm}"
            ".f .l{font-size:5.6pt;color:var(--muted);font-weight:600;letter-spacing:.02em}.f .l .a{font-family:var(--fa);float:right;font-weight:600}"
            ".sec{display:flex;justify-content:space-between;align-items:center;background:var(--navy);color:#fff;border-radius:1.2mm;padding:1.4mm 2.4mm;font-size:7.2pt;font-weight:700;margin:3.2mm 0 1.6mm}"
            ".sec .a{font-family:var(--fa)}"
            "table.t{width:100%;border-collapse:collapse;font-size:6.6pt}table.t th{background:var(--mist);color:var(--ink);text-align:start;padding:1.4mm 1.6mm;font-weight:700;border-bottom:.4mm solid var(--navy)}"
            "table.t th span{display:block;font-family:var(--fa);font-weight:600;color:var(--muted)}table.t td{border-bottom:.25mm solid #DEE6F0;height:6.6mm;padding:0 1.6mm}"
            "table.t td.n,table.t th.n{text-align:right;font-family:var(--fm)}.box{display:inline-block;width:3.2mm;height:3.2mm;border:.35mm solid var(--navy);border-radius:.6mm;vertical-align:-.6mm}")

def fld(en, ar, span=1, h=None):
    return f'<div class="f" style="grid-column:span {span};{f"min-height:{h}mm" if h else ""}"><div class="l">{en}<span class="a">{ar}</span></div></div>'

def sec(en, ar):
    return f'<div class="sec"><span>{en}</span><span class="a">{ar}</span></div>'

def grid(cols, items):
    return f'<div style="display:grid;grid-template-columns:repeat({cols},1fr);gap:1.6mm">{"".join(items)}</div>'

def header(title_en, title_ar, no_label=("No.", "رقم")):
    return (f'<div class="row" style="justify-content:space-between;align-items:center">{logo("en", "full-colour", "width:34mm")}'
            f'<div style="text-align:center"><div class="disp" style="font-size:15pt">{title_en}</div><div style="font-family:var(--fa);font-weight:800;font-size:13pt">{title_ar}</div></div>'
            f'<div style="text-align:right;font-size:7pt"><div class="mono" style="font-size:9pt;font-weight:700">{no_label[0]} ________</div>'
            f'<div style="font-family:var(--fa);color:var(--muted)">{no_label[1]}</div><div style="margin-top:1mm;color:var(--muted)"><span class="mono">Date · ___/___/______</span> <span style="font-family:var(--fa)">التاريخ</span></div></div></div>'
            f'<div style="height:1mm;background:var(--grad);border-radius:1mm;margin:3mm 0 1mm"></div>')

def footer():
    return (f'<div class="abs row" style="left:12mm;right:12mm;bottom:7mm;justify-content:space-between;font-size:6pt;color:var(--muted)">'
            f'<span class="mono ltr">{CO["web"]} · {CO["phone"]} · {CO["mail"]}</span><span>CR · س.ت {CO["cr"]} · VAT · الرقم الضريبي {CO["vat"]}</span></div>')

def car_top(w=62):
    """Vehicle top-view outline for marking damage at check-in."""
    return (f'<svg viewBox="0 0 120 220" width="{w}mm" height="{w * 220 / 120:.1f}mm" fill="none" stroke="#0B1F3B" stroke-width="1.6" stroke-linejoin="round">'
            '<rect x="22" y="8" width="76" height="204" rx="30"/><path d="M30 62 Q60 48 90 62 L86 92 Q60 84 34 92 Z"/><path d="M34 150 Q60 158 86 150 L90 176 Q60 188 30 176 Z"/>'
            '<path d="M34 96 L34 146 M86 96 L86 146"/><rect x="10" y="40" width="12" height="30" rx="4"/><rect x="98" y="40" width="12" height="30" rx="4"/>'
            '<rect x="10" y="150" width="12" height="30" rx="4"/><rect x="98" y="150" width="12" height="30" rx="4"/>'
            '<text x="60" y="30" font-size="9" text-anchor="middle" fill="#516079" stroke="none" font-family="Inter">FRONT · الأمام</text></svg>')

def fuel_gauge():
    ticks = "".join(f'<span style="flex:1;text-align:center"><span class="box"></span><br>{t}</span>' for t in ("E", "¼", "½", "¾", "F"))
    return f'<div class="row" style="font-size:6pt;gap:1mm">{ticks}</div>'

# ------------------------------------------------------------------ job card
def job_card():
    w, h = 210, 297
    labour = "".join("<tr><td></td><td></td><td class='n'></td><td class='n'></td></tr>" for _ in range(4))
    parts = "".join("<tr><td></td><td></td><td class='n'></td><td class='n'></td><td class='n'></td></tr>" for _ in range(4))
    inner = (header("Job Card", "بطاقة العمل", ("Job No.", "رقم أمر العمل")) +
        sec("Customer", "العميل") + grid(4, [fld("Name", "الاسم", 2), fld("Mobile", "الجوال"), fld("VAT No. (B2B)", "الرقم الضريبي")]) +
        sec("Vehicle", "المركبة") + grid(6, [fld("Plate", "اللوحة"), fld("Make", "الصانع"), fld("Model", "الطراز"), fld("Year", "السنة"), fld("VIN", "رقم الهيكل", 2),
                                            fld("Odometer km", "العداد كم", 2), f'<div class="f" style="grid-column:span 2"><div class="l">Fuel level<span class="a">مستوى الوقود</span></div>{fuel_gauge()}</div>',
                                            fld("Bay · Technician", "مساحة العمل · الفني", 2)]) +
        f'<div style="display:grid;grid-template-columns:1fr 50mm;gap:4mm">'
        f'<div>{sec("Customer complaint", "شكوى العميل")}{fld("", "", 1, 15)}{sec("Diagnosis", "التشخيص")}{fld("", "", 1, 15)}</div>'
        f'<div>{sec("Check-in condition", "حالة الاستلام")}<div style="display:flex;justify-content:center">{car_top(24)}</div>'
        f'<div style="font-size:5.6pt;color:var(--muted);text-align:center">Mark: ✕ dent · ○ scratch · △ crack<br><span style="font-family:var(--fa)">علّم: ✕ صدمة · ○ خدش · △ كسر</span></div></div></div>' +
        sec("Labour", "الأعمال") + f'<table class="t"><tr><th>Operation<span>العملية</span></th><th>Technician<span>الفني</span></th><th class="n">Hours<span>الساعات</span></th><th class="n">Amount SAR<span>المبلغ ر.س</span></th></tr>{labour}</table>' +
        sec("Parts", "القطع") + f'<table class="t"><tr><th>Part No.<span>رقم القطعة</span></th><th>Description<span>الوصف</span></th><th class="n">Qty<span>الكمية</span></th><th class="n">Unit<span>السعر</span></th><th class="n">Amount SAR<span>المبلغ</span></th></tr>{parts}</table>' +
        f'<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:1.6mm;margin-top:3mm">{fld("Customer approval · signature", "موافقة العميل · التوقيع", 1, 14)}{fld("Service advisor", "مستشار الخدمة", 1, 14)}{fld("Quality check · road test", "فحص الجودة · تجربة الطريق", 1, 14)}</div>')
    page(C_OPS, "job-card_A4_bilingual", w, h, WHITE + trim(w, h, f'<div class="abs" style="left:12mm;right:12mm;top:10mm">{inner}</div>' + footer()), "mm", B, extra_css=FORM_CSS)

# ------------------------------------------------------------------ estimate / quotation
def estimate():
    w, h = 210, 297
    rows = "".join("<tr><td></td><td></td><td class='n'></td><td class='n'></td><td class='n'></td><td class='n'></td></tr>" for _ in range(10))
    tot = "".join(f'<div class="row" style="justify-content:space-between;padding:1.8mm 2mm;border-bottom:.25mm solid var(--line)"><span>{a} <span style="font-family:var(--fa);color:var(--muted)">{b}</span></span><span class="mono">0.00</span></div>'
                  for a, b in (("Labour", "الأعمال"), ("Parts", "القطع"), ("Subtotal", "الإجمالي قبل الضريبة"), ("VAT 15%", "ضريبة القيمة المضافة ١٥٪")))
    inner = (header("Estimate · Quotation", "تقدير تكلفة · عرض سعر", ("Estimate No.", "رقم التقدير")) +
        grid(4, [fld("Customer", "العميل", 2), fld("Mobile", "الجوال"), fld("Valid until", "صالح حتى")]) + '<div style="height:1.6mm"></div>' +
        grid(4, [fld("Plate", "اللوحة"), fld("Vehicle", "المركبة", 2), fld("Odometer km", "العداد كم")]) +
        sec("Proposed work", "الأعمال المقترحة") +
        f'<table class="t"><tr><th>#<span>م</span></th><th>Description<span>الوصف</span></th><th class="n">Qty<span>الكمية</span></th><th class="n">Unit SAR<span>السعر</span></th><th class="n">VAT<span>الضريبة</span></th><th class="n">Total SAR<span>الإجمالي</span></th></tr>{rows}</table>'
        f'<div style="display:grid;grid-template-columns:1fr 80mm;gap:6mm;margin-top:4mm">'
        f'<div style="font-size:6.8pt;color:var(--muted);line-height:1.55">Prices include parts and labour as listed. Additional work is quoted and approved before it starts.<br>'
        f'<span style="font-family:var(--fa)">الأسعار تشمل القطع والأعمال المذكورة. أي عمل إضافي يُسعَّر ويُعتمد قبل البدء.</span><br><br>'
        f'<span class="b" style="font-weight:600">Approve from your phone: an SMS link opens this estimate for signature.</span><br><span style="font-family:var(--fa)" class="b">اعتمد من هاتفك: رابط برسالة نصية يفتح التقدير للتوقيع.</span></div>'
        f'<div class="mono" style="font-size:7.5pt">{tot}<div class="row" style="justify-content:space-between;padding:2.4mm 2mm;margin-top:1.5mm;background:var(--navy);color:#fff;font-weight:700"><span>Total · <span style="font-family:var(--fa)">الإجمالي</span></span><span>SAR 0.00</span></div></div></div>'
        f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:1.6mm;margin-top:5mm">{fld("Customer approval · signature & date", "موافقة العميل · التوقيع والتاريخ", 1, 16)}{fld("Service advisor", "مستشار الخدمة", 1, 16)}</div>')
    page(C_OPS, "estimate-quotation_A4_bilingual", w, h, WHITE + trim(w, h, f'<div class="abs" style="left:12mm;right:12mm;top:10mm">{inner}</div>' + footer()), "mm", B, extra_css=FORM_CSS)

# ------------------------------------------------------------------ inspection checklist
def inspection():
    w, h = 210, 297
    groups = [("Tyres & wheels", "الإطارات والعجلات", [("Tread depth FL/FR/RL/RR", "عمق النقشة"), ("Tyre pressure", "ضغط الإطارات"), ("Wheel damage", "تلف الجنوط"), ("Spare & tools", "الإطار الاحتياطي والعدة")]),
              ("Brakes", "الفرامل", [("Front pads", "الفحمات الأمامية"), ("Rear pads / shoes", "الفحمات الخلفية"), ("Discs", "الأقراص"), ("Brake fluid", "زيت الفرامل")]),
              ("Fluids", "السوائل", [("Engine oil", "زيت المحرك"), ("Coolant", "سائل التبريد"), ("Transmission", "زيت القير"), ("Washer fluid", "ماء المساحات")]),
              ("Electrical", "الكهرباء", [("Battery test", "فحص البطارية"), ("Headlights", "الأنوار الأمامية"), ("Brake & tail lights", "أنوار الفرامل والخلفية"), ("Indicators & horn", "الإشارات والبوق")]),
              ("Under the car", "أسفل المركبة", [("Suspension & shocks", "المساعدات والتعليق"), ("Steering", "التوجيه"), ("Exhaust", "العادم"), ("Leaks", "التسريبات")]),
              ("Interior & A/C", "المقصورة والتكييف", [("A/C cooling", "تبريد المكيف"), ("Cabin filter", "فلتر المكيف"), ("Wipers", "المساحات"), ("Seat belts", "أحزمة الأمان")])]
    def block(en, ar, items):
        rows = "".join(f'<tr><td>{a}<span style="float:right;font-family:var(--fa);color:var(--muted)">{b}</span></td>'
                       f'<td style="text-align:center"><span class="box"></span></td><td style="text-align:center"><span class="box" style="border-color:var(--orange)"></span></td><td style="text-align:center"><span class="box" style="border-color:var(--orange);background:rgba(249,115,22,.15)"></span></td><td></td></tr>' for a, b in items)
        return (f'<div>{sec(en, ar)}<table class="t"><tr><th>Item<span>البند</span></th><th style="text-align:center;width:11mm;color:var(--blue)">OK<span>سليم</span></th>'
                f'<th style="text-align:center;width:13mm;color:var(--orange)">Soon<span>قريباً</span></th><th style="text-align:center;width:13mm;color:var(--orange)">Now<span>فوراً</span></th><th style="width:26mm">Notes<span>ملاحظات</span></th></tr>{rows}</table></div>')
    body = "".join(block(*g) for g in groups)
    inner = (header("Multi-point Inspection", "فحص متعدد النقاط", ("Job No.", "رقم أمر العمل")) +
             grid(4, [fld("Plate", "اللوحة"), fld("Vehicle", "المركبة", 2), fld("Odometer km", "العداد كم")]) +
             f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:0 5mm">{body}</div>'
             f'<div style="font-size:6.2pt;color:var(--muted);margin-top:3mm">Blue = OK · Orange = needs attention (soon / now). No other colours, so the sheet reads the same in black-and-white copies. '
             f'<span style="font-family:var(--fa)">الأزرق = سليم · البرتقالي = يحتاج انتباهاً.</span></div>'
             f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:1.6mm;margin-top:3mm">{fld("Technician", "الفني", 1, 13)}{fld("Customer acknowledgement", "إقرار العميل", 1, 13)}</div>')
    page(C_OPS, "inspection-checklist_A4_bilingual", w, h, WHITE + trim(w, h, f'<div class="abs" style="left:12mm;right:12mm;top:10mm">{inner}</div>' + footer()), "mm", B, extra_css=FORM_CSS)

# ------------------------------------------------------------------ delivery note / handover (A5)
def delivery_note():
    w, h = 148, 210
    checks = "".join(f'<div class="row" style="gap:2mm;padding:1.4mm 0;border-bottom:.25mm solid var(--line);font-size:6.8pt"><span class="box"></span><span style="flex:1">{a}</span><span style="font-family:var(--fa);color:var(--muted)">{b}</span></div>'
                     for a, b in (("Work explained to customer", "شُرح العمل للعميل"), ("Old parts offered / returned", "عُرضت القطع القديمة"), ("Vehicle cleaned", "نُظّفت المركبة"),
                                  ("Keys, documents and belongings returned", "سُلّمت المفاتيح والمستندات والمقتنيات"), ("Invoice issued and paid", "صدرت الفاتورة وسُدّدت"), ("Next service booked", "حُجزت الصيانة القادمة")))
    inner = (header("Vehicle Handover", "تسليم المركبة", ("Job No.", "رقم أمر العمل")) + grid(2, [fld("Plate", "اللوحة"), fld("Odometer km", "العداد كم"), fld("Customer", "العميل"), fld("Invoice No.", "رقم الفاتورة")])
             + sec("Handover checklist", "قائمة التسليم") + checks + f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:1.6mm;margin-top:4mm">{fld("Received by · signature", "المستلم · التوقيع", 1, 15)}{fld("Handed over by", "المسلِّم", 1, 15)}</div>')
    page(C_OPS, "delivery-handover_A5_bilingual", w, h, WHITE + trim(w, h, f'<div class="abs" style="left:9mm;right:9mm;top:8mm">{inner}</div>'), "mm", B, extra_css=FORM_CSS)

# ------------------------------------------------------------------ warranty card, feedback card
def warranty_card():
    w, h = 148, 105
    inner = (f'<div class="abs" style="left:8mm;top:7mm">{logo("en", "full-colour", "width:30mm")}</div>'
             f'<div class="abs" style="right:8mm;top:8mm;text-align:right"><div class="disp" style="font-size:14pt">Service Warranty</div><div style="font-family:var(--fa);font-weight:800;font-size:12pt">ضمان الخدمة</div></div>'
             f'<div class="abs" style="left:8mm;right:8mm;top:30mm">{grid(3, [fld("Job No.", "رقم العمل"), fld("Plate", "اللوحة"), fld("Date", "التاريخ"), fld("Work covered", "العمل المشمول", 2), fld("Valid until · km", "صالح حتى · كم")])}</div>'
             f'<div class="abs" style="left:8mm;right:8mm;bottom:9mm;font-size:6pt;color:var(--muted);line-height:1.5">Terms: [warranty terms — period, mileage, exclusions]. Keep this card with the vehicle documents.<br>'
             f'<span style="font-family:var(--fa)">الشروط: [شروط الضمان — المدة، المسافة، الاستثناءات]. احتفظ بهذه البطاقة مع مستندات المركبة.</span></div>')
    page(C_CX, "warranty-card_148x105mm", w, h, WHITE + f'<div class="abs" style="left:0;right:0;bottom:0;height:{B + 3}mm;background:var(--grad)"></div>' + trim(w, h, inner), "mm", B, extra_css=FORM_CSS)

def feedback_card():
    w, h = 105, 148
    q = [("Was the work explained clearly?", "هل شُرح العمل بوضوح؟"), ("Was the car ready when promised?", "هل كانت المركبة جاهزة في الموعد؟"), ("Would you recommend us?", "هل توصي بنا؟")]
    rows = "".join(f'<div style="margin-top:4mm"><div style="font-size:7pt;font-weight:600">{a}</div><div style="font-family:var(--fa);font-size:7pt;color:var(--muted)">{b}</div>'
                   f'<div class="row" style="gap:2.4mm;margin-top:1.5mm">' + "".join(f'<span style="width:9mm;height:7mm;border:.35mm solid var(--navy);border-radius:1mm;display:grid;place-items:center;font-size:7pt" class="mono">{n}</span>' for n in range(1, 6)) + '</div></div>' for a, b in q)
    inner = (f'<div class="row" style="justify-content:space-between">{logo("en", "full-colour", "width:26mm")}<div style="text-align:right"><div class="disp" style="font-size:12pt">How did we do?</div><div style="font-family:var(--fa);font-weight:800;font-size:11pt">كيف كانت تجربتك؟</div></div></div>'
             + rows + f'<div class="row" style="margin-top:5mm;gap:4mm;align-items:center"><div style="width:22mm;height:22mm;border:.3mm dashed var(--muted);display:grid;place-items:center;font-size:5.5pt;color:var(--muted)">QR</div>'
             f'<div style="font-size:6.5pt;color:var(--muted)">Or scan to answer on your phone.<br><span style="font-family:var(--fa)">أو امسح الرمز للإجابة من هاتفك.</span></div></div>')
    page(C_CX, "feedback-card_A6_105x148mm", w, h, WHITE + f'<div class="abs" style="left:0;right:0;top:0;height:{B + 3}mm;background:var(--grad)"></div>' + trim(w, h, f'<div class="abs" style="left:7mm;right:7mm;top:9mm">{inner}</div>'), "mm", B, extra_css=FORM_CSS)

# ------------------------------------------------------------------ thermal receipt 80 mm (monochrome)
def receipt():
    w, h = 80, 230
    line = '<div style="border-top:.3mm dashed #000;margin:2mm 0"></div>'
    items = "".join(f'<div class="row" style="justify-content:space-between"><span>{a}</span><span>0.00</span></div>' for a in ("[Item 1]", "[Item 2]", "[Item 3]"))
    inner = (f'<div style="display:flex;justify-content:center">{logo("en", "mono-black", "width:40mm")}</div>'
             f'<div style="text-align:center;margin-top:2mm"><b>SALIS AUTO · سلس اوتو</b><br>{CO["city_en"]}<br>VAT · الرقم الضريبي {CO["vat"]}<br>'
             f'<b style="font-size:9pt">Simplified Tax Invoice</b><br><b style="font-family:var(--fa);font-size:9pt">فاتورة ضريبية مبسطة</b></div>' + line +
             '<div>Invoice · الفاتورة: ________<br>Date · التاريخ: ____/____/______ __:__<br>Plate · اللوحة: ________</div>' + line + items + line +
             '<div class="row" style="justify-content:space-between"><span>Subtotal · قبل الضريبة</span><span>0.00</span></div>'
             '<div class="row" style="justify-content:space-between"><span>VAT 15% · الضريبة</span><span>0.00</span></div>'
             '<div class="row" style="justify-content:space-between;font-weight:700;font-size:9pt;margin-top:1mm"><span>TOTAL SAR · الإجمالي</span><span>0.00</span></div>' + line +
             '<div style="display:flex;justify-content:center"><div style="width:30mm;height:30mm;border:.3mm dashed #000;display:grid;place-items:center">ZATCA QR</div></div>'
             f'<div style="text-align:center;margin-top:2mm">Thank you · شكراً لزيارتكم<br>{CO["web"]} · {CO["phone"]}</div>')
    page(C_OPS, "receipt_thermal_80mm", w, h, WHITE + f'<div class="abs mono" style="left:4mm;right:4mm;top:4mm;font-size:7pt;line-height:1.45;color:#000">{inner}</div>', "mm", 0, dpi=203,
         extra_css="body{filter:grayscale(1)}")

# ------------------------------------------------------------------ customer extras
def mirror_hanger():
    w, h = 100, 260
    for lang in ("en", "ar"):
        T = (lambda e, a: e if lang == "en" else a)
        inner = (f'<div class="abs" style="left:26mm;top:10mm;width:48mm;height:48mm;border-radius:50%;border:.4mm dashed #F97316"></div>'
                 f'<div class="abs" style="left:48mm;top:34mm;width:4mm;height:30mm;border-left:.4mm dashed #F97316"></div>'
                 f'<div class="abs col" style="left:10mm;right:10mm;top:78mm;gap:5mm;align-items:center;text-align:center;color:#fff">{logo(lang, "reversed", "width:70mm")}'
                 f'<div class="disp" style="font-size:16pt">{T("In service", "قيد الخدمة")}</div></div>'
                 f'<div class="abs col" style="left:10mm;right:10mm;bottom:22mm;gap:4mm;color:#fff;font-size:10pt">'
                 + "".join(f'<div style="border-bottom:.4mm solid #1E3A5F;padding-bottom:2mm">{a}</div>' for a in (T("Job No.", "رقم العمل"), T("Plate", "اللوحة"), T("Bay", "مساحة العمل"), T("Ready by", "جاهزة الساعة"))) + '</div>')
        page(C_CX, f"mirror-hang-tag_100x260mm_{lang}", w, h, '<div class="fill navy"></div>' + pattern("navy", "60mm", .4) + trim(w, h, inner), "mm", B, lang)

def cards():
    # appointment reminder 85x55, loyalty card CR80 front/back, gift voucher 210x99
    inner = (f'<div class="abs" style="left:5mm;top:5mm">{logo("en", "full-colour", "width:24mm")}</div>'
             f'<div class="abs" style="right:5mm;top:5mm;text-align:right"><div class="disp" style="font-size:9pt">Your next appointment</div><div style="font-family:var(--fa);font-weight:700;font-size:8pt">موعدك القادم</div></div>'
             f'<div class="abs col" style="left:5mm;right:5mm;bottom:5mm;gap:2.2mm;font-size:6.5pt">'
             + "".join(f'<div class="row" style="gap:2mm"><b style="min-width:16mm">{a}</b><span style="flex:1;border-bottom:.3mm solid var(--line);height:3.4mm"></span><span style="font-family:var(--fa);min-width:12mm;text-align:right">{b}</span></div>'
                       for a, b in (("Date", "التاريخ"), ("Time", "الوقت"), ("Service", "الخدمة"))) + '</div>')
    page(C_CX, "appointment-card_85x55mm", 85, 55, WHITE + f'<div class="abs" style="left:0;top:0;bottom:0;width:{B + 2.5}mm;background:var(--grad)"></div>' + trim(85, 55, inner), "mm", B, extra_css=FORM_CSS)
    front = ('<div class="fill navy"></div>' + pattern("navy", "40mm", .6) +
             trim(85.6, 54, f'<div class="abs" style="left:5mm;top:5mm">{logo("en", "reversed", "width:30mm")}</div>'
                  f'<div class="abs" style="right:5mm;top:6mm;text-align:right;color:#fff"><div class="eyebrow" style="font-size:6pt;color:#0BB3FF">Service club</div><div style="font-family:var(--fa);font-size:8pt;font-weight:700">نادي الخدمة</div></div>'
                  f'<div class="abs mono" style="left:5mm;bottom:10mm;color:#fff;font-size:10pt;letter-spacing:.12em">0000 0000 0000</div>'
                  f'<div class="abs" style="left:5mm;bottom:5mm;color:#9DB4D6;font-size:6.5pt">[Member name] · <span style="font-family:var(--fa)">[اسم العضو]</span></div>'))
    page(C_CX, "loyalty-card_CR80_front", 85.6, 54, front, "mm", B)
    stamps = "".join(f'<span style="width:10mm;height:10mm;border-radius:50%;border:.35mm solid {"var(--orange)" if i == 9 else "var(--navy)"};display:grid;place-items:center;font-size:5.5pt" class="mono">{i + 1}</span>' for i in range(10))
    back = WHITE + trim(85.6, 54, f'<div class="abs" style="left:5mm;right:5mm;top:5mm;font-size:6.5pt"><b>Every 10th service visit: [reward]</b><br><span style="font-family:var(--fa)">كل زيارة عاشرة: [المكافأة]</span></div>'
                          f'<div class="abs" style="left:5mm;right:5mm;top:17mm;display:grid;grid-template-columns:repeat(5,1fr);gap:2mm;justify-items:center">{stamps}</div>'
                          f'<div class="abs mono" style="left:5mm;bottom:4mm;font-size:5.5pt;color:var(--muted)">{CO["web"]} · {CO["phone"]}</div>')
    page(C_CX, "loyalty-card_CR80_back", 85.6, 54, back, "mm", B, extra_css=FORM_CSS)
    v = ('<div class="fill navy"></div>' + pattern("navy", "80mm", .5) +
         trim(210, 99, f'<div class="abs" style="left:12mm;top:12mm">{logo("en", "reversed", "width:44mm")}</div>'
              f'<div class="abs" style="left:12mm;bottom:12mm;color:#fff"><div class="disp" style="font-size:22pt">Gift voucher</div><div style="font-family:var(--fa);font-size:18pt;font-weight:800">قسيمة هدية</div></div>'
              f'<div class="abs" style="right:12mm;top:12mm;text-align:right;color:#fff"><div class="eyebrow" style="font-size:7pt;color:#0BB3FF">Value · القيمة</div><div class="disp mono gtext" style="font-size:34pt">SAR [000]</div></div>'
              f'<div class="abs col" style="right:12mm;bottom:12mm;gap:2mm;color:#9DB4D6;font-size:7pt;text-align:right"><span class="mono">No. · رقم ________</span><span class="mono">Valid until · صالحة حتى ___/___/______</span></div>'))
    page(C_CX, "gift-voucher_210x99mm", 210, 99, v, "mm", B)

def small_signs():
    for lang in ("en", "ar"):
        T = (lambda e, a: e if lang == "en" else a)
        body = ('<div class="fill navy"></div>' + trim(400, 600,
                f'<div class="abs col" style="left:30mm;right:30mm;top:40mm;bottom:40mm;justify-content:space-between;align-items:center;text-align:center;color:#fff">'
                f'<div style="width:190mm;height:190mm;border-radius:24mm;background:var(--blue);display:grid;place-items:center" class="disp"><span style="font-size:420pt;line-height:1">P</span></div>'
                f'<div><div class="disp" style="font-size:88pt">{T("Customer parking", "مواقف العملاء")}</div><div style="font-size:40pt;color:#9DB4D6;margin-top:6mm">{T("Service customers only", "لعملاء الخدمة فقط")}</div></div>'
                f'{logo(lang, "reversed", "width:180mm")}</div>'))
        page(C_CX, f"parking-sign_400x600mm_{lang}", 400, 600, body, "mm", B, lang, 100)
    page(C_CX, "plate-frame-strip_520x30mm", 520, 30,
         f'<div class="fill navy"></div><div class="abs row" style="left:{B}mm;top:{B}mm;width:520mm;height:30mm;justify-content:center;gap:30mm;color:#fff">'
         f'<span class="mono" style="font-size:40pt;font-weight:700">{CO["web"]}</span><span style="font-family:var(--fa);font-size:40pt;font-weight:700">سلس اوتو</span></div>', "mm", B, dpi=150)

# ------------------------------------------------------------------ events
def events():
    body = ('<div class="fill navy"></div>' + pattern("navy", "700mm", .5) +
            f'<img src="../../assets/logo/logo_en_reversed.svg" style="position:absolute;left:{B + 260}mm;top:{B + 260}mm;width:1150mm;height:auto">'
            f'<img src="../../assets/logo/logo_ar_reversed.svg" style="position:absolute;right:{B + 260}mm;top:{B + 340}mm;width:700mm;height:auto">'
            f'<div class="abs disp" style="left:{B + 260}mm;top:{B + 1150}mm;font-size:170mm;line-height:1.05;color:#fff">Workshop Management.<br><span class="gtext">Saudi Standard.</span></div>'
            f'<div class="abs" dir="rtl" style="left:{B + 260}mm;top:{B + 1600}mm;font-family:var(--fa);font-size:140mm;font-weight:800;color:#9DB4D6">إدارة ورش السيارات. معيار سعودي.</div>'
            f'<div class="abs mono" style="left:{B + 260}mm;bottom:{B + 160}mm;font-size:110mm;color:#fff">{CO["web"]}</div>')
    page(C_EVT, "booth-backwall_3000x2400mm", 3000, 2400, body, "mm", B, dpi=30)
    page(C_EVT, "booth-counter-front_1000x900mm", 1000, 900, '<div class="fill navy"></div>' + pattern("navy", "300mm", .5) +
         trim(1000, 900, f'<div class="fill col" style="justify-content:center;align-items:center;gap:40mm">{logo("en", "reversed", "width:640mm")}<div class="mono" style="font-size:110pt;color:#fff">{CO["web"]}</div></div>'), "mm", B, dpi=60)
    page(C_EVT, "feather-flag_600x2800mm", 600, 2800, '<div class="fill navy"></div>' + pattern("navy", "260mm", .5) +
         trim(600, 2800, f'<div class="abs col" style="left:60mm;right:60mm;top:200mm;gap:200mm;align-items:center">{logo("en", "reversed", "width:480mm")}{logo("ar", "reversed", "width:480mm")}'
              f'<div class="mono" style="font-size:120pt;color:#fff;transform:rotate(-90deg);margin-top:500mm;white-space:nowrap">{CO["web"]}</div></div>'), "mm", B, dpi=60)
    tent = (f'<div class="abs col" style="left:0;right:0;top:{B}mm;height:105mm;justify-content:center;align-items:center;gap:6mm;transform:rotate(180deg)">{logo("ar", "full-colour", "width:80mm")}<div style="font-family:var(--fa);font-size:16pt;font-weight:700">امسح الرمز لحجز عرض توضيحي</div></div>'
            f'<div class="abs" style="left:0;right:0;top:{B + 105}mm;border-top:.3mm dashed #F97316"></div>'
            f'<div class="abs col" style="left:0;right:0;top:{B + 105}mm;height:105mm;justify-content:center;align-items:center;gap:6mm">{logo("en", "full-colour", "width:80mm")}<div class="disp" style="font-size:16pt">Scan to book a demo</div>'
            f'<div style="width:28mm;height:28mm;border:.3mm dashed var(--muted);display:grid;place-items:center;font-size:7pt;color:var(--muted)">QR</div></div>')
    page(C_EVT, "table-tent_A5-folded_148x210mm", 148, 210, WHITE + tent, "mm", B)
    badge = ('<div class="fill" style="background:#fff"></div>' + f'<div class="abs" style="left:0;right:0;top:0;height:{B + 34}mm;background:var(--navy)">{pattern("navy", "40mm", .5)}</div>' +
             trim(105, 148, f'<div class="abs" style="left:34mm;top:5mm;width:37mm;height:6mm;border-radius:3mm;background:#fff"></div>'
                  f'<div class="abs" style="left:0;right:0;top:12mm;display:flex;justify-content:center">{logo("en", "reversed", "width:34mm")}</div>'
                  f'<div class="abs" style="left:8mm;right:8mm;top:48mm;text-align:center"><div class="disp" style="font-size:22pt">Full Name</div><div style="font-family:var(--fa);font-size:16pt;font-weight:700;margin-top:2mm">الاسم الكامل</div>'
                  f'<div class="b" style="font-size:11pt;font-weight:600;margin-top:4mm">Company · الشركة</div></div>'
                  f'<div class="abs" style="left:0;right:0;bottom:0;height:18mm;background:var(--orange);display:grid;place-items:center;color:#fff" class="disp"><span class="disp" style="font-size:14pt">VISITOR · زائر</span></div>'))
    page(C_EVT, "event-badge_A6_105x148mm", 105, 148, badge, "mm", B)

# ------------------------------------------------------------------ parent-brand endorsement lockup
def endorsement():
    for bg, way, col, name in (("#fff", "full-colour", "var(--muted)", "light"), ("var(--navy)", "reversed", "#9DB4D6", "navy")):
        body = (f'<div class="fill" style="background:{bg}"></div><div class="fill row" style="justify-content:center;gap:60px">{logo("en", way, "width:520px")}'
                f'<div style="width:3px;height:260px;background:{col};opacity:.4"></div>'
                f'<div class="col" style="gap:14px"><span class="eyebrow" style="font-size:26px;color:{col}">A product of · من منتجات</span>'
                f'<img src="../../assets/logo/salisco-wordmark{"-white" if name == "navy" else ""}.svg" style="width:380px"></div></div>')
        page(C_EVT, f"endorsement-lockup_salisco_{name}", 1600, 600, body, formats=("png", "pdf"), scale=2)

def build():
    job_card(); estimate(); inspection(); delivery_note(); receipt()
    warranty_card(); feedback_card(); mirror_hanger(); cards(); small_signs()
    events(); endorsement()
