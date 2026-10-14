"""Business essentials — vector print masters (SVG, layered, live text).

Business cards, staff ID badges, company stamp, envelopes (DL window / non-window, C4),
presentation folder (provisional die-line), door opening-hours vinyl.
Each master exists as a populated SAMPLE and a blank TEMPLATE with descriptive fields.
"""
from __future__ import annotations
import math
from lib.brand import Svg, colors, esc, measure, AR_DIGITS, FAMILIES, logo_h

CAT = "business"

def staff_fields(s: dict | None) -> dict:
    if s is None:
        return {"name_en": "[Full name]", "name_ar": "[الاسم الكامل]", "title_en": "[Job title]",
                "title_ar": "[المسمى الوظيفي]", "email": "[name@company-domain]", "phone": "[Office phone]",
                "mobile": "[Mobile]", "staff_id": "[Staff ID]", "dept_en": "[Department]", "dept_ar": "[القسم]"}
    return {"name_en": s["name_en"], "name_ar": s["name_ar"], "title_en": s["title_en"], "title_ar": s["title_ar"],
            "email": s["email"], "phone": s["phone"], "mobile": s["mobile"], "staff_id": s["staff_id"],
            "dept_en": s["department_en"], "dept_ar": s["department_ar"]}

def company_fields(co: dict, blank: bool) -> dict:
    if blank:
        return {"legal_en": "[Registered legal name]", "legal_ar": "[الاسم النظامي المسجل]",
                "cr": "[CR number]", "vat": "[VAT number]", "address_en": "[Registered address]",
                "address_ar": "[العنوان المسجل]", "addr_short_en": "[District, City]", "addr_short_ar": "[الحي، المدينة]",
                "phone": "[Phone]", "email": "[Email]", "web": "[Website]", "whatsapp": "[WhatsApp]"}
    L, Ct = co["legal"], co["contact"]
    return {"legal_en": L["legal_name_en"], "legal_ar": L["legal_name_ar"], "cr": L["cr_number"], "vat": L["vat_number"],
            "address_en": Ct["address_en"], "address_ar": Ct["address_ar"], "addr_short_en": Ct["address_short_en"],
            "addr_short_ar": Ct["address_short_ar"], "phone": Ct["phone"], "email": Ct["email"],
            "web": Ct["website"], "whatsapp": Ct["whatsapp"]}

def sample_flag(s: Svg, x, y, lang="en", size=1.8, anchor="start", fill=None):
    """Visible marker on sample artwork (on the Guides layer so print PDFs stay clean,
    plus a tiny printed mark in the slug)."""
    c = colors()
    txt = "SAMPLE DATA — REPLACE BEFORE PRINT" if lang == "en" else "بيانات تجريبية — تُستبدل قبل الطباعة"
    s.text(x, y, txt, size, "body", 700, fill or c["orange"], anchor=anchor, ident="sample-flag", layer="guides")

