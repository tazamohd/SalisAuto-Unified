"""Presentation mockups (3840x2160) built from the rendered assets themselves."""
from common import page, logo, pattern, CO

CAT = "12_mockups"
W, H = 1920, 1080
O = "../../out"

def img(rel, css): return f'<img src="{O}/{rel}" style="position:absolute;display:block;{css}">'
SH = "box-shadow:0 2px 3px rgba(10,20,40,.18),0 18px 40px rgba(10,20,40,.22),0 40px 80px rgba(10,20,40,.12)"
DESK = ('<div class="fill" style="background:radial-gradient(ellipse 90% 80% at 40% 30%,#EEF1F5 0%,#D9DEE6 60%,#C9D0DA 100%)"></div>'
        '<div class="fill" style="opacity:.35;background-image:radial-gradient(rgba(0,0,0,.06) 1px,transparent 1px);background-size:6px 6px"></div>')
NAVYDESK = ('<div class="fill" style="background:radial-gradient(ellipse 90% 80% at 40% 30%,#1B3358 0%,#0B1F3B 65%,#081629 100%)"></div>')

def caption(t_en, t_ar, dark=False):
    c = "#9DB4D6" if dark else "#516079"
    return (f'<div class="abs row" style="left:70px;right:70px;bottom:44px;justify-content:space-between;font-size:20px;color:{c}">'
            f'<span class="eyebrow" style="font-size:16px">SALIS AUTO · {t_en}</span><span style="font-family:var(--fa);font-weight:600">{t_ar}</span></div>')

def business_cards():
    b = "01_stationery/business-card_90x50mm"
    body = (DESK + img(f"{b}_front_navy_en_300dpi.png", f"left:330px;top:250px;width:640px;transform:rotate(-8deg);{SH};border-radius:6px")
            + img(f"{b}_back_en_300dpi.png", f"left:880px;top:420px;width:640px;transform:rotate(6deg);{SH};border-radius:6px")
            + img(f"{b}_front_white_en_300dpi.png", f"left:1180px;top:130px;width:560px;transform:rotate(-2deg);{SH};border-radius:6px;clip-path:inset(1.5% round 6px)")
            + caption("Business cards", "بطاقات العمل"))
    page(CAT, "mockup_business-cards_en", W, H, body, formats=("png",), scale=2)
    body = (NAVYDESK + img(f"{b}_front_navy_ar_300dpi.png", f"left:300px;top:300px;width:640px;transform:rotate(7deg);{SH.replace('.22', '.5')};border-radius:6px")
            + img(f"{b}_back_ar_300dpi.png", f"left:940px;top:260px;width:680px;transform:rotate(-5deg);{SH.replace('.22', '.5')};border-radius:6px")
            + caption("Business cards · Arabic", "بطاقات العمل · عربي", True))
    page(CAT, "mockup_business-cards_ar", W, H, body, lang="ar", formats=("png",), scale=2)

def stationery_flatlay():
    s = "01_stationery/"
    body = (DESK + img(f"{s}letterhead_A4_en_300dpi.png", f"left:220px;top:70px;width:640px;transform:rotate(-3deg);{SH}")
            + img(f"{s}envelope_DL_220x110mm_en_300dpi.png", f"left:900px;top:120px;width:760px;transform:rotate(4deg);{SH}")
            + img(f"{s}compliment-slip_210x99mm_en_300dpi.png", f"left:980px;top:560px;width:620px;transform:rotate(-4deg);{SH}")
            + img(f"{s}business-card_90x50mm_front_navy_en_300dpi.png", f"left:720px;top:700px;width:330px;transform:rotate(12deg);{SH};border-radius:4px")
            + img(f"{s}business-card_90x50mm_back_en_300dpi.png", f"left:600px;top:760px;width:330px;transform:rotate(-8deg);{SH};border-radius:4px")
            + caption("Stationery", "القرطاسية"))
    page(CAT, "mockup_stationery-flatlay", W, H, body, formats=("png",), scale=2)
    body = (DESK + img(f"{s}invoice_A4_tax-invoice_bilingual_300dpi.png", f"left:300px;top:60px;width:620px;transform:rotate(-2deg);{SH}")
            + img(f"{s}letterhead_A4_ar_300dpi.png", f"left:1000px;top:90px;width:600px;transform:rotate(3deg);{SH}")
            + img(f"{s}company-stamp_40mm_blue_600dpi.png", f"left:760px;top:640px;width:300px;mix-blend-mode:multiply;transform:rotate(-14deg);opacity:.9")
            + caption("Invoice & letterhead", "الفاتورة والورق الرسمي"))
    page(CAT, "mockup_invoice-letterhead", W, H, body, formats=("png",), scale=2)

