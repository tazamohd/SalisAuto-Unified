"""Customer-facing print masters: mirror hang-tag, plate frame, parking sign, loyalty card,
gift voucher, appointment reminder card. Sample + blank template; live text; guides layer."""
from __future__ import annotations
from lib.brand import Svg, colors, logo_h, esc, FAMILIES, measure
from gen_business_vector import company_fields, sample_flag

CAT = "customer"

def save(reg, s, sub, lang, dims, sample, notes="", status=None, dpi=300):
    p = reg.p("editable", "vector", CAT, sub, f"{s.name}.svg"); s.save(p)
    reg.vector(p, s.name, category=CAT, lang=lang, dims=dims, dpi=dpi, notes=notes,
               status=status or ("Complete — sample" if sample else "Complete — blank template"))

def grad(s, gid, c, vertical=False):
    s.defs.append(f'<linearGradient id="{gid}" x1="0" y1="{1 if vertical else 0}" x2="{0 if vertical else 1}" y2="0">'
                  f'<stop offset="0" stop-color="{c["blue"]}"/><stop offset="1" stop-color="{c["bright"]}"/></linearGradient>')
    return f"url(#{gid})"

def field_box(s, x, y, w, h, label_en, label_ar, value, c, size=None, mono=False):
    """Writable field: label EN (left) + AR (right) above a box; value is live text or empty."""
    s.text(x, y - 1.2, label_en, 2.4, "body", 600, c["muted"], ident="field-label")
    s.text(x + w, y - 1.2, label_ar, 2.6, "ar", 600, c["muted"], ident="field-label-ar")
    s.rect(x, y, w, h, "#FFFFFF", rx=1.2, stroke=c["n300"], sw=0.35, ident="field-box")
    if value:
        s.text(x + 2.5, y + h / 2 + (size or h * 0.42) * 0.36, value, size or h * 0.42, "mono" if mono else "body", 700, c["heading"], ident="field-value")

