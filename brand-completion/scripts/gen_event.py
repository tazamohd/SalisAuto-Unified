"""Event masters: booth back wall (3×3 m booth concept), counter front, feather flag, table tent,
event badge. Large-format pieces are CONCEPTS: dimensions are assumptions recorded in
data/printer-assumptions.json and must be verified against the supplier template."""
from __future__ import annotations
from lib.brand import Svg, colors, logo_h
from gen_business_vector import company_fields, sample_flag

CAT = "event"
CONCEPT = "CONCEPT — VERIFY AGAINST SUPPLIER TEMPLATE"

def save(reg, s, sub, dims, status, dpi=300, notes=""):
    p = reg.p("editable", "vector", CAT, sub, f"{s.name}.svg"); s.save(p)
    reg.vector(p, s.name, category=CAT, lang="AR+EN", dims=dims, status=status, dpi=dpi, notes=notes, maxPx=6000)

def pattern(s, c, pid="trace"):
    s.defs.append(f'<pattern id="{pid}" width="120" height="120" patternUnits="userSpaceOnUse"><path d="M0 60h40l20-20h60M60 120v-30l20-20" fill="none" stroke="{c["blue"]}" stroke-width="3" opacity="0.35"/><circle cx="60" cy="40" r="6" fill="{c["bright"]}" opacity="0.5"/></pattern>')
    return f"url(#{pid})"

def back_wall(reg, data, blank):
    c = colors(); spec = data["printer"]["items"]["booth_back_wall"]; w, h = spec["artwork_mm"]; b = spec["bleed_mm"]; safe = spec["safe_mm"]
    tag = "template" if blank else "sample"; co = company_fields(data["company"], blank); B = data["company"]["brand"]
    s = Svg(f"booth-back-wall_3x3_{tag}", w, h, bleed=b, title=f"Exhibition back wall — 3×3 m booth concept — {tag}",
            note=f"{CONCEPT}. Assumed 3000×2500 mm in three 1000 mm panels; SVG units are millimetres (1:1).")
    X, Y = s.X, s.Y
    s.rect(0, 0, s.W, s.H, c["navy"], "background", ident="wall")
    s.rect(0, Y(h * 0.62), s.W, h * 0.38 + b, pattern(s, c), ident="pattern-band")
    s.rect(0, Y(h - 60), s.W, 60 + b, c["blue"], ident="base-band")
    s.rect(0, Y(h - 60), s.W * 0.4, 60 + b, c["bright"], ident="base-accent")
    # centre panel: logo + tagline (eye level ~1200–1800 mm from floor = y 700–1300 from top)
    s.logo(X(w / 2 - 330), Y(330), 660, "reversed")
    s.text(X(w / 2), Y(330 + logo_h(660) + 120), B["tagline_en"], 74, "display", 800, c["white"], anchor="middle", ident="tagline-en", max_w=1800, leading=1.15)
    s.text(X(w / 2), Y(330 + logo_h(660) + 330), B["tagline_ar"], 80, "ar", 800, c["bright"], anchor="middle", ident="tagline-ar", max_w=1800)
    # left panel: what it does (verified capabilities, short)
    pts_en = ["Job cards with enforced stages", "Estimates customers approve", "VAT invoices in halalas", "Arabic-first, right to left"]
    pts_ar = ["بطاقات عمل بمراحل إلزامية", "تقديرات يعتمدها العميل", "فواتير ضريبية بالهللة", "العربية أولًا"]
    for i, (en, ar) in enumerate(zip(pts_en, pts_ar)):
        y = Y(1550 + i * 120)
        s.rect(X(safe + 20), y - 34, 14, 14, c["orange"], ident="bullet")
        s.text(X(safe + 50), y - 20, en, 40, "body", 700, c["white"], ident="point-en")
    for i, ar in enumerate(pts_ar):
        s.text(X(w - safe - 20), Y(1550 + i * 120) - 20, ar, 44, "ar", 700, c["white"], ident="point-ar")
    # screen placeholder (supplier: monitor bracket position)
    s.add("guides", f'<rect id="screen-placeholder" x="{X(1060):.0f}" y="{Y(1500):.0f}" width="880" height="500" rx="10" fill="none" stroke="#FF00FF" stroke-width="4" stroke-dasharray="20 10"/>')
    s.add("guides", f'<text x="{X(1500):.0f}" y="{Y(1760):.0f}" font-family="Inter" font-size="34" fill="#FF00FF" text-anchor="middle">Optional 55" screen — position/bracket per supplier</text>')
    s.text(X(w / 2), Y(h - 140), co["web"], 46, "body", 700, c["white"], anchor="middle", ident="web")
    # panel joins
    for k in (1, 2):
        s.add("guides", f'<line x1="{X(k*1000):.0f}" y1="0" x2="{X(k*1000):.0f}" y2="{s.H:.0f}" stroke="#FF00FF" stroke-width="4" stroke-dasharray="30 15"/>')
        s.add("guides", f'<text x="{X(k*1000)+10:.0f}" y="{Y(60):.0f}" font-family="Inter" font-size="30" fill="#FF00FF">panel join (assumed)</text>')
    s.add("guides", f'<rect x="{X(0):.0f}" y="{Y(h-300):.0f}" width="{w}" height="300" fill="#FF00FF" opacity="0.08"/><text x="{X(20):.0f}" y="{Y(h-260):.0f}" font-family="Inter" font-size="30" fill="#FF00FF">Low zone (0–300 mm from floor): often hidden by furniture — keep clear of key content</text>')
    s.guides_basic(safe)
    s.guide_label(X(0), b - 4, f"{CONCEPT} · assumed 3000×2500 mm, 3 panels, bleed {b} mm, safe {safe} mm", 40)
    if not blank: sample_flag(s, X(w), b - 4, anchor="end", size=40)
    save(reg, s, "booth", f"{w}×{h} mm (assumed) + {b} mm bleed", ("Concept — sample" if not blank else "Concept — template") + "; supplier template required", dpi=100)

