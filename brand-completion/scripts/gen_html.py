"""HTML deliverables: 80 mm receipt, e-mail signatures, responsive newsletter (+ plain text).

All three are plain, editable HTML. Signatures and the newsletter use table layout and inline
styles for e-mail clients; nothing here sends e-mail or contains tracking.
"""
from __future__ import annotations
import json, shutil, subprocess
from pathlib import Path
from lib.brand import ROOT, colors, esc, totals, sar, halalas, isolate
import gen_office_assets

HERE = Path(__file__).parent

# ----------------------------------------------------------------------------- receipt
RECEIPT = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<!-- 80 mm thermal receipt. Edit the JSON block below (items, discount, VAT rate, printable width);
     receipt.js recalculates every total in integer halalas when the page opens.
     Fonts: install brand/fonts (Inter, Noto Sans Arabic, JetBrains Mono) on the POS machine. -->
<link rel="stylesheet" href="receipt.css">
<script src="receipt.js"></script>
<script type="application/json" id="receipt-data">
{data}
</script>
</head>
<body>
<main class="receipt">
  <img class="logo" src="logo_mono-black.png" alt="SALIS AUTO">
  <div class="center"><strong data-field="legal_name_en"></strong></div>
  <div class="center name-ar" dir="rtl" lang="ar" data-field="legal_name_ar"></div>
  <div class="center legal" data-field="address_en"></div>
  <div class="center ids"><bdi data-field="cr_line"></bdi><br><bdi data-field="vat_line"></bdi></div>
  {banner}
  <hr>
  <div class="kv"><span>Receipt No. · <span class="ar">رقم الإيصال</span></span><span class="v" data-field="receipt_no"></span></div>
  <div class="kv"><span>Date · <span class="ar">التاريخ</span></span><span class="v" data-field="date"></span></div>
  <div class="kv"><span>Cashier · <span class="ar">الكاشير</span></span><span class="v" data-field="cashier"></span></div>
  <div class="kv"><span>Plate · <span class="ar">اللوحة</span></span><span class="v" data-field="plate"></span></div>
  <div class="kv"><span>Customer · <span class="ar">العميل</span></span></div>
  <div data-field="customer_en"></div>
  <div dir="rtl" lang="ar" class="ar" style="font-family:var(--font-ar)" data-field="customer_ar"></div>
  <hr>
  <table><tbody id="items"></tbody></table>
  <hr>
  <div class="totals">
    <div class="kv"><span>Subtotal · <span class="ar">المجموع</span></span><span class="v" id="subtotal"></span></div>
    <div class="kv"><span>Discount · <span class="ar">الخصم</span></span><span class="v" id="discount"></span></div>
    <div class="kv"><span>Taxable · <span class="ar">الخاضع للضريبة</span></span><span class="v" id="taxable"></span></div>
    <div class="kv"><span>VAT <bdi data-field="vat_label"></bdi> · <span class="ar">الضريبة</span></span><span class="v" id="vat"></span></div>
    <div class="kv grand"><span>Total SAR · <span class="ar">الإجمالي ر.س</span></span><span class="v" id="total"></span></div>
  </div>
  <div class="kv" style="margin-top:1.5mm"><span>Paid by · <span class="ar">طريقة الدفع</span></span><span class="v" data-field="payment"></span></div>
  <div class="qr">QR PLACEHOLDER<br>Not a ZATCA QR — the e-invoicing system prints the compliant code.</div>
  <hr>
  <div class="foot"><span data-field="thanks_en"></span><br><span class="ar" dir="rtl" data-field="thanks_ar"></span><br><span data-field="contact"></span></div>
