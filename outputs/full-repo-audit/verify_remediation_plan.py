from pathlib import Path
import re

path = Path("plans/full-repository-remediation.md")
text = path.read_text(encoding="utf-8")
ids = [f"T{i:02d}" for i in range(27)]

headings = re.findall(r"^### (T\d{2}) —", text, re.MULTILINE)
assert headings == ids, (len(headings), headings)

rows = [line for line in text.splitlines() if re.match(r"^\| T\d{2} \|", line)]
assert len(rows) == 27, len(rows)
for row in rows:
    cells = [cell.strip() for cell in row.strip("|").split("|")]
    current = int(cells[0][1:])
    dependencies = [int(value[1:]) for value in re.findall(r"T\d{2}", cells[4])]
    assert all(dependency < current for dependency in dependencies), (cells[0], cells[4])

for marker in ("**Verification:**", "**Exit criteria:**", "**Rollback:**", "**Primary scope:**"):
    assert text.count(marker) == 27, (marker, text.count(marker))

coverage = text.split("## 7. Final coverage map", 1)[1]
for task in ids:
    assert re.search(rf"\b{task}\b", coverage), task

for phrase in (
    "fake persistence", "Authorization", "suspension", "Git history",
    "dependency advisories", "RLS", "Arabic", "relationships", "lifecycles",
    "endpoint tests", "unwired-screen", "VERIFIED", "golden-path", "legal",
    "Giant modules", "TODO/FIXME", "Root clutter",
):
    assert phrase.lower() in text.lower(), phrase

assert "sk_live_" not in text
assert "-----BEGIN" not in text

print("Plan verification passed")
print(
    f"27 ordered task cards; {len(text):,} characters; dependencies point backward; "
    "full audit coverage; verification/exit/rollback present for every task"
)