def shopfront():
    body = ('<div class="fill" style="background:linear-gradient(180deg,#BFD3EA 0%,#E4ECF5 55%)"></div>'
            '<div class="abs" style="left:0;right:0;top:760px;bottom:0;background:linear-gradient(180deg,#9AA3AF,#7D8794)"></div>'
            '<div class="abs" style="left:160px;right:160px;top:170px;height:600px;background:#E8EAEE;box-shadow:0 30px 60px rgba(0,0,0,.25)"></div>'
            + img("03_signage/shopfront-fascia_3000x1000mm_bilingual_60dpi.png", "left:210px;top:200px;width:1500px;height:170px;object-fit:cover;box-shadow:0 12px 30px rgba(0,0,0,.35)")
            + "".join(f'<div class="abs" style="left:{250 + i * 360}px;top:410px;width:320px;height:360px;background:linear-gradient(160deg,rgba(40,70,110,.85),rgba(20,40,70,.95));border:8px solid #3A4250"></div>' for i in range(4))
            + '<div class="abs" style="left:970px;top:410px;width:320px;height:360px;background:linear-gradient(160deg,#2C3E57,#1B2A3F);border:8px solid #3A4250"></div>'
            + img("03_signage/door-vinyl_opening-hours_500x700mm_150dpi.png", "left:1040px;top:470px;width:130px;opacity:.95")
            + img("03_signage/blade-sign_round_600mm_en_100dpi.png", "left:1660px;top:390px;width:190px;border-radius:50%;box-shadow:0 10px 20px rgba(0,0,0,.35)")
            + '<div class="abs" style="left:1740px;top:380px;width:40px;height:14px;background:#3A4250"></div>'
            + caption("Shopfront", "واجهة المحل"))
    page(CAT, "mockup_shopfront", W, H, body, formats=("png",), scale=2)

def rollups():
    def stand(x, file, w, h):
        return (img(f"03_signage/{file}", f"left:{x}px;top:{900 - h}px;width:{w}px;height:{h}px;box-shadow:12px 0 30px rgba(0,0,0,.18)")
                + f'<div class="abs" style="left:{x - 16}px;top:900px;width:{w + 32}px;height:34px;border-radius:6px;background:linear-gradient(180deg,#C9CED6,#8E96A3)"></div>'
                + f'<div class="abs" style="left:{x - 40}px;top:930px;width:{w + 80}px;height:26px;border-radius:50%;background:rgba(0,0,0,.18);filter:blur(10px)"></div>')
    body = ('<div class="fill" style="background:linear-gradient(180deg,#F4F6F9 0%,#E6EAF0 78%,#D5DAE2 78%,#C8CED8 100%)"></div>'
            + stand(430, "roll-up_850x2000mm_en_100dpi.png", 340, 800) + stand(900, "roll-up_850x2000mm_ar_100dpi.png", 340, 800)
            + stand(1380, "x-banner_600x1600mm_en_120dpi.png", 250, 667) + caption("Roll-up & X-banner", "الستاندات"))
    page(CAT, "mockup_rollups", W, H, body, formats=("png",), scale=2)