def counter(reg, data, blank):
    c = colors(); spec = data["printer"]["items"]["booth_counter"]; w, h = spec["artwork_mm"]; b = spec["bleed_mm"]; safe = spec["safe_mm"]
    tag = "template" if blank else "sample"; co = company_fields(data["company"], blank)
    s = Svg(f"booth-counter-front_{tag}", w, h, bleed=b, title=f"Exhibition counter front — {tag}", note=f"{CONCEPT}. Assumed 1000×900 mm front panel.")
    X, Y = s.X, s.Y
    s.rect(0, 0, s.W, s.H, c["white"], "background", ident="panel")
    s.rect(0, Y(h - 220), s.W, 220 + b, c["navy"], ident="base")
    s.rect(0, Y(h - 228), s.W, 8, c["bright"], ident="accent")
    s.logo(X(w / 2 - 260), Y(110), 520)
    s.text(X(w / 2), Y(h - 160), "Talk to sales", 52, "display", 800, c["white"], anchor="middle", ident="cta-en")
    s.text(X(w / 2), Y(h - 100), "تحدّث مع المبيعات", 48, "ar", 800, c["bright"], anchor="middle", ident="cta-ar")
    s.text(X(w / 2), Y(h - 248), co["web"], 30, "body", 600, c["blue"], anchor="middle", ident="web")
    s.guides_basic(safe)
    s.guide_label(X(0), b - 2, f"{CONCEPT} · assumed 1000×900 mm", 16)
    if not blank: sample_flag(s, X(w), b - 2, anchor="end", size=16)
    save(reg, s, "booth", f"{w}×{h} mm (assumed) + {b} mm bleed", ("Concept — sample" if not blank else "Concept — template") + "; supplier template required", dpi=150)

