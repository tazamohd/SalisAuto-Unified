"""Build the parts-shop catalogue: the readable catalogue and the listing sheet.

    python3 marketing/store/build_catalogue.py

Writes three files next to this script:

  CATALOGUE.md   the hand-built launch catalogue, Arabic first, English beside it
  catalogue.csv  the listing sheet for the Salla storefront, QUOTE_ALL
  catalogue.json the same data for the site page (sites/salisauto/page-store.mjs)

The catalogue is built by hand (owner decision, 2026-10-21): no parts database
(TecDoc or otherwise) sits behind it. Fitment therefore names the model families
we hold parts for, and every dispatch confirms the fitment against the vehicle's
VIN before the part is picked. `oem_ref` and `price_sar` stay empty on purpose:
no manufacturer part number and no price has been confirmed by a supplier yet,
and a price nobody has agreed is not written into a file that goes on sale.

Edit DATA here, then run this script. Never edit the generated files by hand,
and never edit catalogue.csv line by line — it is written with csv.QUOTE_ALL.
"""
from __future__ import annotations

import csv
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent

# ----------------------------------------------------------------------------- data
# sku, brand, category, name_ar, name_en, fits_ar, fits_en, unit, unit_ar,
# riyadh_only, image_shot, notes
DATA = [
    # ---------------------------------------------------------------- BMW
    ("SAL-BMW-FLT-001", "BMW", "Filters · فلاتر",
     "فلتر زيت المحرك", "Engine oil filter",
     "بي إم دبليو 3 و5 و7، إكس3 وإكس5 — محركات البنزين",
     "BMW 3, 5 and 7 Series, X3 and X5 — petrol engines",
     "each", "قطعة", "no",
     "القطعة على خلفية بيضاء مع رقم القطعة مطبوع",
     ""),
    ("SAL-BMW-FLT-002", "BMW", "Filters · فلاتر",
     "فلتر هواء المحرك", "Engine air filter",
     "بي إم دبليو 3 و5، إكس3 وإكس5",
     "BMW 3 and 5 Series, X3 and X5",
     "each", "قطعة", "no",
     "القطعة على خلفية بيضاء مع رقم القطعة مطبوع",
     ""),
    ("SAL-BMW-FLT-003", "BMW", "Filters · فلاتر",
     "فلتر مكيف المقصورة", "Cabin filter",
     "بي إم دبليو 3 و5، إكس3 وإكس5",
     "BMW 3 and 5 Series, X3 and X5",
     "each", "قطعة", "no",
     "القطعة على خلفية بيضاء مع رقم القطعة مطبوع",
     ""),
    ("SAL-BMW-BRK-001", "BMW", "Brakes · فرامل",
     "فحمات فرامل أمامية", "Front brake pads",
     "بي إم دبليو 3 (إي 90 وإف 30)، إكس1 وإكس3",
     "BMW 3 (E90, F30), X1 and X3",
     "set of 4", "طقم ٤", "no",
     "طقم الفحمات كاملاً مع أرقام القطع",
     ""),
    ("SAL-BMW-BRK-002", "BMW", "Brakes · فرامل",
     "فحمات فرامل خلفية", "Rear brake pads",
     "بي إم دبليو 3 (إي 90 وإف 30)، إكس1",
     "BMW 3 (E90, F30), X1",
     "set of 4", "طقم ٤", "no",
     "طقم الفحمات كاملاً مع أرقام القطع",
     ""),
    ("SAL-BMW-BRK-003", "BMW", "Brakes · فرامل",
     "ديسك فرامل أمامي", "Front brake disc",
     "بي إم دبليو 3، إكس3",
     "BMW 3, X3",
     "each", "قطعة", "no",
     "الديسك ووجهه مع رقم القطعة",
     ""),
    ("SAL-BMW-BRK-004", "BMW", "Brakes · فرامل",
     "ديسك فرامل خلفي", "Rear brake disc",
     "بي إم دبليو 3، إكس1",
     "BMW 3, X1",
     "each", "قطعة", "no",
     "الديسك ووجهه مع رقم القطعة",
     ""),
    ("SAL-BMW-ENG-001", "BMW", "Engine · المحرك",
     "زيت محرك 5W-30 — عبوة ٥ لترات", "Engine oil 5W-30 — 5 litre",
     "بي إم دبليو 3 و5، إكس3، إكس5",
     "BMW 3 and 5 Series, X3, X5",
     "5 litre can", "عبوة ٥ لترات", "no",
     "العبوة والكرتون مع الملصق",
     "سائل: لا يُرتجع بعد فتح العبوة"),
    ("SAL-BMW-ENG-002", "BMW", "Engine · المحرك",
     "بواجي إشعال — طقم ٤", "Spark plugs — set of 4",
     "بي إم دبليو 3 و5 (محرك أربعة أسطوانات)",
     "BMW 3 and 5 Series (four-cylinder)",
     "set of 4", "طقم ٤", "no",
     "الطقم كاملاً مع أرقام القطع",
     ""),
    ("SAL-BMW-ENG-003", "BMW", "Engine · المحرك",
     "سائل تبريد — ٢ لتر", "Coolant — 2 litre",
     "بي إم دبليو 3 و5 و7، إكس3 وإكس5",
     "BMW 3, 5 and 7 Series, X3 and X5",
     "2 litre bottle", "عبوة ٢ لتر", "no",
     "العبوة والكرتون مع الملصق",
     "سائل: لا يُرتجع بعد فتح العبوة"),
    ("SAL-BMW-BLT-001", "BMW", "Engine · المحرك",
     "سير محرك متعدد الأخاديد", "Serpentine belt",
     "بي إم دبليو 3 و5، إكس3",
     "BMW 3 and 5 Series, X3",
     "each", "قطعة", "no",
     "السير ملفوفاً مع رقم القطعة",
     ""),
    ("SAL-BMW-FLD-001", "BMW", "Fluids · سوائل",
     "سائل فرامل DOT 4 — لتر", "Brake fluid DOT 4 — 1 litre",
     "بي إم دبليو 3 و5 و7، إكس3 وإكس5",
     "BMW 3, 5 and 7 Series, X3 and X5",
     "1 litre bottle", "عبوة لتر", "no",
     "العبوة والكرتون مع الملصق",
     "سائل: لا يُرتجع بعد فتح العبوة"),
    ("SAL-BMW-WIP-001", "BMW", "Cabin · المقصورة",
     "مسّاحات شجاج — زوج", "Wiper blades — pair",
     "بي إم دبليو 3، إكس3",
     "BMW 3, X3",
     "pair", "زوج", "no",
     "الزوج كاملاً مع أرقام القطع",
     ""),
    ("SAL-BMW-BAT-001", "BMW", "Batteries · بطاريات",
     "بطارية ٧٠ أمبير · ٦٠٠ أمبير", "Battery 70Ah · 600A",
     "بي إم دبليو 3 و5، إكس3 وإكس5",
     "BMW 3 and 5 Series, X3 and X5",
     "each", "قطعة", "yes",
     "البطارية من الأمام مع أرقامها",
     "بطاريات: الرياض فقط عند الإطلاق"),
    # ---------------------------------------------------------------- Toyota
    ("SAL-TYO-FLT-001", "Toyota", "Filters · فلاتر",
     "فلتر زيت المحرك", "Engine oil filter",
     "لاند كروزر، لاند كروزر برادو، هايلكس، كامري",
     "Land Cruiser, Land Cruiser Prado, Hilux, Camry",
     "each", "قطعة", "no",
     "القطعة على خلفية بيضاء مع رقم القطعة مطبوع",
     ""),
    ("SAL-TYO-FLT-002", "Toyota", "Filters · فلاتر",
     "فلتر هواء المحرك", "Engine air filter",
     "لاند كروزر، فورتشنر، هايلكس",
     "Land Cruiser, Fortuner, Hilux",
     "each", "قطعة", "no",
     "القطعة على خلفية بيضاء مع رقم القطعة مطبوع",
     ""),
    ("SAL-TYO-FLT-003", "Toyota", "Filters · فلاتر",
     "فلتر مكيف المقصورة", "Cabin filter",
     "لاند كروزر، لاند كروزر برادو، هايلكس، كامري، كورولا",
     "Land Cruiser, Land Cruiser Prado, Hilux, Camry, Corolla",
     "each", "قطعة", "no",
     "القطعة على خلفية بيضاء مع رقم القطعة مطبوع",
     ""),
    ("SAL-TYO-BRK-001", "Toyota", "Brakes · فرامل",
     "فحمات فرامل أمامية", "Front brake pads",
     "لاند كروزر، لاند كروزر برادو، هايلكس",
     "Land Cruiser, Land Cruiser Prado, Hilux",
     "set of 4", "طقم ٤", "no",
     "طقم الفحمات كاملاً مع أرقام القطع",
     ""),
    ("SAL-TYO-BRK-002", "Toyota", "Brakes · فرامل",
     "فحمات فرامل خلفية", "Rear brake pads",
     "لاند كروزر، لاند كروزر برادو، هايلكس",
     "Land Cruiser, Land Cruiser Prado, Hilux",
     "set of 4", "طقم ٤", "no",
     "طقم الفحمات كاملاً مع أرقام القطع",
     ""),
    ("SAL-TYO-BRK-003", "Toyota", "Brakes · فرامل",
     "ديسك فرامل أمامي", "Front brake disc",
     "لاند كروزر، هايلكس",
     "Land Cruiser, Hilux",
     "each", "قطعة", "no",
     "الديسك ووجهه مع رقم القطعة",
     ""),
    ("SAL-TYO-BRK-004", "Toyota", "Brakes · فرامل",
     "ديسك فرامل خلفي", "Rear brake disc",
     "لاند كروزر، لاند كروزر برادو",
     "Land Cruiser, Land Cruiser Prado",
     "each", "قطعة", "no",
     "الديسك ووجهه مع رقم القطعة",
     ""),
    ("SAL-TYO-ENG-001", "Toyota", "Engine · المحرك",
     "زيت محرك 5W-30 — عبوة ٥ لترات", "Engine oil 5W-30 — 5 litre",
     "لاند كروزر، برادو، هايلكس، كامري، كورولا",
     "Land Cruiser, Prado, Hilux, Camry, Corolla",
     "5 litre can", "عبوة ٥ لترات", "no",
     "العبوة والكرتون مع الملصق",
     "سائل: لا يُرتجع بعد فتح العبوة"),
    ("SAL-TYO-ENG-002", "Toyota", "Engine · المحرك",
     "بواجي إشعال — طقم ٤", "Spark plugs — set of 4",
     "كامري وكورولا وهايلكس (محرك 2.7)",
     "Camry, Corolla and Hilux (2.7 engine)",
     "set of 4", "طقم ٤", "no",
     "الطقم كاملاً مع أرقام القطع",
     ""),
    ("SAL-TYO-ENG-003", "Toyota", "Engine · المحرك",
     "سائل تبريد — ٢ لتر", "Coolant — 2 litre",
     "لاند كروزر، برادو، هايلكس",
     "Land Cruiser, Prado, Hilux",
     "2 litre bottle", "عبوة ٢ لتر", "no",
     "العبوة والكرتون مع الملصق",
     "سائل: لا يُرتجع بعد فتح العبوة"),
    ("SAL-TYO-BLT-001", "Toyota", "Engine · المحرك",
     "طقم سير التوقيت مع الشدّاد", "Timing belt kit with tensioner",
     "هايلكس ولاند كروزر (محرك 2.7 و4.0)",
     "Hilux and Land Cruiser (2.7 and 4.0 engines)",
     "kit", "طقم", "no",
     "محتويات الطقم مرتبة على خلفية بيضاء",
     ""),
    ("SAL-TYO-FLD-001", "Toyota", "Fluids · سوائل",
     "سائل فرامل DOT 4 — لتر", "Brake fluid DOT 4 — 1 litre",
     "كل موديلات تويوتا في الكتالوج",
     "Every Toyota model in this catalogue",
     "1 litre bottle", "عبوة لتر", "no",
     "العبوة والكرتون مع الملصق",
     "سائل: لا يُرتجع بعد فتح العبوة"),
    ("SAL-TYO-WIP-001", "Toyota", "Cabin · المقصورة",
     "مسّاحات شجاج — زوج", "Wiper blades — pair",
     "لاند كروزر، برادو، هايلكس",
     "Land Cruiser, Prado, Hilux",
     "pair", "زوج", "no",
     "الزوج كاملاً مع أرقام القطع",
     ""),
    ("SAL-TYO-BAT-001", "Toyota", "Batteries · بطاريات",
     "بطارية ٧٠ أمبير · ٦٠٠ أمبير", "Battery 70Ah · 600A",
     "لاند كروزر، برادو، هايلكس، كامري",
     "Land Cruiser, Prado, Hilux, Camry",
     "each", "قطعة", "yes",
     "البطارية من الأمام مع أرقامها",
     "بطاريات: الرياض فقط عند الإطلاق"),
]

