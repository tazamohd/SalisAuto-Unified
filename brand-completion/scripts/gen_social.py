"""Social and digital templates (SVG masters, px units, live text, embedded images).

* Posts: testimonial, before/after statistics, service announcement, offer, educational tip,
  product feature — square 1080², portrait 1080×1350, story/reel cover 1080×1920 — EN/AR —
  SAMPLE and blank TEMPLATE.
* App Store / Google Play screenshot frames with editable captions (pre-launch mockups).
* WhatsApp Business catalogue cards.
* LinkedIn carousel (1080×1350 pages → one PDF).
Images are embedded (base64) so each SVG imports into Figma/Canva/Illustrator as one file.
Testimonials and results are FICTIONAL SAMPLES and say so on the artwork.
"""
from __future__ import annotations
import base64, io, json, subprocess
from pathlib import Path
from PIL import Image
from lib.brand import ROOT, Svg, colors, logo_h, esc, measure, wrap, FAMILIES, is_ar

CAT = "social"
SIZES = {"square": (1080, 1080), "portrait": (1080, 1350), "story": (1080, 1920)}

def embed(path: Path, max_side=1100, quality=86) -> str:
    im = Image.open(path).convert("RGB"); im.thumbnail((max_side, max_side))
    buf = io.BytesIO(); im.save(buf, "JPEG", quality=quality, optimize=True)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()

class Post:
    """Reading-direction-aware layout helper for one post."""
    def __init__(self, s: Svg, lang: str, top: float, bottom: float, m=84):
        self.s, self.lang, self.m, self.y, self.bottom = s, lang, m, top, bottom
        self.ar = lang == "ar"
    def x0(self): return self.s.w - self.m if self.ar else self.m
    def txt(self, text, size, role="display", weight=800, fill="#FFFFFF", gap=0.0, max_w=None, leading=1.18, ident="t", min_size=None):
        latin_in_ar = self.ar and not is_ar(text)
        role = "ar" if (self.ar and not latin_in_ar) else ("body" if latin_in_ar and role == "ar" else role)
        h = self.s.text(self.x0(), self.y + size, text, size, role, weight, fill, ident=ident, anchor="end" if latin_in_ar else None,
                        max_w=max_w or (self.s.w - 2 * self.m), leading=leading, min_size=min_size)
        self.y += h + gap
        return h

def frame(name, size, lang, title, dark=True):
    W, H = SIZES[size]
    s = Svg(name, W, H, unit="px", lang=lang, title=title, note="Social template. Text is live; images are embedded.")
    c = colors()
    s.rect(0, 0, W, H, c["navy"] if dark else c["white"], "background", ident="bg")
    if dark:
        s.add("background", f'<circle cx="{W - 60 if lang == "en" else 60}" cy="{H - 80}" r="{W * 0.42:.0f}" fill="{c["blue"]}" opacity="0.18"/>')
    top = 250 if size == "story" else 84
    bottom = H - (250 if size == "story" else 84)
    if size == "story":
        s.add("guides", f'<rect x="0" y="0" width="{W}" height="250" fill="#FF00FF" opacity="0.08"/><rect x="0" y="{H-250}" width="{W}" height="250" fill="#FF00FF" opacity="0.08"/>'
                        f'<text x="20" y="40" font-family="Inter" font-size="22" fill="#FF00FF">Story UI zone — keep clear (assumed 250 px)</text>')
    return s, top, bottom

def brand_header(s, p: Post, dark=True):
    c = colors(); lw = 190
    s.logo(s.w - p.m - lw if p.ar else p.m, p.y, lw, "reversed" if dark else "full-colour")
    p.y += logo_h(lw) + 46

def footer(s, p: Post, web, dark=True):
    c = colors()
    y = p.bottom - 10
    s.line(p.m, y - 52, s.w - p.m, y - 52, c["bright"] if dark else c["border"], 2)
    s.text(p.x0(), y, web, 30, "body", 600, c["bright"] if dark else c["blue"], ident="web", anchor="end" if p.ar else "start", lang="en")

def label(s, p: Post, text, fill=None):
    c = colors(); fill = fill or c["orange"]
    role = "ar" if p.ar else "body"
    w = measure(text, role, 800, 24) + 40
    x = s.w - p.m - w if p.ar else p.m
    s.rect(x, p.y, w, 48, "none", rx=24, stroke=fill, sw=3, ident="label-pill")
    s.text(x + w / 2, p.y + 33, text, 24, role, 800, fill, anchor="middle", ident="label-text")
    p.y += 76

