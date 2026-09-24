"""Social & digital: profiles, covers, subject post templates, highlights, ads, video, slides."""
from common import page, logo, icon, pattern, CO, LOGO_RATIO

C_PROF, C_COVER, C_POST, C_HL, C_ADS, C_VID, C_DECK = "05_social-profiles", "06_covers", "07_post-templates", "08_story-highlights", "09_display-ads", "10_video", "11_presentation"

def bg(kind, s=1.0):
    if kind == "navy":
        return (f'<div class="fill navy"></div>{pattern("navy", f"{int(620 * s)}px", .45)}'
                '<div class="fill" style="background:radial-gradient(ellipse 80% 70% at 30% 30%,rgba(11,31,59,.2),rgba(11,31,59,.85))"></div>')
    if kind == "grad":
        return f'<div class="fill grad"></div>{pattern("blue", f"{int(620 * s)}px", 1)}'
    if kind == "mist":
        return f'<div class="fill mist"></div>{pattern("white", f"{int(620 * s)}px", .9)}<div class="fill" style="background:linear-gradient(180deg,rgba(243,246,251,.2),rgba(243,246,251,.9))"></div>'
    return '<div class="fill" style="background:#fff"></div>'

def logo_fit(lang, way, box_w, box_h):
    w = min(box_w, box_h * LOGO_RATIO)
    return logo(lang, way, f"width:{w:.1f}px")

# ------------------------------------------------------------------ profiles
PROFILE_SIZES = {"master": 2048, "instagram": 320, "facebook": 720, "x-twitter": 400, "linkedin": 400, "youtube": 800,
                 "tiktok": 200, "snapchat": 320, "whatsapp": 640, "google-business": 720, "telegram": 640, "threads": 320}

def profiles():
    themes = {"navy": ("navy", "reversed"), "white": ("white", "full-colour"), "gradient": ("grad", "mono-white")}
    for th, (b, way) in themes.items():
        for lang in ("en", "ar"):
            for plat, px in PROFILE_SIZES.items():
                body = bg(b, px / 1080) + f'<div class="fill row" style="justify-content:center">{logo_fit(lang, way, px * .76, px * .76)}</div>'
                page(C_PROF, f"profile_{th}_{lang}_{plat}_{px}x{px}", px, px, body, lang=lang, formats=("png",), scale=1)
    # circle-crop preview so the safe area is checkable
    body = bg("navy") + f'<div class="fill row" style="justify-content:center">{logo_fit("en", "reversed", 820, 820)}</div><div class="fill" style="border-radius:50%;box-shadow:0 0 0 600px rgba(255,255,255,.75)"></div>'
    page(C_PROF, "_circle-crop-check_navy_en", 1080, 1080, body, formats=("png",), scale=1)

# ------------------------------------------------------------------ covers
COVERS = [  # name, w, h, safe (x0,y0,x1,y1 as fractions), avoid-corner note
    ("facebook-page-cover", 1640, 624, (.12, .1, .88, .9)), ("facebook-event-cover", 1920, 1005, (.08, .1, .92, .9)),
    ("x-twitter-header", 1500, 500, (.3, .12, .95, .88)), ("linkedin-company-cover", 1128, 191, (.3, .12, .96, .88)),
    ("linkedin-personal-banner", 1584, 396, (.34, .12, .96, .88)), ("linkedin-event-cover", 1776, 444, (.06, .12, .94, .88)),
    ("youtube-channel-banner", 2560, 1440, (.198, .353, .802, .647)), ("google-business-cover", 1080, 608, (.08, .12, .92, .88)),
    ("email-header", 1200, 400, (.06, .12, .94, .88)), ("website-hero", 1920, 1080, (.08, .12, .92, .88)),
    ("open-graph-share", 1200, 630, (.08, .12, .92, .88)), ("whatsapp-channel-cover", 1080, 1080, (.1, .1, .9, .9)),
]

