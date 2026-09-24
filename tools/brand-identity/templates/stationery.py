"""Corporate stationery — print-ready, 3 mm bleed."""
from common import page, logo, icon, pattern, lean_bar, CO, LOGO_RATIO

B = 3.0  # bleed mm
CAT = "01_stationery"

def trim(w, h, inner, css=""):
    return f'<div class="abs" style="left:{B}mm;top:{B}mm;width:{w}mm;height:{h}mm;{css}">{inner}</div>'

L = {  # labels
    "en": dict(phone="T", mail="E", web="W", addr=CO["city_en"], name="Full Name", title="Job Title",
               cr="CR", vat="VAT", date="Date", ref="Ref", page="Page"),
    "ar": dict(phone="هاتف", mail="بريد", web="موقع", addr=CO["city_ar"], name="الاسم الكامل", title="المسمى الوظيفي",
               cr="س.ت", vat="الرقم الضريبي", date="التاريخ", ref="المرجع", page="صفحة"),
}

def contact_lines(lang, size="7pt", gap="1.3mm", color="var(--ink)"):
    l = L[lang]
    rows = [("phone", CO["phone"], l["phone"]), ("mail", CO["mail"], l["mail"]), ("globe", CO["web"], l["web"])]
    out = "".join(f'<div class="row" style="gap:1.8mm"><span class="mono b" style="font-size:.8em;min-width:3.2mm">{icon(i)}</span>'
                  f'<span class="ltr mono">{v}</span></div>' for i, v, _ in rows)
    out += f'<div class="row" style="gap:1.8mm"><span class="b" style="font-size:.8em;min-width:3.2mm">{icon("map-pin")}</span><span>{l["addr"]}</span></div>'
    return f'<div class="col" style="gap:{gap};font-size:{size};color:{color}">{out}</div>'

# ------------------------------------------------------------------ business cards
def business_cards():
    for (w, h), tag in (((90, 50), "90x50mm"), ((85, 55), "85x55mm")):
        lw = w * 0.52
        # front — navy with pattern, reversed logo
        body = (f'<div class="fill navy"></div>{pattern("navy-subtle", "46mm", 0.9)}'
                + trim(w, h, f'<div class="fill row" style="justify-content:center">{logo("en", "reversed", f"width:{lw}mm")}</div>'
                   f'<div class="abs eyebrow" style="bottom:4mm;width:100%;text-align:center;font-size:5.2pt;color:#9DB4D6">{CO["tag_en"]}</div>'))
        page(CAT, f"business-card_{tag}_front_navy_en", w, h, body, "mm", B)
        body = (f'<div class="fill navy"></div>{pattern("navy-subtle", "46mm", 0.9)}'
                + trim(w, h, f'<div class="fill row" style="justify-content:center">{logo("ar", "reversed", f"width:{lw}mm")}</div>'
                   f'<div class="abs" style="bottom:4mm;width:100%;text-align:center;font-size:6pt;color:#9DB4D6;font-family:var(--fa)">{CO["tag_ar"]}</div>'), "ar")
        page(CAT, f"business-card_{tag}_front_navy_ar", w, h, body, "mm", B, "ar")
        body = (f'<div class="fill" style="background:#fff"></div>{pattern("white", "46mm", 1)}'
                + trim(w, h, f'<div class="fill row" style="justify-content:center">{logo("en", "full-colour", f"width:{lw}mm")}</div>'))
        page(CAT, f"business-card_{tag}_front_white_en", w, h, body, "mm", B)
        # back — contact side EN / AR
        for lang in ("en", "ar"):
            l = L[lang]; side = "left" if lang == "en" else "right"; opp = "right" if lang == "en" else "left"
            inner = (f'<div class="abs" style="{side}:6mm;top:6.5mm">'
                     f'<div class="disp" style="font-size:11pt">{l["name"]}</div>'
                     f'<div class="b" style="font-size:7pt;font-weight:600;margin-top:1mm">{l["title"]}</div></div>'
                     f'<div class="abs" style="{side}:6mm;bottom:5.5mm">{contact_lines(lang, "6.3pt")}</div>'
                     f'<div class="abs" style="{opp}:5mm;top:5.5mm">{logo(lang, "full-colour", f"width:{w * 0.3}mm")}</div>')
            body = (f'<div class="fill" style="background:#fff"></div>'
                    f'<div class="abs" style="{side}:0;bottom:0;width:{w * 0.46 + B}mm;height:{B + 2}mm;background:var(--grad)"></div>'
                    f'<div class="abs" style="{side}:{w * 0.46 + B + 1.2}mm;bottom:0;width:6mm;height:{B + 2}mm;background:var(--orange)"></div>'
                    + trim(w, h, inner))
            page(CAT, f"business-card_{tag}_back_{lang}", w, h, body, "mm", B, lang)

