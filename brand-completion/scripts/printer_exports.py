"""Printer exports for the SAMPLE print masters (business, customer, event):

* exports/outlined/<cat>/<name>_outlined.pdf — text converted to paths (Inkscape), Guides layer
  removed. A convenience copy for printers who cannot handle fonts; the SVG master keeps live text.
* exports/cmyk/<cat>/<name>_CMYK-proof_ArtifexSWOP.pdf — soft proof converted with Ghostscript to
  DeviceCMYK using the named profile "Artifex CMYK SWOP Profile" (default_cmyk.icc). NOT a press
  separation: the printer must convert with their own profile.

    python3 scripts/printer_exports.py [--cats business customer event]
"""
from __future__ import annotations
import argparse, json, re, subprocess, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ICC = "/usr/share/color/icc/ghostscript/default_cmyk.icc"
ICC_NAME = "Artifex CMYK SWOP Profile (Ghostscript default_cmyk.icc)"

def strip_guides(svg: str) -> str:
    return re.sub(r'<g id="layer-guides".*?</g>\n</svg>', "</svg>", svg, flags=re.S)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--cats", nargs="*", default=["business", "customer", "event"]); a = ap.parse_args()
    log = []
    for cat in a.cats:
        for svg in sorted((ROOT / "editable" / "vector" / cat).rglob("*.svg")):
            if "_sample" not in svg.stem:
                continue
            name = svg.stem
            out_o = ROOT / "exports" / "outlined" / cat / f"{name}_outlined.pdf"; out_o.parent.mkdir(parents=True, exist_ok=True)
            with tempfile.NamedTemporaryFile("w", suffix=".svg", delete=False, dir=svg.parent, prefix=".outline-") as t:
                t.write(strip_guides(svg.read_text(encoding="utf-8"))); tmp = Path(t.name)
            r = subprocess.run(["inkscape", str(tmp), "--export-type=pdf", "--export-text-to-path", f"--export-filename={out_o}"],
                               capture_output=True, text=True, timeout=300)
            tmp.unlink(missing_ok=True)
            src_pdf = ROOT / "exports" / "pdf" / "print" / cat / f"{name}.pdf"
            out_c = ROOT / "exports" / "cmyk" / cat / f"{name}_CMYK-proof_ArtifexSWOP.pdf"; out_c.parent.mkdir(parents=True, exist_ok=True)
            g = subprocess.run(["gs", "-q", "-dSAFER", "-dBATCH", "-dNOPAUSE", "-sDEVICE=pdfwrite", "-dCompatibilityLevel=1.6",
                                "-sColorConversionStrategy=CMYK", "-sProcessColorModel=DeviceCMYK", f"-sOutputICCProfile={ICC}",
                                f"-sOutputFile={out_c}", str(src_pdf)], capture_output=True, text=True, timeout=300)
            log.append({"svg": str(svg.relative_to(ROOT)), "outlined": str(out_o.relative_to(ROOT)) if out_o.exists() else None,
                        "outlined_rc": r.returncode, "cmyk": str(out_c.relative_to(ROOT)) if out_c.exists() else None, "cmyk_rc": g.returncode,
                        "profile": ICC_NAME})
            print(f"{name}: outlined rc={r.returncode} cmyk rc={g.returncode}")
    (ROOT / "qa" / "printer-exports.json").write_text(json.dumps(log, indent=1), encoding="utf-8")

if __name__ == "__main__":
    main()
