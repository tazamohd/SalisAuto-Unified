"""Print, signage, vehicle and merchandise artwork."""
from common import page, logo, icon, pattern, CO

B = 3.0
C_PRINT, C_SIGN, C_MERCH = "02_print", "03_signage", "04_merch"

COPY = {
    "en": dict(h1="Workshop Management.", h2="Saudi Standard.", cta="Book a demo", web=CO["web"],
               feats=[("receipt-text", "ZATCA-compliant e-invoicing", "Phase 1 and 2, from the job card"),
                      ("file-check-2", "Estimates approved by phone", "SMS-verified customer signature"),
                      ("wrench", "Job cards to invoice", "Every bay, every technician, one record"),
                      ("layers", "Parts & inventory", "Stock moves with every job"),
                      ("building-2", "Every branch", "One view across locations"),
                      ("shield-check", "Full audit trail", "Who changed what, and when")],
               sub="Arabic and English. Built in Riyadh for Saudi workshops."),
    "ar": dict(h1="إدارة ورش السيارات.", h2="معيار سعودي.", cta="احجز عرضاً توضيحياً", web=CO["web"],
               feats=[("receipt-text", "فوترة إلكترونية متوافقة مع الهيئة", "المرحلتان الأولى والثانية، من بطاقة العمل"),
                      ("file-check-2", "اعتماد التقديرات من الهاتف", "توقيع العميل موثّق برسالة نصية"),
                      ("wrench", "من بطاقة العمل إلى الفاتورة", "كل مساحة عمل وكل فني في سجل واحد"),
                      ("layers", "القطع والمخزون", "المخزون يتحرك مع كل عمل"),
                      ("building-2", "كل الفروع", "رؤية واحدة لكل المواقع"),
                      ("shield-check", "سجل تدقيق كامل", "من غيّر ماذا، ومتى")],
               sub="بالعربية والإنجليزية. صُمّم في الرياض للورش السعودية."),
}

def hero(lang, lw, h1, fs, dark=True, align="start"):
    c = COPY[lang]; way = "reversed" if dark else "full-colour"
    return (f'<div class="col" style="gap:{fs * .5}pt;align-items:{"flex-start" if align == "start" else "center"};text-align:{align}">'
            f'{logo(lang, way, f"width:{lw}mm")}'
            f'<div class="disp" style="font-size:{fs}pt;margin-top:{fs * .6}pt;color:{"#fff" if dark else "var(--ink)"}">{c["h1"]}<br><span class="gtext">{c["h2"]}</span></div>'
            f'<div style="font-size:{fs * .32}pt;color:{"#9DB4D6" if dark else "var(--muted)"};max-width:80%">{c["sub"]}</div></div>')

def feat_list(lang, fs, cols=1, dark=False):
    items = "".join(f'<div class="row" style="gap:{fs * .7}pt;align-items:flex-start"><span class="b" style="font-size:{fs * 1.5}pt;color:{"#0BB3FF" if dark else "var(--blue)"}">{icon(i)}</span>'
                    f'<div><div style="font-weight:700;font-size:{fs}pt;color:{"#fff" if dark else "var(--ink)"}">{a}</div><div style="font-size:{fs * .78}pt;color:{"#9DB4D6" if dark else "var(--muted)"}">{b}</div></div></div>'
                    for i, a, b in COPY[lang]["feats"])
    return f'<div style="display:grid;grid-template-columns:repeat({cols},1fr);gap:{fs * 1.2}pt {fs * 2}pt">{items}</div>'

def cta_row(lang, fs, dark=True):
    return (f'<div class="row" style="gap:{fs}pt;justify-content:space-between;width:100%">'
            f'<div><div class="eyebrow" style="font-size:{fs * .55}pt;color:#0BB3FF">{COPY[lang]["cta"]}</div>'
            f'<div class="mono ltr" style="font-size:{fs}pt;font-weight:700;color:{"#fff" if dark else "var(--ink)"}">{CO["web"]}</div>'
            f'<div class="mono ltr" style="font-size:{fs * .6}pt;color:{"#9DB4D6" if dark else "var(--muted)"}">{CO["phone"]} · {CO["mail"]}</div></div>'
            f'<div style="width:{fs * 5.5}pt;height:{fs * 5.5}pt;border-radius:{fs * .3}pt;background:#fff;display:grid;place-items:center;color:var(--muted);font-size:{fs * .5}pt;font-family:var(--fm);text-align:center">QR<br>{CO["web"]}</div></div>')