T = {
 "en": {"web": "www.example.com", "sample": "FICTIONAL SAMPLE — REPLACE BEFORE PUBLICATION",
        "t_kicker": "Customer story", "res_kicker": "Illustrative results", "before": "Before", "after": "After",
        "svc_kicker": "New service", "svc_h": "Air-conditioning service", "svc_b": "Pressure test, leak check and refrigerant recharge — with written findings.", "svc_cta": "Book your slot",
        "off_kicker": "SAMPLE OFFER — NOT LIVE", "off_h": "15% off labour on periodic maintenance", "off_terms": "Full terms required before publishing: dates, eligible branches, exclusions.",
        "tip_kicker": "Workshop tip", "tip_h": "Photograph the odometer and existing damage at check-in.", "tip_b": "It settles questions about mileage and scratches before they start.",
        "feat_kicker": "Product feature", "feat_h": "Estimates your customer approves", "feat_b": "Work starts after a yes — on the customer's phone.", "demo": "Real product screen · demo data",
        "cta": "Talk to sales"},
 "ar": {"web": "www.example.com", "sample": "نموذج خيالي — يُستبدل قبل النشر",
        "t_kicker": "قصة عميل", "res_kicker": "نتائج توضيحية", "before": "قبل", "after": "بعد",
        "svc_kicker": "خدمة جديدة", "svc_h": "صيانة المكيّف", "svc_b": "اختبار الضغط وكشف التسريب وتعبئة غاز التبريد — مع تقرير مكتوب.", "svc_cta": "احجز موعدك",
        "off_kicker": "عرض تجريبي — غير مُفعَّل", "off_h": "خصم ١٥٪ على أجرة الصيانة الدورية", "off_terms": "يلزم ذكر الشروط كاملة قبل النشر: المدة، والفروع المشمولة، والاستثناءات.",
        "tip_kicker": "نصيحة للورشة", "tip_h": "صوّر عداد المسافة والأضرار الموجودة عند الاستقبال.", "tip_b": "فذلك يحسم أسئلة المسافة والخدوش قبل أن تبدأ.",
        "feat_kicker": "ميزة في المنتج", "feat_h": "تقديرات يعتمدها عميلك", "feat_b": "لا يبدأ العمل إلا بعد الموافقة — من جوال العميل.", "demo": "شاشة حقيقية من المنتج · بيانات تجريبية",
        "cta": "تحدّث مع المبيعات"},
}
PH = {"en": lambda k: f"[{k}]", "ar": lambda k: f"[{k}]"}

