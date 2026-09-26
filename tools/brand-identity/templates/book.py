"""Brand book — A3 landscape pages, merged into one PDF by merge_book.py."""
from common import page, logo, pattern, CO

CAT = "13_brand-book"
W, H = 420, 297
O = "../../out"
PAGES = []

def pg(key, body, dark=False, n=None):
    num = len(PAGES) + 1
    fg = "#9DB4D6" if dark else "var(--muted)"
    foot = (f'<div class="abs row" style="left:20mm;right:20mm;bottom:10mm;justify-content:space-between;font-size:7.5pt;color:{fg}">'
            f'<span class="eyebrow" style="font-size:6.5pt">SALIS AUTO · Brand identity · دليل الهوية</span><span class="mono">{num:02d}</span></div>')
    name = f"page_{num:02d}_{key}"
    PAGES.append(name)
    page(CAT, name, W, H, body + foot, "mm", 0, dpi=150)

def head(en, ar, eb, dark=False):
    c = "#fff" if dark else "var(--ink)"
    return (f'<div class="abs row" style="left:20mm;right:20mm;top:16mm;justify-content:space-between;align-items:flex-end">'
            f'<div><div class="eyebrow b" style="font-size:8pt">{eb}</div><div class="disp" style="font-size:30pt;margin-top:2mm;color:{c}">{en}</div></div>'
            f'<div style="font-family:var(--fa);font-weight:800;font-size:24pt;color:{c}">{ar}</div></div>')

def picture(rel, css="left:20mm;right:20mm;top:46mm;bottom:20mm"):
    return f'<div class="abs" style="{css};display:flex;align-items:center;justify-content:center"><img src="{O}/{rel}" style="max-width:100%;max-height:100%;border-radius:2mm;box-shadow:0 1mm 4mm rgba(0,0,0,.12)"></div>'