# ------------------------------------------------------------------ letterhead
def letterhead():
    w, h = 210, 297
    for lang in ("en", "ar"):
        l = L[lang]; s = "left" if lang == "en" else "right"; o = "right" if lang == "en" else "left"
        foot = (f'<div class="abs row" style="left:18mm;right:18mm;bottom:12mm;justify-content:space-between;font-size:7pt;color:var(--muted);border-top:.3mm solid var(--line);padding-top:3mm">'
                f'<span>{CO["brand_en"] if lang == "en" else CO["brand_ar"]} · {l["addr"]}</span>'
                f'<span class="ltr mono">{CO["phone"]} · {CO["mail"]} · {CO["web"]}</span></div>'
                f'<div class="abs mono" style="{s}:18mm;bottom:7mm;font-size:6pt;color:var(--muted)">{l["cr"]} {CO["cr"]} · {l["vat"]} {CO["vat"]}</div>')
        head = (f'<div class="abs" style="{s}:18mm;top:14mm">{logo(lang, "full-colour", "width:46mm")}</div>'
                f'<div class="abs col" style="{o}:18mm;top:18mm;font-size:7.5pt;gap:1.2mm;text-align:{o};color:var(--muted)">'
                f'<span>{l["date"]}: ____________</span><span>{l["ref"]}: ____________</span></div>')
        bar = f'<div class="abs" style="{s}:0;top:0;width:{B + 6}mm;height:{h + 2 * B}mm;background:var(--grad)"></div>'
        body = f'<div class="fill" style="background:#fff"></div>{bar}' + trim(w, h, head + foot)
        page(CAT, f"letterhead_A4_{lang}", w, h, body, "mm", B, lang)
        cont = (f'<div class="abs" style="{s}:18mm;top:12mm">{logo(lang, "full-colour", "width:26mm")}</div>' + foot)
        page(CAT, f"letterhead_A4_continuation_{lang}", w, h, f'<div class="fill" style="background:#fff"></div>{bar}' + trim(w, h, cont), "mm", B, lang)

# ------------------------------------------------------------------ envelopes, slip, notepad
def envelopes():
    for name, (w, h) in (("DL", (220, 110)), ("C5", (229, 162)), ("C4", (324, 229))):
        for lang in ("en", "ar"):
            l = L[lang]; s = "left" if lang == "en" else "right"
            inner = (f'<div class="abs" style="{s}:12mm;top:10mm">{logo(lang, "full-colour", f"width:{min(44, w * 0.2)}mm")}</div>'
                     f'<div class="abs" style="{s}:12mm;bottom:10mm;font-size:7pt;color:var(--muted)">{l["addr"]} · <span class="ltr mono">{CO["web"]}</span></div>')
            body = (f'<div class="fill" style="background:#fff"></div><div class="abs" style="left:0;right:0;bottom:0;height:{B + 4}mm;background:var(--grad)"></div>'
                    + trim(w, h, inner))
            page(CAT, f"envelope_{name}_{w}x{h}mm_{lang}", w, h, body, "mm", B, lang)

def compliment_slip():
    w, h = 210, 99
    for lang in ("en", "ar"):
        s = "left" if lang == "en" else "right"; o = "right" if lang == "en" else "left"
        txt = "With compliments" if lang == "en" else "مع أطيب التحيات"
        inner = (f'<div class="abs" style="{s}:14mm;top:12mm">{logo(lang, "full-colour", "width:40mm")}</div>'
                 f'<div class="abs disp gtext" style="{o}:14mm;top:16mm;font-size:18pt">{txt}</div>'
                 f'<div class="abs" style="{s}:14mm;bottom:10mm">{contact_lines(lang, "7pt")}</div>')
        body = f'<div class="fill" style="background:#fff"></div><div class="abs" style="left:0;right:0;bottom:0;height:{B + 2.5}mm;background:var(--grad)"></div>' + trim(w, h, inner)
        page(CAT, f"compliment-slip_210x99mm_{lang}", w, h, body, "mm", B, lang)

