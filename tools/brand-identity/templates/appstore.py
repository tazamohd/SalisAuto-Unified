"""App-store screenshot frames, Play feature graphic, email newsletter, photography/motion guide pages."""
import os
from common import page, logo, icon, pattern, CO, ROOT

C_STORE, C_MAIL, C_GUIDE = "17_app-store", "18_email-newsletter", "19_guides"

SHOTS = [("receipt-text", ("ZATCA invoices from the job card", "فواتير متوافقة مع الهيئة من بطاقة العمل")),
         ("smartphone", ("Customers approve from their phone", "العميل يعتمد من هاتفه")),
         ("wrench", ("Every bay, every technician", "كل مساحة عمل وكل فني")),
         ("layers", ("Parts that move with the job", "قطع تتحرك مع العمل")),
         ("building-2", ("Every branch in one view", "كل الفروع في رؤية واحدة"))]
DEVICES = {"iphone-6.9": (1320, 2868), "iphone-6.7": (1290, 2796), "iphone-6.5": (1242, 2688), "ipad-13": (2064, 2752), "android-phone": (1080, 1920)}

def store_frames():
    for dev, (W, H) in DEVICES.items():
        u = W / 1290
        tablet = dev.startswith("ipad")
        sw = W * (.74 if tablet else .80); top = (560 if not tablet else 520) * u; sh = H * .95
        for i, (ic, cap) in enumerate(SHOTS, 1):
            for lang in ("en", "ar"):
                k = 0 if lang == "en" else 1
                bg = "navy" if i % 2 else "grad"
                body = (f'<div class="fill {bg}"></div>{pattern("navy" if bg == "navy" else "blue", f"{int(700 * u)}px", .45 if bg == "navy" else 1)}'
                        f'<div class="abs col" style="left:{90 * u}px;right:{90 * u}px;top:{150 * u}px;align-items:center;text-align:center;gap:{26 * u}px;color:#fff">'
                        f'<span style="font-size:{70 * u}px;display:flex;color:{"#0BB3FF" if bg == "navy" else "#fff"}">{icon(ic)}</span>'
                        f'<div class="disp" style="font-size:{(96 if not tablet else 84) * u}px">{cap[k]}</div></div>'
                        f'<div class="abs" style="left:{(W - sw) / 2:.0f}px;top:{top:.0f}px;width:{sw:.0f}px;height:{sh:.0f}px;border-radius:{110 * u if not tablet else 60 * u:.0f}px;'
                        f'background:#0E1117;padding:{26 * u:.0f}px;box-shadow:0 {40 * u:.0f}px {90 * u:.0f}px rgba(0,0,0,.45)">'
                        f'<div style="width:100%;height:100%;border-radius:{86 * u if not tablet else 40 * u:.0f}px;background:repeating-linear-gradient(135deg,#12294A 0 {30 * u:.0f}px,#0F2342 {30 * u:.0f}px {60 * u:.0f}px);'
                        f'display:grid;place-items:center;text-align:center;color:#9DB4D6;font-size:{34 * u:.0f}px;font-family:var(--fm);line-height:1.5">'
                        f'PLACE APP SCREENSHOT<br><span dir="ltr">{int(sw - 52 * u)} × {int(sh - 52 * u)} px</span><br><span style="font-family:var(--fa)">ضع لقطة شاشة التطبيق هنا</span></div></div>')
                page(C_STORE, f"{dev}_{W}x{H}_{i:02d}_{lang}", W, H, body, lang=lang, formats=("png",), scale=1)
    # Google Play feature graphic 1024x500 (required)
    for lang in ("en", "ar"):
        k = 0 if lang == "en" else 1
        s = "left" if lang == "en" else "right"
        body = (f'<div class="fill navy"></div>{pattern("navy", "380px", .45)}'
                f'<div class="abs row" style="inset:0 70px;gap:50px;justify-content:space-between">{logo(lang, "reversed", "width:300px")}'
                f'<div class="disp" style="font-size:44px;color:#fff;text-align:{"end" if lang == "en" else "start"}">{("Workshop Management.", "إدارة ورش السيارات.")[k]}<br><span class="gtext">{("Saudi Standard.", "معيار سعودي.")[k]}</span></div></div>')
        page(C_STORE, f"google-play-feature-graphic_1024x500_{lang}", 1024, 500, body, lang=lang, formats=("png",), scale=1)