def hang_tag(reg, data, side, blank):
    c = colors(); spec = data["printer"]["items"]["hang_tag"]; w, h = spec["trim_mm"]; b = spec["bleed_mm"]; safe = spec["safe_mm"]
    hk = spec["hook_cut"]; d = data["docs"]; co = company_fields(data["company"], blank)
    tag = "template" if blank else "sample"
    s = Svg(f"mirror-hang-tag_{side}_{tag}", w, h, bleed=b, title=f"Mirror hang-tag — {side} — {tag}",
            note="CONCEPT die: hook opening and slot are assumptions — VERIFY AGAINST SUPPLIER TEMPLATE.")
    X, Y = s.X, s.Y
    s.rect(0, 0, s.W, s.H, c["white"], "background", ident="card")
    s.rect(0, 0, s.W, Y(70), c["navy"], ident="top-band")
    s.rect(0, Y(70), s.W, 2, grad(s, f"g-{side}-{tag}", c), ident="accent")
    if side == "front":
        s.logo(X(w / 2 - 22), Y(76), 44)
        y = Y(76 + logo_h(44) + 12)
        field_box(s, X(safe + 4), y, w - 2 * safe - 8, 16, "Job card No.", "رقم بطاقة العمل", None if blank else data["company"]["numbering"]["job_card"], c, 6, mono=True)
        y += 27
        field_box(s, X(safe + 4), y, (w - 2 * safe - 8) / 2 - 2, 12, "Plate", "اللوحة", None if blank else d["vehicle"]["plate"], c, 4.2, mono=True)
        field_box(s, X(w / 2 + 2), y, (w - 2 * safe - 8) / 2 - 2, 12, "Ready by", "موعد الجاهزية", None if blank else "17:00", c, 4.6, mono=True)
        y += 21
        s.text(X(safe + 4), y, "Status", 2.6, "body", 700, c["navy"], ident="status-label")
        s.text(X(w - safe - 4), y, "الحالة", 2.8, "ar", 700, c["navy"], ident="status-label-ar")
        y += 4
        for i, (en, ar) in enumerate((("Received", "تم الاستلام"), ("In inspection", "قيد الفحص"), ("Awaiting approval", "بانتظار الموافقة"), ("In repair", "قيد الإصلاح"), ("Ready for collection", "جاهزة للاستلام"))):
            yy = y + i * 8.2
            s.rect(X(safe + 4), yy, 5, 5, "#FFFFFF", rx=0.8, stroke=c["navy"], sw=0.4, ident="tick-box")
            if not blank and i == 3:
                s.add("artwork", f'<path d="M{X(safe+5):.2f} {yy+2.6:.2f} l1.6 1.6 l3 -3.4" fill="none" stroke="{c["blue"]}" stroke-width="0.8" stroke-linecap="round"/>')
            s.text(X(safe + 12), yy + 3.9, en, 3.0, "body", 500, c["body"], ident="status")
            s.text(X(w - safe - 4), yy + 3.9, ar, 3.2, "ar", 500, c["body"], ident="status-ar")
    else:
        s.logo(X(w / 2 - 22), Y(76), 44)
        y = Y(76 + logo_h(44) + 16)
        s.text(X(w / 2), y, "Please leave this tag", 4.2, "display", 700, c["navy"], anchor="middle", ident="msg-1")
        s.text(X(w / 2), y + 6, "on the mirror.", 4.2, "display", 700, c["navy"], anchor="middle", ident="msg-2")
        s.text(X(w / 2), y + 15, "يُرجى ترك هذه البطاقة", 4.4, "ar", 700, c["blue"], anchor="middle", ident="msg-ar-1")
        s.text(X(w / 2), y + 22, "معلَّقة على المرآة.", 4.4, "ar", 700, c["blue"], anchor="middle", ident="msg-ar-2")
        s.text(X(w / 2), y + 34, "It tells our team which job card this vehicle belongs to.", 2.7, "body", 400, c["body"], anchor="middle", ident="why", max_w=w - 2 * safe - 6)
        s.text(X(w / 2), y + 45, "تُعرّف فريقنا ببطاقة العمل الخاصة بهذه المركبة.", 2.9, "ar", 400, c["body"], anchor="middle", ident="why-ar", max_w=w - 2 * safe - 6)
        s.text(X(w / 2), Y(h - safe - 9), co["phone"], 3.4, "mono", 500, c["navy"], anchor="middle", ident="phone")
        s.text(X(w / 2), Y(h - safe - 3), co["web"], 3.0, "body", 500, c["blue"], anchor="middle", ident="web")
    # die: outline with hook opening (circle) and entry slot from the top edge
    cx, cy, r, sw = X(hk["cx_mm"]), Y(hk["cy_mm"]), hk["r_mm"], hk["slot_w_mm"]
    s.add("guides", f'<g id="die-cut" inkscape:label="Die — cut (CONCEPT)"><rect x="{X(0):.2f}" y="{Y(0):.2f}" width="{w}" height="{h}" rx="6" fill="none" stroke="#FF00FF" stroke-width="0.35"/>'
          f'<circle cx="{cx:.2f}" cy="{cy:.2f}" r="{r}" fill="none" stroke="#FF00FF" stroke-width="0.35"/>'
          f'<path d="M{cx-sw/2:.2f} {Y(0):.2f} L{cx-sw/2:.2f} {cy-r+0.5:.2f} M{cx+sw/2:.2f} {Y(0):.2f} L{cx+sw/2:.2f} {cy-r+0.5:.2f}" stroke="#FF00FF" stroke-width="0.35"/></g>')
    s.add("guides", f'<circle cx="{cx:.2f}" cy="{cy:.2f}" r="{r}" fill="#FFFFFF" opacity="0.85"/>')
    s.guide_label(X(2), Y(h) + b - 0.8, "CONCEPT — VERIFY AGAINST SUPPLIER TEMPLATE (hook die)", 2.4)
    s.guides_basic(safe)
    if not blank: sample_flag(s, X(2), b - 0.8, size=2)
    save(reg, s, "hang-tag", "AR+EN", f"{w}×{h} mm + {b} mm bleed", not blank,
         status=("Concept — sample" if not blank else "Concept — blank template") + "; hook die supplier-dependent")