# ----------------------------------------------------------------------------- business card
def business_card(reg, data, staff, side, tag):
    c = colors(); spec = data["printer"]["items"]["business_card"]
    w, h = spec["trim_mm"]; b = spec["bleed_mm"]; safe = spec["safe_mm"]
    f = staff_fields(staff); co = company_fields(data["company"], staff is None)
    lang = "en" if side == "en" else "ar"
    s = Svg(f"business-card_{side}_{tag}", w, h, bleed=b, lang=lang,
            title=f"Business card — {'English side' if side=='en' else 'Arabic side'} — {tag}",
            note="90 × 50 mm, 3 mm bleed. One side English, the other Arabic.")
    X, Y = s.X, s.Y
    s.rect(0, 0, s.W, s.H, c["white"], "background", ident="paper")
    # brand bar on the reading-start edge
    bar_x = 0 if lang == "en" else s.W - (b + 2.2)
    s.rect(bar_x, 0, b + 2.2, s.H, f"url(#grad-{side})", ident="brand-bar")
    s.defs.append(f'<linearGradient id="grad-{side}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="{c["blue"]}"/><stop offset="1" stop-color="{c["bright"]}"/></linearGradient>')
    lw = 30   # brand minimum print size: 30 mm wide
    # logo in the top corner opposite the reading start; name block beside it; contacts at the foot
    s.logo(X(w - safe - lw) if lang == "en" else X(safe), Y(safe), lw)
    maxw = w - 2 * safe - 3 - lw - 3
    foot = Y(h - safe) - 3 * 2.75 - (1.6 if lang == "ar" else 0)
    if lang == "en":
        x0 = X(safe + 3)
        y = Y(safe + 3.4)
        y += s.text(x0, y, f["name_en"], 3.4, "display", 700, c["heading"], ident="name", max_w=maxw, leading=1.18)
        s.text(x0, y + 0.6, f["title_en"], 2.2, "body", 500, c["blue"], ident="title", max_w=maxw, leading=1.2)
        for k, (lab, val) in enumerate((("T", f["phone"]), ("M", f["mobile"]), ("E", f["email"]), ("W", co["web"]))):
            yy = foot + k * 2.75
            s.text(x0, yy, lab, 2.0, "mono", 500, c["bright"], ident=f"label-{lab}")
            s.text(x0 + 3.2, yy, val, 2.05, "body", 400, c["body"], ident=f"contact-{lab}")
        s.text(X(w - safe), Y(h - safe), co["addr_short_en"], 1.9, "body", 400, c["muted"], anchor="end", ident="address")
    else:
        x0 = X(w - safe - 3)
        y = Y(safe + 4.6)
        y += s.text(x0, y, f["name_ar"], 3.3, "ar", 700, c["heading"], ident="name-ar", max_w=maxw, leading=1.25)
        s.text(x0, y + 0.6, f["title_ar"], 2.2, "ar", 500, c["blue"], ident="title-ar", max_w=maxw, leading=1.25)
        for k, (lab, val) in enumerate((("هاتف", f["phone"]), ("جوال", f["mobile"]), ("بريد", f["email"]), ("موقع", co["web"]))):
            yy = foot + k * 2.75
            s.text(x0, yy, lab, 1.95, "ar", 600, c["bright"], ident="label-ar")
            s.add("text", f'<text x="{x0-7.2:.2f}" y="{yy:.2f}" font-family="{esc(FAMILIES["body"][0])}" font-size="2.05" fill="{c["body"]}" text-anchor="end" direction="ltr" xml:lang="en">{esc(val)}</text>')
        s.text(X(safe), Y(h - safe - 1.4), co["addr_short_ar"], 1.9, "ar", 400, c["muted"], anchor="end", ident="address-ar")
    s.guides_basic(safe)
    if staff is not None:
        sample_flag(s, X(1), b - 0.8, size=1.6)
    p = reg.p("editable", "vector", CAT, "business-card", f"{s.name}.svg"); s.save(p)
    reg.vector(p, s.name, category=CAT, lang=lang.upper(), dims=f"{w}×{h} mm + {b} mm bleed",
               status="Complete — sample" if staff else "Complete — blank template")