def notepad():
    w, h = 148, 210
    for lang in ("en", "ar"):
        s = "left" if lang == "en" else "right"
        lines = "".join(f'<div style="height:8mm;border-bottom:.25mm solid var(--line)"></div>' for _ in range(19))
        inner = (f'<div class="abs" style="{s}:12mm;top:10mm">{logo(lang, "full-colour", "width:30mm")}</div>'
                 f'<div class="abs" style="left:12mm;right:12mm;top:32mm">{lines}</div>'
                 f'<div class="abs mono" style="{s}:12mm;bottom:8mm;font-size:6.5pt;color:var(--muted)">{CO["web"]}</div>')
        body = f'<div class="fill" style="background:#fff"></div><div class="abs" style="left:0;right:0;top:0;height:{B + 3}mm;background:var(--grad)"></div>' + trim(w, h, inner)
        page(CAT, f"notepad_A5_{lang}", w, h, body, "mm", B, lang)

# ------------------------------------------------------------------ ID badge, stamp, stickers, key tag
def id_badge():
    w, h = 54, 85.6
    front = (f'<div class="fill navy"></div>{pattern("navy-subtle", "40mm", .9)}'
             + trim(w, h, f'<div class="abs" style="left:0;right:0;top:7mm;display:flex;justify-content:center">{logo("en", "reversed", "width:34mm")}</div>'
                          f'<div class="abs" style="left:13mm;top:27mm;width:28mm;height:34mm;border-radius:2mm;background:#1E3A5F;border:.4mm solid #0BB3FF;display:grid;place-items:center;color:#9DB4D6;font-size:6pt">PHOTO</div>'
                          f'<div class="abs" style="left:0;right:0;top:64mm;text-align:center"><div class="disp" style="font-size:9pt">Full Name</div>'
                          f'<div style="font-size:6.5pt;color:#9DB4D6;margin-top:.8mm">Job Title · <span style="font-family:var(--fa)">المسمى الوظيفي</span></div></div>'
                          f'<div class="abs mono" style="left:0;right:0;bottom:4mm;text-align:center;font-size:5.5pt;color:#0BB3FF">ID [0000]</div>'))
    page(CAT, "id-badge_CR80_54x85.6mm_front", w, h, front, "mm", B)
    back = (f'<div class="fill" style="background:#fff"></div>'
            + trim(w, h, f'<div class="abs" style="left:0;right:0;top:8mm;display:flex;justify-content:center">{logo("ar", "full-colour", "width:30mm")}</div>'
                         f'<div class="abs" style="left:6mm;right:6mm;top:34mm;font-size:6pt;color:var(--muted);text-align:center;line-height:1.5">'
                         f'If found, please return to<br><b style="color:var(--ink)">SALIS AUTO</b>, {CO["city_en"]}<br>'
                         f'<span style="font-family:var(--fa)">في حال العثور عليها، يرجى إعادتها إلى سلس اوتو</span><br><span class="mono ltr">{CO["phone"]}</span></div>'
                         f'<div class="abs" style="left:17mm;bottom:8mm;width:20mm;height:20mm;border:.3mm dashed var(--muted);display:grid;place-items:center;font-size:5pt;color:var(--muted)">QR / NFC</div>'))
    page(CAT, "id-badge_CR80_54x85.6mm_back", w, h, back, "mm", B)