def covers():
    for name, w, h, (x0, y0, x1, y1) in COVERS:
        sw, sh = (x1 - x0) * w, (y1 - y0) * h
        for lang in ("en", "ar"):
            tag = CO["tag_en"] if lang == "en" else CO["tag_ar"]
            wide = sw / sh > 1.8
            if wide:
                lg = logo_fit(lang, "reversed", sw * .34, sh * .96)
                fs = min(sh * .19, sw * .042)
            else:
                lg = logo_fit(lang, "reversed", sw * .62, sh * .52)
                fs = min(sh * .085, sw * .06)
            txt = (f'<div class="disp" style="font-size:{fs:.0f}px;color:#fff">{tag.split(". ")[0]}.<br><span class="gtext">{tag.split(". ")[1]}</span></div>'
                   f'<div class="mono ltr" style="font-size:{fs * .4:.0f}px;color:#9DB4D6;margin-top:{fs * .35:.0f}px">{CO["web"]}</div>')
            flex = "row" if wide else "col"
            body = (bg("navy", h / 700) +
                    f'<div class="abs {flex}" style="left:{x0 * w:.0f}px;top:{y0 * h:.0f}px;width:{sw:.0f}px;height:{sh:.0f}px;justify-content:center;align-items:center;gap:{fs * .9:.0f}px;text-align:{"start" if wide else "center"}">'
                    f'{lg}<div>{txt}</div></div>')
            page(C_COVER, f"{name}_{w}x{h}_{lang}", w, h, body, lang=lang, formats=("png",))
            # safe-area guide overlay for designers
            if lang == "en":
                page(C_COVER, f"_guide_{name}_{w}x{h}", w, h, body + f'<div class="abs" style="left:{x0 * w}px;top:{y0 * h}px;width:{sw}px;height:{sh}px;outline:3px dashed #F97316"></div>',
                     formats=("png",), scale=1)
    # virtual meeting backgrounds + youtube assets
    for lang in ("en", "ar"):
        s = "right" if lang == "en" else "left"
        page(C_VID, f"virtual-background_1920x1080_{lang}", 1920, 1080, bg("navy", 1.4) + f'<div class="abs" style="{s}:70px;top:60px">{logo_fit(lang, "reversed", 300, 210)}</div>', lang=lang, formats=("png",), scale=1)
        page(C_VID, f"virtual-background_light_1920x1080_{lang}", 1920, 1080, bg("mist", 1.4) + f'<div class="abs" style="{s}:70px;top:60px">{logo_fit(lang, "full-colour", 300, 210)}</div>', lang=lang, formats=("png",), scale=1)