def post(reg, data, kind, size, lang, mode, shots, offset=None):
    c = colors(); t = T[lang]; blank = mode == "template"; ar = lang == "ar"
    name = f"post_{kind}_{size}_{lang}_{mode}"
    s, top, bottom = frame(name, size, lang, f"Post — {kind} — {size} — {lang} — {mode}")
    p = Post(s, lang, top, bottom)
    if offset is None and kind != "feature":
        # dry run: measure the content block, then centre it between header and footer
        probe = post(reg, data, kind, size, lang, mode, shots, offset=-1)
        head_end, content_end = probe
        free = (bottom - 90) - content_end
        return post(reg, data, kind, size, lang, mode, shots, offset=max(0, free * 0.5))
    big = {"square": 64, "portrait": 70, "story": 76}[size]
    web = "[website]" if blank else data["company"]["contact"]["website"]
    brand_header(s, p)
    head_end = p.y
    if offset and offset > 0:
        p.y += offset
    ph = (lambda en, arx: arx if ar else en)
    if kind == "testimonial":
        tq = data["testimonials"]["items"][0]
        label(s, p, t["sample"] if not blank else ph("Publish only with written consent", "يُنشر فقط بموافقة كتابية"))
        p.txt(t["t_kicker"], 30, "body", 700, c["bright"], gap=18)
        s.text(p.x0(), p.y + 120, "”" if ar else "“", 170, "display", 800, c["bright"], ident="quote-mark", anchor="end" if ar else "start", lang="en")
        p.y += 110
        q = ph("[Customer quote — exact words, with consent]", "[نص الشهادة — بنصه وبموافقة]") if blank else (tq["quote_ar"] if ar else tq["quote_en"])
        p.txt(q, big * 0.62, "display", 600, "#FFFFFF", gap=30, leading=1.32)
        who = ph("[Name · role · company]", "[الاسم · الصفة · المنشأة]") if blank else f'{tq["name_ar"] if ar else tq["name_en"]} · {tq["role_ar"] if ar else tq["role_en"]}'
        p.txt(who, 28, "body", 700, c["bright"])
    elif kind == "results":
        label(s, p, t["sample"])
        p.txt(t["res_kicker"], 30, "body", 700, c["bright"], gap=26)
        rows = data["results"]
        rh = {"square": 158, "portrait": 230, "story": 300}[size]
        for r in rows:
            y0 = p.y
            m = r["metric_ar"] if ar else r["metric_en"]
            s.text(p.x0(), y0 + 34, ph("[Metric]", "[المؤشر]") if blank else m, 32, "ar" if ar else "body", 700, "#FFFFFF", ident="metric", max_w=s.w - 2 * p.m)
            u = r["unit_ar"] if ar else r["unit_en"]
            bv = "[0]" if blank else f'{r["before"]} {u}'; av = "[0]" if blank else f'{r["after"]} {u}'
            cols = [(t["before"], bv, c["n300"]), (t["after"], av, c["bright"])]
            if ar: cols = cols
            for k, (lab, val, col) in enumerate(cols):
                x = (s.w - p.m - k * 420) if ar else (p.m + k * 420)
                s.text(x, y0 + 80, lab, 24, "ar" if ar else "body", 600, c["faint"], ident="col-label")
                s.text(x, y0 + 80 + big * 0.9, val, big * 0.85, "display", 800, col, ident="value", lang="ar" if ar else "en")
            arrow_x = (s.w - p.m - 330) if ar else (p.m + 330)
            s.text(arrow_x, y0 + 80 + big * 0.8, "←" if ar else "→", big * 0.7, "body", 700, c["orange"], ident="arrow", lang="en")
            p.y += rh
        p.txt(rows[0]["period_ar"] if ar else rows[0]["period_en"], 24, "body", 500, c["n300"])
    elif kind == "service":
        if not blank: label(s, p, ph("SAMPLE — replace with a real service", "عيّنة — تُستبدل بخدمة فعلية"))
        p.txt(t["svc_kicker"], 30, "body", 700, c["bright"], gap=20)
        p.txt(ph("[Service name]", "[اسم الخدمة]") if blank else t["svc_h"], big * 1.1, gap=26)
        p.txt(ph("[One-line description]", "[وصف في سطر]") if blank else t["svc_b"], 34, "body", 400, c["n300"], gap=46, leading=1.4)
        btn = ph("[Call to action]", "[دعوة للإجراء]") if blank else t["svc_cta"]
        bw = measure(btn, "ar" if ar else "body", 700, 32) + 90
        bx = s.w - p.m - bw if ar else p.m
        s.rect(bx, p.y, bw, 86, c["orange"], rx=43, ident="cta-button")
        s.text(bx + bw / 2, p.y + 56, btn, 32, "ar" if ar else "body", 700, "#FFFFFF", anchor="middle", ident="cta")
        p.y += 120
    elif kind == "offer":
        label(s, p, t["off_kicker"])
        p.txt(ph("[Offer headline]", "[عنوان العرض]") if blank else t["off_h"], big * 1.05, gap=30)
        s.rect(p.m, p.y, s.w - 2 * p.m, 150, c["navy_dark"], rx=18, ident="terms-box")
        s.text(p.x0() + (-30 if ar else 30), p.y + 58, ph("Terms", "الشروط"), 26, "ar" if ar else "body", 700, c["orange"], ident="terms-label")
        s.text(p.x0() + (-30 if ar else 30), p.y + 100, ph("[Full terms: dates, branches, exclusions]", "[الشروط كاملة: المدة والفروع والاستثناءات]") if blank else t["off_terms"],
               24, "ar" if ar else "body", 400, c["n300"], ident="terms", max_w=s.w - 2 * p.m - 60)
        p.y += 180
    elif kind == "tip":
        p.txt(t["tip_kicker"], 30, "body", 700, c["orange"], gap=24)
        p.txt(ph("[Tip — one action, one sentence]", "[النصيحة — إجراء واحد في جملة]") if blank else t["tip_h"], big, gap=30, leading=1.22)
        p.txt(ph("[Why it helps]", "[لماذا يفيد]") if blank else t["tip_b"], 34, "body", 400, c["n300"], leading=1.4)
    elif kind == "feature":
        p.txt(t["feat_kicker"], 30, "body", 700, c["bright"], gap=18)
        p.txt(ph("[Feature name]", "[اسم الميزة]") if blank else t["feat_h"], big * 0.92, gap=18)
        p.txt(ph("[Benefit in one line]", "[الفائدة في سطر]") if blank else t["feat_b"], 30, "body", 400, c["n300"], gap=30)
        avail = bottom - 100 - p.y
        ph_h = max(240, avail); ph_w = ph_h * 390 / 844
        px = (p.m) if ar else (s.w - p.m - ph_w)
        if size == "square":
            ph_h = max(260, min(avail, 520)); ph_w = ph_h * 390 / 844
            px = (s.w - ph_w) / 2
        s.rect(px - 10, p.y - 10, ph_w + 20, ph_h + 20, "#FFFFFF", rx=36, ident="phone-frame")
        s.defs.append(f'<clipPath id="clip-{name}"><rect x="{px:.1f}" y="{p.y:.1f}" width="{ph_w:.1f}" height="{ph_h:.1f}" rx="28"/></clipPath>')
        s.add("artwork", f'<image id="product-screen" href="{shots["approval_" + lang]}" x="{px:.1f}" y="{p.y:.1f}" width="{ph_w:.1f}" height="{ph_h:.1f}" preserveAspectRatio="xMidYMin slice" clip-path="url(#clip-{name})"/>')
        s.text(s.w / 2 if size == "square" else p.x0(), p.y + ph_h + 46, t["demo"], 22, "ar" if ar else "body", 500, c["n300"], anchor="middle" if size == "square" else "start", ident="demo-note")
    if offset == -1:
        return head_end, p.y
    footer(s, p, web)
    if p.y > bottom - 70:
        print(f"  ! overflow risk: {name} content ends at {p.y:.0f} (limit {bottom - 70})")
    path = reg.p("editable", "social", "posts", size, f"{name}.svg"); s.save(path)
    reg.vector(path, name, category=CAT, lang=lang.upper(), dims=f"{s.w}×{s.h} px", print_item=False, pdf=False, previewPx=540,
               status=("Complete — sample" if not blank else "Complete — blank template"),
               notes="Testimonial/results content is FICTIONAL SAMPLE." if kind in ("testimonial", "results") else ("Offer is a non-live sample; full terms required." if kind == "offer" else ""))