# The Arabic note on a row, and its English twin. A note with no twin is a note
# that says the same thing in both languages, so it is written once here.
NOTES_EN = {
    "سائل: لا يُرتجع بعد فتح العبوة": "Fluid: not returnable once the packaging is open",
    "بطاريات: الرياض فقط عند الإطلاق": "Batteries: Riyadh only at launch",
}

CSV_FIELDS = [
    "sku", "brand", "category", "name_ar", "name_en", "fits_ar", "fits_en",
    "unit", "unit_ar", "oem_ref", "price_sar", "stock_qty", "riyadh_only",
    "vat_included", "image_shot", "notes",
]


def rows():
    """The catalogue as dicts, in file order."""
    out = []
    for (sku, brand, cat, nar, nen, far, fen, unit, unit_ar, riyadh, shot, notes) in DATA:
        out.append({
            "sku": sku, "brand": brand, "category": cat,
            "name_ar": nar, "name_en": nen, "fits_ar": far, "fits_en": fen,
            "unit": unit, "unit_ar": unit_ar,
            # empty on purpose: not confirmed by a supplier and not agreed by the owner
            "oem_ref": "", "price_sar": "", "stock_qty": "",
            "riyadh_only": riyadh, "vat_included": "yes",
            "image_shot": shot, "notes": notes,
        })
    return out