def plate_frame(reg, data, blank):
    c = colors(); spec = data["printer"]["items"]["plate_frame"]; (W, H), (ww, wh) = spec["outer_mm"], spec["window_mm"]
    co = company_fields(data["company"], blank); tag = "template" if blank else "sample"
    s = Svg(f"plate-frame_{tag}", W, H, title=f"Vehicle plate frame — {tag}", note="CONCEPT artwork for a printed plate-frame band. Plate sizes and frame mouldings vary.")
    wx, wy = (W - ww) / 2, (H - wh) / 2
    s.add("artwork", f'<path id="frame" fill-rule="evenodd" fill="{c["navy"]}" d="M8 0 H{W-8} Q{W} 0 {W} 8 V{H-8} Q{W} {H} {W-8} {H} H8 Q0 {H} 0 {H-8} V8 Q0 0 8 0 Z M{wx} {wy} V{wy+wh} H{wx+ww} V{wy} Z"/>')
    s.rect(wx, wy, ww, wh, "#E6E9ED", ident="plate-window-preview", layer="guides")
    s.add("guides", f'<text x="{W/2}" y="{H/2+4}" font-family="Inter" font-size="12" fill="#9BA4B0" text-anchor="middle">PLATE (not printed) — window {ww}×{wh} mm assumed</text>')
    s.text(W / 2 - 6, wy - 4.2, "SALIS AUTO", 10, "display", 800, c["white"], anchor="end", ident="top-en", spacing=1)
    s.text(W / 2 + 6, wy - 3.8, "سلس أوتو", 11, "ar", 800, c["bright"], anchor="end", ident="top-ar")  # RTL: 'end' = left edge
    s.text(W / 2, H - 5.5, f'{co["web"]}  ·  {co["phone"]}', 8, "body", 600, c["white"], anchor="middle", ident="bottom")
    s.add("guides", f'<rect x="{wx}" y="{wy}" width="{ww}" height="{wh}" fill="none" stroke="#FF00FF" stroke-width="0.6"/>')
    s.guide_label(4, H + 0 - 1, "CONCEPT — VERIFY plate size and frame moulding with the supplier", 4)
    if not blank: sample_flag(s, W - 4, 4, anchor="end", size=4)
    save(reg, s, "plate-frame", "AR+EN", f"{W}×{H} mm (window {ww}×{wh})", not blank, dpi=200,
         status=("Concept — sample" if not blank else "Concept — blank template") + "; supplier-dependent")

def parking_sign(reg, data, blank):
    c = colors(); spec = data["printer"]["items"]["parking_sign"]; w, h = spec["trim_mm"]; b = spec["bleed_mm"]; safe = spec["safe_mm"]
    co = company_fields(data["company"], blank); tag = "template" if blank else "sample"
    s = Svg(f"customer-parking-sign_{tag}", w, h, bleed=b, title=f"Customer parking sign — {tag}", note="Aluminium composite panel. Fixing holes are guides.")
    X, Y = s.X, s.Y
    s.rect(0, 0, s.W, s.H, c["navy"], "background", ident="panel")
    s.rect(X(safe), Y(safe), w - 2 * safe, 230, c["white"], rx=14, ident="p-panel")
    s.text(X(w / 2), Y(safe + 190), "P", 190, "display", 800, c["blue"], anchor="middle", ident="p")
    s.text(X(w / 2), Y(safe + 290), "Customer parking", 34, "display", 700, c["white"], anchor="middle", ident="title-en")
    s.text(X(w / 2), Y(safe + 342), "مواقف العملاء", 40, "ar", 700, c["bright"], anchor="middle", ident="title-ar")
    s.text(X(w / 2), Y(safe + 385), "While your vehicle is with us", 15, "body", 500, c["n300"], anchor="middle", ident="sub-en")
    s.text(X(w / 2), Y(safe + 410), "أثناء وجود مركبتك لدينا", 17, "ar", 500, c["n300"], anchor="middle", ident="sub-ar")
    s.logo(X(w / 2 - 55), Y(h - safe - 75), 110, "reversed")
    for hx in (25, w - 25):
        s.add("guides", f'<circle cx="{X(hx):.1f}" cy="{Y(25):.1f}" r="5" fill="none" stroke="#FF00FF" stroke-width="0.6"/>')
    s.guides_basic(safe)
    s.guide_label(X(4), Y(h) + b - 1, "Fixing holes Ø10 mm assumed — confirm with the sign maker", 8)
    if not blank: sample_flag(s, X(4), b + 7, size=7)
    save(reg, s, "parking-sign", "AR+EN", f"{w}×{h} mm + {b} mm bleed", not blank, dpi=150)