def stamp():
    """Round company stamp (40 mm), text on a circle; brand colours or single colour."""
    import math
    for way, col in (("navy", "#0B1F3B"), ("blue", "#0A5ED7")):
        d = 40
        def arc_text(txt, r, start, sweep, size, font, rev=False):
            n = len(txt); out = ""
            for i, ch in enumerate(txt):
                a = math.radians(start + sweep * (i + .5) / n)
                x, y = d / 2 + r * math.sin(a), d / 2 - r * math.cos(a)
                rot = math.degrees(a) + (180 if rev else 0)
                out += f'<text x="{x:.3f}" y="{y:.3f}" font-size="{size}" font-family="{font}" font-weight="700" fill="{col}" text-anchor="middle" dominant-baseline="central" transform="rotate({rot:.2f} {x:.3f} {y:.3f})">{ch}</text>'
            return out
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {d} {d}" width="{d}mm" height="{d}mm">'
               f'<circle cx="20" cy="20" r="19.3" fill="none" stroke="{col}" stroke-width=".9"/>'
               f'<circle cx="20" cy="20" r="14.2" fill="none" stroke="{col}" stroke-width=".35"/>'
               + arc_text("SALIS AUTO · RIYADH · KSA ·", 16.6, -118, 236, 2.9, "Montserrat")
               + f'<defs><path id="lo" d="M 4.2 20 A 15.8 15.8 0 0 0 35.8 20"/></defs>'
               + f'<text font-size="3.1" font-family="Noto Sans Arabic" font-weight="700" fill="{col}"><textPath href="#lo" startOffset="50%" text-anchor="middle" dominant-baseline="central">سلس اوتو · الرياض</textPath></text>'
               + f'<text x="20" y="31.2" font-size="1.7" font-family="JetBrains Mono" fill="{col}" text-anchor="middle">{CO["cr"]}</text></svg>')
        inner = (f'<div class="fill">{svg}</div><div class="abs" style="left:10mm;top:12.2mm;width:20mm">'
                 f'{logo("en", "mono-" + way, "width:20mm")}</div>')
        page(CAT, f"company-stamp_40mm_{way}", d, d, f'<div class="fill" style="background:#fff"></div>' + inner, "mm", 0, dpi=600)

def stickers():
    # round logo sticker 50 mm
    for way, bg in (("navy", "var(--navy)"), ("white", "#fff")):
        lw = "reversed" if way == "navy" else "full-colour"
        body = (f'<div class="fill" style="background:{bg};border-radius:50%"></div>'
                f'<div class="fill row" style="justify-content:center">{logo("en", lw, "width:36mm")}</div>')
        page(CAT, f"sticker_round_50mm_{way}", 56, 56, body, "mm", 0)
    # windshield service reminder 100 x 50 (workshop classic)
    inner = (f'<div class="abs" style="left:5mm;top:5mm">{logo("en", "full-colour", "width:30mm")}</div>'
             f'<div class="abs" style="right:5mm;top:5mm;text-align:right;font-size:6.5pt;line-height:1.4"><div class="disp" style="font-size:9pt">Next service</div>'
             f'<div style="font-family:var(--fa);font-weight:700">الصيانة القادمة</div></div>'
             f'<div class="abs col" style="left:5mm;right:5mm;bottom:5mm;gap:2.2mm;font-size:6.5pt">'
             + "".join(f'<div class="row" style="gap:2mm"><b style="min-width:16mm">{a}</b><span style="flex:1;border-bottom:.3mm solid var(--line);height:4mm"></span><span style="font-family:var(--fa);min-width:14mm;text-align:right">{b}</span></div>'
                       for a, b in (("Date", "التاريخ"), ("Odometer km", "العداد كم"))) + '</div>')
    page(CAT, "sticker_windshield-service_100x50mm", 100, 50,
         f'<div class="fill" style="background:#fff"></div><div class="abs" style="left:0;right:0;top:0;height:{B + 2}mm;background:var(--grad)"></div>' + trim(100, 50, inner), "mm", B)
    # workshop key tag 60 x 30 with punch hole
    for side in ("front", "back"):
        if side == "front":
            inner = (f'<div class="abs" style="left:13mm;top:0;bottom:0;display:flex;align-items:center">{logo("en", "reversed", "width:26mm")}</div>'
                     f'<div class="abs" style="right:3mm;top:3mm;font-size:5.5pt;color:#9DB4D6" class="mono">JOB #</div>')
            bg = f'<div class="fill navy"></div>'
        else:
            inner = ('<div class="abs col" style="left:13mm;right:4mm;top:4mm;bottom:4mm;justify-content:space-between;font-size:6pt">'
                     + "".join(f'<div class="row" style="gap:1.5mm"><b style="min-width:10mm">{a}</b><span style="flex:1;border-bottom:.25mm solid var(--line);height:3mm"></span></div>' for a in ("Job", "Plate", "Bay")) + '</div>')
            bg = '<div class="fill" style="background:#fff"></div>'
        hole = f'<div class="abs" style="left:{B + 4}mm;top:{B + 11}mm;width:8mm;height:8mm;border-radius:50%;border:.3mm dashed #F97316"></div>'
        page(CAT, f"key-tag_60x30mm_{side}", 60, 30, bg + trim(60, 30, inner) + hole, "mm", B)

