"""Palette sheet, contrast matrix, type specimen, logo-usage sheet (A3 landscape)."""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "logo"))
from common import page, logo, pattern, CO
from sheets import PALETTE, rgb, cmyk, contrast

CAT = "00_foundations"
W, H = 420, 297

def frame(title_en, title_ar, inner, dark=False):
    bg = "var(--navy)" if dark else "#fff"; fg = "#fff" if dark else "var(--ink)"
    return (f'<div class="fill" style="background:{bg};color:{fg}"></div>'
            f'<div class="abs" style="left:20mm;top:16mm;right:20mm;display:flex;justify-content:space-between;align-items:flex-end;border-bottom:.4mm solid {"#1E3A5F" if dark else "var(--line)"};padding-bottom:5mm">'
            f'<div><div class="eyebrow b" style="font-size:8pt">SALIS AUTO · Brand foundations</div><div class="disp" style="font-size:26pt;margin-top:2mm;color:{fg}">{title_en}</div></div>'
            f'<div style="font-family:var(--fa);font-weight:800;font-size:22pt;color:{fg}">{title_ar}</div></div>'
            f'<div class="abs" style="left:20mm;right:20mm;top:44mm;bottom:16mm;color:{fg}">{inner}</div>')

def palette_sheet():
    groups = ""
    for grp, cs in PALETTE:
        cards = ""
        for n, h, t, u in cs:
            light = sum(rgb(h)) > 600
            r, g, b = rgb(h); c, m, y, k = cmyk(h)
            cards += (f'<div style="flex:1;min-width:0;border-radius:2.5mm;overflow:hidden;border:.3mm solid var(--line)">'
                      f'<div style="height:{30 if grp == "Primary" else 18}mm;background:{h}"></div>'
                      f'<div style="padding:2.4mm 2.8mm;font-size:6.6pt;line-height:1.45"><b style="font-size:8pt">{n}</b><br>'
                      f'<span class="mono">{h} · RGB {r} {g} {b}<br>CMYK≈ {c} {m} {y} {k} · --{t}</span><br><span class="mu">{u}</span></div></div>')
        groups += (f'<div style="margin-bottom:5mm"><div class="eyebrow mu" style="font-size:6.5pt;margin-bottom:2mm">{grp}</div>'
                   f'<div style="display:flex;gap:3mm">{cards}</div></div>')
    grad = ('<div style="display:flex;gap:4mm;align-items:center;margin-top:2mm"><div style="flex:1;height:12mm;border-radius:2.5mm;background:var(--grad)"></div>'
            '<div class="mono" style="font-size:7pt;width:120mm">--salis-gradient · linear-gradient(135deg, #0A5ED7 → #0BB3FF)<br>'
            '<span class="mu" style="font-family:var(--fb)">Never green, red, yellow, purple, pink or teal. Blue = success/active; orange = warnings & critical CTAs only. CMYK values are approximations — proof on press.</span></div></div>')
    page(CAT, "colour-palette_A3", W, H, frame("Colour", "الألوان", groups + grad), "mm")

def contrast_sheet():
    keys = [("Navy", "#0B1F3B"), ("Blue", "#0A5ED7"), ("Bright", "#0BB3FF"), ("Orange", "#F97316"), ("White", "#FFFFFF"), ("Neutral 400", "#94A3B8"), ("Page Dark", "#0E1117")]
    head = "".join(f'<th>{n}</th>' for n, _ in keys)
    rows = ""
    for fn, fh in keys:
        cells = ""
        for bn, bh in keys:
            r = contrast(fh, bh)
            grade = "AAA" if r >= 7 else "AA" if r >= 4.5 else "AA large" if r >= 3 else "—"
            cells += f'<td style="background:{bh};color:{fh}"><b style="font-size:10pt">Aa</b><br><span class="mono">{r:.1f} · {grade}</span></td>'
        rows += f'<tr><th style="text-align:start">{fn} text</th>{cells}</tr>'
    tbl = (f'<table style="width:100%;border-collapse:separate;border-spacing:1.5mm;font-size:7pt;text-align:center"><tr><th></th>{head}</tr>{rows}</table>'
           '<p class="mu" style="font-size:7pt;margin-top:3mm">WCAG 2.2 contrast ratios. AA body text needs 4.5:1; large text (≥24px, or ≥18.66px bold) needs 3:1. '
           'Orange carries white text only at large sizes — keep it for short labels and critical actions.</p>')
    page(CAT, "contrast-matrix_A3", W, H, frame("Contrast", "التباين", tbl), "mm",
         extra_css="td{height:22mm;border-radius:2mm;border:.3mm solid var(--line)}th{font-size:7pt;font-weight:600;padding:1mm}")