# ------------------------------------------------------------------ post templates by subject
SUBJECTS = {
 "announcement": dict(bg="navy", ic="megaphone", eb=("New", "جديد"), h=("Estimates approved from the customer's phone.", "اعتماد التقديرات من هاتف العميل."),
                      b=("SMS-verified signature, saved to the job card.", "توقيع موثّق برسالة نصية، محفوظ في بطاقة العمل.")),
 "feature": dict(bg="mist", ic="receipt-text", eb=("Feature", "ميزة"), h=("ZATCA e-invoicing, straight from the job card.", "فوترة إلكترونية متوافقة مع الهيئة، من بطاقة العمل مباشرة."),
                 b=("Phase 1 and 2. QR and 15% VAT breakdown on every invoice.", "المرحلتان الأولى والثانية. رمز الاستجابة وتفصيل ضريبة ١٥٪ في كل فاتورة.")),
 "tip": dict(bg="white", ic="wrench", eb=("Workshop tip", "نصيحة للورشة"), h=("Photograph the odometer at check-in.", "صوّر عداد المسافة عند الاستقبال."),
             b=("It settles mileage questions before they start.", "يحسم أسئلة المسافة قبل أن تبدأ.")),
 "zatca": dict(bg="navy", ic="shield-check", eb=("Compliance", "الامتثال"), h=("ZATCA-compliant from day one.", "متوافق مع هيئة الزكاة والضريبة والجمارك من اليوم الأول."),
               b=("Tax invoice with QR · VAT 15% · Phase 2 integration", "فاتورة ضريبية برمز استجابة · ضريبة ١٥٪ · ربط المرحلة الثانية"), checks=True),
 "testimonial": dict(bg="mist", ic="message-square-quote", eb=("Customer story", "قصة عميل"), h=("“[Customer quote — one or two sentences]”", "«اقتباس العميل هنا، في جملة أو جملتين»"),
                     b=("[Name] · [Role], [Workshop], [City]", "[الاسم] · [المسمى]، [الورشة]، [المدينة]"), quote=True),
 "stat": dict(bg="grad", ic="gauge", eb=("By the numbers", "بالأرقام"), big=("[48h] → [4h]", "[٤٨] ← [٤]"), h=("Estimate approval, from [baseline] to [result].", "اعتماد التقدير بالساعات، من [قبل] إلى [بعد]."),
              b=("Source: [workshop, period]. Numbers always carry their baseline.", "المصدر: [الورشة، الفترة].")),
 "event": dict(bg="navy", ic="calendar-check", eb=("Webinar", "ندوة إلكترونية"), h=("[Webinar title]", "[عنوان الندوة]"),
               b=("[Day, date] · [Time] Riyadh · Register at salisauto.app", "[اليوم، التاريخ] · [الوقت] بتوقيت الرياض · التسجيل عبر salisauto.app")),
 "hiring": dict(bg="grad", ic="briefcase-business", eb=("We're hiring", "نوظّف الآن"), h=("[Role title]", "[المسمى الوظيفي]"),
                b=("Riyadh · [Full-time] · Apply: info@salisauto.app", "الرياض · [دوام كامل] · للتقديم: info@salisauto.app")),
 "before-after": dict(bg="white", ic="layers", eb=("Before → After", "قبل ← بعد"), h=("Paper job cards → One record.", "بطاقات ورقية ← سجل واحد."),
                      b=("Check-in, estimate, parts, invoice — in one place.", "الاستقبال والتقدير والقطع والفاتورة — في مكان واحد."), split=True),
 "carousel-cover": dict(bg="navy", ic="sparkles", eb=("Swipe", "اسحب"), h=("5 things every Saudi workshop should digitise first.", "٥ أشياء على كل ورشة سعودية رقمنتها أولاً."), b=("→", "←"), counter="1/5"),
 "carousel-slide": dict(bg="white", ic="file-check-2", eb=("02", "٠٢"), h=("Digital estimates the customer can approve.", "تقديرات رقمية يعتمدها العميل."),
                        b=("No calls, no waiting at the counter.", "بلا اتصالات ولا انتظار عند الكاونتر."), counter="2/5"),
 "product-update": dict(bg="mist", ic="sparkles", eb=("What's new · [Month]", "الجديد · [الشهر]"), h=("Release notes", "ملاحظات الإصدار"),
                        b=("[Update one] · [Update two] · [Update three]", "[تحديث ١] · [تحديث ٢] · [تحديث ٣]"), list3=True),
 "faq": dict(bg="white", ic="circle-help", eb=("FAQ", "سؤال شائع"), h=("Can customers approve estimates from their phone?", "هل يعتمد العميل التقدير من هاتفه؟"),
             b=("Yes. They sign with an SMS-verified signature and keep every invoice.", "نعم. يوقّع بتوقيع موثّق برسالة نصية ويحتفظ بكل فاتورة.")),
 "brand-statement": dict(bg="grad", ic="building-2", eb=("SALIS AUTO", "سلس اوتو"), h=("Every bay. Every branch. Every riyal.", "كل مساحة عمل. كل فرع. كل ريال."), b=("salisauto.app", "salisauto.app")),
 "demo-cta": dict(bg="navy", ic="smartphone", eb=("See it running", "شاهده يعمل"), h=("Book a demo.", "احجز عرضاً توضيحياً."), b=("salisauto.app · +966 59 020 6646", "salisauto.app · +966 59 020 6646"), cta=True),
 "ramadan": dict(bg="navy", ic="moon-star", eb=("Ramadan", "رمضان"), h=("Ramadan Kareem", "رمضان كريم"), b=("From the SALIS AUTO team.", "من فريق سلس اوتو."), season=True),
 "eid-al-fitr": dict(bg="grad", ic="sparkles", eb=("Eid al-Fitr", "عيد الفطر"), h=("Eid Mubarak", "عيد فطر مبارك"), b=("Wishing you and your teams a blessed Eid.", "كل عام وأنتم وفرقكم بخير."), season=True),
 "eid-al-adha": dict(bg="navy", ic="sparkles", eb=("Eid al-Adha", "عيد الأضحى"), h=("Eid al-Adha Mubarak", "عيد أضحى مبارك"), b=("Wishing you and your teams a blessed Eid.", "كل عام وأنتم وفرقكم بخير."), season=True),
 "national-day": dict(bg="grad", ic="map-pin", eb=("23 September", "٢٣ سبتمبر"), h=("Happy Saudi National Day", "اليوم الوطني السعودي"), b=("Built in Riyadh, for Saudi workshops.", "صُمّم في الرياض للورش السعودية."), season=True),
 "founding-day": dict(bg="navy", ic="building-2", eb=("22 February", "٢٢ فبراير"), h=("Founding Day", "يوم التأسيس"), b=("Proud to build here.", "فخورون بأن نبني هنا."), season=True),
}
SIZES = {"square": (1080, 1080), "portrait": (1080, 1350), "story": (1080, 1920), "landscape": (1200, 628)}