# ----------------------------------------------------------------------------- ID badge
def id_badge(reg, data, staff, side, tag):
    c = colors(); spec = data["printer"]["items"]["id_badge"]
    w, h = spec["trim_mm"]; b = spec["bleed_mm"]; safe = spec["safe_mm"]
    f = staff_fields(staff); co = company_fields(data["company"], staff is None)
    s = Svg(f"id-badge_{side}_{tag}", w, h, bleed=b, title=f"Staff ID badge — {side} — {tag}",
            note="CR80 portrait 54 × 85.6 mm. Slot punch position is an assumption.")
    X, Y = s.X, s.Y
    s.rect(0, 0, s.W, s.H, c["white"], "background", ident="card")
    if side == "front":
        s.rect(0, 0, s.W, Y(22), c["navy"], ident="header-band")
        s.logo(X(w / 2 - 15), Y(4.5), 30, "reversed")
        # photo placeholder
        s.rect(X(w / 2 - 12.5), Y(26), 25, 31, c["page"], rx=1.5, stroke=c["n300"], sw=0.25, ident="photo-frame")
        s.text(X(w / 2), Y(42), "PHOTO / صورة", 2.2, "body", 600, c["faint"], anchor="middle", ident="photo-label")
        y = Y(62)
        s.text(X(w / 2), y, f["name_en"], 3.0, "display", 700, c["heading"], anchor="middle", ident="name", min_size=2.0, max_w=w - 2 * safe)
        s.text(X(w / 2), y + 4.2, f["name_ar"], 2.9, "ar", 700, c["heading"], anchor="middle", ident="name-ar", min_size=1.8, max_w=w - 2 * safe)
        s.text(X(w / 2), y + 8.6, f["title_en"], 2.0, "body", 500, c["blue"], anchor="middle", ident="title", min_size=1.5, max_w=w - 2 * safe)
        s.text(X(w / 2), y + 11.6, f["title_ar"], 2.0, "ar", 500, c["blue"], anchor="middle", ident="title-ar", min_size=1.5, max_w=w - 2 * safe)
        s.text(X(w / 2), y + 16.5, f["staff_id"], 2.2, "mono", 500, c["muted"], anchor="middle", ident="staff-id")
        s.rect(0, Y(h - 2.5), s.W, 2.5 + b, f"url(#bg-{tag})", ident="footer-bar")
        s.defs.append(f'<linearGradient id="bg-{tag}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="{c["blue"]}"/><stop offset="1" stop-color="{c["bright"]}"/></linearGradient>')
    else:
        s.rect(0, 0, s.W, Y(10), c["navy"], ident="header-band")
        mw = w - 2 * safe
        y = Y(17)
        y += s.text(X(safe), y, "This card remains the property of", 2.0, "body", 400, c["body"], ident="prop-en", max_w=mw)
        y += s.text(X(safe), y, co["legal_en"], 2.2, "body", 600, c["heading"], ident="legal-en", max_w=mw) + 1
        y += s.text(X(safe), y, "If found, please return to:", 2.0, "body", 400, c["body"], ident="return-en", max_w=mw)
        y += s.text(X(safe), y, f'{co["address_en"]} · {co["phone"]}', 1.9, "body", 400, c["muted"], ident="return-addr-en", max_w=mw) + 2
        y += s.text(X(w - safe), y, "هذه البطاقة ملك لـ", 2.0, "ar", 400, c["body"], ident="prop-ar", max_w=mw)
        y += s.text(X(w - safe), y, co["legal_ar"], 2.2, "ar", 600, c["heading"], ident="legal-ar", max_w=mw) + 1
        y += s.text(X(w - safe), y, "في حال العثور عليها يرجى إعادتها إلى:", 2.0, "ar", 400, c["body"], ident="return-ar", max_w=mw)
        y += s.text(X(w - safe), y, f'{co["address_ar"]} · {co["phone"]}', 1.9, "ar", 400, c["muted"], ident="return-addr-ar", max_w=mw) + 2.5
        s.line(X(safe), Y(h - 12), X(w / 2 - 2), Y(h - 12), c["n300"], 0.25)
        s.text(X(safe), Y(h - 9.5), "Valid until", 1.7, "body", 500, c["muted"], ident="valid-label")
        s.text(X(w / 2 - 2), Y(h - 9.5), "صالحة حتى", 1.8, "ar", 500, c["muted"], ident="valid-label-ar")
        s.line(X(w / 2 + 2), Y(h - 12), X(w - safe), Y(h - 12), c["n300"], 0.25)
        s.text(X(w / 2 + 2), Y(h - 9.5), "Signature", 1.7, "body", 500, c["muted"], ident="sig-label")
        s.text(X(w - safe), Y(h - 9.5), "التوقيع", 1.8, "ar", 500, c["muted"], ident="sig-label-ar")
        s.text(X(w / 2), Y(h - safe - 1), f'{co["cr"]}', 1.8, "mono", 400, c["faint"], anchor="middle", ident="cr")
    # slot punch guide
    s.add("guides", f'<rect id="slot-punch" x="{X(w/2-6.5):.2f}" y="{Y(3):.2f}" width="13" height="3" rx="1.5" fill="none" stroke="#FF00FF" stroke-width="0.25"/>')
    s.guides_basic(safe)
    if staff is not None:
        sample_flag(s, X(0.5), b - 0.5, size=1.3)
    p = reg.p("editable", "vector", CAT, "id-badge", f"{s.name}.svg"); s.save(p)
    reg.vector(p, s.name, category=CAT, lang="AR+EN", dims=f"{w}×{h} mm + {b} mm bleed",
               status="Complete — sample" if staff else "Complete — blank template",
               notes="Slot-punch position assumed (Guides layer).")

