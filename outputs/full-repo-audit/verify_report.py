from __future__ import annotations

import json
import re
from pathlib import Path

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parent
md = (ROOT / "FULL_REPOSITORY_AUDIT.md").read_text(encoding="utf-8")
html = (ROOT / "FULL_REPOSITORY_AUDIT.html").read_text(encoding="utf-8")
scan = json.loads((ROOT / "static-scan.json").read_text(encoding="utf-8"))
app_tests = (ROOT / "app-tests.log").read_text(encoding="utf-8", errors="replace")
app_types = (ROOT / "app-typecheck.log").read_text(encoding="utf-8", errors="replace")
server_types = (ROOT / "server-typecheck.log").read_text(encoding="utf-8", errors="replace")
migration_log = (ROOT / "check-migrations.log").read_text(encoding="utf-8", errors="replace")
rls_log = (ROOT / "rls-coverage.log").read_text(encoding="utf-8", errors="replace")

assert scan["active_source_files"] == 1207
assert sum(scan["active_lines_by_package"].values()) == 380987
assert "1,207 files and 380,987 lines" in md
assert len(re.findall(r"error TS", app_types)) == 197
assert "197 TypeScript error occurrences" in md
assert len(re.findall(r"error TS", server_types)) == 12
assert "12 errors" in md
assert "Test Files  25 failed | 303 passed (328)" in app_tests
assert "Tests  49 failed | 5985 passed | 1 expected fail (6035)" in app_tests
assert "49 failed / 5,985 passed tests, 1 expected fail" in md
assert migration_log.count("has no journal entry") == 11
assert "11 SQL files lack journal entries" in md
assert "190 tenant-owned tables, 190 covered, 0 failing, 115 with no rows to observe" in rls_log
assert "190/190" in md and "115 tables" in md

expected_audits = {
    "npm-audit-app-retry.json": {"low": 5, "moderate": 8, "high": 3, "critical": 0, "total": 16},
    "npm-audit-server.json": {"low": 0, "moderate": 14, "high": 3, "critical": 0, "total": 17},
    "npm-audit-contract.json": {"low": 0, "moderate": 0, "high": 1, "critical": 0, "total": 1},
}
for name, expected in expected_audits.items():
    data = json.loads((ROOT / name).read_text(encoding="utf-8"))
    actual = data["metadata"]["vulnerabilities"]
    for key, value in expected.items():
        assert actual[key] == value, (name, key, actual[key], value)

# Ensure the report does not reproduce common credential payloads.
for content in (md, html):
    assert "sk_live_" not in content
    assert "-----BEGIN" not in content
    assert "rk_live_" not in content

page = BeautifulSoup(html, "html.parser")
assert page.title and "Full Repository Audit" in page.title.get_text()
assert page.find("details", class_="evidence-details") is not None
assert len(page.find_all("table")) >= 10
assert len(page.select(".sidebar nav a")) >= 20
assert not page.find_all(src=re.compile(r"^https?://"))
assert not [a for a in page.find_all("a", href=True) if a["href"].startswith(("http://", "https://"))]
assert "NO-GO" in page.get_text()

print("Report verification passed")
print(f"Markdown: {len(md):,} characters")
print(f"HTML: {len(html):,} characters; {len(page.find_all('table'))} tables; {len(page.select('.sidebar nav a'))} navigation links")
print("Checked source counts, compiler errors, test totals, migration/RLS evidence, dependency counts, and secret-value exclusion")