# ----------------------------------------------------------------------------- store frames
STORE = {
 "en": [("Every vehicle on one job card", "job-cards"), ("Your workshop at a glance", "dashboard"), ("Estimates your customer approves", "customer-approval"),
        ("Appointments at a glance", "appointments"), ("Your car's status, on your phone", "customer-app-home")],
 "ar": [("كل مركبة على بطاقة عمل واحدة", "job-cards"), ("ورشتك في لمحة", "dashboard"), ("تقديرات يعتمدها عميلك", "customer-approval"),
        ("المواعيد في لمحة", "appointments"), ("حالة سيارتك على جوالك", "customer-app-home")],
}
def store_frame(reg, data, target, lang, i, mode, shots_dir):
    c = colors(); ar = lang == "ar"
    W, H, kind = {"ios69": (1320, 2868, "iPhone 6.9\""), "ios65": (1284, 2778, "iPhone 6.5\""), "play": (1080, 1920, "Google Play phone"), "ipad13": (2064, 2752, "iPad 13\"")}[target]
    cap, shot = STORE[lang][i]
    blank = mode == "template"
    name = f"store_{target}_{i+1:02d}_{lang}_{mode}"
    s = Svg(name, W, H, unit="px", lang=lang, title=f"Store screenshot frame — {kind} — {lang}", note="PRE-LAUNCH MOCKUP: the app is not published. Real product screen on demo data.")
    s.rect(0, 0, W, H, c["navy"], "background", ident="bg")
    s.add("background", f'<circle cx="{W*0.85:.0f}" cy="{H*0.92:.0f}" r="{W*0.7:.0f}" fill="{c["blue"]}" opacity="0.25"/>')
    k = W / 1320
    m = 90 * k
    cap_txt = ("[شرح الشاشة]" if ar else "[Caption — one benefit]") if blank else cap
    x = W - m if ar else m
    s.text(W / 2, 250 * k, cap_txt, 96 * k, "ar" if ar else "display", 800, "#FFFFFF", anchor="middle", ident="caption", max_w=W - 2 * m, leading=1.15)
    # device: neutral rounded frame (not a trademarked device rendering)
    dev = "desktop" if target == "ipad13" else "mobile"
    src = shots_dir / f"{shot if target != 'ipad13' else {'customer-approval': 'dashboard', 'customer-app-home': 'invoices'}.get(shot, shot)}_{lang}_{dev}.png"
    if not src.exists():
        src = shots_dir / f"dashboard_{lang}_desktop.png"; dev = "desktop"
    im = Image.open(src); ratio = im.height / im.width
    fw = W * (0.78 if dev == "mobile" else 0.9); fh = fw * ratio
    maxh = H - 560 * k
    if fh > maxh: fh = maxh; fw = fh / ratio
    fx, fy = (W - fw) / 2, 520 * k
    r = 70 * k if dev == "mobile" else 40 * k
    s.rect(fx - 22 * k, fy - 22 * k, fw + 44 * k, fh + 44 * k, "#0E1117", rx=r + 18 * k, ident="device")
    s.defs.append(f'<clipPath id="clip-{name}"><rect x="{fx:.1f}" y="{fy:.1f}" width="{fw:.1f}" height="{fh:.1f}" rx="{r:.1f}"/></clipPath>')
    s.add("artwork", f'<image id="screen" href="{embed(src, 1600 if dev == "desktop" else 1400)}" x="{fx:.1f}" y="{fy:.1f}" width="{fw:.1f}" height="{fh:.1f}" preserveAspectRatio="xMidYMid slice" clip-path="url(#clip-{name})"/>')
    s.add("guides", f'<text x="{W/2}" y="{H-30}" font-family="Inter" font-size="{30*k:.0f}" fill="#FF00FF" text-anchor="middle">PRE-LAUNCH MOCKUP — app not published · real screen, demo data</text>')
    path = reg.p("editable", "social", "store", target, f"{name}.svg"); s.save(path)
    reg.vector(path, name, category="store", lang=lang.upper(), dims=f"{W}×{H} px ({kind})", print_item=False, pdf=False, previewPx=500,
               status="Complete — pre-launch mockup" + (" template" if blank else ""), notes="Exports are flattened to RGB (no alpha) as Apple/Google require.")