# ----------------------------------------------------------------------------- stamp
def stamp(reg, data, blank):
    c = colors(); spec = data["printer"]["items"]["stamp"]
    d = spec["trim_mm"][0]; r = d / 2
    co = company_fields(data["company"], blank)
    ink = c["blue"]
    tag = "template" if blank else "sample"
    s = Svg(f"company-stamp_{tag}", d, d, title=f"Company stamp — {tag}",
            note="40 mm round stamp, single colour. Text on paths is live: edit the textPath content.")
    cx = cy = r
    s.add("artwork", f'<circle id="outer-ring" cx="{cx}" cy="{cy}" r="{r-0.4}" fill="none" stroke="{ink}" stroke-width="0.7"/>')
    s.add("artwork", f'<circle id="inner-ring" cx="{cx}" cy="{cy}" r="{r-6.8}" fill="none" stroke="{ink}" stroke-width="0.35"/>')
    rt = r - 4.6   # text baseline radius (top arc reads clockwise)
    rb = r - 2.4   # bottom arc baseline radius
    s.defs.append(f'<path id="arc-top-{tag}" d="M {cx-rt:.3f},{cy:.3f} A {rt:.3f},{rt:.3f} 0 0 1 {cx+rt:.3f},{cy:.3f}"/>')
    s.defs.append(f'<path id="arc-bottom-{tag}" d="M {cx-rb:.3f},{cy:.3f} A {rb:.3f},{rb:.3f} 0 0 0 {cx+rb:.3f},{cy:.3f}"/>')
    top = co["legal_ar"].split(" (")[0] if not blank else co["legal_ar"]
    bottom = co["legal_en"].split(" (")[0] if not blank else co["legal_en"]
    fs_top = min(2.6, math.pi * rt * 0.92 / max(measure(top, "ar", 700, 1), 0.1))
    fs_bot = min(2.3, math.pi * rb * 0.92 / max(measure(bottom, "body", 700, 1), 0.1))
    s.add("text", f'<text id="stamp-arabic" font-family="{esc(FAMILIES["ar"][0])}" font-size="{min(fs_top,2.6):.2f}" font-weight="700" fill="{ink}" direction="rtl" xml:lang="ar"><textPath href="#arc-top-{tag}" xlink:href="#arc-top-{tag}" startOffset="50%" text-anchor="middle">{esc(top)}</textPath></text>')
    s.add("text", f'<text id="stamp-english" font-family="{esc(FAMILIES["body"][0])}" font-size="{fs_bot:.2f}" font-weight="700" fill="{ink}" letter-spacing="0.05"><textPath href="#arc-bottom-{tag}" xlink:href="#arc-bottom-{tag}" startOffset="50%" text-anchor="middle">{esc(bottom)}</textPath></text>')
    s.logo(cx - 8, cy - 9.6, 16, "mono-blue")
    s.text(cx, cy + 5.0, co["cr"], 1.7, "mono", 500, ink, anchor="middle", ident="cr")
    s.text(cx, cy + 7.4, co["vat"], 1.5, "mono", 400, ink, anchor="middle", ident="vat")
    s.add("guides", f'<circle id="die" cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="#FF00FF" stroke-width="0.15"/>')
    if not blank:
        s.add("guides", f'<text x="0.5" y="1.6" font-family="Inter" font-size="1.4" fill="{c["orange"]}" font-weight="700">SAMPLE — NOT FOR USE</text>')
    p = reg.p("editable", "vector", CAT, "stamp", f"{s.name}.svg"); s.save(p)
    reg.vector(p, s.name, category=CAT, lang="AR+EN", dims=f"Ø{d} mm",
               status="Complete — sample (not for use)" if not blank else "Complete — blank template",
               notes="Single colour. A company stamp must only be made from verified legal details.")