def post(subj, d, lang, fmt, W, H):
    i = 0 if lang == "en" else 1
    dark = d["bg"] in ("navy", "grad")
    fg = "#fff" if dark else "var(--ink)"; sub = "#C7D6EE" if dark else "var(--muted)"
    way = "reversed" if dark else "full-colour"
    if d["bg"] == "grad": way = "mono-white"
    u = min(W, H) / 1080
    pu = u
    u = u * {"square": 1.08, "portrait": 1.15, "story": 1.32, "landscape": 1.55}[fmt]
    top_pad = 250 * pu if fmt == "story" else 70 * pu
    bot_pad = 280 * pu if fmt == "story" else 70 * pu
    side = 80 * pu if fmt != "landscape" else 64 * pu
    htxt = d["h"][i]
    hs = (92 if len(htxt) < 26 else 76 if len(htxt) < 48 else 62) * u * (1.0 if fmt != "landscape" else .82)
    if d.get("season"): hs *= 1.25
    accent_col = "#0BB3FF" if dark else "var(--blue)"
    if d["bg"] == "grad": accent_col = "#fff"
    eb = f'<div class="row" style="gap:{14 * u}px;font-size:{26 * u}px;color:{accent_col}"><span style="font-size:{40 * u}px;display:flex">{icon(d["ic"] if d["ic"] != "moon-star" else "sparkles")}</span><span class="eyebrow" style="font-size:{25 * u}px">{d["eb"][i]}</span></div>'
    extra = ""
    if d.get("big"):
        extra = f'<div class="disp" style="font-size:{150 * u}px;color:#fff;line-height:1;margin-bottom:{20 * u}px">{d["big"][i]}</div>'
    if d.get("quote"):
        extra = f'<div class="disp" style="font-size:{220 * u}px;line-height:.6;color:var(--blue);height:{110 * u}px">{"“" if lang == "en" else "«"}</div>'
    headline = f'<div class="disp" style="font-size:{hs:.0f}px;color:{fg}">{htxt}</div>'
    body = d["b"][i]
    if d.get("checks") or d.get("list3"):
        items = body.split(" · ")
        bodyh = "".join(f'<div class="row" style="gap:{16 * u}px;padding:{12 * u}px 0;border-bottom:{1.5 * u}px solid {"#1E3A5F" if dark else "var(--line)"}">'
                        f'<span style="color:{"#0BB3FF" if dark else "var(--blue)"};font-size:{34 * u}px;display:flex">{icon("badge-check")}</span><span style="font-size:{30 * u}px;color:{fg};font-weight:600">{t}</span></div>' for t in items)
        bodyh = f'<div style="margin-top:{30 * u}px">{bodyh}</div>'
    elif d.get("cta"):
        bodyh = (f'<div class="row" style="margin-top:{40 * u}px;gap:{20 * u}px"><span class="pill" style="background:var(--orange);color:#fff;font-size:{30 * u}px;padding:{18 * u}px {34 * u}px">'
                 f'{"Book a demo" if lang == "en" else "احجز الآن"} {"→" if lang == "en" else "←"}</span><span class="mono ltr" style="color:#C7D6EE;font-size:{26 * u}px">{CO["web"]}</span></div>')
    elif d.get("split"):
        a, b_ = d["h"][i].split(" → " if lang == "en" else " ← ")
        headline = (f'<div style="display:grid;grid-template-columns:1fr 1fr;gap:{18 * u}px">'
                    f'<div style="background:var(--mist);border-radius:{18 * u}px;padding:{30 * u}px"><div class="eyebrow mu" style="font-size:{20 * u}px">{"Before" if lang == "en" else "قبل"}</div><div class="disp" style="font-size:{hs * .72:.0f}px;margin-top:{10 * u}px">{a}</div></div>'
                    f'<div style="background:var(--navy);color:#fff;border-radius:{18 * u}px;padding:{30 * u}px"><div class="eyebrow" style="font-size:{20 * u}px;color:#0BB3FF">{"After" if lang == "en" else "بعد"}</div><div class="disp" style="font-size:{hs * .72:.0f}px;margin-top:{10 * u}px">{b_}</div></div></div>')
        bodyh = f'<div style="font-size:{30 * u}px;color:{sub};margin-top:{28 * u}px;line-height:1.45">{body}</div>'
    else:
        bodyh = f'<div style="font-size:{(36 if not d.get("season") else 40) * u}px;color:{sub};margin-top:{28 * u}px;line-height:1.45">{body}</div>'
    counter = f'<span class="mono" style="color:{sub};font-size:{24 * u}px">{d["counter"]}</span>' if d.get("counter") else ""
    lw, lh = (230 * u, 160 * u)
    footer = (f'<div class="row" style="justify-content:space-between;align-items:flex-end">{logo_fit(lang, way, lw, lh)}'
              f'<div class="col" style="align-items:flex-end;gap:{8 * u}px">{counter}<span class="mono ltr" style="color:{sub};font-size:{24 * u}px">{CO["web"]}</span></div></div>')
    if fmt == "landscape":
        content = (f'<div class="abs row" style="left:{side}px;right:{side}px;top:{top_pad}px;bottom:{bot_pad}px;gap:{50 * u}px">'
                   f'<div class="col" style="flex:1.35;justify-content:space-between;height:100%"><div>{eb}<div style="margin-top:{26 * u}px">{extra}{headline}{bodyh}</div></div>'
                   f'<span class="mono ltr" style="color:{sub};font-size:{24 * u}px">{CO["web"]}</span></div>'
                   f'<div class="col" style="flex:.65;align-items:center;justify-content:center;height:100%;gap:{30 * u}px">'
                   f'<span style="font-size:{150 * u}px;color:{accent_col};display:flex;opacity:.9">{icon(d["ic"] if d["ic"] != "moon-star" else "sparkles")}</span>{logo_fit(lang, way, 300 * pu, 190 * pu)}</div></div>')
    else:
        season_art = ""
        if d.get("season"):
            season_art = f'<div style="font-size:{240 * u}px;color:{accent_col};display:flex;justify-content:center;margin-bottom:{40 * u}px;opacity:.95">{icon("sparkles" if "eid" in subj or subj == "ramadan" else d["ic"])}</div>'
        align = "center" if d.get("season") else "start"
        content = (f'<div class="abs col" style="left:{side}px;right:{side}px;top:{top_pad}px;bottom:{bot_pad}px;justify-content:space-between">'
                   f'{eb if not d.get("season") else "<div></div>"}<div style="text-align:{align}">{season_art}{extra}{headline}{bodyh}</div>{footer}</div>')
    return bg(d["bg"], u) + content

