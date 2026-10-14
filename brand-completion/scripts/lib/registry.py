"""Output registry: every generator records its masters, render jobs and deliverable rows."""
from __future__ import annotations
import json
from pathlib import Path

class Registry:
    def __init__(self, out: Path):
        self.out = Path(out)
        self.jobs: list[dict] = []
        self.rows: list[dict] = []

    def p(self, *parts) -> Path:
        q = self.out.joinpath(*parts); q.parent.mkdir(parents=True, exist_ok=True); return q

    def rel(self, p) -> str:
        try:
            return str(Path(p).relative_to(self.out))
        except ValueError:
            return str(p)

    def vector(self, svg_path: Path, name: str, *, category: str, lang: str, dims: str,
               print_item=True, status="Complete — sample/proof", dpi=300, maxPx=8000,
               preview=True, png=True, notes="", proof=True, transparent=False, pdf=True, scale=1, previewPx=None):
        """Register an SVG master and its exports."""
        job = {"svg": str(svg_path)}
        exports = []
        if print_item:
            job["pdf"] = str(self.p("exports", "pdf", "print", category, f"{name}.pdf"))
            exports.append(job["pdf"])
            if proof:
                job["proof"] = str(self.p("exports", "pdf", "proof", category, f"{name}_proof.pdf"))
                exports.append(job["proof"])
        elif pdf:
            job["pdf"] = str(self.p("exports", "pdf", category, f"{name}.pdf"))
            exports.append(job["pdf"])
        if png:
            job["png"] = str(self.p("exports", "png", category, f"{name}.png"))
            job["dpi"], job["maxPx"], job["scale"] = dpi, maxPx, scale
            exports.append(job["png"])
        if preview:
            job["preview"] = str(self.p("previews", category, f"{name}.png"))
        if previewPx:
            job["previewPx"] = previewPx
        if transparent:
            job["transparent"] = True
        self.jobs.append(job)
        self.rows.append({"asset": name, "category": category, "language": lang, "dimensions": dims,
                          "editable_source": self.rel(svg_path),
                          "exports": "; ".join(self.rel(e) for e in exports),
                          "status": status, "notes": notes})

    def row(self, **kw):
        kw.setdefault("notes", "")
        kw["editable_source"] = self.rel(kw["editable_source"]) if kw.get("editable_source") else ""
        kw["exports"] = "; ".join(self.rel(e) for e in kw.get("exports", []))
        self.rows.append(kw)

    def save_jobs(self, path: Path):
        Path(path).write_text(json.dumps(self.jobs, indent=1), encoding="utf-8")