# ----------------------------------------------------------------------------- envelopes
def envelope(reg, data, kind, blank):
    c = colors(); items = data["printer"]["items"]
    spec = items["envelope_c4" if kind == "c4" else "envelope_dl"]
    w, h = spec["trim_mm"]; b = spec["bleed_mm"]; safe = spec["safe_mm"]
    co = company_fields(data["company"], blank)
    tag = "template" if blank else "sample"
    s = Svg(f"envelope_{kind}_{tag}", w, h, bleed=b, title=f"Envelope {kind.upper()} — {tag}",
            note="Face artwork. Window and seams are converter-specific; see Guides layer.")
    X, Y = s.X, s.Y
    s.rect(0, 0, s.W, s.H, c["white"], "background", ident="paper")
    k = 1.0 if kind != "c4" else 1.35
    lw = 30 * k
    s.logo(X(safe), Y(safe), lw)
    y = Y(safe + logo_h(lw) + 4)
    s.text(X(safe), y, co["legal_en"], 2.4 * k, "body", 600, c["heading"], ident="legal-en", max_w=95 * k)
    s.text(X(safe), y + 3.4 * k, co["address_en"], 2.1 * k, "body", 400, c["muted"], ident="address-en", max_w=95 * k)
    s.text(X(w - safe), Y(safe + 4), co["legal_ar"], 2.5 * k, "ar", 600, c["heading"], ident="legal-ar", max_w=80 * k)
    s.text(X(w - safe), Y(safe + 8) + 1 * k, co["address_ar"], 2.2 * k, "ar", 400, c["muted"], ident="address-ar", max_w=80 * k)
    s.rect(0, Y(h - 3), s.W, 3 + b, f"url(#eg-{kind}-{tag})", ident="brand-bar")
    s.defs.append(f'<linearGradient id="eg-{kind}-{tag}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="{c["blue"]}"/><stop offset="1" stop-color="{c["bright"]}"/></linearGradient>')
    s.text(X(w - safe), Y(h - safe - 1), co["web"], 2.2 * k, "body", 500, c["blue"], anchor="end", ident="web")
    if kind == "dl-window":
        win = spec["window"]
        wx, wy = X(win["x_mm"]), Y(h - win["y_from_bottom_mm"] - win["h_mm"])
        s.add("guides", f'<rect id="window-cut" x="{wx:.2f}" y="{wy:.2f}" width="{win["w_mm"]}" height="{win["h_mm"]}" rx="2" fill="none" stroke="#FF00FF" stroke-width="0.3"/>')
        s.add("guides", f'<text x="{wx+2:.2f}" y="{wy+5:.2f}" font-family="Inter" font-size="2.4" fill="#FF00FF">WINDOW (cut) — keep clear · recipient address shows here</text>')
        s.add("guides", f'<text x="{wx+2:.2f}" y="{wy+9:.2f}" font-family="Inter" font-size="2.0" fill="#FF00FF">Assumed ISO DL left window {win["w_mm"]}×{win["h_mm"]} mm, {win["x_mm"]} mm from left, {win["y_from_bottom_mm"]} mm from bottom</text>')
    elif kind == "dl":
        s.add("guides", f'<rect id="address-zone" x="{X(w*0.45):.2f}" y="{Y(h*0.42):.2f}" width="{w*0.5:.2f}" height="{h*0.4:.2f}" fill="none" stroke="#0BB3FF" stroke-width="0.25" stroke-dasharray="2 1"/>')
        s.add("guides", f'<text x="{X(w*0.45)+2:.2f}" y="{Y(h*0.42)+4:.2f}" font-family="Inter" font-size="2.2" fill="#0BB3FF">Recipient address zone (printed or labelled) — keep clear</text>')
    s.guides_basic(safe)
    s.guide_label(X(0), b - 1, f"PROVISIONAL — envelope converter must confirm window, seams and print area", 2.2)
    if not blank:
        sample_flag(s, X(w), Y(h) + b - 0.6, anchor="end", size=2)
    p = reg.p("editable", "vector", CAT, "envelopes", f"{s.name}.svg"); s.save(p)
    reg.vector(p, s.name, category=CAT, lang="AR+EN", dims=f"{w}×{h} mm",
               status=("Complete — sample" if not blank else "Complete — blank template") + " (provisional window/print area)")