def posts():
    for subj, d in SUBJECTS.items():
        for fmt, (W, H) in SIZES.items():
            for lang in ("en", "ar"):
                page(C_POST, f"{subj}_{fmt}_{W}x{H}_{lang}", W, H, post(subj, d, lang, fmt, W, H), lang=lang, formats=("png",))

# ------------------------------------------------------------------ highlight covers
HL = [("features", "sparkles", "Features", "المزايا"), ("zatca", "receipt-text", "ZATCA", "الفوترة"), ("tips", "wrench", "Tips", "نصائح"),
      ("customers", "users", "Customers", "العملاء"), ("careers", "briefcase-business", "Careers", "وظائف"), ("events", "calendar-check", "Events", "فعاليات"),
      ("faq", "circle-help", "FAQ", "أسئلة"), ("updates", "megaphone", "Updates", "تحديثات"), ("contact", "phone", "Contact", "تواصل"), ("branches", "map-pin", "Branches", "الفروع")]

def highlights():
    for key, ic, en, ar in HL:
        for th in ("navy", "grad", "white"):
            fg = "#fff" if th != "white" else "var(--blue)"
            body = bg({"navy": "navy", "grad": "grad", "white": "white"}[th]) + (
                f'<div class="fill col" style="justify-content:center;align-items:center;gap:40px">'
                f'<div style="width:560px;height:560px;border-radius:50%;display:grid;place-items:center;border:10px solid {"rgba(255,255,255,.25)" if th != "white" else "var(--ring)"}">'
                f'<span style="font-size:300px;color:{fg};display:flex">{icon(ic)}</span></div></div>')
            page(C_HL, f"highlight_{key}_{th}_1080x1920", 1080, 1920, body, formats=("png",), scale=1)
        # labelled version (for story preview)
        page(C_HL, f"_label-sheet_{key}", 1080, 1080, bg("navy") + f'<div class="fill col" style="justify-content:center;align-items:center;gap:30px;color:#fff"><span style="font-size:300px;display:flex;color:#0BB3FF">{icon(ic)}</span>'
             f'<div class="disp" style="font-size:70px">{en}</div><div style="font-family:var(--fa);font-size:64px;font-weight:700">{ar}</div></div>', formats=("png",), scale=1)