def build():
    PAGES.clear()
    pg("cover", f'<div class="fill navy"></div>{pattern("navy", "150mm", .45)}'
       f'<div class="abs col" style="left:30mm;top:0;bottom:0;justify-content:center;gap:10mm;color:#fff">{logo("en", "reversed", "width:130mm")}'
       f'<div class="disp" style="font-size:44pt;margin-top:10mm">Brand Identity Guidelines</div>'
       f'<div style="font-family:var(--fa);font-weight:800;font-size:34pt">دليل الهوية البصرية</div>'
       f'<div class="mono" style="font-size:11pt;color:#9DB4D6">v1.0 · 2026 · {CO["web"]}</div></div>'
       f'<div class="abs" style="right:30mm;top:50%;transform:translateY(-50%)">{logo("ar", "reversed", "width:120mm")}</div>', True)
    items = [("Brand foundation", "أساس العلامة"), ("Logo", "الشعار"), ("Logo usage", "استخدام الشعار"), ("Logo system (redrawn alternates)", "نظام الشعار البديل"),
             ("Colour", "الألوان"), ("Contrast", "التباين"), ("Typography", "الخطوط"), ("Pattern & icons", "النمط والأيقونات"),
             ("Stationery", "القرطاسية"), ("Print", "المطبوعات"), ("Signage & vehicles", "اللافتات والمركبات"), ("Merchandise", "الهدايا الترويجية"),
             ("Social media", "التواصل الاجتماعي"), ("Digital & video", "الرقمي والفيديو"), ("Workshop forms", "نماذج الورشة"), ("Customer & events", "العملاء والفعاليات"), ("Events", "الفعاليات"), ("App store", "متاجر التطبيقات"), ("Email newsletter", "النشرة البريدية"), ("Photography", "التصوير"), ("Motion", "الحركة"), ("Mockups", "النماذج"), ("Contact", "التواصل")]
    toc = "".join(f'<div class="row" style="justify-content:space-between;padding:3mm 0;border-bottom:.3mm solid var(--line);font-size:12pt"><span><span class="mono b" style="margin-inline-end:6mm">{i + 3:02d}</span>{a}</span><span style="font-family:var(--fa)">{b}</span></div>' for i, (a, b) in enumerate(items))
    pg("contents", '<div class="fill" style="background:#fff"></div>' + head("Contents", "المحتويات", "Index") + f'<div class="abs" style="left:20mm;right:20mm;top:50mm;columns:2;column-gap:20mm">{toc}</div>')
    attrs = [("Saudi-native", "ZATCA, SAR and Arabic are the assumptions the product is built from."), ("Operational", "Every screen is judged on whether it survives the workshop floor."),
             ("Accountable", "Every change writes an audit row in the same transaction."), ("Complete", "Thirteen domains, one record, no seams to reconcile.")]
    voice = [("Precise", "Name the exact thing: the field, the amount, the id."), ("Accountable", "Say what happened and what the reader can do next."),
             ("Plain", "Short sentences. No ceremony, no exclamation marks."), ("Respectful", "Never scold, never congratulate, never explain their job to them.")]
    card = lambda t, d: f'<div style="background:var(--mist);border-radius:3mm;padding:6mm"><div class="disp" style="font-size:14pt">{t}</div><div class="mu" style="font-size:9.5pt;margin-top:2mm;line-height:1.45">{d}</div></div>'
    pg("foundation", '<div class="fill" style="background:#fff"></div>' + head("Brand foundation", "أساس العلامة", "Who we are") +
       f'<div class="abs" style="left:20mm;right:20mm;top:48mm"><div class="disp" style="font-size:17pt;max-width:300mm;line-height:1.3">For Saudi automotive workshops — from a single-bay independent to a multi-branch fleet — SALIS AUTO is the workshop management platform that is compliant, bilingual and auditable on day one, because it was built for this market rather than translated into it.</div>'
       f'<div class="eyebrow b" style="font-size:7.5pt;margin-top:10mm">Attributes</div><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:4mm;margin-top:3mm">{"".join(card(*a) for a in attrs)}</div>'
       f'<div class="eyebrow b" style="font-size:7.5pt;margin-top:8mm">Voice</div><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:4mm;margin-top:3mm">{"".join(card(*v) for v in voice)}</div>'
       f'<div class="eyebrow b" style="font-size:7.5pt;margin-top:8mm">Taglines · bilingual rules</div><div style="display:grid;grid-template-columns:1.3fr 1fr;gap:4mm;margin-top:3mm">'
       f'<div style="background:var(--navy);color:#fff;border-radius:3mm;padding:6mm;display:grid;grid-template-columns:1fr 1fr;gap:3mm 8mm;font-size:11pt">'
       f'<b>Workshop Management. Saudi Standard.</b><b dir="rtl" style="font-family:var(--fa);text-align:right">إدارة ورش السيارات. معيار سعودي.</b>'
       f'<span>Every bay. Every branch. Every riyal.</span><span dir="rtl" style="font-family:var(--fa);text-align:right">كل مساحة عمل. كل فرع. كل ريال.</span>'
       f'<span>ZATCA-compliant from day one.</span><span dir="rtl" style="font-family:var(--fa);text-align:right">متوافق مع الهيئة من اليوم الأول.</span></div>'
       f'<div style="background:var(--mist);border-radius:3mm;padding:6mm;font-size:9.5pt;line-height:1.55" class="mu">Arabic is written, not translated. Latin plates, SKUs and invoice ids keep dir=ltr. '
       f'Regulator terms keep their official Arabic. Numbers carry their baseline. No exclamation marks, no emoji, no green or red.</div></div></div>')
    pg("logo", '<div class="fill" style="background:#fff"></div>' + head("Logo", "الشعار", "Primary artwork — unchanged") +
       '<div class="abs" style="left:20mm;right:20mm;top:48mm;bottom:22mm;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:5mm">'
       f'<div style="background:var(--mist);border-radius:3mm;display:grid;place-items:center">{logo("en", "full-colour", "width:120mm")}</div>'
       f'<div style="background:var(--navy);border-radius:3mm;display:grid;place-items:center">{logo("en", "reversed", "width:120mm")}</div>'
       f'<div style="background:var(--mist);border-radius:3mm;display:grid;place-items:center">{logo("ar", "full-colour", "width:120mm")}</div>'
       f'<div style="background:var(--navy);border-radius:3mm;display:grid;place-items:center">{logo("ar", "reversed", "width:120mm")}</div></div>')
    pg("logo-usage", '<div class="fill" style="background:#fff"></div>' + picture("00_foundations/logo-usage_A3_300dpi.png", "left:16mm;right:16mm;top:14mm;bottom:18mm"))
    pg("logo-system-alt", '<div class="fill" style="background:#fff"></div>' + head("Logo system — redrawn alternates", "نظام الشعار البديل", "Optional · for large format and small sizes")
       + picture("_alt/logo-system_contact-sheet.png", "left:20mm;right:20mm;top:46mm;bottom:20mm"))
    for key, rel in (("colour", "colour-palette_A3"), ("contrast", "contrast-matrix_A3"), ("typography", "typography_A3")):
        pg(key, '<div class="fill" style="background:#fff"></div>' + picture(f"00_foundations/{rel}_300dpi.png", "left:16mm;right:16mm;top:14mm;bottom:18mm"))
    pg("pattern", '<div class="fill" style="background:#fff"></div>' + head("Pattern & icons", "النمط والأيقونات", "Circuit traces · Lucide icons only") +
       '<div class="abs" style="left:20mm;right:20mm;top:48mm;bottom:22mm;display:grid;grid-template-columns:repeat(3,1fr);gap:5mm">'
       + "".join(f'<div style="border-radius:3mm;overflow:hidden;background:url({O}/00_foundations/pattern/background/salis-auto_pattern_{w}_3840x2160.png) center/cover"></div>' for w in ("navy", "white", "blue")) + "</div>")
    for key, en, ar, rel in (("stationery", "Stationery", "القرطاسية", "01_stationery/_contact-sheet.png"), ("print", "Print", "المطبوعات", "02_print/_contact-sheet.png"),
                             ("signage", "Signage & vehicles", "اللافتات والمركبات", "03_signage/_contact-sheet.png"), ("merch", "Merchandise", "الهدايا الترويجية", "04_merch/_contact-sheet.png"),
                             ("social", "Social media", "التواصل الاجتماعي", "07_post-templates/_contact-sheet.png"), ("digital", "Digital & video", "الرقمي والفيديو", "06_covers/_contact-sheet.png")):
        pg(key, '<div class="fill" style="background:#fff"></div>' + head(en, ar, "Applications") + picture(rel))
    for key, en, ar, rel in (("workshop-forms", "Workshop forms", "نماذج الورشة", "14_workshop-forms/_contact-sheet.png"),
                             ("customer-events", "Customer & events", "العملاء والفعاليات", "15_customer-extras/_contact-sheet.png"),
                             ("events", "Events", "الفعاليات", "16_events/_contact-sheet.png"),
                             ("app-store", "App store", "متاجر التطبيقات", "17_app-store/_contact-sheet.png"),
                             ("email", "Email newsletter", "النشرة البريدية", "18_email-newsletter/_contact-sheet.png")):
        pg(key, '<div class="fill" style="background:#fff"></div>' + head(en, ar, "Applications") + picture(rel))
    for key, rel in (("photography", "19_guides/photography-guide_A3_300dpi.png"), ("motion", "19_guides/motion-guide_A3_300dpi.png")):
        pg(key, '<div class="fill" style="background:#fff"></div>' + picture(rel, "left:16mm;right:16mm;top:14mm;bottom:18mm"))
    for m in ("business-cards_en", "stationery-flatlay", "invoice-letterhead", "shopfront", "rollups", "apparel-mug", "phone-stories", "laptop-website", "service-van", "wayfinding-badge", "social-feed", "business-cards_ar"):
        pg(f"mockup_{m}", f'<div class="fill" style="background:#0B1F3B"></div><img src="{O}/12_mockups/mockup_{m}@2x.png" style="position:absolute;left:0;top:0;width:100%;height:100%;object-fit:contain">', True)
    pg("contact", f'<div class="fill navy"></div>{pattern("navy", "150mm", .4)}<div class="fill col" style="justify-content:center;align-items:center;gap:10mm;color:#fff">'
       f'{logo("en", "reversed", "width:120mm")}<div class="mono" style="font-size:14pt;color:#9DB4D6">{CO["web"]} · {CO["mail"]} · {CO["phone"]}</div>'
       f'<div style="font-size:11pt;color:#9DB4D6">{CO["city_en"]} · <span style="font-family:var(--fa)">{CO["city_ar"]}</span></div></div>', True)