def feature_graphic(reg, data, lang):
    c = colors(); ar = lang == "ar"
    s = Svg(f"store_play-feature-graphic_{lang}", 1024, 500, unit="px", lang=lang, title="Google Play feature graphic")
    s.rect(0, 0, 1024, 500, c["navy"], "background", ident="bg")
    s.add("background", f'<circle cx="{120 if ar else 900}" cy="440" r="330" fill="{c["blue"]}" opacity="0.3"/>')
    s.logo(1024 - 64 - 300 if ar else 64, 70, 300, "reversed")
    # explicit, readable placement: text block on the opposite side of the logo
    if ar:
        s.text(400, 220, "إدارة ورش السيارات،", 46, "ar", 800, "#FFFFFF", ident="h1", anchor="middle")
        s.text(400, 290, "مصمَّمة للورش السعودية.", 40, "ar", 700, c["bright"], ident="h2", anchor="middle")
    else:
        s.text(660, 220, "Workshop management,", 44, "display", 800, "#FFFFFF", ident="h1", anchor="middle")
        s.text(660, 280, "built for Saudi workshops.", 38, "display", 700, c["bright"], ident="h2", anchor="middle")
    path = reg.p("editable", "social", "store", "play", f"{s.name}.svg"); s.save(path)
    reg.vector(path, s.name, category="store", lang=lang.upper(), dims="1024×500 px", print_item=False, pdf=False, previewPx=600,
               status="Complete — pre-launch mockup", notes="Flattened to RGB.")