def loyalty(reg, data, side, blank):
    c = colors(); spec = data["printer"]["items"]["loyalty_card"]; w, h = spec["trim_mm"]; b = spec["bleed_mm"]; safe = spec["safe_mm"]
    L = data["company"]["loyalty_sample"]; co = company_fields(data["company"], blank); tag = "template" if blank else "sample"
    s = Svg(f"loyalty-card_{side}_{tag}", w, h, bleed=b, title=f"Loyalty card — {side} — {tag}", note="SAMPLE programme only — no loyalty programme exists.")
    X, Y = s.X, s.Y
    if side == "front":
        s.rect(0, 0, s.W, s.H, c["navy"], "background", ident="card")
        s.add("artwork", f'<circle cx="{X(w+4):.1f}" cy="{Y(-6):.1f}" r="34" fill="{c["blue"]}" opacity="0.55"/><circle cx="{X(w+8):.1f}" cy="{Y(-2):.1f}" r="20" fill="{c["bright"]}" opacity="0.5"/>')
        s.logo(X(safe), Y(safe), 30, "reversed")
        s.text(X(safe), Y(h - safe - 7), "Loyalty card", 4.0, "display", 700, c["white"], ident="title-en")
        s.text(X(w - safe), Y(h - safe - 7), "بطاقة الولاء", 4.2, "ar", 700, c["bright"], ident="title-ar")
        s.text(X(safe), Y(h - safe - 1.5), "SAMPLE — no programme is live" if not blank else "[Programme name]", 2.1, "body", 600, c["orange"] if not blank else c["n300"], ident="status")
    else:
        s.rect(0, 0, s.W, s.H, c["white"], "background", ident="card")
        s.text(X(safe), Y(safe + 3), "Card No.", 2.0, "body", 600, c["muted"], ident="no-label")
        s.text(X(safe + 13), Y(safe + 3), "[Card number]" if blank else data["company"]["numbering"]["loyalty"], 2.4, "mono", 500, c["navy"], ident="card-no")
        s.text(X(w - safe), Y(safe + 3), "رقم البطاقة", 2.2, "ar", 600, c["muted"], ident="no-label-ar")
        n = L["stamps"]; gap = (w - 2 * safe) / n
        for i in range(n):
            cx = X(safe + gap * i + gap / 2)
            last = i == n - 1
            s.add("artwork", f'<circle id="stamp-{i+1}" cx="{cx:.2f}" cy="{Y(19):.2f}" r="{gap/2-1.6:.2f}" fill="{c["page"] if not last else "#FFF4EC"}" stroke="{c["blue"] if not last else c["orange"]}" stroke-width="0.4" stroke-dasharray="{"" if last else "1 0.8"}"/>')
            s.text(cx, Y(20.3), "★" if last else str(i + 1), 3.0, "body", 700, c["orange"] if last else c["n300"], anchor="middle", ident="stamp-no")
        s.text(X(safe), Y(32), "[Benefit]" if blank else L["benefit_en"], 2.3, "body", 600, c["heading"], ident="benefit", max_w=w - 2 * safe)
        s.text(X(w - safe), Y(37), "[الميزة]" if blank else L["benefit_ar"], 2.4, "ar", 600, c["blue"], ident="benefit-ar", max_w=w - 2 * safe)
        s.text(X(safe), Y(h - safe - 4.6), "[Terms]" if blank else L["terms_en"], 1.7, "body", 400, c["muted"], ident="terms", max_w=w - 2 * safe)
        s.text(X(w - safe), Y(h - safe - 1.0), "[الشروط]" if blank else L["terms_ar"], 1.8, "ar", 400, c["muted"], ident="terms-ar", max_w=w - 2 * safe)
    s.guides_basic(safe)
    if not blank: sample_flag(s, X(0.5), b - 0.5, size=1.3)
    save(reg, s, "loyalty-card", "AR+EN", f"{w}×{h} mm + {b} mm bleed", not blank, notes="Sample benefit and terms only.")