def flag(reg, data, blank):
    c = colors(); spec = data["printer"]["items"]["feather_flag"]; w, h = spec["artwork_mm"]; sl = spec["pole_sleeve_mm"]; safe = spec["safe_mm"]
    tag = "template" if blank else "sample"; co = company_fields(data["company"], blank)
    s = Svg(f"feather-flag_{tag}", w, h, title=f"Feather flag — {tag}", note=f"{CONCEPT}. Shape, size and sleeve side depend on the hardware.")
    shape = f"M{sl} 0 Q{w*0.9} 20 {w} 420 L{w} {h} L{sl} {h} Z"
    s.defs.append(f'<clipPath id="flag-clip"><path d="{shape}"/></clipPath>')
    s.add("artwork", f'<g clip-path="url(#flag-clip)"><rect x="0" y="0" width="{w}" height="{h}" fill="{c["navy"]}"/>'
          f'<rect x="0" y="{h-520}" width="{w}" height="520" fill="{c["blue"]}"/><rect x="0" y="{h-560}" width="{w}" height="40" fill="{c["bright"]}"/></g>')
    s.logo(sl + 60, 520, w - sl - 120, "reversed")
    cx, cy = sl + (w - sl) / 2, 1700
    s.add("text", f'<g transform="rotate(-90 {cx} {cy})"><text x="{cx}" y="{cy+30}" font-family="Montserrat, sans-serif" font-size="150" font-weight="800" fill="#FFFFFF" text-anchor="middle" xml:lang="en">SALIS AUTO</text></g>')
    s.text(cx, h - 300, "سلس أوتو", 110, "ar", 800, c["white"], anchor="middle", ident="name-ar")
    s.text(cx, h - 140, co["web"], 44, "body", 600, c["white"], anchor="middle", ident="web", min_size=24, max_w=w - sl - 2 * safe)
    s.add("guides", f'<path d="{shape}" fill="none" stroke="#FF00FF" stroke-width="4"/><rect x="0" y="0" width="{sl}" height="{h}" fill="#FF00FF" opacity="0.12"/>'
          f'<text x="{sl/2}" y="200" font-family="Inter" font-size="30" fill="#FF00FF" transform="rotate(-90 {sl/2} 200)" text-anchor="end">pole sleeve {sl} mm</text>')
    s.guide_label(sl + 10, h - 20, CONCEPT, 28)
    if not blank: sample_flag(s, sl + 10, 60, size=26)
    save(reg, s, "flag", f"{w}×{h} mm (assumed)", ("Concept — sample" if not blank else "Concept — template") + "; hardware template required", dpi=100)

def table_tent(reg, data, blank):
    c = colors(); spec = data["printer"]["items"]["table_tent"]; (W, H), (fw, fh) = spec["flat_mm"], spec["face_mm"]; b = spec["bleed_mm"]; safe = spec["safe_mm"]
    tag = "template" if blank else "sample"; co = company_fields(data["company"], blank)
    s = Svg(f"table-tent_{tag}", W, H, bleed=b, title=f"Table tent — {tag}", note="A4 flat, folds to an A5 landscape tent. Top face is rotated 180° so both read upright.")
    X, Y = s.X, s.Y
    def face(oy, lang, rot):
        T = lambda *a, **k: s.text(*a, layer="artwork", **k)
        cx, cy = X(fw / 2), Y(oy + fh / 2)
        tr = f' transform="rotate(180 {cx:.2f} {cy:.2f})"' if rot else ""
        s.add("artwork", f'<g id="face-{lang}"{tr}>')
        s.rect(X(0) - b, Y(oy) - (b if oy == 0 else 0), fw + 2 * b, fh + b, c["navy"], ident=f"bg-{lang}")
        s.logo(X(safe + 4), Y(oy + safe + 4), 46, "reversed")
        if lang == "en":
            T(X(safe + 4), Y(oy + 78), "See your workflow in SALIS AUTO", 9, "display", 800, c["white"], ident="h-en", max_w=120)
            T(X(safe + 4), Y(oy + 112), "Ask us for a live walkthrough on demo data.", 4.6, "body", 500, c["n300"], ident="sub-en", max_w=110)
        else:
            T(X(fw - safe - 4), Y(oy + 78), "شاهد سير عملك في سلس أوتو", 9.5, "ar", 800, c["white"], ident="h-ar", max_w=140)
            T(X(fw - safe - 4), Y(oy + 112), "اطلب جولة مباشرة على بيانات تجريبية.", 5, "ar", 500, c["n300"], ident="sub-ar", max_w=110)
        qx = X(fw - safe - 44) if lang == "en" else X(safe + 4)
        s.rect(qx, Y(oy + 70), 40, 40, "#FFFFFF", rx=2, ident=f"qr-{lang}")
        T(qx + 20, Y(oy + 88), "QR", 7, "body", 800, c["faint"], anchor="middle", ident="qr-label")
        T(qx + 20, Y(oy + 96), "placeholder", 3.2, "body", 500, c["faint"], anchor="middle", ident="qr-note")
        T(X(fw / 2), Y(oy + fh - safe - 2), co["web"], 4.6, "body", 600, c["bright"], anchor="middle", ident=f"web-{lang}")
        s.add("artwork", "</g>")
    # top half rotated (seen from the other side), bottom half upright
    face(0, "ar", True)
    face(fh, "en", False)
    s.add("guides", f'<line x1="0" y1="{Y(fh):.2f}" x2="{s.W:.2f}" y2="{Y(fh):.2f}" stroke="#00A0E0" stroke-width="0.4" stroke-dasharray="3 1.5"/>')
    s.guide_label(X(2), Y(fh) - 1.5, "fold", 3)
    s.guide_label(X(2), b - 1, "QR placeholder: generate a QR to your demo-booking page before print. Do not print the placeholder.", 2.6)
    s.guides_basic(safe)
    if not blank: sample_flag(s, X(W - 2), Y(H) + b - 0.8, anchor="end", size=2.4)
    save(reg, s, "table-tent", f"flat {W}×{H} mm → {fw}×{fh} mm faces", "Complete — sample" if not blank else "Complete — blank template")