# ----------------------------------------------------------------------------- WhatsApp catalogue
def whatsapp(reg, data, svc_i, lang, mode):
    c = colors(); ar = lang == "ar"; blank = mode == "template"
    sv = data["company"]["services"][svc_i]
    name = f"whatsapp-catalogue_{sv['code'].lower()}_{lang}_{mode}" if not blank else f"whatsapp-catalogue_item_{lang}_template"
    s = Svg(name, 1080, 1080, unit="px", lang=lang, title="WhatsApp Business catalogue image")
    s.rect(0, 0, 1080, 1080, c["white"], "background", ident="bg")
    s.rect(0, 0, 1080, 360, c["navy"], ident="top")
    s.add("artwork", f'<circle cx="{120 if ar else 960}" cy="90" r="230" fill="{c["blue"]}" opacity="0.5"/>')
    p = Post(s, lang, 80, 1000)
    s.logo(1080 - 84 - 170 if ar else 84, 80, 170, "reversed")
    p.y = 420
    p.txt("[اسم الخدمة]" if (blank and ar) else "[Service name]" if blank else (sv["name_ar"] if ar else sv["name_en"]), 74, "display", 800, c["navy"], gap=26)
    p.txt("[وصف مختصر]" if (blank and ar) else "[Short description]" if blank else (sv["desc_ar"] if ar else sv["desc_en"]), 36, "body", 400, c["body"], gap=50, leading=1.4)
    price = ("السعر: [عند الطلب]" if ar else "Price: [on request]") if blank else ("السعر عند الطلب — عيّنة" if ar else "Price on request — SAMPLE")
    p.txt(price, 34, "body", 700, c["blue"], gap=0)
    s.rect(0, 960, 1080, 120, c["page"], ident="footer")
    s.text(p.x0(), 1030, "[website]" if blank else data["company"]["contact"]["website"], 30, "body", 600, c["muted"], ident="web", anchor="end" if ar else "start", lang="en")
    if not blank:
        s.text(1080 - p.x0(), 1030, "SAMPLE", 26, "body", 800, c["orange"], anchor="end" if not ar else "start", ident="sample", lang="en")
    path = reg.p("editable", "social", "whatsapp", f"{name}.svg"); s.save(path)
    reg.vector(path, name, category="whatsapp", lang=lang.upper(), dims="1080×1080 px", print_item=False, pdf=False, previewPx=500,
               status="Complete — sample" if not blank else "Complete — blank template", notes="Sample service; no prices published.")

