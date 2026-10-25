from __future__ import annotations

import json
import os
import subprocess
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).with_name("inventory.json")
SKIP_DIRS = {".git", "node_modules", "dist", "build", "coverage", ".fleet-worktrees", ".venv", "__pycache__"}
TEXT_CODE = {".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".py", ".sql", ".css", ".html", ".java", ".kt", ".swift", ".go", ".rs", ".cs"}

tracked = subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT).decode("utf-8", "replace").split("\0")
tracked = [p for p in tracked if p]
by_top = Counter()
by_ext = Counter()
lines_by_top = Counter()
largest = []
for rel in tracked:
    path = ROOT / rel
    top = rel.split("/")[0]
    by_top[top] += 1
    by_ext[path.suffix.lower() or "[no extension]"] += 1
    try:
        size = path.stat().st_size
        largest.append((size, rel))
        if path.suffix.lower() in TEXT_CODE and size < 5_000_000:
            lines_by_top[top] += sum(1 for _ in path.open("r", encoding="utf-8", errors="ignore"))
    except OSError:
        pass

working_by_top = Counter()
working_sizes = Counter()
ignored_sizes = Counter()
for base, dirs, files in os.walk(ROOT):
    base_path = Path(base)
    rel_base = base_path.relative_to(ROOT)
    for name in list(dirs):
        p = base_path / name
        if name in SKIP_DIRS:
            size = 0
            for sub_base, _, sub_files in os.walk(p):
                for f in sub_files:
                    try:
                        size += (Path(sub_base) / f).stat().st_size
                    except OSError:
                        pass
            ignored_sizes[str((rel_base / name).as_posix())] = size
            dirs.remove(name)
    for name in files:
        p = base_path / name
        rel = p.relative_to(ROOT).as_posix()
        try:
            size = p.stat().st_size
        except OSError:
            continue
        working_by_top[rel.split("/")[0]] += 1
        working_sizes[rel.split("/")[0]] += size

root_files = []
for p in ROOT.iterdir():
    if p.is_file():
        root_files.append({"name": p.name, "bytes": p.stat().st_size, "tracked": p.name in tracked})

result = {
    "root": str(ROOT),
    "tracked_files": len(tracked),
    "tracked_by_top": by_top.most_common(),
    "tracked_by_extension": by_ext.most_common(),
    "approx_code_lines_by_top": lines_by_top.most_common(),
    "largest_tracked_files": [{"bytes": s, "path": p} for s, p in sorted(largest, reverse=True)[:30]],
    "working_files_excluding_heavy_dirs": sum(working_by_top.values()),
    "working_by_top": working_by_top.most_common(),
    "working_bytes_by_top": working_sizes.most_common(),
    "excluded_directory_bytes": sorted(ignored_sizes.items(), key=lambda x: x[1], reverse=True),
    "root_files": sorted(root_files, key=lambda x: x["name"]),
}
OUT.write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")
print(json.dumps({k: result[k] for k in ["tracked_files", "working_files_excluding_heavy_dirs", "tracked_by_top", "approx_code_lines_by_top", "excluded_directory_bytes"]}, indent=2))
print(f"Wrote {OUT}")