# ------------------------------------------------------------------ invoice (ZATCA tax invoice layout)
def invoice():
    w, h = 210, 297
    rows = "".join(f'<tr><td>{i}</td><td></td><td class="n"></td><td class="n"></td><td class="n"></td><td class="n"></td></tr>' for i in range(1, 9))
    inner = f'''
<div class="abs" style="left:16mm;top:14mm">{logo("en", "full-colour", "width:40mm")}</div>
<div class="abs" style="right:16mm;top:15mm;text-align:right">
  <div class="disp" style="font-size:17pt">Tax Invoice</div><div style="font-family:var(--fa);font-weight:800;font-size:15pt">فاتورة ضريبية</div></div>
<div class="abs" style="left:16mm;right:16mm;top:44mm;display:grid;grid-template-columns:1fr 1fr 28mm;gap:6mm;font-size:7.5pt">
  <div><div class="eyebrow b" style="font-size:6pt;margin-bottom:1.5mm">Seller · البائع</div><b>SALIS AUTO · سلس اوتو</b><br>{CO["city_en"]}<br>VAT · الرقم الضريبي: <span class="mono">{CO["vat"]}</span><br>CR · س.ت: <span class="mono">{CO["cr"]}</span></div>
  <div><div class="eyebrow b" style="font-size:6pt;margin-bottom:1.5mm">Buyer · المشتري</div>Name · الاسم: ______________<br>VAT · الرقم الضريبي: ________<br>Address · العنوان: __________</div>
  <div style="width:28mm;height:28mm;border:.3mm dashed var(--muted);display:grid;place-items:center;font-size:6pt;color:var(--muted);text-align:center">ZATCA QR<br><span style="font-family:var(--fa)">رمز الاستجابة</span></div></div>
<div class="abs mono" style="left:16mm;top:80mm;font-size:7.5pt;display:flex;gap:8mm">
  <span>Invoice No. · رقم الفاتورة: ________</span><span>Issue date · تاريخ الإصدار: ____/____/______</span></div>
<table class="abs" style="left:16mm;right:16mm;top:90mm;width:178mm;border-collapse:collapse;font-size:7.5pt">
  <thead><tr>{"".join(f'<th>{a}<br><span>{b}</span></th>' for a, b in (("#","م"),("Description","الوصف"),("Qty","الكمية"),("Unit price","سعر الوحدة"),("VAT 15%","ضريبة ١٥٪"),("Total SAR","الإجمالي ر.س")))}</tr></thead>
  <tbody>{rows}</tbody></table>
<div class="abs mono" style="right:16mm;top:196mm;width:80mm;font-size:8pt">
  {"".join(f'<div class="row" style="justify-content:space-between;padding:1.6mm 0;border-bottom:.25mm solid var(--line)"><span>{a} <span style="font-family:var(--fa)">{b}</span></span><span>0.00</span></div>' for a, b in (("Subtotal","الإجمالي قبل الضريبة"),("VAT 15%","ضريبة القيمة المضافة")))}
  <div class="row" style="justify-content:space-between;padding:2.2mm 2mm;margin-top:1.5mm;background:var(--navy);color:#fff;font-weight:700"><span>Total · <span style="font-family:var(--fa)">الإجمالي</span></span><span>SAR 0.00</span></div></div>
<div class="abs row" style="left:16mm;right:16mm;bottom:12mm;justify-content:space-between;font-size:6.5pt;color:var(--muted);border-top:.3mm solid var(--line);padding-top:3mm">
  <span class="ltr mono">{CO["phone"]} · {CO["mail"]} · {CO["web"]}</span><span>Layout guide — the issuing system generates the compliant invoice.</span></div>'''
    css = ("th{background:var(--navy);color:#fff;text-align:start;padding:2mm;font-weight:600;font-size:7pt}th span{font-family:var(--fa);font-weight:500;opacity:.8}"
           "td{border-bottom:.25mm solid var(--line);padding:2.6mm 2mm;height:9mm}td.n,th:nth-child(n+3){text-align:right;font-family:var(--fm)}")
    page(CAT, "invoice_A4_tax-invoice_bilingual", w, h, '<div class="fill" style="background:#fff"></div>'
         f'<div class="abs" style="left:0;right:0;top:0;height:{B + 3}mm;background:var(--grad)"></div>' + trim(w, h, inner), "mm", B, extra_css=css)