# ------------------------------------------------------------------ email newsletter (table layout, inline CSS)
def newsletter():
    os.makedirs(f"{ROOT}/extras/email-newsletter", exist_ok=True)
    for lang in ("en", "ar"):
        ar = lang == "ar"; d = "rtl" if ar else "ltr"; al = "right" if ar else "left"
        F = "'Noto Sans Arabic',Tahoma,Arial,sans-serif" if ar else "Inter,Arial,Helvetica,sans-serif"
        HF = "'Noto Sans Arabic',Tahoma,Arial,sans-serif" if ar else "Montserrat,Arial,Helvetica,sans-serif"
        T = (lambda e, a: a if ar else e)
        feat = lambda t, b: (f'<td width="50%" valign="top" style="padding:0 8px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F3F6FB;border-radius:8px">'
                             f'<tr><td style="padding:20px;text-align:{al}"><div style="font:700 16px/1.3 {HF};color:#0B1F3B">{t}</div><div style="font:400 14px/1.55 {F};color:#516079;padding-top:6px">{b}</div></td></tr></table></td>')
        html = f'''<!doctype html><html lang="{lang}" dir="{d}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting"><title>{T("SALIS AUTO — [Month] update", "سلس اوتو — تحديث [الشهر]")}</title></head>
<body style="margin:0;padding:0;background:#E9EEF4" dir="{d}">
<div style="display:none;max-height:0;overflow:hidden">{T("[Preheader: one line that makes the reader open the email]", "[سطر تمهيدي يشجع على فتح الرسالة]")}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#E9EEF4"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;background:#FFFFFF;border-radius:10px;overflow:hidden">
<tr><td style="background:#0B1F3B;padding:22px 32px;text-align:{al}"><img src="https://{CO["web"]}/email/logo-{lang}-reversed.png" width="140" alt="SALIS AUTO" style="display:inline-block;border:0;width:140px;height:auto"></td></tr>
<tr><td style="height:4px;background:#0A5ED7;background-image:linear-gradient(90deg,#0A5ED7,#0BB3FF);font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="padding:36px 32px 8px;text-align:{al}">
 <div style="font:600 12px/1 {F};letter-spacing:{0 if ar else 2}px;text-transform:uppercase;color:#0A5ED7">{T("What's new · [Month]", "الجديد · [الشهر]")}</div>
 <h1 style="margin:12px 0 0;font:800 28px/1.25 {HF};color:#0B1F3B">{T("[Headline — one clear statement]", "[العنوان — فكرة واحدة واضحة]")}</h1>
 <p style="margin:14px 0 0;font:400 16px/1.6 {F};color:#516079">{T("[Two sentences on why it matters to a workshop owner. Name the object, not the feeling.]", "[جملتان عن سبب أهميته لصاحب الورشة. سمِّ الشيء لا الشعور.]")}</p></td></tr>
<tr><td style="padding:24px 32px 8px;text-align:{al}">
 <table role="presentation" cellpadding="0" cellspacing="0" style="display:inline-table"><tr><td style="background:#F97316;border-radius:6px">
 <a href="https://{CO["web"]}" style="display:inline-block;padding:14px 26px;font:700 15px/1 {F};color:#FFFFFF;text-decoration:none">{T("Book a demo", "احجز عرضاً توضيحياً")}</a></td></tr></table></td></tr>
<tr><td style="padding:28px 24px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
 {feat(T("[Feature one]", "[الميزة الأولى]"), T("[One line on what changed]", "[سطر عما تغيّر]"))}{feat(T("[Feature two]", "[الميزة الثانية]"), T("[One line on what changed]", "[سطر عما تغيّر]"))}</tr><tr>
 {feat(T("[Workshop tip]", "[نصيحة للورشة]"), T("[A practical tip, one or two lines]", "[نصيحة عملية في سطر أو سطرين]"))}{feat(T("[Compliance note]", "[ملاحظة امتثال]"), T("[ZATCA or VAT reminder with the date]", "[تذكير بالهيئة أو الضريبة مع التاريخ]"))}</tr></table></td></tr>
<tr><td style="padding:12px 32px 32px;text-align:{al};font:400 14px/1.6 {F};color:#516079">{T("— The SALIS AUTO team", "— فريق سلس اوتو")}</td></tr>
<tr><td style="background:#0B1F3B;padding:24px 32px;text-align:{al};font:400 12px/1.7 {F};color:#9DB4D6">
 SALIS AUTO · {T(CO["city_en"], CO["city_ar"])}<br><span dir="ltr">{CO["phone"]}</span> · <a href="mailto:{CO["mail"]}" style="color:#9DB4D6">{CO["mail"]}</a> · <a href="https://{CO["web"]}" style="color:#9DB4D6">{CO["web"]}</a><br>
 <a href="[unsubscribe_url]" style="color:#9DB4D6">{T("Unsubscribe", "إلغاء الاشتراك")}</a> · <a href="[preferences_url]" style="color:#9DB4D6">{T("Email preferences", "تفضيلات البريد")}</a></td></tr>
</table></td></tr></table></body></html>'''
        open(f"{ROOT}/extras/email-newsletter/newsletter_{lang}.html", "w").write(html)
        prev = html.replace(f"https://{CO['web']}/email/logo-{lang}-reversed.png", f"../../assets/logo/logo_{lang}_reversed.svg")
        body = prev.split("<body", 1)[1].split(">", 1)[1].rsplit("</body>", 1)[0]
        page(C_MAIL, f"newsletter_preview_{lang}", 680, 880, f'<div class="fill" style="background:#E9EEF4"></div><div style="position:relative">{body}</div>', lang=lang, formats=("png",), scale=2)