# ------------------------------------------------------------------ display ads (IAB)
ADS = [(300, 250), (336, 280), (728, 90), (970, 250), (160, 600), (300, 600), (320, 50), (320, 100), (250, 250), (468, 60)]
def ads():
    for w, h in ADS:
        for lang in ("en", "ar"):
            wide = w / h >= 3; tall = h / w >= 2
            short = h <= 100
            hl = ("ZATCA-compliant workshop management." if lang == "en" else "إدارة ورش متوافقة مع الهيئة.")
            if short: hl = ("Workshop management. Saudi standard." if lang == "en" else "إدارة الورش بمعيار سعودي.")
            cta = ("Book a demo" if lang == "en" else "احجز عرضاً")
            if wide:
                fs = h * (.2 if h <= 60 else .15 if short else .12)
            elif tall:
                fs = w * .13
            else:
                fs = min(w, h) * .075
            pad_v, pad_h = max(4, h * .08), max(6, min(w * .03, 30))
            lgw = (h * (.72 if w <= 480 else .92) * LOGO_RATIO) if wide else w * .6
            btn = f'<span class="pill" style="background:var(--orange);color:#fff;font-size:{max(10, fs * .8):.0f}px;padding:{fs * .38:.0f}px {fs * .8:.0f}px;white-space:nowrap;flex:none">{cta}</span>'
            flex = "row" if wide else "col"
            body = (bg("navy", .35) + f'<div class="abs {flex}" style="inset:{pad_v:.0f}px {pad_h:.0f}px;justify-content:space-between;align-items:center;gap:{fs * .8:.0f}px;text-align:{"start" if wide else "center"}">'
                    f'{logo_fit(lang, "reversed", lgw, h * (.92 if wide else .4))}'
                    f'<div class="disp" style="font-size:{fs:.0f}px;color:#fff;flex:1;display:flex;align-items:center;{"" if wide else "justify-content:center"}">{hl}</div>{btn}</div>')
            page(C_ADS, f"display-ad_{w}x{h}_{lang}", w, h, body, lang=lang, formats=("png",))