def voucher(reg, data, side, blank):
    c = colors(); spec = data["printer"]["items"]["gift_voucher"]; w, h = spec["trim_mm"]; b = spec["bleed_mm"]; safe = spec["safe_mm"]; stub = spec["stub_mm"]
    V = data["company"]["voucher_sample"]; co = company_fields(data["company"], blank); tag = "template" if blank else "sample"
    s = Svg(f"gift-voucher_{side}_{tag}", w, h, bleed=b, title=f"Gift voucher — {side} — {tag}", note="DL voucher with a perforated stub (guide). Sample terms only.")
    X, Y = s.X, s.Y
    main_w = w - stub
    if side == "front":
        s.rect(0, 0, X(main_w), s.H, c["navy"], "background", ident="main")
        s.rect(X(main_w), 0, stub + b, s.H, c["page"], "background", ident="stub")
        s.logo(X(safe + 2), Y(safe + 2), 34, "reversed")
        s.text(X(safe + 2), Y(52), "Gift voucher", 9, "display", 800, c["white"], ident="title-en")
        s.text(X(main_w - safe - 2), Y(21), "قسيمة هدية", 9, "ar", 800, c["bright"], ident="title-ar")
        amt = "[0]" if blank else V["amount"]
        s.add("text", f'<text id="amount" x="{X(safe+2):.2f}" y="{Y(80):.2f}" font-family="{esc(FAMILIES["display"][0])}" font-size="22" font-weight="800" fill="{c["white"]}">{esc(amt)}'
              f'<tspan id="currency" dx="3" font-size="6" font-weight="600" fill="{c["bright"]}" font-family="{esc(FAMILIES["body"][0])}">SAR · ر.س</tspan></text>')
        s.text(X(main_w - safe - 2), Y(h - safe - 2), "[Expiry]" if blank else V["expiry_en"], 3.2, "body", 500, c["n300"], anchor="end", ident="expiry")
        s.text(X(main_w + stub / 2), Y(20), "Voucher No.", 2.6, "body", 600, c["muted"], anchor="middle", ident="stub-label")
        s.text(X(main_w + stub / 2), Y(26), "رقم القسيمة", 2.8, "ar", 600, c["muted"], anchor="middle", ident="stub-label-ar")
        s.text(X(main_w + stub / 2), Y(36), "[Number]" if blank else data["company"]["numbering"]["voucher"], 3.2, "mono", 700, c["navy"], anchor="middle", ident="stub-no")
        s.text(X(main_w + stub / 2), Y(50), amt + " SAR", 5, "display", 800, c["blue"], anchor="middle", ident="stub-amount")
        for i, (en, ar) in enumerate((("Redeemed on", "تاريخ الاستخدام"), ("Staff", "الموظف"))):
            yy = Y(66 + i * 14)
            s.line(X(main_w + 5), yy, X(w - 5), yy, c["n300"], 0.3)
            s.text(X(main_w + 5), yy + 3.6, en, 2.2, "body", 500, c["muted"], ident="stub-field")
            s.text(X(w - 5), yy + 3.6, ar, 2.4, "ar", 500, c["muted"], ident="stub-field-ar")
    else:
        s.rect(0, 0, s.W, s.H, c["white"], "background", ident="back")
        s.text(X(safe + 2), Y(16), "Terms", 4.2, "display", 700, c["navy"], ident="terms-title")
        s.text(X(main_w - safe - 2), Y(16), "الشروط", 4.4, "ar", 700, c["navy"], ident="terms-title-ar")
        s.text(X(safe + 2), Y(26), "[Redemption terms]" if blank else V["terms_en"], 3.2, "body", 400, c["body"], ident="terms", max_w=main_w / 2 - 10)
        s.text(X(main_w - safe - 2), Y(26), "[شروط الاستخدام]" if blank else V["terms_ar"], 3.4, "ar", 400, c["body"], ident="terms-ar", max_w=main_w / 2 - 10)
        s.text(X(safe + 2), Y(h - safe - 8), f'{co["phone"]} · {co["web"]}', 3.2, "body", 500, c["blue"], ident="contact")
        s.text(X(safe + 2), Y(h - safe - 2), co["legal_en"], 2.4, "body", 400, c["muted"], ident="legal", max_w=main_w - 14)
        s.rect(X(main_w), 0, stub + b, s.H, c["page"], "background", ident="stub-back")
    s.add("guides", f'<line x1="{X(main_w):.2f}" y1="{Y(0):.2f}" x2="{X(main_w):.2f}" y2="{Y(h):.2f}" stroke="#FF00FF" stroke-width="0.4" stroke-dasharray="1.2 1.2"/>')
    s.guide_label(X(main_w) + 1, Y(h) + b - 0.6, "perforation", 2.2)
    s.guides_basic(safe)
    if not blank: sample_flag(s, X(1), b - 0.6, size=2)
    save(reg, s, "gift-voucher", "AR+EN", f"{w}×{h} mm + {b} mm bleed (stub {stub} mm)", not blank, notes="Sample amount, expiry and terms.")