def navy_bg(pat_size="120mm", op=.5):
    return (f'<div class="fill navy"></div>{pattern("navy", pat_size, op)}'
            '<div class="fill" style="background:linear-gradient(180deg,rgba(11,31,59,.92) 0%,rgba(11,31,59,.55) 45%,rgba(11,31,59,.2) 70%,rgba(11,31,59,.85) 100%)"></div>')

def trim(w, h, inner, pad):
    return f'<div class="abs col" style="left:{B + pad}mm;top:{B + pad}mm;width:{w - 2 * pad}mm;height:{h - 2 * pad}mm;justify-content:space-between">{inner}</div>'

# ------------------------------------------------------------------ posters & flyers
def posters():
    for name, (w, h), dpi in (("A0", (841, 1189), 100), ("A1", (594, 841), 150), ("A2", (420, 594), 200), ("A3", (297, 420), 300), ("A4", (210, 297), 300)):
        k = w / 297
        for lang in ("en", "ar"):
            inner = hero(lang, 120 * k, "", 58 * k) + f'<div style="margin-top:auto;background:rgba(11,31,59,.78);border:{.35 * k}mm solid #1E3A5F;border-radius:{4 * k}mm;padding:{10 * k}mm">{feat_list(lang, 14 * k, 2, True)}</div>' \
                    + f'<div style="margin-top:{14 * k}mm;border-top:{.4 * k}mm solid #1E3A5F;padding-top:{8 * k}mm">{cta_row(lang, 14 * k)}</div>'
            page(C_PRINT, f"poster_{name}_{w}x{h}mm_{lang}", w, h, navy_bg(f"{120 * k}mm") + trim(w, h, inner, 22 * k), "mm", B, lang, dpi)

def flyers():
    for name, (w, h) in (("A5", (148, 210)), ("A4", (210, 297))):
        k = w / 148
        for lang in ("en", "ar"):
            front = hero(lang, 80 * k, "", 32 * k) + f'<div style="margin-top:auto">{feat_list(lang, 9 * k, 1, True)}</div><div style="margin-top:{8 * k}mm">{cta_row(lang, 11 * k)}</div>'
            page(C_PRINT, f"flyer_{name}_{w}x{h}mm_front_{lang}", w, h, navy_bg(f"{80 * k}mm") + trim(w, h, front, 14 * k), "mm", B, lang)
            back = (f'<div><div class="eyebrow b" style="font-size:{7 * k}pt">{"What it runs" if lang == "en" else "ماذا يدير"}</div>'
                    f'<div class="disp" style="font-size:{24 * k}pt;margin:{3 * k}mm 0 {10 * k}mm">{"One platform for the whole workshop." if lang == "en" else "منصة واحدة للورشة كاملة."}</div>'
                    f'{feat_list(lang, 12 * k, 1)}</div><div>{logo(lang, "full-colour", f"width:{34 * k}mm")}</div>')
            page(C_PRINT, f"flyer_{name}_{w}x{h}mm_back_{lang}", w, h,
                 f'<div class="fill" style="background:#fff"></div><div class="abs" style="left:0;right:0;top:0;height:{B + 4 * k}mm;background:var(--grad)"></div>'
                 + trim(w, h, back, 14 * k), "mm", B, lang)