# ------------------------------------------------------------------ video graphics
def video():
    for lang in ("en", "ar"):
        s = "left" if lang == "en" else "right"
        # lower third on transparent
        page(C_VID, f"lower-third_1920x1080_{lang}", 1920, 1080,
             f'<div class="abs row" style="{s}:120px;bottom:120px;gap:0;height:120px;box-shadow:0 10px 40px rgba(0,0,0,.35)">'
             f'<div style="width:14px;height:100%;background:var(--grad)"></div>'
             f'<div class="col" style="background:rgba(11,31,59,.94);height:100%;padding:0 40px;justify-content:center;color:#fff">'
             f'<div class="disp" style="font-size:44px">{"Full Name" if lang == "en" else "الاسم الكامل"}</div><div style="font-size:26px;color:#0BB3FF">{"Job Title · SALIS AUTO" if lang == "en" else "المسمى الوظيفي · سلس اوتو"}</div></div></div>',
             lang=lang, formats=("png",), scale=1, extra_css="html,body{background:transparent}")
        # end screen / intro card / thumbnail
        page(C_VID, f"end-screen_1920x1080_{lang}", 1920, 1080, bg("navy", 1.5) +
             f'<div class="fill col" style="justify-content:center;align-items:center;gap:40px">{logo_fit(lang, "reversed", 700, 490)}'
             f'<div class="mono ltr" style="font-size:44px;color:#9DB4D6">{CO["web"]}</div></div>', lang=lang, formats=("png",), scale=1)
        page(C_VID, f"youtube-thumbnail_1280x720_{lang}", 1280, 720, bg("navy", 1.1) +
             f'<div class="abs col" style="{s}:70px;top:70px;bottom:70px;width:760px;justify-content:space-between">'
             f'<span class="pill" style="background:var(--orange);color:#fff;font-size:30px;align-self:flex-start">{"Tutorial" if lang == "en" else "شرح"}</span>'
             f'<div class="disp" style="font-size:86px;color:#fff">{"[Video title in five words]" if lang == "en" else "[عنوان الفيديو بخمس كلمات]"}</div>'
             f'{logo_fit(lang, "reversed", 230, 160)}</div>', lang=lang, formats=("png",), scale=1)
        page(C_VID, f"watermark-bug_400x280_{lang}", 400, 280, f'<div class="fill row" style="justify-content:center;opacity:.8">{logo_fit(lang, "mono-white", 380, 260)}</div>',
             lang=lang, formats=("png",), scale=1, extra_css="html,body{background:transparent}")