def badge(reg, data, blank):
    c = colors(); spec = data["printer"]["items"]["event_badge"]; w, h = spec["trim_mm"]; b = spec["bleed_mm"]; safe = spec["safe_mm"]
    E = data["company"]["event_sample"]; st = data["staff"][0]; tag = "template" if blank else "sample"
    s = Svg(f"event-badge_{tag}", w, h, bleed=b, title=f"Event badge — {tag}")
    X, Y = s.X, s.Y
    s.rect(0, 0, s.W, s.H, c["white"], "background", ident="card")
    s.rect(0, 0, s.W, Y(34), c["navy"], ident="head")
    s.logo(X(w / 2 - 16), Y(9), 32, "reversed")
    s.text(X(w / 2), Y(46), "[Event name]" if blank else E["name_en"], 3.0, "body", 600, c["muted"], anchor="middle", ident="event", max_w=w - 2 * safe)
    s.text(X(w / 2), Y(52.5), "[اسم الفعالية]" if blank else E["name_ar"], 3.2, "ar", 600, c["muted"], anchor="middle", ident="event-ar", max_w=w - 2 * safe)
    s.text(X(w / 2), Y(72), "[Full name]" if blank else st["name_en"], 7, "display", 800, c["heading"], anchor="middle", ident="name", min_size=4.5, max_w=w - 2 * safe)
    s.text(X(w / 2), Y(82), "[الاسم]" if blank else st["name_ar"], 6.6, "ar", 700, c["heading"], anchor="middle", ident="name-ar", min_size=4, max_w=w - 2 * safe)
    s.text(X(w / 2), Y(92), "[Job title]" if blank else st["title_en"], 3.6, "body", 500, c["blue"], anchor="middle", ident="title", min_size=2.6, max_w=w - 2 * safe)
    s.text(X(w / 2), Y(98), "SALISCO · SALIS AUTO", 3.4, "body", 700, c["navy"], anchor="middle", ident="company")
    s.rect(0, Y(h - 18), s.W, 18 + b, c["blue"], ident="role-band")
    s.text(X(w / 2), Y(h - 13.5), "EXHIBITOR", 5.0, "display", 800, c["white"], anchor="middle", ident="role")
    s.text(X(w / 2), Y(h - 8.6), "عارض", 4.4, "ar", 800, c["white"], anchor="middle", ident="role-ar")
    s.add("guides", f'<rect x="{X(w/2-7):.2f}" y="{Y(4):.2f}" width="14" height="3.5" rx="1.75" fill="none" stroke="#FF00FF" stroke-width="0.3"/>')
    s.guides_basic(safe)
    if not blank: sample_flag(s, X(1), b - 0.8, size=2)
    save(reg, s, "badge", f"{w}×{h} mm + {b} mm bleed", "Complete — sample" if not blank else "Complete — blank template")

def build(reg, data):
    for blank in (False, True):
        back_wall(reg, data, blank); counter(reg, data, blank); flag(reg, data, blank); table_tent(reg, data, blank); badge(reg, data, blank)