def trifold():
    w, h = 297, 210; pw = 99
    for lang in ("en", "ar"):
        c = COPY[lang]
        # outside: [inside flap | back | front]  (mirrors for Arabic, which opens the other way)
        panels_out = [
            f'<div class="disp" style="font-size:18pt">{"Why workshops switch" if lang == "en" else "لماذا تنتقل الورش"}</div>{feat_list(lang, 10, 1)}',
            f'<div style="margin-top:auto">{logo(lang, "full-colour", "width:40mm")}<div style="margin-top:6mm;font-size:8pt" class="mono ltr">{CO["web"]}<br>{CO["phone"]}<br>{CO["mail"]}</div></div>',
            f'<div class="navy-panel" style="margin-top:14mm">{hero(lang, 66, "", 24)}</div>']
        if lang == "ar": panels_out = panels_out[::-1]
        navy = '<div class="fill navy"></div>' + pattern("navy", "70mm", .8)
        cols = "".join(f'<div class="col" style="position:relative;overflow:hidden;width:{pw}mm;height:{h}mm;padding:12mm;gap:6mm;{"color:#fff" if "navy-panel" in p else ""}">'
                       f'{navy if "navy-panel" in p else ""}<div class="col" style="position:relative;gap:6mm;height:100%">{p}</div></div>' for p in panels_out)
        page(C_PRINT, f"brochure_trifold_A4_outside_{lang}", w, h, f'<div class="fill" style="background:#fff"></div><div class="abs row" style="left:{B}mm;top:{B}mm">{cols}</div>'
             + "".join(f'<div class="abs" style="left:{B + pw * i}mm;top:0;bottom:0;border-left:.2mm dashed #F97316;opacity:.5"></div>' for i in (1, 2)), "mm", B, lang)
        inside = []
        for n, ((i1, a, b), (i2, a2, b2)) in enumerate(zip(c["feats"][0::2], c["feats"][1::2])):
            blk = ""
            for j, (ic, t, d) in enumerate(((i1, a, b), (i2, a2, b2))):
                blk += (f'<div style="margin-top:{0 if j == 0 else 14}mm"><span style="font-size:30pt;color:var(--blue)">{icon(ic)}</span>'
                        f'<div class="eyebrow b" style="font-size:8pt;margin-top:4mm">0{n * 2 + j + 1}</div><div class="disp" style="font-size:17pt;margin-top:2mm">{t}</div>'
                        f'<div class="mu" style="font-size:10.5pt;margin-top:2mm;line-height:1.45">{d}</div></div>')
            inside.append(blk)
        if lang == "ar": inside = inside[::-1]
        cols = "".join(f'<div class="col" style="width:{pw}mm;height:{h}mm;padding:14mm 12mm;gap:2.5mm">{p}</div>' for p in inside)
        page(C_PRINT, f"brochure_trifold_A4_inside_{lang}", w, h,
             f'<div class="fill mist"></div><div class="abs" style="left:0;right:0;top:0;height:{B + 3}mm;background:var(--grad)"></div><div class="abs row" style="left:{B}mm;top:{B}mm">{cols}</div>'
             f'<div class="abs navy" style="left:0;right:0;bottom:0;height:{B + 52}mm;overflow:hidden">{pattern("navy", "70mm", .35)}'
             f'<div class="abs row" style="left:{B + 12}mm;right:{B + 12}mm;top:10mm;bottom:{B + 10}mm;justify-content:space-between;gap:12mm">'
             f'{logo(lang, "reversed", "height:32mm;width:auto")}'
             f'<div class="disp" style="font-size:19pt;flex:1">{c["h1"]} <span class="gtext">{c["h2"]}</span></div>'
             f'<div style="min-width:70mm">{cta_row(lang, 12)}</div></div></div>', "mm", B, lang)