def write_csv(path: Path):
    with open(path, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=CSV_FIELDS, quoting=csv.QUOTE_ALL)
        w.writeheader()
        w.writerows(rows())


def md_table(header, body):
    out = ["| " + " | ".join(header) + " |",
           "|" + "|".join("---" for _ in header) + "|"]
    out += ["| " + " | ".join(c for c in r) + " |" for r in body]
    return "\n".join(out)


def write_md(path: Path):
    data = rows()
    brands = []
    for r in data:
        if r["brand"] not in brands:
            brands.append(r["brand"])

    parts = [
        "# Parts-shop catalogue — hand-built, launch scope",
        "",
        "Generated by `marketing/store/build_catalogue.py` — edit the data there and re-run; do not",
        "edit this file by hand.",
        "",
        "Owner decision, 2026-10-21: the parts shop is **public from the start**, the launch brands are",
        "**BMW and Toyota**, the launch city is **Riyadh**, and the catalogue is **built by hand** — there",
        "is no parts database behind it (no TecDoc at launch).",
        "",
        "**Two launch brands only.** A brand name in this catalogue identifies the vehicles a part fits.",
        "It is not a partnership, a distributorship or a stock arrangement, and no other brand's logo",
        "appears on any listing, card or design.",
        "",
        "## How fitment works here",
        "",
        "The ranges below are the model families we hold parts for. They are written by hand, so the",
        "exact year, trim and engine variant are confirmed against the vehicle's VIN before the part is",
        "picked and dispatched — the customer is never sent a part that \"looks right\". The manufacturer's",
        "own part number is added per item as the supplier confirms it; the column exists in",
        "`catalogue.csv` and is empty until then.",
        "",
        "**Price and stock are owner inputs.** `catalogue.csv` carries `price_sar` and `stock_qty` as empty",
        "columns on purpose: no price has been agreed and no stock counted yet. Nothing is listed on the",
        "storefront until both are filled, and the displayed price carries VAT.",
        "",
    ]

    for brand in brands:
        items = [r for r in data if r["brand"] == brand]
        parts += [
            f"## {brand} — {len(items)} items",
            "",
            "### العربية",
            "",
            md_table(
                ["رمز القطعة", "القطعة", "تركيبها", "الوحدة", "ملاحظة"],
                [[r["sku"], r["name_ar"], r["fits_ar"], r["unit_ar"], r["notes"] or "—"] for r in items],
            ),
            "",
            "### English",
            "",
            md_table(
                ["SKU", "Part", "Fits", "Unit", "Note"],
                [[f"`{r['sku']}`", r["name_en"], r["fits_en"], r["unit"], NOTES_EN.get(r["notes"], "") or "—"] for r in items],
            ),
            "",
        ]

    parts += [
        "## What is not in the catalogue",
        "",
        "- **No other brands.** Parts for marques other than BMW and Toyota are not carried at launch,",
        "  and the request is answered as \"not yet\" rather than ordered in on the side.",
        "- **No accessories, no tyres, no body panels, no glass.** A catalogue that grows sideways",
        "  before it grows deep is how a shop ends up promising what it cannot deliver.",
        "- **No fitment for a model family we do not list.** \"Send us your plate\" is the answer, and",
        "  it is answered by a person, not a form.",
        "- **No price, no stock count and no manufacturer part number** until a supplier confirms them.",
        "",
        "## Categories covered",
        "",
        md_table(
            ["Category", "الفئة", "Items", "قطع"],
            [
                ["Filters", "فلاتر", str(len([r for r in data if r["category"].startswith("Filters")])), "—"],
                ["Brakes", "فرامل", str(len([r for r in data if r["category"].startswith("Brakes")])), "—"],
                ["Engine and drive", "المحرك والدفع", str(len([r for r in data if r["category"].startswith("Engine")])), "—"],
                ["Fluids", "سوائل", str(len([r for r in data if r["category"].startswith("Fluids")])), "—"],
                ["Cabin", "المقصورة", str(len([r for r in data if r["category"].startswith("Cabin")])), "—"],
                ["Batteries", "بطاريات", str(len([r for r in data if r["category"].startswith("Batteries")])), "—"],
            ],
        ),
        "",
        "## Adding an item",
        "",
        "1. Add the row to `DATA` in `build_catalogue.py` — SKU, both names, both fitment lines, unit,",
        "   photo shot list, note.",
        "2. Run `python3 marketing/store/build_catalogue.py`. It rewrites `CATALOGUE.md` and",
        "   `catalogue.csv`.",
        "3. Have the fitment read by the person who confirms orders, and the Arabic name read aloud by a",
        "   native Saudi speaker, as with every other Arabic line in this programme.",
        "",
    ]
    path.write_text("\n".join(parts) + "\n", encoding="utf-8")


def write_json(path: Path):
    """The same rows for the site page. The site build reads this file, so it is
    committed, and the site workflow watches marketing/store for a change."""
    data = {
        "about": "Hand-built launch catalogue for the SALIS AUTO parts shop. Two brands, Riyadh only. "
                 "Fitment is confirmed against the vehicle's VIN before dispatch; no price and no "
                 "manufacturer part number is published yet.",
        "items": [
            {
                "sku": r["sku"], "brand": r["brand"], "category": r["category"],
                "name_ar": r["name_ar"], "name_en": r["name_en"],
                "fits_ar": r["fits_ar"], "fits_en": r["fits_en"],
                "unit": r["unit"], "unit_ar": r["unit_ar"],
                "riyadh_only": r["riyadh_only"] == "yes",
                "notes": r["notes"], "notes_en": NOTES_EN.get(r["notes"], ""),
            }
            for r in rows()
        ],
    }
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main():
    write_csv(HERE / "catalogue.csv")
    write_json(HERE / "catalogue.json")
    write_md(HERE / "CATALOGUE.md")
    print(f"catalogue: {len(DATA)} items written to CATALOGUE.md, catalogue.csv and catalogue.json")


if __name__ == "__main__":
    main()
