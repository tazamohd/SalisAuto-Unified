"""Regeneration test: modified data → separate output dir; verify the new values flow through
and the delivered package is not touched.   python3 scripts/tests/regen_test.py"""
import hashlib, json, shutil, subprocess, sys, tempfile, csv
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
def h(p): return hashlib.sha256(p.read_bytes()).hexdigest()
watch = [ROOT / "editable/vector/business/business-card/business-card_en_sample.svg", ROOT / "editable/office/word/invoice_sample.docx",
         ROOT / "editable/receipt/receipt-80mm_sample.html", ROOT / "editable/vector/business/door-vinyl/door-hours-vinyl_printed_sample.svg"]
before = {str(p): h(p) for p in watch}
tmp = Path(tempfile.mkdtemp(prefix="regen-"))
data = tmp / "data"; shutil.copytree(ROOT / "data", data)
co = json.loads((data / "company.sample.json").read_text())
co["legal"]["legal_name_en"] = "REGEN TEST Trading Co."; co["legal"]["cr_number"] = "0012345678"
(data / "company.sample.json").write_text(json.dumps(co, ensure_ascii=False, indent=1))
rows = list(csv.DictReader(open(data / "staff.sample.csv", encoding="utf-8")))
rows[0]["name_en"] = "Regen Q. Tester"
with open(data / "staff.sample.csv", "w", encoding="utf-8", newline="") as f:
    w = csv.DictWriter(f, fieldnames=rows[0].keys()); w.writeheader(); w.writerows(rows)
hrs = json.loads((data / "business-hours.sample.json").read_text()); hrs["days"][0]["open"] = "07:15"
(data / "business-hours.sample.json").write_text(json.dumps(hrs, ensure_ascii=False, indent=1))
out = tmp / "out"
r = subprocess.run([sys.executable, str(ROOT / "scripts/build.py"), "--data", str(data), "--out", str(out), "--only", "business", "office", "html"],
                   capture_output=True, text=True)
from docx import Document
card = (out / "editable/vector/business/business-card/business-card_en_sample.svg").read_text()
vinyl = (out / "editable/vector/business/door-vinyl/door-hours-vinyl_printed_sample.svg").read_text()
d = Document(out / "editable/office/word/invoice_sample.docx")
hdr = " ".join(p.text for s in d.sections for p in s.header.paragraphs) + " ".join(c.text for s in d.sections for t in s.header.tables for r in t.rows for c in r.cells for p in c.paragraphs)
rec = (out / "editable/receipt/receipt-80mm_sample.html").read_text()
checks = {
    "build_ok": r.returncode == 0,
    "staff name on business card": "Regen Q. Tester" in card,
    "hours on door vinyl": "07:15" in vinyl,
    "legal name in Word invoice header": "REGEN TEST Trading Co." in hdr,
    "CR keeps leading zeros in Word header": "0012345678" in hdr,
    "legal name in receipt": "REGEN TEST Trading Co." in rec,
    "rendered PDF exists": (out / "exports/pdf/print/business/business-card_en_sample.pdf").exists(),
    "delivered package untouched": all(h(Path(p)) == v for p, v in before.items()),
}
report = ["# Regeneration test", "", f"Temporary data and output: `{tmp}` (outside the package).", "",
          "Changes: legal name → `REGEN TEST Trading Co.`, CR → `0012345678` (leading zeros), staff #1 → `Regen Q. Tester`, Saturday opens `07:15`.", "",
          "| Check | Result |", "|---|---|"] + [f"| {k} | {'PASS' if v else 'FAIL'} |" for k, v in checks.items()]
(ROOT / "qa/regen-test.md").write_text("\n".join(report) + "\n")
print("\n".join(report)); print(r.stdout[-300:], r.stderr[-1500:] if r.returncode else "")
sys.exit(0 if all(checks.values()) else 1)
