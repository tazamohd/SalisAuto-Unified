from __future__ import annotations

import json
import re
import subprocess
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).with_name("static-scan.json")
ACTIVE = ("app/src/", "server/src/", "packages/contract/src/")
PATTERNS = {
    "todo_fixme": re.compile(r"\b(?:TODO|FIXME|HACK|XXX)\b", re.I),
    "ts_ignore": re.compile(r"@ts-(?:ignore|nocheck)"),
    "explicit_any": re.compile(r"\b(?:as any|: any(?:\b|\[)|<any>)"),
    "dangerous_html": re.compile(r"dangerouslySetInnerHTML|\.innerHTML\s*="),
    "dynamic_code": re.compile(r"\beval\s*\(|new\s+Function\s*\("),
    "console_log": re.compile(r"\bconsole\.log\s*\("),
    "unconfigured": re.compile(r"GovAccessNotConfigured|external_dependency_unavailable"),
}
SECRET_PATTERNS = {
    "private_key_block": re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"),
    "github_token": re.compile(r"\b(?:ghp|github_pat)_[A-Za-z0-9_]{20,}\b"),
    "aws_access_key": re.compile(r"\b(?:AKIA|ASIA)[A-Z0-9]{16}\b"),
    "stripe_live_key": re.compile(r"\b(?:sk|rk)_live_[A-Za-z0-9]{16,}\b"),
}

tracked = subprocess.check_output(["git", "ls-files"], cwd=ROOT, text=True).splitlines()
active = [p for p in tracked if p.startswith(ACTIVE) and (ROOT / p).is_file()]
counts = Counter()
lines = Counter()
largest = []
findings = {k: [] for k in PATTERNS}
secrets = []
for rel in active:
    p = ROOT / rel
    top = rel.split("/")[0]
    counts[top] += 1
    try:
        text = p.read_text(encoding="utf-8")
    except (UnicodeDecodeError, OSError):
        continue
    n = text.count("\n") + 1
    lines[top] += n
    largest.append({"path": rel, "lines": n, "bytes": p.stat().st_size})
    for i, line in enumerate(text.splitlines(), 1):
        for name, pattern in PATTERNS.items():
            if pattern.search(line):
                findings[name].append({"path": rel, "line": i})

for rel in tracked:
    p = ROOT / rel
    if not p.is_file() or p.stat().st_size > 10_000_000:
        continue
    try:
        text = p.read_text(encoding="utf-8")
    except (UnicodeDecodeError, OSError):
        continue
    for name, pattern in SECRET_PATTERNS.items():
        for m in pattern.finditer(text):
            secrets.append({"type": name, "path": rel, "line": text.count("\n", 0, m.start()) + 1})

root_strays = []
for p in ROOT.iterdir():
    if p.is_file() and p.stat().st_size == 0:
        root_strays.append(p.name)

result = {
    "active_source_files": len(active),
    "active_files_by_package": dict(counts),
    "active_lines_by_package": dict(lines),
    "largest_active_files": sorted(largest, key=lambda x: x["lines"], reverse=True)[:30],
    "pattern_counts": {k: len(v) for k, v in findings.items()},
    "pattern_locations": findings,
    "high_confidence_secret_patterns": secrets,
    "zero_byte_root_files": sorted(root_strays),
}
OUT.write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")
print(json.dumps({k: result[k] for k in ["active_source_files", "active_files_by_package", "active_lines_by_package", "pattern_counts", "high_confidence_secret_patterns", "zero_byte_root_files"]}, indent=2))
print(f"Wrote {OUT}")