# ------------------------------------------------------------------ large format
def banners():
    for name, (w, h), dpi in (("roll-up", (850, 2000), 100), ("roll-up-wide", (1000, 2000), 100), ("x-banner", (600, 1600), 120)):
        k = w / 850
        for lang in ("en", "ar"):
            inner = (f'<div style="margin-top:{40 * k}mm">{hero(lang, 560 * k, "", 205 * k)}</div>'
                     f'<div style="background:rgba(11,31,59,.78);border:{1 * k}mm solid #1E3A5F;border-radius:{12 * k}mm;padding:{36 * k}mm">{feat_list(lang, 52 * k, 1, True)}</div>'
                     f'<div style="border-top:{1.2 * k}mm solid #1E3A5F;padding-top:{30 * k}mm;margin-bottom:{110 * k}mm">{cta_row(lang, 72 * k)}</div>')
            page(C_SIGN, f"{name}_{w}x{h}mm_{lang}", w, h, navy_bg(f"{380 * k}mm") + trim(w, h, inner, 70 * k), "mm", B, lang, dpi)
    # table-top / step-and-repeat backdrop
    w, h = 2400, 2000
    tiles = "".join(f'<div style="display:grid;place-items:center">{logo("en" if (i + i // 5) % 2 == 0 else "ar", "reversed", "width:340mm")}</div>' for i in range(20))
    page(C_SIGN, f"step-and-repeat_backdrop_{w}x{h}mm", w, h, f'<div class="fill navy"></div><div class="abs" style="left:{B}mm;top:{B}mm;width:{w}mm;height:{h}mm;display:grid;grid-template-columns:repeat(5,1fr);grid-template-rows:repeat(4,1fr)">{tiles}</div>', "mm", B, dpi=60)

def signage():
    # shopfront fascia (+ lightbox face), bilingual
    for (w, h), dpi in (((3000, 1000), 60), ((4800, 960), 40)):
        body = (f'<div class="fill navy"></div>{pattern("navy", "900mm", .5)}'
                f'<div class="abs row" style="left:{B}mm;top:{B}mm;width:{w}mm;height:{h}mm;justify-content:center;gap:{h * .18}mm">'
                f'{logo("en", "reversed", f"height:{h * .74}mm;width:auto")}'
                f'<div style="width:{h * .012}mm;height:{h * .56}mm;background:#F97316"></div>'
                f'{logo("ar", "reversed", f"height:{h * .74}mm;width:auto")}</div>')
        page(C_SIGN, f"shopfront-fascia_{w}x{h}mm_bilingual", w, h, body, "mm", B, dpi=dpi)
    # projecting / blade sign (double-sided disc)
    for lang in ("en", "ar"):
        page(C_SIGN, f"blade-sign_round_600mm_{lang}", 600, 600,
             f'<div class="fill" style="background:var(--navy);border-radius:50%"></div><div class="fill row" style="justify-content:center">{logo(lang, "reversed", "width:430mm")}</div>', "mm", 0, lang, 100)
    # service bay signs
    for n in range(1, 7):
        ar_n = "٠١٢٣٤٥٦٧٨٩"[n]
        body = (f'<div class="fill navy"></div>'
                f'<div class="abs row" style="left:{B + 50}mm;right:{B + 50}mm;top:{B}mm;height:370mm;justify-content:space-between;color:#fff">'
                f'<div><div class="eyebrow" style="font-size:80pt;color:#0BB3FF">Service bay</div><div class="disp" style="font-size:560pt;line-height:.82">0{n}</div></div>'
                f'<div style="text-align:right"><div style="font-family:var(--fa);font-size:90pt;font-weight:700;color:#0BB3FF">مساحة العمل</div>'
                f'<div style="font-family:var(--fa);font-size:470pt;font-weight:800;line-height:.95">{ar_n}</div></div></div>'
                f'<div class="abs" style="left:0;right:0;bottom:0;height:{B + 12}mm;background:var(--grad)"></div>'
                f'<div class="abs" style="left:50%;transform:translateX(-50%);bottom:{B + 30}mm">{logo("en", "reversed", "width:150mm")}</div>')
        page(C_SIGN, f"service-bay-sign_{n:02d}_1200x400mm", 1200, 400, body, "mm", B, dpi=100)
    # wayfinding
    ways = [("Reception", "الاستقبال", "users", "→"), ("Customer lounge", "صالة العملاء", "sparkles", "→"), ("Service bays", "مساحات العمل", "wrench", "←"),
            ("Parts counter", "قطع الغيار", "layers", "←"), ("Cashier", "المحاسبة", "receipt-text", "↑"), ("Vehicle pickup", "استلام المركبات", "car", "↑")]
    for en, ar, ic, arrow in ways:
        body = (f'<div class="fill" style="background:#fff"></div><div class="abs" style="left:0;top:0;bottom:0;width:{B + 10}mm;background:var(--grad)"></div>'
                f'<div class="abs row" style="left:{B + 30}mm;right:{B + 25}mm;top:{B}mm;height:200mm;gap:20mm">'
                f'<span style="font-size:260pt;color:var(--blue);display:flex">{icon(ic)}</span>'
                f'<div style="flex:1"><div class="disp" style="font-size:118pt">{en}</div><div style="font-family:var(--fa);font-weight:700;font-size:104pt;color:var(--muted);line-height:1.2">{ar}</div></div>'
                f'<span class="disp" style="font-size:300pt;color:var(--orange)">{arrow}</span></div>')
        page(C_SIGN, f"wayfinding_{en.lower().replace(' ', '-')}_600x200mm", 600, 200, body, "mm", B, dpi=150)
    # door vinyl: opening hours (times left open) + glass manifestation strip
    rows = "".join(f'<div style="padding:8mm 0;border-bottom:.8mm solid #1E3A5F"><div class="row" style="justify-content:space-between"><span>{d}</span><span style="font-family:var(--fa)">{a}</span></div><div class="mono" style="font-size:64pt;margin-top:3mm">__:__ – __:__</div></div>'
                   for d, a in (("Saturday – Thursday", "السبت – الخميس"), ("Friday", "الجمعة")))
    page(C_SIGN, "door-vinyl_opening-hours_500x700mm", 500, 700,
         f'<div class="fill navy"></div><div class="abs col" style="left:{B + 45}mm;right:{B + 45}mm;top:{B + 55}mm;gap:12mm;font-size:48pt;color:#fff">'
         f'{logo("en", "reversed", "width:260mm")}<div class="disp" style="font-size:86pt;margin-top:20mm;line-height:1.1">Opening hours<br><span style="font-family:var(--fa);color:#0BB3FF">ساعات العمل</span></div>{rows}'
         f'<div class="mono" style="font-size:36pt;color:#9DB4D6;margin-top:10mm">{CO["phone"]} · {CO["web"]}</div></div>', "mm", B, dpi=150)
    strip = "".join(f'<div style="flex:none">{logo("en" if i % 2 == 0 else "ar", "mono-white", "height:120mm;width:auto;opacity:.9")}</div>' for i in range(8))
    page(C_SIGN, "glass-manifestation-strip_3000x200mm", 3000, 200,
         f'<div class="fill" style="background:#9DB4D6"></div><div class="abs row" style="left:0;right:0;top:{B}mm;height:200mm;gap:180mm;justify-content:center;overflow:hidden">{strip}</div>',
         "mm", B, dpi=60)

