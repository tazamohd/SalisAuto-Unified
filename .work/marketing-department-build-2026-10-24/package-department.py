"""Package this task's deliverables and retained work without touching source files.

Usage: python package-department.py --root ABSOLUTE_WORKSPACE_ROOT
The ZIP preserves outputs/ and .work/ relative layout for internal links.
"""
from __future__ import annotations
import argparse
import ast
import csv
import hashlib
import io
import json
import zipfile
from pathlib import Path

TASK = "marketing-department-build-2026-10-24"
REQUIRED = [
    "01-business-mandate.md", "02-buyer-research.md",
    "03-positioning-pricing-offer.md", "04-brand-evidence-governance.md",
    "05-acquisition-sales-foundation.md", "06-sales-content-kit.md",
    "07-controlled-launch.md", "08-measurement-economics.md",
    "09-onboarding-retention-proof.md", "10-scale-capacity-playbook.md",
    "START-HERE.md", "execution-backlog.csv", "OWNER-LAUNCH-DECISIONS.md",
]


def validate(path: Path) -> None:
    if not path.is_file() or path.stat().st_size == 0:
        raise ValueError(f"Missing or empty deliverable: {path}")
    ext = path.suffix.lower()
    if ext in {".md", ".txt", ".csv", ".json", ".py", ".js"}:
        text = path.read_text(encoding="utf-8-sig")
        if not text.strip():
            raise ValueError(f"Blank text file: {path}")
        if ext == ".json":
            json.loads(text)
        elif ext == ".csv":
            rows = list(csv.reader(io.StringIO(text)))
            if not rows or not all(rows[0]):
                raise ValueError(f"Missing CSV headers: {path}")
            if any(len(row) != len(rows[0]) for row in rows[1:] if row):
                raise ValueError(f"CSV column-count mismatch: {path}")
        elif ext == ".py":
            ast.parse(text, filename=str(path))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, required=True)
    args = parser.parse_args()
    root = args.root.resolve(strict=True)
    output = root / "outputs" / TASK
    work = root / ".work" / TASK
    archive = output / "SalisAuto-Marketing-Department-All-Work.zip"
    manifest_path = output / "DELIVERABLE-MANIFEST.json"
    for filename in REQUIRED:
        validate(output / filename)
    files = sorted(
        p for directory in (output, work) for p in directory.rglob("*")
        if p.is_file() and p != manifest_path
        and p.suffix.lower() not in {".zip", ".tmp", ".pyc"}
        and "__pycache__" not in p.parts
        and p.stat().st_size > 0
    )
    entries = []
    for path in files:
        if path.is_relative_to(output):
            validate(path)
        data = path.read_bytes()
        entries.append({"path": path.relative_to(root).as_posix(),
                        "bytes": len(data),
                        "sha256": hashlib.sha256(data).hexdigest()})
    manifest = {
        "status": "prepared_internal_artifacts_not_live_department",
        "scope": "Ten original workstreams; retained source notes and first-pass recovery records included",
        "files": entries,
        "excluded": "Interrupted .tmp files, bytecode, empty files, and old ZIPs remain on device but are not bundled",
        "limitation": "File structure and archive checks do not establish product readiness, marketing approvals, live delivery, factual accuracy, or business results",
    }
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED) as bundle:
        for path in files + [manifest_path]:
            bundle.write(path, arcname=path.relative_to(root).as_posix())
    with zipfile.ZipFile(archive) as bundle:
        invalid = bundle.testzip()
        if invalid:
            raise ValueError(f"ZIP integrity failure: {invalid}")
        if len(bundle.namelist()) != len(files) + 1:
            raise ValueError("ZIP member count differs from manifest")
    print(json.dumps({"status": "file_structure_and_zip_integrity_checked",
                      "files": len(files), "required_artifacts": len(REQUIRED),
                      "archive": str(archive), "archive_bytes": archive.stat().st_size}, indent=2))


if __name__ == "__main__":
    main()