# ----------------------------------------------------------------------------- folder
def folder(reg, data, blank, face):
    c = colors(); spec = data["printer"]["items"]["folder"]
    pw, ph = spec["panel_mm"]; sp = spec["spine_mm"]; pk = spec["pocket_h_mm"]; gf = spec["glue_flap_mm"]; b = spec["bleed_mm"]
    co = company_fields(data["company"], blank)
    W = 2 * pw + sp + 2 * gf
    H = ph + pk
    tag = "template" if blank else "sample"
    s = Svg(f"presentation-folder_{face}_{tag}", W, H, bleed=b, title=f"Presentation folder — {face} face — {tag}",
            note="PROVISIONAL two-pocket A4 folder die-line. Replace with the printer's die before production.")
    X, Y = s.X, s.Y
    ox = gf  # covers start after the left glue flap column
    # artwork
    s.rect(0, 0, s.W, s.H, "none", "background", ident="paper")
    if face == "outside":
        # back cover (left), spine, front cover (right) — viewed from outside
        s.rect(X(ox) - b, 0, pw + b, Y(ph), c["white"], ident="back-cover")
        s.rect(X(ox + pw), 0, sp, Y(ph), c["navy"], ident="spine")
        s.rect(X(ox + pw + sp), 0, pw + b, Y(ph), c["navy"], ident="front-cover")
        s.defs.append('<pattern id="trace" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M0 12h8l4-4h12M12 24v-6l4-4" fill="none" stroke="#0A5ED7" stroke-width="0.6" opacity="0.35"/><circle cx="12" cy="8" r="1.2" fill="#0BB3FF" opacity="0.5"/></pattern>')
        s.rect(X(ox + pw + sp), Y(ph * 0.62), pw + b, ph * 0.38, "url(#trace)", ident="front-pattern")
        fx = X(ox + pw + sp)
        s.logo(fx + 30, Y(70), 110, "reversed")
        s.text(fx + 30, Y(70 + logo_h(110) + 22), data["company"]["brand"]["tagline_en"], 7.0, "display", 700, c["white"], ident="tagline-en", max_w=pw - 60)
        s.text(fx + pw - 30, Y(70 + logo_h(110) + 42), data["company"]["brand"]["tagline_ar"], 6.6, "ar", 700, c["bright"], ident="tagline-ar", max_w=pw - 60)
        # back cover: contact block
        bx = X(ox + 25)
        s.logo(bx, Y(ph - 95), 50)
        yy = Y(ph - 50)
        for k, v in (("", co["legal_en"]), ("", co["address_en"]), ("", f'{co["phone"]} · {co["email"]} · {co["web"]}')):
            yy += s.text(bx, yy, v, 3.4, "body", 400, c["body"], ident="back-contact", max_w=pw - 50)
        s.text(X(ox + pw - 25), Y(ph - 72), co["legal_ar"], 3.6, "ar", 600, c["heading"], ident="back-legal-ar", max_w=pw - 50)
        # pockets (fold up; artwork rotated 180° so it reads upright once folded)
        for i, px in enumerate((ox, ox + pw + sp)):
            s.rect(X(px), Y(ph), pw, pk + b, c["blue"] if i else c["navy"], ident=f"pocket-{i+1}")
        s.add("text", f'<g id="pocket-copy" transform="rotate(180 {X(ox+pw+sp+pw/2):.2f} {Y(ph+pk/2):.2f})">'
              f'<text x="{X(ox+pw+sp+pw/2):.2f}" y="{Y(ph+pk/2)+3:.2f}" font-family="{esc(FAMILIES["display"][0])}" font-size="8" font-weight="700" fill="#FFFFFF" text-anchor="middle">{esc(co["web"])}</text></g>')
        # glue flaps
        for gx in (0, ox + 2 * pw + sp):
            s.rect(X(gx) - (b if gx == 0 else 0), Y(ph), gf + b, pk + b, c["page"], ident="glue-flap")
    else:
        s.rect(0, 0, s.W, Y(ph), c["page"], ident="inside-covers")
        s.rect(0, Y(ph), s.W, pk + b, c["white"], ident="pocket-backs")
        s.text(X(ox + pw / 2), Y(ph / 2), "Inside covers — plain or light pattern", 6, "body", 500, c["faint"], anchor="middle", ident="inside-note")
    # ---- die-line (Guides)
    def P(x, y): return f"{X(x):.2f},{Y(y):.2f}"
    outline = [P(ox, 0), P(ox + 2 * pw + sp, 0), P(ox + 2 * pw + sp, ph), P(W, ph + 8), P(W, ph + pk - 8),
               P(ox + 2 * pw + sp, ph + pk), P(ox + pw + sp + 10, ph + pk), P(ox + pw + sp, ph + 30),
               P(ox + pw, ph + 30), P(ox + pw - 10, ph + pk), P(ox, ph + pk), P(0, ph + pk - 8), P(0, ph + 8), P(ox, ph)]
    s.add("guides", f'<g id="die-cut" inkscape:label="Die — cut"><polygon points="{" ".join(outline)}" fill="none" stroke="#FF00FF" stroke-width="0.5"/></g>')
    folds = [(ox + pw, 0, ox + pw, ph), (ox + pw + sp, 0, ox + pw + sp, ph), (ox, ph, ox + 2 * pw + sp, ph),
             (ox, ph, ox, ph + pk), (ox + 2 * pw + sp, ph, ox + 2 * pw + sp, ph + pk)]
    s.add("guides", '<g id="die-fold" inkscape:label="Die — fold/crease">' + "".join(
        f'<line x1="{X(a):.2f}" y1="{Y(bb):.2f}" x2="{X(cc):.2f}" y2="{Y(d):.2f}" stroke="#00A0E0" stroke-width="0.4" stroke-dasharray="4 2"/>'
        for a, bb, cc, d in folds) + "</g>")
    s.defs.append('<pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4" stroke="#94A3B8" stroke-width="0.6"/></pattern>')
    s.add("guides", f'<g id="die-glue" inkscape:label="Die — glue areas"><rect x="{X(0):.2f}" y="{Y(ph+8):.2f}" width="{gf}" height="{pk-16}" fill="url(#hatch)" opacity="0.8"/><rect x="{X(ox+2*pw+sp):.2f}" y="{Y(ph+8):.2f}" width="{gf}" height="{pk-16}" fill="url(#hatch)" opacity="0.8"/></g>')
    sx = ox + pw + sp + pw - 70
    s.add("guides", f'<g id="die-card-slits" inkscape:label="Die — business-card slits"><line x1="{X(sx):.2f}" y1="{Y(ph+30):.2f}" x2="{X(sx+54):.2f}" y2="{Y(ph+30):.2f}" stroke="#FF00FF" stroke-width="0.5"/><line x1="{X(sx):.2f}" y1="{Y(ph+30):.2f}" x2="{X(sx-6):.2f}" y2="{Y(ph+36):.2f}" stroke="#FF00FF" stroke-width="0.5"/><line x1="{X(sx+54):.2f}" y1="{Y(ph+30):.2f}" x2="{X(sx+60):.2f}" y2="{Y(ph+36):.2f}" stroke="#FF00FF" stroke-width="0.5"/></g>')
    s.add("guides", f'<g id="safe-areas">' + "".join(
        f'<rect x="{X(x0+8):.2f}" y="{Y(8):.2f}" width="{pw-16}" height="{ph-16}" fill="none" stroke="#0BB3FF" stroke-width="0.3" stroke-dasharray="3 1.5"/>'
        for x0 in (ox, ox + pw + sp)) + "</g>")
    s.guide_label(X(2), b - 1, "PROVISIONAL DIE-LINE — magenta = cut, cyan dashed = fold, hatched = glue. Replace with printer die.", 4)
    s.guide_label(X(ox + 4), Y(ph + pk) - 3, "Pocket artwork is rotated 180° so it reads upright when folded", 3)
    if not blank:
        sample_flag(s, X(W), Y(H) + b - 0.5, anchor="end", size=3.5)
    p = reg.p("editable", "vector", CAT, "folder", f"{s.name}.svg"); s.save(p)
    reg.vector(p, s.name, category=CAT, lang="AR+EN", dims=f"flat {W}×{H} mm (+{b} mm bleed)", dpi=150,
               status=("Concept — sample" if not blank else "Concept — blank template") + "; PROVISIONAL die, printer die required",
               notes="Guides layer holds cut/fold/glue/slit/safe on separate sub-layers.")