# ----------------------------------------------------------------------------- LinkedIn carousel
CAR = {
 "en": [("cover", "From paper job cards to one shared status", "A short tour of SALIS AUTO — pre-launch."),
        ("pain", "Where workshop time goes", "Status lives on clipboards. Customers call to ask. Estimates wait for a yes. Invoices are retyped."),
        ("flow", "One job card, seven stages", "Check-in → inspection → estimate → repair → quality check → delivery → invoice. The system enforces the order."),
        ("shot", "Estimates your customer approves", "The customer sees the work and the price on their phone before anything starts."),
        ("point", "VAT invoices in halalas", "Amounts are stored as whole halalas, and invoices post to a double-entry ledger."),
        ("point", "Arabic first", "Right to left by default. Plates, VINs and invoice numbers keep their order inside Arabic text."),
        ("status", "Where we are", "Built and tested. Not yet in production. We are planning pilot branches now."),
        ("cta", "Talk to sales", "See it on your own workflow.")],
 "ar": [("cover", "من بطاقات العمل الورقية إلى حالة واحدة يراها الجميع", "جولة قصيرة في سلس أوتو — قبل الإطلاق."),
        ("pain", "أين يذهب وقت الورشة", "الحالة على ألواح ورقية. العملاء يتصلون للسؤال. التقديرات تنتظر الموافقة. الفواتير تُعاد كتابتها."),
        ("flow", "بطاقة عمل واحدة، سبع مراحل", "الاستقبال ثم الفحص ثم التقدير ثم الإصلاح ثم فحص الجودة ثم التسليم ثم الفاتورة. والنظام يفرض الترتيب."),
        ("shot", "تقديرات يعتمدها عميلك", "يرى العميل العمل والسعر على جواله قبل أن يبدأ أي شيء."),
        ("point", "فواتير ضريبية بالهللة", "تُخزَّن المبالغ بالهللة كاملة، وتُرحَّل الفواتير إلى قيود محاسبية مزدوجة."),
        ("point", "العربية أولًا", "من اليمين إلى اليسار افتراضيًا، مع الحفاظ على ترتيب اللوحات وأرقام الهيكل والفواتير داخل النص العربي."),
        ("status", "أين نحن الآن", "مبني ومُختبَر، ولم يُشغَّل إنتاجيًا بعد. نخطط الآن لتجارب في فروع مختارة."),
        ("cta", "تحدّث مع المبيعات", "شاهده على سير عملك.")],
}
def carousel(reg, data, lang, shots):
    c = colors(); ar = lang == "ar"; pages = []
    for i, (kind, h, b) in enumerate(CAR[lang]):
        name = f"linkedin-carousel_{lang}_p{i+1:02d}"
        dark = kind in ("cover", "cta", "status")
        s = Svg(name, 1080, 1350, unit="px", lang=lang, title=f"LinkedIn carousel page {i+1}")
        s.rect(0, 0, 1080, 1350, c["navy"] if dark else c["white"], "background", ident="bg")
        p = Post(s, lang, 90, 1260)
        brand_header(s, p, dark)
        s.text(1080 - p.x0(), 120, f"{i+1}/{len(CAR[lang])}", 26, "mono", 500, c["n300"] if dark else c["faint"], anchor="start" if ar else "end", ident="page-no", lang="en")
        fg = "#FFFFFF" if dark else c["navy"]
        hs, bs = (96 if kind == "cover" else 84), 46
        if kind not in ("shot",):
            # centre the text block in the space between header and footer
            hh = len(wrap(h, 1080 - 2 * p.m, "ar" if ar else "display", 800, hs)) * hs * 1.18 + 40
            bh = len(wrap(b, 1080 - 2 * p.m, "ar" if ar else "body", 400, bs)) * bs * 1.45
            extra = 110 if kind == "cta" else 0
            p.y += max(0, ((1230 - p.y) - (hh + bh + extra)) / 2 - 40)
        p.txt(h, hs, "display", 800, fg, gap=40, leading=1.18)
        p.txt(b, bs if kind != "shot" else 38, "body", 400, c["n300"] if dark else c["body"], gap=44, leading=1.45)
        if kind == "shot":
            phh = 1260 - 80 - p.y; phw = phh * 390 / 844; px = (1080 - phw) / 2
            s.rect(px - 10, p.y - 10, phw + 20, phh + 20, c["navy"], rx=36, ident="phone")
            s.defs.append(f'<clipPath id="clip-{name}"><rect x="{px:.1f}" y="{p.y:.1f}" width="{phw:.1f}" height="{phh:.1f}" rx="28"/></clipPath>')
            s.add("artwork", f'<image href="{shots["approval_" + lang]}" x="{px:.1f}" y="{p.y:.1f}" width="{phw:.1f}" height="{phh:.1f}" preserveAspectRatio="xMidYMin slice" clip-path="url(#clip-{name})"/>')
            s.text(540, 1288, "شاشة حقيقية · بيانات تجريبية" if ar else "Real product screen · demo data", 22, "ar" if ar else "body", 500, c["muted"], anchor="middle", ident="demo")
        if kind == "cta":
            p.txt(data["company"]["contact"]["sales_email"], 38, "body", 600, c["bright"], gap=12)
            p.txt(data["company"]["contact"]["website"], 38, "body", 600, c["bright"], gap=24)
            p.txt("بيانات التواصل تجريبية" if ar else "Contact details are SAMPLE data", 28, "body", 600, c["orange"])
        if kind == "status":
            s.rect(0, 1250, 1080, 100, c["orange"], ident="bar")
        else:
            s.rect(0, 1338, 1080, 12, c["blue"], ident="bar")
        path = reg.p("editable", "social", "linkedin-carousel", lang, f"{name}.svg"); s.save(path)
        reg.vector(path, name, category="linkedin", lang=lang.upper(), dims="1080×1350 px", print_item=False, pdf=True, previewPx=480,
                   status="Complete", notes="Pages are merged into one PDF document post.")
        pages.append(reg.p("exports", "pdf", "linkedin", f"{name}.pdf"))
    return pages

def build(reg, data):
    sh = ROOT / "brand" / "screenshots"
    shots = {f"approval_{l}": embed(sh / f"customer-approval_{l}_mobile.png", 1300) for l in ("en", "ar")}
    for kind in ("testimonial", "results", "service", "offer", "tip", "feature"):
        for size in SIZES:
            for lang in ("en", "ar"):
                for mode in ("sample", "template"):
                    post(reg, data, kind, size, lang, mode, shots)
    for target in ("ios69", "ios65", "play"):
        for lang in ("en", "ar"):
            for i in range(5):
                store_frame(reg, data, target, lang, i, "sample", sh)
    for lang in ("en", "ar"):
        for i in (0, 2, 4):
            store_frame(reg, data, "ipad13", lang, i, "sample", sh)
        store_frame(reg, data, "ios69", lang, 0, "template", sh)
        feature_graphic(reg, data, lang)
        for k in range(len(data["company"]["services"])):
            whatsapp(reg, data, k, lang, "sample")
        whatsapp(reg, data, 0, lang, "template")
    reg._carousel = {l: carousel(reg, data, l, shots) for l in ("en", "ar")}
    social_pptx(reg, data)