def vehicles():
    for lang in ("en", "ar"):
        s = "left" if lang == "en" else "right"
        page(C_SIGN, f"vehicle-door-decal_600x400mm_{lang}", 600, 400,
             f'<div class="fill" style="background:#fff"></div><div class="abs col" style="{s}:{B + 30}mm;top:{B + 50}mm;gap:12mm">{logo(lang, "full-colour", "width:360mm")}'
             f'<div class="mono ltr" style="font-size:96pt;font-weight:700">{CO["web"]}</div><div class="mono ltr" style="font-size:70pt;color:var(--muted)">{CO["phone"]}</div></div>', "mm", B, lang, 100)
    page(C_SIGN, "vehicle-rear-window_1200x300mm_bilingual", 1200, 300,
         f'<div class="fill navy"></div><div class="abs row" style="left:{B}mm;top:{B}mm;width:1200mm;height:300mm;justify-content:center;gap:60mm">'
         f'{logo("en", "reversed", "height:230mm;width:auto")}<div class="mono" style="font-size:150pt;font-weight:700;color:#fff">{CO["web"]}</div>{logo("ar", "reversed", "height:230mm;width:auto")}</div>', "mm", B, dpi=100)
    # protective floor mat (workshop paper mat) and steering-wheel cover
    page(C_SIGN, "protective-floor-mat_500x700mm", 500, 700,
         f'<div class="fill" style="background:#fff"></div>{pattern("white", "220mm", 1)}<div class="abs" style="left:{B + 70}mm;top:{B + 240}mm">{logo("en", "full-colour", "width:360mm")}</div>'
         f'<div class="abs" style="left:0;right:0;bottom:{B + 50}mm;text-align:center;font-size:44pt;line-height:1.5;color:var(--muted)">Your car is in careful hands<br><span style="font-family:var(--fa)">سيارتك في أيدٍ أمينة</span></div>', "mm", B, dpi=100)