# ----------------------------------------------------------------------------- door vinyl
def door_vinyl(reg, data, blank, mode):
    c = colors(); spec = data["printer"]["items"]["door_vinyl"]
    w, h = spec["trim_mm"]; safe = spec["safe_mm"]
    hrs = data["hours"]; co = company_fields(data["company"], blank)
    tag = "template" if blank else "sample"
    ink = c["white"]
    s = Svg(f"door-hours-vinyl_{mode}_{tag}", w, h, title=f"Door opening-hours vinyl — {mode} — {tag}",
            note="Cut vinyl (single colour white) or printed panel. Viewed from outside the glass.")
    if mode == "cut":
        s.add("background", f'<rect id="glass-preview" width="{w}" height="{h}" fill="#1E3A5F" opacity="0.9" inkscape:label="Glass preview — do not cut"/>')
    else:
        s.rect(0, 0, w, h, c["navy"], "background", ident="panel")
    s.logo(w / 2 - 70, safe + 10, 140, "mono-white")
    y = safe + 10 + logo_h(140) + 38
    s.text(safe + 10, y, "Opening hours", 22, "display", 700, ink, ident="title-en")
    s.text(w - safe - 10, y, "أوقات العمل", 24, "ar", 700, ink, ident="title-ar")
    y += 14
    s.line(safe + 10, y, w - safe - 10, y, ink, 1.2)
    y += 26
    for dday in hrs["days"]:
        if blank:
            t = "[00:00 – 00:00]"
        else:
            t = (hrs["closed_label_en"] + " · " + hrs["closed_label_ar"]) if dday["closed"] else f'{dday["open"]} – {dday["close"]}'
        s.text(safe + 10, y, dday["day_en"], 13, "body", 600, ink, ident="day-en")
        s.text(w / 2, y, t, 13, "mono" if not dday["closed"] or blank else "body", 500, ink, anchor="middle", ident="hours")
        s.text(w - safe - 10, y, dday["day_ar"], 14, "ar", 600, ink, ident="day-ar")
        y += 24
    y += 6
    s.line(safe + 10, y, w - safe - 10, y, ink, 1.2)
    y += 24
    s.text(w / 2, y, f'{co["phone"]}  ·  {co["web"]}', 12, "body", 500, ink, anchor="middle", ident="contact")
    if not blank:
        s.text(w / 2, y + 22, hrs["prayer_note_en"], 8.5, "body", 400, ink, anchor="middle", ident="note-en", max_w=w - 2 * safe)
        s.text(w / 2, y + 36, hrs["prayer_note_ar"], 9, "ar", 400, ink, anchor="middle", ident="note-ar", max_w=w - 2 * safe)
    s.guides_basic(safe)
    s.guide_label(4, h - 4, "Cut vinyl: minimum stroke 2 mm assumed; confirm with the sign maker. Mirror if applied inside the glass." if mode == "cut" else "Printed panel version", 6)
    if not blank:
        sample_flag(s, 4, 8, size=7)
    p = reg.p("editable", "vector", CAT, "door-vinyl", f"{s.name}.svg"); s.save(p)
    reg.vector(p, s.name, category=CAT, lang="AR+EN", dims=f"{w}×{h} mm", dpi=150,
               status="Complete — sample" if not blank else "Complete — blank template",
               notes="Hours come from data/business-hours.sample.json.")

def build(reg, data):
    staff = data["staff"]
    for st, tag in ((staff[0], "sample"), (staff[2], "sample-longname"), (None, "template")):
        for side in ("en", "ar"):
            business_card(reg, data, st, side, tag)
        for side in ("front", "back"):
            id_badge(reg, data, st, side, tag)
    for blank in (False, True):
        stamp(reg, data, blank)
        for kind in ("dl", "dl-window", "c4"):
            envelope(reg, data, kind, blank)
        for face in ("outside", "inside"):
            folder(reg, data, blank, face)
        for mode in ("cut", "printed"):
            door_vinyl(reg, data, blank, mode)