TEE = "M150 40 L230 10 Q260 55 300 55 Q340 55 370 10 L450 40 L560 140 L490 230 L440 190 L440 560 L160 560 L160 190 L110 230 L40 140 Z"
def apparel():
    tee = lambda x, col, art, aw, ay: (f'<svg class="abs" style="left:{x}px;top:230px;filter:drop-shadow(0 25px 30px rgba(0,0,0,.25))" width="600" height="600" viewBox="0 0 600 600">'
                                       f'<path d="{TEE}" fill="{col}"/><path d="{TEE}" fill="url(#fold)" opacity=".5"/>'
                                       f'<defs><linearGradient id="fold" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".18"/><stop offset=".5" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity=".2"/></linearGradient></defs></svg>'
                                       + img(f"04_merch/{art}", f"left:{x + 300 - aw / 2}px;top:{230 + ay}px;width:{aw}px"))
    body = (DESK + tee(180, "#0B1F3B", "tshirt_front-chest_dark-garment_100x60mm_300dpi.png", 120, 150)
            + tee(700, "#F6F7F9", "tshirt_back_300x180mm_300dpi.png", 250, 170)
            # mug
            + '<div class="abs" style="left:1390px;top:560px;width:300px;height:340px;border-radius:14px 14px 40px 40px;overflow:hidden;box-shadow:0 30px 40px rgba(0,0,0,.25)">'
            + img("04_merch/mug-wrap_200x85mm_300dpi.png", "left:-60px;top:0;height:340px;width:auto")
            + '<div class="fill" style="background:linear-gradient(90deg,rgba(0,0,0,.35),rgba(255,255,255,.12) 35%,rgba(0,0,0,.05) 60%,rgba(0,0,0,.45))"></div></div>'
            + '<div class="abs" style="left:1665px;top:620px;width:110px;height:180px;border:26px solid #0B1F3B;border-left:none;border-radius:0 70px 70px 0"></div>'
            + caption("Apparel & mug", "الملابس والأكواب"))
    page(CAT, "mockup_apparel-mug", W, H, body, formats=("png",), scale=2)

def devices():
    phone = lambda x, rel, rot: (f'<div class="abs" style="left:{x}px;top:110px;width:400px;height:820px;border-radius:60px;background:#0E1117;padding:16px;transform:rotate({rot}deg);box-shadow:0 40px 80px rgba(0,0,0,.35)">'
                                 f'<div style="width:100%;height:100%;border-radius:46px;overflow:hidden;position:relative">{img(rel, "left:0;top:0;width:100%;height:100%;object-fit:cover")}</div></div>')
    body = (DESK + phone(260, "07_post-templates/announcement_story_1080x1920_en.png", -6) + phone(720, "07_post-templates/zatca_story_1080x1920_ar.png", 4)
            + f'<div class="abs" style="left:1240px;top:300px;width:520px;height:520px;border-radius:115px;overflow:hidden;box-shadow:0 30px 60px rgba(0,0,0,.3)">'
            + img("05_social-profiles/profile_navy_en_master_2048x2048.png", "left:0;top:0;width:100%") + '</div>'
            + caption("Stories & app icon", "القصص وأيقونة التطبيق"))
    page(CAT, "mockup_phone-stories", W, H, body, formats=("png",), scale=2)
    body = (NAVYDESK + '<div class="abs" style="left:260px;top:120px;width:1400px;height:820px;border-radius:30px 30px 0 0;background:#1A1E26;padding:26px 26px 40px;box-shadow:0 40px 80px rgba(0,0,0,.45)">'
            + '<div style="position:relative;width:100%;height:100%;overflow:hidden;border-radius:8px">' + img("06_covers/website-hero_1920x1080_en@2x.png", "left:0;top:0;width:100%;height:100%;object-fit:cover") + '</div></div>'
            + '<div class="abs" style="left:170px;top:940px;width:1580px;height:34px;border-radius:0 0 30px 30px;background:linear-gradient(180deg,#C7CCD4,#8D949F)"></div>'
            + caption("Website hero", "واجهة الموقع", True))
    page(CAT, "mockup_laptop-website", W, H, body, formats=("png",), scale=2)

