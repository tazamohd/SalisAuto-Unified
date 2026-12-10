"""Update status cells in the MVP work sheet, preserving everything else.

usage: update_sheet.py <xlsx> <updates.json>
updates.json: {"ensure_columns": ["Status", "Evidence"], "backup": "Book1_backup.xlsx",
               "cells": {"D2": {"text": "...", "link": "file:///..."}}}
The backup is made once, next to the file, and never overwritten.
"""
import json, os, shutil, sys
from copy import copy
from openpyxl import load_workbook
from openpyxl.styles import Font
from openpyxl.utils import get_column_letter

path, spec_path = sys.argv[1], sys.argv[2]
spec = json.load(open(spec_path, encoding="utf-8"))

backup = spec.get("backup")
if backup:
    target = os.path.join(os.path.dirname(path), backup)
    if not os.path.exists(target):
        shutil.copy2(path, target)

wb = load_workbook(path)
ws = wb["Sheet1"]
before = {(c.row, c.column): c.value for row in ws.iter_rows(min_row=1, max_row=ws.max_row, max_col=3) for c in row}

headers = spec.get("ensure_columns")
if headers:
    last = ws.max_column
    for offset, title in enumerate(headers, start=1):
        col = last + offset
        head = ws.cell(row=1, column=col, value=title)
        head._style = copy(ws.cell(row=1, column=3)._style)
        for r in range(2, ws.max_row + 1):
            ws.cell(row=r, column=col)._style = copy(ws.cell(row=r, column=3)._style)
        ws.column_dimensions[get_column_letter(col)].width = spec.get("widths", {}).get(title, 40)

for coord, item in spec["cells"].items():
    cell = ws[coord]
    cell.value = item["text"]
    if item.get("unlink"):
        cell.hyperlink = None
        cell._style = copy(ws.cell(row=cell.row, column=3)._style)
    if item.get("link"):
        cell.hyperlink = item["link"]
        cell.font = Font(name=cell.font.name, size=cell.font.size, bold=cell.font.bold, color="0563C1", underline="single")

wb.save(path)

# Verify: the original three columns are byte-for-byte the same text, and the new cells hold what was written.
ws2 = load_workbook(path)["Sheet1"]
for (r, c), value in before.items():
    assert ws2.cell(row=r, column=c).value == value, f"original cell r{r}c{c} changed"
for coord, item in spec["cells"].items():
    assert ws2[coord].value == item["text"], f"{coord} not written"
print(f"ok: {len(spec['cells'])} cells written; original A:C unchanged ({len(before)} cells); dims {ws2.dimensions}")