</main>
<p class="screen-note">Screen preview. Printable width: <bdi data-field="print_width_label"></bdi>. Print with margins "None" and scale 100%.</p>
</body>
</html>
"""

def receipt_data(data, mode, items=None):
    co, d = data["company"], data["docs"]
    blank = mode == "template"
    def v(s, p): return p if blank else s
    its = items or d["receipt_items"]
    if blank:
        its = [{"desc_en": "[Item description]", "desc_ar": "[وصف البند]", "qty": 1, "unit_price": "0.00"}] * 3
    return {
        "legal_name_en": v(co["legal"]["legal_name_en"], "[Registered legal name]"),
        "legal_name_ar": v(co["legal"]["legal_name_ar"], "[الاسم النظامي]"),
        "address_en": v(co["contact"]["address_short_en"], "[Branch address]"),
        "cr_line": f'CR {v(co["legal"]["cr_number"], "[CR number]")}', "vat_line": f'VAT {v(co["legal"]["vat_number"], "[VAT number]")}',
        "receipt_no": v(co["numbering"]["receipt"], "[Receipt number]"), "date": v(d["date_en"] + " 16:42", "[Date time]"),
        "cashier": v("Sara Example (SAMPLE)", "[Cashier]"), "plate": v(d["vehicle"]["plate"], "[Plate]"),
        "customer_en": v(d["customer"]["name_en"], "[Customer name]"), "customer_ar": v(d["customer"]["name_ar"], "[اسم العميل]"),
        "payment": v(d["payment_method_en"], "[Payment method]"),
        "thanks_en": "Thank you for your visit.", "thanks_ar": "شكرًا لزيارتكم.",
        "contact": v(f'{co["contact"]["phone"]} · {co["contact"]["website"]}', "[Phone] · [Website]"),
        "items": its, "discount": "0.00" if blank else d["receipt_discount"], "vat_rate": str(co["currency"]["vat_rate"]),
        "vat_label": f'{round(co["currency"]["vat_rate"] * 100)}%', "print_width_mm": 72, "print_width_label": "72 mm",
    }

def receipt(reg, data):
    out = reg.p("editable", "receipt", "x").parent
    gen_office_assets.logo_png("mono-black", out / "logo_mono-black.png", width=800)
    d = data["docs"]
    long_items = d["receipt_items"] + [
        {"desc_en": f"Additional part line {i}", "desc_ar": f"بند قطعة إضافي رقم {i} لاختبار الطول", "qty": i % 3 + 1, "unit_price": f"{12.5 * i:.2f}"} for i in range(1, 12)]
    variants = {"sample": receipt_data(data, "sample"), "sample-long-test": receipt_data(data, "sample", long_items), "template": receipt_data(data, "template")}
    banner = ('<div class="banner">SAMPLE — NOT FOR ISSUE<span class="ar">عيّنة — غير صالحة للإصدار</span></div>')
    files = {}
    for name, dat in variants.items():
        html = RECEIPT.format(title=f"Receipt 80 mm — {name}", data=json.dumps(dat, ensure_ascii=False, indent=1),
                              banner=banner if name.startswith("sample") else "")
        f = out / f"receipt-80mm_{name}.html"; f.write_text(html, encoding="utf-8"); files[name] = f
    # the computed reference totals, for the QA test (tests/receipt.test.mjs compares receipt.js)
    ref = {}
    for name, dat in variants.items():
        t = totals([{**i, "discount": "0"} for i in dat["items"]], float(dat["vat_rate"]), dat["discount"])
        ref[name] = {k: t[k] for k in ("subtotal", "doc_discount", "taxable", "vat", "total")}
    reg.p("qa", "receipt-reference-totals.json").write_text(json.dumps(ref, indent=1), encoding="utf-8")
    return files

# ----------------------------------------------------------------------------- signatures
def signature(staff, data, lang, logo_src):
    c, co = colors(), data["company"]
    blank = staff is None
    ar = lang == "ar"
    s = staff or {"name_en": "[Full name]", "name_ar": "[الاسم الكامل]", "title_en": "[Job title]", "title_ar": "[المسمى الوظيفي]",
                  "email": "[email]", "phone": "[Office phone]", "mobile": "[Mobile]"}
    web = "[Website]" if blank else co["contact"]["website"]
    addr = ("[العنوان]" if blank else co["contact"]["address_short_ar"]) if ar else ("[Address]" if blank else co["contact"]["address_short_en"])
    fam = "'Noto Sans Arabic',Tahoma,Arial,sans-serif" if ar else "Inter,'Segoe UI',Arial,sans-serif"
    name, title = (s["name_ar"], s["title_ar"]) if ar else (s["name_en"], s["title_en"])
    L = (("هاتف", "جوال", "بريد", "موقع") if ar else ("T", "M", "E", "W"))
    align = "right" if ar else "left"
    def row(lbl, val, href=None):
        v = f'<a href="{href}" style="color:{c["blue"]};text-decoration:none">{esc(val)}</a>' if href and not blank else esc(val)
        return (f'<tr><td style="padding:0 0 2px 0;font:600 12px {fam};color:{c["bright"]};width:42px;text-align:{align}">{lbl}</td>'
                f'<td dir="ltr" style="padding:0 0 2px 0;font:400 12px Inter,\'Segoe UI\',Arial,sans-serif;color:{c["body"]};text-align:{align}">{v}</td></tr>')
    sample = ("" if blank else f'<tr><td colspan="2" style="padding:6px 0 0 0;font:700 10px Inter,Arial,sans-serif;color:{c["orange"]};text-align:{align}">SAMPLE DATA — REPLACE BEFORE USE</td></tr>')
    html = f"""<!-- SALIS AUTO e-mail signature ({lang.upper()}). Paste into your mail client's signature editor.
     Replace the logo src with a hosted HTTPS URL (e.g. https://YOUR-DOMAIN/email/logo.png); local paths do not travel.
     No tracking pixels or remote fonts. -->
<table role="presentation" cellpadding="0" cellspacing="0" border="0" dir="{'rtl' if ar else 'ltr'}" style="border-collapse:collapse;max-width:520px;font-family:{fam}">
  <tr>
    <td style="padding:0 {'0 0 16px' if ar else '16px 0 0'};vertical-align:top;border-{'left' if ar else 'right'}:2px solid {c["bright"]}">
      <img src="{logo_src}" width="120" height="84" alt="SALIS AUTO" style="display:block;border:0;width:120px;height:84px">
    </td>
    <td style="padding:0 {'16px 0 0' if ar else '0 0 0 16px'};vertical-align:top">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse">
        <tr><td colspan="2" style="padding:0 0 1px 0;font:700 16px {"'Noto Sans Arabic',Tahoma" if ar else 'Montserrat,Arial'},sans-serif;color:{c["navy"]};text-align:{align}">{esc(name)}</td></tr>
        <tr><td colspan="2" style="padding:0 0 8px 0;font:500 12px {fam};color:{c["blue"]};text-align:{align}">{esc(title)}</td></tr>
        {row(L[0], s["phone"], f'tel:{s["phone"].replace(" ", "")}')}
        {row(L[1], s["mobile"], f'tel:{s["mobile"].replace(" ", "")}')}
        {row(L[2], s["email"], f'mailto:{s["email"]}')}
        {row(L[3], web, f'https://{web}')}
        <tr><td colspan="2" style="padding:4px 0 0 0;font:400 11px {fam};color:{c["muted"]};text-align:{align}">{esc(addr)}</td></tr>
        {sample}
      </table>
    </td>
  </tr>
</table>
"""
    txt = (f"{name}\n{title}\n{'SALIS AUTO · سلس أوتو' if not ar else 'سلس أوتو · SALIS AUTO'}\n"
           f"{L[0]}: {s['phone']}\n{L[1]}: {s['mobile']}\n{L[2]}: {s['email']}\n{L[3]}: {web}\n{addr}\n"
           + ("" if blank else "\n[SAMPLE DATA — REPLACE BEFORE USE]\n"))
    return html, txt

def signatures(reg, data):
    out = reg.p("editable", "email", "signatures", "x").parent
    shutil.copy(reg.out / "editable" / "office" / "assets" / "logo_full-colour.png", out / "logo_full-colour.png")
    made = []
    for staff, tag in ((data["staff"][0], "sample"), (data["staff"][2], "sample-longname"), (None, "template")):
        for lang in ("en", "ar"):
            html, txt = signature(staff, data, lang, "logo_full-colour.png")
            f = out / f"email-signature_{lang}_{tag}.html"
            wrapper = f'<!doctype html><html lang="{lang}"><head><meta charset="utf-8"><title>Signature preview</title></head><body style="margin:24px;background:#fff">{html}</body></html>'
            f.write_text(wrapper, encoding="utf-8"); (out / f"email-signature_{lang}_{tag}.txt").write_text(txt, encoding="utf-8")
            made.append(f)
            reg.row(asset=f"E-mail signature — {lang.upper()} — {tag}", category="email-signature", language=lang.upper(), dimensions="max 520 px wide",
                    editable_source=f"{reg.rel(f)}; {reg.rel(f.with_suffix('.txt'))}", exports=[reg.p("previews", "email", f"{f.stem}.png")],
                    status="Complete — sample" if staff else "Complete — blank template", notes="Logo must be re-pointed to a hosted HTTPS URL.")
    return made

# ----------------------------------------------------------------------------- newsletter
NEWS = {
 "en": {"pre": "Pre-launch update from SALIS AUTO — what the product does today.", "kicker": "PRE-LAUNCH UPDATE",
        "h1": "Job cards that follow the work, not the paperwork", "lead": "SALIS AUTO keeps every vehicle on one job card — check-in, inspection, estimate, repair, quality check and delivery — so your team and your customer see the same status.",
        "cta": "Talk to sales", "s1h": "Estimates your customer can approve", "s1": "Advisors send the estimate for approval; work starts only after a yes. Spending limits apply per role.",
        "s2h": "Arabic first, right to left", "s2": "The interface is built for Arabic and works equally in English — plates, VINs and invoice numbers keep their order.",
        "tiph": "Workshop tip", "tip": "Photograph the odometer and the existing damage at check-in. It settles questions before they start.",
        "note": "Screens shown are the real product running on demo data. SALIS AUTO is pre-launch: built and tested, not yet in production.",
        "foot": "You are receiving this SAMPLE newsletter because [reason for consent].", "unsub": "Unsubscribe", "prefs": "Manage preferences", "dir": "ltr"},
 "ar": {"pre": "تحديث ما قبل الإطلاق من سلس أوتو — ما يقدّمه المنتج اليوم.", "kicker": "تحديث ما قبل الإطلاق",
        "h1": "بطاقات عمل تتبع العمل، لا الأوراق", "lead": "يُبقي سلس أوتو كل مركبة على بطاقة عمل واحدة — الاستقبال والفحص والتقدير والإصلاح وفحص الجودة والتسليم — ليرى فريقك وعميلك الحالة نفسها.",
        "cta": "تحدّث مع المبيعات", "s1h": "تقديرات يعتمدها عميلك", "s1": "يرسل المستشار التقدير للاعتماد، ولا يبدأ العمل إلا بعد الموافقة. وتُطبَّق حدود الصرف حسب الدور.",
        "s2h": "العربية أولًا، من اليمين إلى اليسار", "s2": "الواجهة مصمَّمة للعربية وتعمل بالإنجليزية بالكفاءة نفسها — وتحافظ اللوحات وأرقام الهيكل والفواتير على ترتيبها.",
        "tiph": "نصيحة للورشة", "tip": "صوّر عداد المسافة والأضرار الموجودة عند الاستقبال؛ فذلك يحسم الأسئلة قبل أن تبدأ.",
        "note": "الشاشات المعروضة من المنتج الحقيقي على بيانات تجريبية. سلس أوتو في مرحلة ما قبل الإطلاق: مبني ومُختبَر، ولم يُشغَّل إنتاجيًا بعد.",
        "foot": "تصلك هذه النشرة التجريبية لأن [سبب الموافقة].", "unsub": "إلغاء الاشتراك", "prefs": "إدارة التفضيلات", "dir": "rtl"},
}

def newsletter(reg, data, lang, mode):
    c, co = colors(), data["company"]
    t = NEWS[lang]; ar = lang == "ar"; blank = mode == "template"
    al = "right" if ar else "left"
    fam = "'Noto Sans Arabic',Tahoma,Arial,sans-serif" if ar else "Inter,'Segoe UI',Arial,sans-serif"
    head = "'Noto Sans Arabic',Tahoma,Arial,sans-serif" if ar else "Montserrat,'Segoe UI',Arial,sans-serif"
    P = (lambda k, ph: ph if blank else t[k])
    web = "{{website}}" if blank else co["contact"]["website"]
    addr = "{{postal_address}}" if blank else (co["contact"]["address_ar"] if ar else co["contact"]["address_en"])
    btn = lambda label, href: (f'<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="{al}"><tr><td bgcolor="{c["blue"]}" style="border-radius:8px">'
                               f'<a href="{href}" style="display:inline-block;padding:13px 26px;font:700 15px {fam};color:#ffffff;text-decoration:none;border-radius:8px">{esc(label)}</a></td></tr></table>')
    html = f"""<!doctype html>
<html lang="{lang}" dir="{t['dir']}" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="x-apple-disable-message-reformatting">
<title>SALIS AUTO — {esc(t['kicker'])}</title>
<!-- SAMPLE newsletter. Table layout + inline styles for e-mail clients; the <style> block only adds
     mobile stacking (clients that strip it fall back to the 600 px single column, which still reads).
     Images must be re-pointed to hosted HTTPS URLs before sending. No tracking pixels or links with
     tracking parameters are included. Merge tags use {{{{double_braces}}}}; map them in your ESP. -->
<style>
  @media only screen and (max-width: 620px) {{
    .wrap {{ width: 100% !important; }}
    .px {{ padding-left: 20px !important; padding-right: 20px !important; }}
    .col {{ display: block !important; width: 100% !important; }}
    .h1 {{ font-size: 26px !important; line-height: 34px !important; }}
    .hero {{ width: 100% !important; height: auto !important; }}
  }}
</style>
</head>
<body style="margin:0;padding:0;background:{c['page']}">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">{esc(P('pre', '{{preheader}}'))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="{c['page']}"><tr><td align="center" style="padding:24px 0">
<table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden" dir="{t['dir']}">
  <!-- header -->
  <tr><td bgcolor="{c['navy']}" class="px" style="padding:22px 32px" align="{al}">
    <img src="images/logo_reversed-white.png" width="110" height="77" alt="SALIS AUTO" style="display:block;border:0">
  </td></tr>
  <tr><td style="height:4px;background:{c['blue']};font-size:0;line-height:0">&nbsp;</td></tr>
  {'' if blank else f'<tr><td class="px" style="padding:12px 32px 0;font:700 11px Inter,Arial,sans-serif;color:{c["orange"]}" align="{al}">SAMPLE NEWSLETTER — NOT SENT · نشرة تجريبية — لم تُرسَل</td></tr>'}
  <!-- lead story -->
  <tr><td class="px" style="padding:28px 32px 8px" align="{al}">
    <div style="font:700 12px {fam};letter-spacing:{'0' if ar else '1.5px'};color:{c['bright']}">{esc(P('kicker', '{{section_label}}'))}</div>
    <h1 class="h1" style="margin:10px 0 12px;font:800 30px/38px {head};color:{c['navy']}">{esc(P('h1', '{{headline}}'))}</h1>
    <p style="margin:0 0 18px;font:400 16px/26px {fam};color:{c['body']}">{esc(P('lead', '{{lead_paragraph}}'))}</p>
  </td></tr>
  <tr><td class="px" style="padding:0 32px 6px" align="center">
    <img class="hero" src="images/hero_{lang}.png" width="536" alt="{esc('شاشة لوحة التحكم في سلس أوتو' if ar else 'SALIS AUTO dashboard screen')}" style="display:block;width:536px;max-width:100%;height:auto;border:1px solid {c['border']};border-radius:8px">
  </td></tr>
  <tr><td class="px" style="padding:4px 32px 18px;font:italic 400 12px/18px {fam};color:{c['muted']}" align="{al}">{esc(t['note'])}</td></tr>
  <tr><td class="px" style="padding:0 32px 30px" align="{al}">{btn(P('cta', '{{cta_label}}'), '{{cta_url}}' if blank else f'https://{web}/contact')}</td></tr>
  <!-- two content sections (stack on mobile) -->
  <tr><td class="px" style="padding:0 20px 10px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      <td class="col" width="50%" valign="top" style="padding:0 12px 20px" align="{al}">
        <div style="height:4px;width:44px;background:{c['blue']};margin-{'right' if ar else 'left'}:0"></div>
        <h2 style="margin:12px 0 8px;font:700 18px/25px {head};color:{c['navy']}">{esc(P('s1h', '{{section_1_title}}'))}</h2>
        <p style="margin:0;font:400 14px/22px {fam};color:{c['body']}">{esc(P('s1', '{{section_1_text}}'))}</p>
      </td>
      <td class="col" width="50%" valign="top" style="padding:0 12px 20px" align="{al}">
        <div style="height:4px;width:44px;background:{c['bright']}"></div>
        <h2 style="margin:12px 0 8px;font:700 18px/25px {head};color:{c['navy']}">{esc(P('s2h', '{{section_2_title}}'))}</h2>
        <p style="margin:0;font:400 14px/22px {fam};color:{c['body']}">{esc(P('s2', '{{section_2_text}}'))}</p>
      </td>
    </tr></table>
  </td></tr>
  <!-- tip -->
  <tr><td class="px" style="padding:0 32px 30px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="{c['page']}" style="border-radius:10px"><tr><td style="padding:18px 20px" align="{al}">
      <div style="font:700 13px {fam};color:{c['orange']}">{esc(P('tiph', '{{tip_title}}'))}</div>
      <div style="margin-top:6px;font:400 14px/22px {fam};color:{c['heading']}">{esc(P('tip', '{{tip_text}}'))}</div>
    </td></tr></table>
  </td></tr>
  <!-- footer -->
  <tr><td bgcolor="{c['navy']}" class="px" style="padding:24px 32px" align="{al}">
    <div style="font:600 13px {fam};color:#ffffff">SALIS AUTO · سلس أوتو — SALISCO</div>
    <div style="margin-top:6px;font:400 12px/19px {fam};color:{c['n300']}">{esc(addr)}</div>
    <div style="margin-top:10px;font:400 12px/19px {fam};color:{c['n300']}">{esc(t['foot'] if not blank else '{{consent_reason}}')}</div>
    <div style="margin-top:10px;font:600 12px {fam}"><a href="{{{{unsubscribe_url}}}}" style="color:{c['bright']};text-decoration:underline">{esc(t['unsub'])}</a>
      <span style="color:{c['faint']}">&nbsp;·&nbsp;</span><a href="{{{{preferences_url}}}}" style="color:{c['bright']};text-decoration:underline">{esc(t['prefs'])}</a></div>
  </td></tr>
</table>
</td></tr></table>
</body>
</html>
"""
    txt = "\n".join([
        "SALIS AUTO · سلس أوتو", "" if blank else "[SAMPLE NEWSLETTER — NOT SENT]", "",
        P("kicker", "{{section_label}}"), P("h1", "{{headline}}"), "", P("lead", "{{lead_paragraph}}"), "",
        f"{P('cta', '{{cta_label}}')}: {'{{cta_url}}' if blank else 'https://' + web + '/contact'}", "", t["note"], "",
        f"— {P('s1h', '{{section_1_title}}')}", P("s1", "{{section_1_text}}"), "", f"— {P('s2h', '{{section_2_title}}')}", P("s2", "{{section_2_text}}"), "",
        f"{P('tiph', '{{tip_title}}')}: {P('tip', '{{tip_text}}')}", "", "—", addr, t["foot"] if not blank else "{{consent_reason}}",
        f"{t['unsub']}: {{{{unsubscribe_url}}}}", f"{t['prefs']}: {{{{preferences_url}}}}", ""])
    return html, txt

def newsletters(reg, data):
    out = reg.p("editable", "email", "newsletter", "x").parent
    img = out / "images"; img.mkdir(parents=True, exist_ok=True)
    shutil.copy(reg.out / "editable" / "office" / "assets" / "logo_reversed-white.png", img / "logo_reversed-white.png")
    from PIL import Image
    for lang in ("en", "ar"):
        im = Image.open(ROOT / "brand" / "screenshots" / f"dashboard_{lang}_desktop.png").convert("RGB")
        im.thumbnail((1072, 1072)); im.save(img / f"hero_{lang}.png", optimize=True)
    made = []
    for lang in ("en", "ar"):
        for mode in ("sample", "template"):
            html, txt = newsletter(reg, data, lang, mode)
            f = out / f"newsletter_{lang}_{mode}.html"; f.write_text(html, encoding="utf-8")
            f.with_suffix(".txt").write_text(txt, encoding="utf-8"); made.append(f)
            reg.row(asset=f"E-mail newsletter — {lang.upper()} — {mode}", category="email-newsletter", language=lang.upper(), dimensions="600 px, responsive to 320 px",
                    editable_source=f"{reg.rel(f)}; {reg.rel(f.with_suffix('.txt'))}",
                    exports=[reg.p("previews", "email", f"{f.stem}_600.png"), reg.p("previews", "email", f"{f.stem}_375.png")],
                    status="Complete — sample (not sent)" if mode == "sample" else "Complete — template with merge tags",
                    notes="No tracking. Unsubscribe/preferences are merge-tag placeholders. Images must be hosted before sending.")
    return made

def build(reg, data):
    if not (reg.out / "editable" / "office" / "assets" / "logo_full-colour.png").exists():
        a = reg.p("editable", "office", "assets", "x").parent
        for v in ("full-colour", "reversed"):
            gen_office_assets.logo_png(v, a / f"logo_{'reversed-white' if v == 'reversed' else v}.png")
    rec = receipt(reg, data)
    sig = signatures(reg, data)
    news = newsletters(reg, data)
    jobs = {"receipts": [{"html": str(f), "name": f.stem, "widths": [72, 64, 48] if n == "sample" else [72]} for n, f in rec.items()],
            "shots": [{"html": str(f), "png": str(reg.p("previews", "email", f"{f.stem}.png")), "width": 640} for f in sig]
                     + [{"html": str(f), "png": str(reg.p("previews", "email", f"{f.stem}_{w}.png")), "width": w, "full": True} for f in news for w in (600, 375)],
            "pdf_dir": str(reg.p("exports", "pdf", "receipt", "x").parent), "png_dir": str(reg.p("previews", "receipt", "x").parent)}
    pj = reg.p("qa", "html-jobs.json"); pj.write_text(json.dumps(jobs, indent=1), encoding="utf-8")
    subprocess.run(["node", str(HERE / "render_html.mjs"), str(pj)], check=True)
    for n, f in rec.items():
        ws = [72, 64, 48] if n == "sample" else [72]
        reg.row(asset=f"Thermal receipt 80 mm — {n}", category="receipt", language="AR+EN", dimensions="80 mm paper, printable 72/64/48 mm",
                editable_source=f"{reg.rel(f)}; editable/receipt/receipt.css; editable/receipt/receipt.js",
                exports=[reg.p("exports", "pdf", "receipt", f"{f.stem}_{w}mm.pdf") for w in ws],
                status="Complete — sample (SAMPLE — NOT FOR ISSUE)" if n.startswith("sample") else "Complete — blank template",
                notes="Totals computed by receipt.js in halalas; tested by scripts/tests/receipt.test.mjs. QR is a labelled placeholder only.")