def vehicle():
    van = ("M120 520 L120 260 Q125 200 185 190 L1080 190 Q1150 192 1190 250 L1330 420 Q1360 440 1400 450 L1540 470 Q1600 480 1600 540 L1600 640 L120 640 Z")
    body = ('<div class="fill" style="background:linear-gradient(180deg,#E9EEF4 0%,#DDE3EB 70%,#AEB6C1 70%,#9AA3AF 100%)"></div>'
            f'<svg class="abs" style="left:160px;top:190px;filter:drop-shadow(0 30px 30px rgba(0,0,0,.25))" width="1700" height="760" viewBox="0 0 1700 760">'
            f'<path d="{van}" fill="#F7F8FA" stroke="#C9CED6" stroke-width="4"/>'
            '<path d="M1110 230 L1180 230 L1310 410 L1110 410 Z" fill="#2C3E57"/>'
            '<rect x="120" y="585" width="1480" height="55" fill="#0B1F3B"/><rect x="120" y="578" width="1480" height="10" fill="url(#g)"/>'
            '<defs><linearGradient id="g"><stop offset="0" stop-color="#0A5ED7"/><stop offset="1" stop-color="#0BB3FF"/></linearGradient></defs>'
            + "".join(f'<circle cx="{cx}" cy="650" r="95" fill="#1A1E26"/><circle cx="{cx}" cy="650" r="45" fill="#8D949F"/>' for cx in (390, 1330)) + '</svg>'
            + img("03_signage/vehicle-door-decal_600x400mm_en_100dpi.png", "left:420px;top:330px;width:540px;mix-blend-mode:multiply")
            + caption("Service van", "مركبة الخدمة"))
    page(CAT, "mockup_service-van", W, H, body, formats=("png",), scale=2)

def wayfinding():
    body = ('<div class="fill" style="background:linear-gradient(180deg,#F1F3F6,#E3E7ED)"></div>'
            + img("03_signage/wayfinding_reception_600x200mm_150dpi.png", f"left:250px;top:180px;width:720px;{SH}")
            + img("03_signage/wayfinding_service-bays_600x200mm_150dpi.png", f"left:250px;top:450px;width:720px;{SH}")
            + img("03_signage/wayfinding_cashier_600x200mm_150dpi.png", f"left:250px;top:720px;width:720px;{SH}")
            + img("03_signage/service-bay-sign_03_1200x400mm_100dpi.png", f"left:1060px;top:260px;width:680px;{SH}")
            + img("01_stationery/id-badge_CR80_54x85.6mm_front_300dpi.png", f"left:1280px;top:560px;width:240px;border-radius:10px;{SH};transform:rotate(-4deg)")
            + caption("Wayfinding & ID badge", "اللافتات الإرشادية وبطاقة الموظف"))
    page(CAT, "mockup_wayfinding-badge", W, H, body, formats=("png",), scale=2)

def social_grid():
    subj = ["announcement", "feature", "stat", "tip", "zatca", "testimonial", "before-after", "brand-statement", "faq"]
    cells = "".join(f'<img src="{O}/07_post-templates/{s}_portrait_1080x1350_en.png" style="width:100%;display:block">' for s in subj)
    body = (DESK + f'<div class="abs" style="left:640px;top:40px;width:640px;height:1000px;background:#fff;border-radius:28px;overflow:hidden;{SH}">'
            f'<div class="row" style="gap:26px;padding:34px 30px 20px"><img src="{O}/05_social-profiles/profile_navy_en_instagram_320x320.png" style="width:110px;border-radius:50%">'
            f'<div><div class="disp" style="font-size:26px">salisauto</div><div class="mu" style="font-size:17px;margin-top:4px">{CO["tag_en"]}</div>'
            f'<div style="font-family:var(--fa);font-size:17px;margin-top:2px">{CO["tag_ar"]}</div></div></div>'
            f'<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:3px">{cells}</div></div>'
            + caption("Social feed", "حسابات التواصل"))
    page(CAT, "mockup_social-feed", W, H, body, formats=("png",), scale=2)

def build():
    business_cards(); stationery_flatlay(); shopfront(); rollups(); apparel(); devices(); vehicle(); wayfinding(); social_grid()