# ------------------------------------------------------------------ presentation template
def deck():
    W, H = 1920, 1080
    for lang in ("en", "ar"):
        s = "left" if lang == "en" else "right"; o = "right" if lang == "en" else "left"
        T = (lambda e, a: e if lang == "en" else a)
        foot = (f'<div class="abs row" style="{s}:100px;{o}:100px;bottom:50px;justify-content:space-between;font-size:20px;color:var(--muted)">'
                f'<span>{T("SALIS AUTO", "سلس اوتو")} · {T("[Presentation title]", "[عنوان العرض]")}</span><span class="mono">[00]</span></div>')
        slides = {
            "01-title": bg("navy", 1.5) + f'<div class="abs col" style="{s}:120px;top:120px;bottom:120px;width:1300px;justify-content:space-between;color:#fff">{logo_fit(lang, "reversed", 330, 230)}'
                        f'<div><div class="eyebrow" style="font-size:26px;color:#0BB3FF">{T("[Event or audience] · [Date]", "[الفعالية أو الجمهور] · [التاريخ]")}</div>'
                        f'<div class="disp" style="font-size:110px;margin-top:24px">{T("[Presentation title]", "[عنوان العرض]")}</div>'
                        f'<div style="font-size:34px;color:#C7D6EE;margin-top:20px">{T("[Presenter name] · [Role]", "[اسم المقدم] · [المسمى]")}</div></div></div>',
            "02-agenda": bg("white") + f'<div class="abs" style="{s}:120px;top:110px"><div class="eyebrow b" style="font-size:24px">{T("Agenda", "المحاور")}</div>'
                         + "".join(f'<div class="row" style="gap:40px;margin-top:40px"><span class="disp gtext" style="font-size:90px;width:150px">0{k}</span><span class="disp" style="font-size:52px">{T(f"[Section {k}]", f"[المحور {k}]")}</span></div>' for k in range(1, 5)) + "</div>" + foot,
            "03-section": bg("grad", 1.5) + f'<div class="abs col" style="{s}:120px;top:0;bottom:0;justify-content:center;color:#fff"><div class="disp" style="font-size:220px;opacity:.35">01</div><div class="disp" style="font-size:110px">{T("[Section title]", "[عنوان المحور]")}</div></div>',
            "04-content": bg("white") + f'<div class="abs" style="{s}:120px;{o}:120px;top:110px"><div class="eyebrow b" style="font-size:24px">{T("[Section]", "[المحور]")}</div>'
                          f'<div class="disp" style="font-size:72px;margin-top:20px;max-width:1400px">{T("[One clear statement per slide]", "[فكرة واحدة واضحة لكل شريحة]")}</div>'
                          + "".join(f'<div class="row" style="gap:24px;margin-top:34px;font-size:38px"><span style="width:14px;height:14px;background:var(--blue);border-radius:3px;flex:none"></span>{T(f"[Point {k}]", f"[نقطة {k}]")}</div>' for k in range(1, 4)) + "</div>" + foot,
            "05-two-column": bg("white") + f'<div class="abs" style="{s}:120px;{o}:120px;top:110px;display:grid;grid-template-columns:1fr 1fr;gap:80px">'
                             + "".join(f'<div><div style="height:420px;border-radius:24px;background:var(--mist);display:grid;place-items:center;color:var(--muted);font-size:28px">{T("[Image / screenshot]", "[صورة / لقطة شاشة]")}</div>'
                                       f'<div class="disp" style="font-size:46px;margin-top:30px">{T(f"[Heading {k}]", f"[عنوان {k}]")}</div><div class="mu" style="font-size:30px;margin-top:12px">{T("[Supporting line]", "[سطر داعم]")}</div></div>' for k in (1, 2)) + "</div>" + foot,
            "06-stat": bg("navy", 1.5) + f'<div class="fill col" style="justify-content:center;align-items:center;color:#fff;text-align:center"><div class="disp gtext" style="font-size:300px">[00%]</div>'
                       f'<div class="disp" style="font-size:56px;margin-top:10px">{T("[What the number measures, with its baseline]", "[ما يقيسه الرقم، مع خط الأساس]")}</div></div>',
            "07-quote": bg("mist", 1.5) + f'<div class="abs" style="{s}:160px;{o}:160px;top:200px"><div class="disp b" style="font-size:260px;line-height:.5">{T("“", "«")}</div>'
                        f'<div class="disp" style="font-size:66px;margin-top:40px">{T("[Customer quote]", "[اقتباس العميل]")}</div><div class="mu" style="font-size:32px;margin-top:30px">{T("[Name, role, workshop]", "[الاسم، المسمى، الورشة]")}</div></div>' + foot,
            "08-closing": bg("navy", 1.5) + f'<div class="fill col" style="justify-content:center;align-items:center;gap:40px;color:#fff">{logo_fit(lang, "reversed", 640, 450)}'
                          f'<div class="disp" style="font-size:64px">{T("Thank you.", "شكراً لكم.")}</div><div class="mono ltr" style="font-size:34px;color:#9DB4D6">{CO["web"]} · {CO["mail"]} · {CO["phone"]}</div></div>',
        }
        for k, body in slides.items():
            page(C_DECK, f"slide_{k}_{lang}", W, H, body, lang=lang, formats=("png", "pdf"), scale=1)

def build():
    profiles(); covers(); posts(); highlights(); ads(); video(); deck()