# ------------------------------------------------------------------ merch print files (transparent where it matters)
def merch():
    items = [("tshirt_front-chest", 100, 60, "en", "full-colour"), ("tshirt_front-chest_dark-garment", 100, 60, "en", "reversed"),
             ("tshirt_back", 300, 180, "ar", "full-colour"), ("tshirt_back_dark-garment", 300, 180, "ar", "reversed"),
             ("cap_front", 100, 55, "en", "full-colour"), ("cap_front_dark", 100, 55, "en", "reversed"),
             ("polo_embroidery_1-colour", 90, 50, "en", "mono-white"), ("polo_embroidery_1-colour_navy", 90, 50, "en", "mono-navy"),
             ("coverall_back", 320, 180, "en", "reversed")]
    for name, w, h, lang, way in items:
        page(C_MERCH, f"{name}_{w}x{h}mm", w, h, f'<div class="fill row" style="justify-content:center">{logo(lang, way, f"width:{min(w * .92, h * .92 * 397.75 / 278.5):.2f}mm")}</div>',
             "mm", 0, lang, 300, extra_css="html,body{background:transparent}")
    # mug wrap 200 x 85
    page(C_MERCH, "mug-wrap_200x85mm", 200, 85,
         f'<div class="fill navy"></div>{pattern("navy", "60mm", .7)}<div class="abs row" style="left:{B}mm;top:{B}mm;width:200mm;height:85mm;justify-content:space-around">'
         f'{logo("en", "reversed", "width:58mm")}{logo("ar", "reversed", "width:58mm")}</div>', "mm", B)
    # tote bag 300 x 350 print area
    page(C_MERCH, "tote-bag_300x350mm", 300, 350,
         f'<div class="fill col" style="justify-content:center;align-items:center;gap:14mm">{logo("en", "mono-navy", "width:220mm")}'
         f'<div class="eyebrow" style="font-size:14pt;color:var(--navy)">{CO["tag_en"]}</div></div>', "mm", 0, dpi=300, extra_css="html,body{background:transparent}")
    # lanyard 900 x 20 repeat
    rep = "".join(f'<span style="flex:none;display:flex;align-items:center;gap:8mm">{logo("en", "reversed", "height:14mm;width:auto")}<span style="font-family:var(--fa);color:#fff;font-size:18pt;font-weight:700">سلس اوتو</span></span>' for _ in range(9))
    page(C_MERCH, "lanyard_900x20mm", 900, 20, f'<div class="fill navy"></div><div class="abs row" style="left:0;top:{B}mm;height:20mm;gap:20mm;white-space:nowrap">{rep}</div>', "mm", B)
    # umbrella / wall clock / mouse pad
    page(C_MERCH, "mouse-pad_240x200mm", 240, 200, f'{navy_bg("90mm", .8)}<div class="abs" style="left:{B + 20}mm;bottom:{B + 18}mm">{logo("en", "reversed", "width:90mm")}</div>', "mm", B)
    page(C_MERCH, "wall-clock_300mm", 300, 300, f'<div class="fill" style="background:#fff;border-radius:50%"></div><div class="fill row" style="justify-content:center">{logo("en", "full-colour", "width:150mm")}</div>'
         + "".join(f'<div class="abs" style="left:{150 - .8}mm;top:10mm;width:1.6mm;height:{14 if i % 3 == 0 else 8}mm;background:var(--navy);transform-origin:.8mm 140mm;transform:rotate({i * 30}deg)"></div>' for i in range(12)),
         "mm", 0, dpi=300)

def build():
    posters(); flyers(); trifold(); banners(); signage(); vehicles(); merch()