# ------------------------------------------------------------------ photography + motion guide pages (A3 for the brand book)
def guides():
    W, H = 420, 297
    def frame(en, ar, inner):
        return ('<div class="fill" style="background:#fff"></div>'
                f'<div class="abs row" style="left:20mm;right:20mm;top:16mm;justify-content:space-between;align-items:flex-end"><div><div class="eyebrow b" style="font-size:8pt">SALIS AUTO · Brand guidelines</div>'
                f'<div class="disp" style="font-size:30pt;margin-top:2mm">{en}</div></div><div style="font-family:var(--fa);font-weight:800;font-size:24pt">{ar}</div></div>'
                f'<div class="abs" style="left:20mm;right:20mm;top:46mm;bottom:18mm">{inner}</div>')
    ph = lambda label, tone, note: (f'<div style="border-radius:3mm;overflow:hidden;border:.3mm solid var(--line)"><div style="height:88mm;background:{tone};position:relative;display:grid;place-items:center;color:#fff;font-size:11pt;font-weight:600;text-align:center;padding:5mm">{label}</div>'
                                    f'<div style="padding:4mm 4mm;font-size:9.5pt;line-height:1.45">{note}</div></div>')
    principles = [("Real floors, real people", "Shoot working Saudi workshops, with the owner's consent. Technicians at work, not posing. No stock models in clean overalls."),
                  ("Hands and objects", "A tablet on a fender, a job card in a gloved hand, a QR invoice on the counter: the product is shown in use, never floating."),
                  ("Cool light, navy shadows", "Daylight or cool LED. Grade toward blue shadows and neutral highlights so the palette carries into the photo. Never warm-orange casts."),
                  ("Respect", "No faces without consent, no customer plates or VINs legible, and no religious or national symbols used as decoration.")]
    pr = "".join(f'<div style="background:var(--mist);border-radius:3mm;padding:6mm"><div class="disp" style="font-size:16pt">{t}</div><div class="mu" style="font-size:11pt;margin-top:2mm;line-height:1.5">{d}</div></div>' for t, d in principles)
    grid = "".join(ph(*x) for x in [
        ("✓ Technician using the tablet at the bay", "linear-gradient(135deg,#1E3A5F,#0B1F3B)", "<b>Do</b> — candid, product in hand, cool grade."),
        ("✓ Service advisor and customer at the counter", "linear-gradient(135deg,#173963,#0A5ED7)", "<b>Do</b> — the moment of approval, shallow depth of field."),
        ("✓ Detail: invoice QR on thermal paper", "linear-gradient(135deg,#0B1F3B,#0BB3FF)", "<b>Do</b> — close detail that proves compliance."),
        ("✕ Posed stock model, fake smile", "linear-gradient(135deg,#9BA4B0,#CBD5E1)", "<b>Don't</b> — reads as imported, not Saudi-built."),
        ("✕ Warm orange grade, dirty floor", "linear-gradient(135deg,#FB923C,#EA580C)", "<b>Don't</b> — orange is reserved for warnings."),
        ("✕ Logo over a busy photo, no scrim", "linear-gradient(135deg,#94A3B8,#516079)", "<b>Don't</b> — use a navy scrim at 60–80%.")])
    spec = ('<div class="mono" style="font-size:9.5pt;line-height:1.7;margin-top:8mm;color:var(--muted)">Crops: 1:1, 4:5, 9:16, 16:9 · Minimum 3000 px long edge · Text over photos only on a navy scrim (#0B1F3B at 60–80%) · '
            'Plates, VINs and faces blurred unless released · File naming: salis-auto_photo_[subject]_[yyyymmdd]_[nn].jpg</div>')
    page(C_GUIDE, "photography-guide_A3", W, H, frame("Photography", "التصوير", f'<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:4mm">{pr}</div>'
         f'<div style="display:grid;grid-template-columns:repeat(6,1fr);gap:4mm;margin-top:8mm">{grid}</div>{spec}'), "mm")
    rules = [("Reveal, never rebuild", "Motion only reveals the logo's own parts — traces, then pads, then wordmark. The last frame is the logo exactly as supplied."),
             ("One curve", "cubic-bezier(.2,.7,.2,1) for entrances, 0.5–0.8 s per element, 0.3–0.4 s stagger. No bounce except the pads' small pop."),
             ("Reading time", "Hold every text frame at least 1.5 s plus 0.3 s per word. Arabic and English get the same hold."),
             ("Reduced motion", "Offer a static end frame. UI animation honours prefers-reduced-motion.")]
    mr = "".join(f'<div style="background:var(--mist);border-radius:3mm;padding:6mm"><div class="disp" style="font-size:14pt">{t}</div><div class="mu" style="font-size:9.5pt;margin-top:2mm;line-height:1.5">{d}</div></div>' for t, d in rules)
    strip = "".join(f'<div style="border-radius:2mm;overflow:hidden"><img src="../../motion/frames/logo-intro_16x9_en/f_{f:05d}.png" style="width:100%;display:block"></div>' for f in (8, 20, 32, 42, 56, 100))
    page(C_GUIDE, "motion-guide_A3", W, H, frame("Motion", "الحركة", f'<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:4mm;width:300mm">{strip}</div>'
         f'<div class="mono mu" style="font-size:8pt;margin-top:2mm">Logo intro · 0.25 s traces → 1.0 s pads → 1.25 s wordmark → 1.9 s tagline · 3.6 s total</div>'
         f'<div style="position:absolute;right:0;top:0;width:76mm;display:grid;gap:4mm">{mr}</div>'), "mm")

def build():
    store_frames(); newsletter(); guides()