def social_pptx(reg, data):
    import subprocess as sp
    from lib.brand import colors as _c
    import gen_office_assets
    a = reg.out / "editable" / "office" / "assets"
    for v, fn in (("full-colour", "logo_full-colour.png"), ("reversed", "logo_reversed-white.png")):
        if not (a / fn).exists():
            a.mkdir(parents=True, exist_ok=True); gen_office_assets.logo_png(v, a / fn)
    posts = []
    for lang in ("en", "ar"):
        t = T[lang]; tq = data["testimonials"]["items"][0]; r = data["results"]
        posts += [
            {"lang": lang, "label": t["sample"], "kicker": t["t_kicker"], "head": tq[f"quote_{lang}"], "headSize": 26, "body": f'{tq[f"name_{lang}"]} · {tq[f"role_{lang}"]}', "notes": "FICTIONAL SAMPLE testimonial. Publish only real quotes with written consent."},
            {"lang": lang, "label": t["sample"], "kicker": t["res_kicker"], "head": "\n".join(f'{x[f"metric_{lang}"]}: {x["before"]} → {x["after"]} {x[f"unit_{lang}"]}' for x in r), "headSize": 22, "body": r[0][f"period_{lang}"], "notes": "FICTIONAL SAMPLE figures. Replace with measured results and state the baseline."},
            {"lang": lang, "kicker": t["svc_kicker"], "head": t["svc_h"], "body": t["svc_b"]},
            {"lang": lang, "label": t["off_kicker"], "head": t["off_h"], "body": t["off_terms"], "notes": "Non-live sample offer. Full terms are required before publishing."},
            {"lang": lang, "kicker": t["tip_kicker"], "kickerColor": _c()["orange"].lstrip("#"), "head": t["tip_h"], "body": t["tip_b"]},
            {"lang": lang, "kicker": t["feat_kicker"], "head": t["feat_h"], "body": t["feat_b"] + "\n" + t["demo"]},
        ]
    for p in posts: p["web"] = data["company"]["contact"]["website"]
    car = []
    for lang in ("en", "ar"):
        for i, (kind, h, b) in enumerate(CAR[lang]):
            car.append({"lang": lang, "kicker": f"{i+1}/{len(CAR[lang])}", "head": h, "body": b, "headSize": 36, "dark": kind in ("cover", "cta", "status"), "web": data["company"]["contact"]["website"]})
    out = reg.p("editable", "social", "x").parent
    pay = {"out": str(out), "tokens": {k: v.lstrip("#") for k, v in _c().items()}, "logo": str(a / "logo_full-colour.png"), "logo_rev": str(a / "logo_reversed-white.png"), "posts": posts, "carousel": car}
    pj = reg.p("qa", "social-pptx-payload.json"); pj.write_text(json.dumps(pay, ensure_ascii=False), encoding="utf-8")
    sp.run(["node", str(Path(__file__).parent / "office" / "social_build.mjs"), str(pj)], check=True, cwd=Path(__file__).parent)
    from gen_deck import fix_fonts
    for f in out.glob("social-layouts_*.pptx"):
        fix_fonts(f)
        reg.row(asset=f"Social layouts (PowerPoint) — {f.stem.split('_')[1]}", category="social", language="AR+EN", dimensions="1 post per slide",
                editable_source=reg.rel(f), exports=[], status="Complete — editable alternative to SVG",
                notes="Native text/shapes. Imports into Canva/Keynote/Google Slides; see EDITING_GUIDE.md for limitations.")

def post_render(reg):
    """Merge carousel pages into one PDF per language; flatten store PNGs to RGB (no alpha)."""
    from pypdf import PdfWriter
    for lang, pages in getattr(reg, "_carousel", {}).items():
        w = PdfWriter()
        for pg in pages: w.append(str(pg))
        out = reg.p("exports", "pdf", "linkedin", f"linkedin-carousel_{lang}.pdf")
        w.write(str(out))
        for pg in pages: Path(pg).unlink(missing_ok=True)
        reg.row(asset=f"LinkedIn carousel — {lang.upper()} (8 pages)", category="linkedin", language=lang.upper(), dimensions="1080×1350 px ×8",
                editable_source=f"editable/social/linkedin-carousel/{lang}/*.svg; editable/social/social-layouts_carousel.pptx",
                exports=[out], status="Complete", notes="Upload the PDF as a LinkedIn document post.")
    reg.rows = [r for r in reg.rows if not (r["category"] == "linkedin" and "_p" in r["asset"])]
    for f in (reg.out / "exports" / "png" / "store").glob("*.png"):
        im = Image.open(f)
        if im.mode != "RGB":
            im.convert("RGB").save(f, optimize=True)