def appointment(reg, data, side, blank):
    c = colors(); spec = data["printer"]["items"]["appointment_card"]; w, h = spec["trim_mm"]; b = spec["bleed_mm"]; safe = spec["safe_mm"]
    A = data["company"]["appointment"]; co = company_fields(data["company"], blank); tag = "template" if blank else "sample"
    s = Svg(f"appointment-card_{side}_{tag}", w, h, bleed=b, title=f"Appointment reminder card — {side} — {tag}")
    X, Y = s.X, s.Y
    if side == "front":
        s.rect(0, 0, s.W, s.H, c["navy"], "background", ident="card")
        s.logo(X(safe), Y(safe), 30, "reversed")
        s.text(X(safe), Y(h - safe - 9.5), "Your appointment", 4.4, "display", 700, c["white"], ident="title")
        s.text(X(w - safe), Y(h - safe - 3.6), "موعدك", 4.6, "ar", 700, c["bright"], ident="title-ar")
        s.text(X(w - safe), Y(safe + 4), co["phone"], 2.6, "mono", 500, c["n300"], anchor="end", ident="phone")
    else:
        s.rect(0, 0, s.W, s.H, c["white"], "background", ident="card")
        rows = (("Date", "التاريخ", A["date_en"], "[Date]"), ("Time", "الوقت", A["time"], "[Time]"), ("Service", "الخدمة", A["service_en"], "[Service]"),
                ("Vehicle", "المركبة", f'{A["plate"]}', "[Plate]"), ("Ref.", "المرجع", A["reference"], "[Reference]"))
        for i, (en, ar, v, ph) in enumerate(rows):
            yy = Y(safe + 4 + i * 6.2)
            s.text(X(safe), yy, en, 2.2, "body", 600, c["muted"], ident="row-label")
            s.text(X(safe + 15), yy, ph if blank else v, 2.6, "mono" if en in ("Time", "Ref.", "Vehicle") else "body", 600, c["heading"], ident="row-value", min_size=1.8, max_w=w - 2 * safe - 30)
            s.text(X(w - safe), yy, ar, 2.4, "ar", 600, c["muted"], ident="row-label-ar")
            s.line(X(safe), yy + 1.9, X(w - safe), yy + 1.9, c["border"], 0.2)
        s.text(X(safe), Y(h - safe - 4.4), "[Note]" if blank else A["reminder_note_en"], 1.8, "body", 400, c["body"], ident="note", max_w=w - 2 * safe)
        s.text(X(w - safe), Y(h - safe - 1.0), "[ملاحظة]" if blank else A["reminder_note_ar"], 1.9, "ar", 400, c["body"], ident="note-ar", max_w=w - 2 * safe)
    s.guides_basic(safe)
    if not blank: sample_flag(s, X(0.5), b - 0.6, size=1.5)
    save(reg, s, "appointment-card", "AR+EN", f"{w}×{h} mm + {b} mm bleed", not blank)

def build(reg, data):
    for blank in (False, True):
        for side in ("front", "back"):
            hang_tag(reg, data, side, blank); loyalty(reg, data, side, blank); voucher(reg, data, side, blank); appointment(reg, data, side, blank)
        plate_frame(reg, data, blank); parking_sign(reg, data, blank)