# ------------------------------------------------------------------ folder
def folder():
    w, h = 440, 310  # flat front+back spread; pocket/flaps per printer dieline
    front = (f'<div class="abs navy" style="left:{220 + B}mm;top:0;width:{220 + B}mm;height:{h + 2 * B}mm;overflow:hidden">{pattern("navy", "150mm", .8)}'
             f'<div class="abs" style="left:40mm;top:95mm">{logo("en", "reversed", "width:140mm")}</div>'
             f'<div class="abs eyebrow" style="left:40mm;bottom:40mm;font-size:12pt;color:#9DB4D6">{CO["tag_en"]}</div>'
             f'<div class="abs" style="left:40mm;bottom:28mm;font-size:13pt;color:#9DB4D6;font-family:var(--fa)">{CO["tag_ar"]}</div></div>')
    back = (f'<div class="abs" style="left:0;top:0;width:{220 + B}mm;height:{h + 2 * B}mm;background:#fff">'
            f'<div class="abs" style="left:30mm;bottom:30mm">{logo("en", "full-colour", "width:50mm")}<div style="margin-top:6mm">{contact_lines("en", "9pt", "2mm")}</div></div></div>')
    page(CAT, "presentation-folder_A4_flat-spread_440x310mm", w, h, back + front
         + f'<div class="abs" style="left:{220 + B}mm;top:0;bottom:0;border-left:.2mm dashed #F97316;opacity:.6"></div>', "mm", B, dpi=300)

# ------------------------------------------------------------------ email signature (HTML + preview)
def email_signature():
    import os
    from common import ROOT
    sig = {}
    for lang in ("en", "ar"):
        l = L[lang]; d = "rtl" if lang == "ar" else "ltr"; al = "right" if lang == "ar" else "left"
        font = "'Noto Sans Arabic',Tahoma,Arial,sans-serif" if lang == "ar" else "Inter,Arial,Helvetica,sans-serif"
        sig[lang] = f'''<table dir="{d}" cellpadding="0" cellspacing="0" border="0" style="font-family:{font};color:#0B1F3B;text-align:{al}">
<tr><td style="padding-{"left" if lang == "en" else "right"}:0;padding-bottom:10px">
<div style="font-size:15px;font-weight:700">{l["name"]}</div><div style="font-size:12px;color:#0A5ED7;font-weight:600">{l["title"]}</div></td></tr>
<tr><td style="border-top:2px solid #0A5ED7;padding-top:10px"><img src="https://{CO["web"]}/email/salis-auto-signature-logo.png" width="150" alt="SALIS AUTO" style="display:block;border:0"></td></tr>
<tr><td style="font-size:12px;line-height:1.7;padding-top:8px;color:#516079">
<span dir="ltr">{CO["phone"]}</span> · <a href="mailto:{CO["mail"]}" style="color:#0A5ED7;text-decoration:none">{CO["mail"]}</a> · <a href="https://{CO["web"]}" style="color:#0A5ED7;text-decoration:none">{CO["web"]}</a><br>{l["addr"]}</td></tr></table>'''
        os.makedirs(f"{ROOT}/extras/email-signature", exist_ok=True)
        open(f"{ROOT}/extras/email-signature/email-signature_{lang}.html", "w").write(sig[lang])
        url = "https://" + CO["web"] + "/email/salis-auto-signature-logo.png"
        prev = sig[lang].replace(url, "../../assets/logo/logo_" + lang + "_full-colour.svg")
        body = '<div class="fill" style="background:#fff;padding:24px">' + prev + '</div>'
        page(CAT, f"email-signature_preview_{lang}", 600, 230, body, lang=lang, formats=("png",))

def build():
    business_cards(); letterhead(); envelopes(); compliment_slip(); notepad(); id_badge(); stamp(); stickers(); invoice(); folder(); email_signature()