def type_sheet():
    faces = [("Montserrat", "Display & headings", "var(--fd)", 800, "Workshop Management. Saudi Standard."),
             ("Inter", "All UI and body text", "Inter", 400, "Every change carries actor, before, after and request id."),
             ("Poppins", "Navigation & buttons", "Poppins", 600, "Approve estimate · Post run · Issue invoice"),
             ("JetBrains Mono", "Every number that must align", "var(--fm)", 500, "SAR 12,480.00 · INV-2026-00418 · 1HGBH41JXMN109186"),
             ("Noto Sans Arabic", "All Arabic text", "var(--fa)", 700, "إدارة ورش السيارات. معيار سعودي. كل مساحة عمل، كل فرع، كل ريال.")]
    rows = ""
    for name, role, ff, wt, sample in faces:
        rtl = ' dir="rtl"' if "Arabic" in name else ""
        rows += (f'<div style="display:grid;grid-template-columns:62mm 1fr;gap:8mm;padding:4.5mm 0;border-bottom:.3mm solid var(--line)">'
                 f'<div><div style="font-family:{ff};font-weight:{wt};font-size:15pt">{name}</div><div class="mu" style="font-size:7pt;margin-top:1mm">{role}</div>'
                 f'<div class="mono mu" style="font-size:6pt;margin-top:1mm">{"400 · 500 · 600 · 700 · 800" if name != "JetBrains Mono" else "400 · 500 · 700"}</div></div>'
                 f'<div{rtl} style="font-family:{ff};font-weight:{wt};font-size:{21 if "Mono" not in name else 16}pt;line-height:1.25">{sample}'
                 f'<div style="font-size:8pt;font-weight:400;margin-top:2mm;color:var(--muted)">{"أبجد هوز حطي كلمن سعفص قرشت ٠١٢٣٤٥٦٧٨٩ 0123456789" if rtl else "ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789 &@#%"}</div></div></div>')
    scale = ('<div class="mono mu" style="font-size:6.8pt;margin-top:4mm">UI scale — Display L 32/700 · H1 30/700 · H2 22/500 · H3 17/500 · Body 14/400 (1.5) · Label 12/500 · Caption 11. '
             'Tracking −0.03em on large display; Arabic never tracked.</div>')
    page(CAT, "typography_A3", W, H, frame("Typography", "الخطوط", rows + scale), "mm")

def logo_usage_sheet():
    tiles = ""
    for lang, way, bg, label in (("en", "full-colour", "#fff", "Full colour · light"), ("en", "reversed", "var(--navy)", "Reversed · navy"),
                                 ("ar", "full-colour", "#fff", "Arabic · full colour"), ("ar", "reversed", "var(--navy)", "Arabic · reversed"),
                                 ("en", "mono-navy", "#fff", "One colour · navy"), ("en", "mono-white", "var(--blue)", "One colour · white"),
                                 ("en", "mono-black", "#fff", "One colour · black"), ("en", "reversed", "var(--grad)", "On brand gradient")):
        tiles += (f'<div style="border-radius:2.5mm;border:.3mm solid var(--line);overflow:hidden"><div style="height:42mm;background:{bg};display:grid;place-items:center">{logo(lang, way, "width:52mm")}</div>'
                  f'<div style="font-size:7pt;padding:2mm 3mm">{label}</div></div>')
    rules = ('<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6mm;margin-top:6mm;font-size:7.5pt;line-height:1.5">'
             '<div><b>Clear space</b><br>Keep one pad-to-pill height (≈ ¼ of the logo height) empty on every side.</div>'
             '<div><b>Minimum size</b><br>120 px wide on screen, 30 mm in print. Below that, use the compact lockup from the logo kit.</div>'
             '<div><b>Never</b><br>Recolour outside the palette, add shadows or outlines, rotate further, separate the traces from the pill, or set it on busy photos without a navy scrim.</div></div>')
    page(CAT, "logo-usage_A3", W, H, frame("Logo usage", "استخدام الشعار", f'<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:4mm">{tiles}</div>{rules}'), "mm")

def build():
    palette_sheet(); contrast_sheet(); type_sheet(); logo_usage_sheet()
