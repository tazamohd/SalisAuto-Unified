from __future__ import annotations

import re
from pathlib import Path

from bs4 import BeautifulSoup
from markdown_it import MarkdownIt

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "FULL_REPOSITORY_AUDIT.md"
TARGET = ROOT / "FULL_REPOSITORY_AUDIT.html"

markdown = SOURCE.read_text(encoding="utf-8")
renderer = MarkdownIt("commonmark", {"html": True, "linkify": True})
renderer.enable("table")
body = renderer.render(markdown)
soup = BeautifulSoup(body, "html.parser")

used_ids: set[str] = set()


def slugify(text: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-") or "section"
    candidate = base
    index = 2
    while candidate in used_ids:
        candidate = f"{base}-{index}"
        index += 1
    used_ids.add(candidate)
    return candidate


nav_items: list[tuple[str, str, int]] = []
for heading in soup.find_all(["h1", "h2", "h3"]):
    text = heading.get_text(" ", strip=True)
    heading["id"] = slugify(text)
    if heading.name in {"h2", "h3"}:
        nav_items.append((heading["id"], text, int(heading.name[1])))
    match = re.match(r"^(P[0-2])(?:-|\s)", text)
    if match:
        badge = soup.new_tag("span")
        badge["class"] = ["badge", match.group(1).lower()]
        badge.string = match.group(1)
        heading.insert(0, badge)

for table in soup.find_all("table"):
    wrapper = soup.new_tag("div")
    wrapper["class"] = "table-wrap"
    table.wrap(wrapper)

for heading in list(soup.find_all(["h2", "h3", "h4"])):
    heading["tabindex"] = "-1"

# Make the evidence index collapsible while retaining its navigation heading.
evidence_heading = next(
    (h for h in soup.find_all("h2") if h.get_text(" ", strip=True).startswith("11.")),
    None,
)
if evidence_heading is not None:
    details = soup.new_tag("details")
    details["class"] = "evidence-details"
    summary = soup.new_tag("summary")
    summary.string = "Show evidence files and source locations"
    details.append(summary)
    cursor = evidence_heading.next_sibling
    while cursor is not None:
        next_cursor = cursor.next_sibling
        if getattr(cursor, "name", None) == "h2":
            break
        details.append(cursor.extract())
        cursor = next_cursor
    evidence_heading.insert_after(details)

nav_html = "".join(
    f'<a class="nav-level-{level}" href="#{anchor}">{text}</a>'
    for anchor, text, level in nav_items
    if level == 2 or re.match(r"^P[0-2]-", text)
)

css = r"""
:root {
  color-scheme: dark;
  --bg: #080b12;
  --panel: #101622;
  --panel-2: #141c2b;
  --ink: #edf3ff;
  --muted: #9baac0;
  --line: #263248;
  --blue: #63a9ff;
  --blue-soft: rgba(99, 169, 255, .12);
  --orange: #ffab63;
  --orange-soft: rgba(255, 171, 99, .12);
  --red: #ff7c75;
  --shadow: 0 18px 55px rgba(0, 0, 0, .28);
}
* { box-sizing: border-box; }
html { scroll-behavior: smooth; scroll-padding-top: 32px; }
body {
  margin: 0;
  background:
    radial-gradient(circle at 80% -10%, rgba(48, 102, 176, .18), transparent 35rem),
    var(--bg);
  color: var(--ink);
  font: 15px/1.68 Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}
a { color: var(--blue); text-decoration: none; }
a:hover { text-decoration: underline; }
.progress { position: fixed; inset: 0 auto auto 0; width: 0; height: 3px; background: var(--blue); z-index: 20; }
.layout { display: grid; grid-template-columns: 280px minmax(0, 1fr); max-width: 1540px; margin: 0 auto; }
.sidebar {
  position: sticky; top: 0; height: 100vh; overflow: auto; padding: 34px 24px;
  border-inline-end: 1px solid var(--line); background: rgba(8, 11, 18, .9); backdrop-filter: blur(18px);
}
.brand { padding: 0 10px 24px; border-block-end: 1px solid var(--line); margin-block-end: 20px; }
.brand-kicker { color: var(--blue); font-size: 11px; letter-spacing: .18em; text-transform: uppercase; font-weight: 800; }
.brand-title { font-size: 22px; line-height: 1.2; margin: 8px 0 12px; font-weight: 750; }
.status { display: inline-flex; align-items: center; gap: 8px; color: var(--orange); background: var(--orange-soft); border: 1px solid rgba(255, 171, 99, .25); border-radius: 999px; padding: 4px 10px; font-size: 11px; font-weight: 800; letter-spacing: .08em; }
.status::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: var(--orange); }
.nav-label { margin: 22px 10px 8px; color: var(--muted); font-size: 10px; text-transform: uppercase; letter-spacing: .15em; }
.sidebar nav a { display: block; padding: 7px 10px; border-inline-start: 2px solid transparent; color: var(--muted); font-size: 12px; line-height: 1.4; border-radius: 0 7px 7px 0; }
.sidebar nav a:hover, .sidebar nav a.active { color: var(--ink); background: var(--blue-soft); border-inline-start-color: var(--blue); text-decoration: none; }
.sidebar nav a.nav-level-3 { padding-inline-start: 21px; font-size: 11px; }
.sidebar-foot { margin: 26px 10px 0; color: var(--muted); font-size: 11px; }
.main { min-width: 0; padding: 48px clamp(24px, 5vw, 76px) 100px; }
.content { max-width: 1040px; margin: 0 auto; }
h1 { font-size: clamp(34px, 5vw, 58px); line-height: 1.07; letter-spacing: -.045em; margin: 0 0 28px; max-width: 900px; }
h2 { font-size: 28px; line-height: 1.25; letter-spacing: -.025em; margin: 64px 0 20px; padding-block-start: 22px; border-block-start: 1px solid var(--line); }
h3 { font-size: 20px; line-height: 1.4; margin: 38px 0 14px; }
h4 { font-size: 16px; margin: 28px 0 10px; }
p { margin: 12px 0; }
strong { color: #fff; }
hr { border: 0; border-block-start: 1px solid var(--line); margin: 36px 0; }
code { font: 12px/1.5 ui-monospace, SFMono-Regular, Consolas, monospace; color: #c5dcff; background: rgba(99, 169, 255, .08); border: 1px solid rgba(99, 169, 255, .1); border-radius: 5px; padding: 2px 5px; overflow-wrap: anywhere; }
blockquote { margin: 28px 0; padding: 18px 22px; border-inline-start: 3px solid var(--orange); background: var(--orange-soft); border-radius: 0 10px 10px 0; color: #e7d8ca; }
blockquote p { margin: 0; }
ul, ol { padding-inline-start: 25px; }
li { margin: 7px 0; }
li::marker { color: var(--blue); }
.table-wrap { overflow-x: auto; margin: 22px 0 28px; border: 1px solid var(--line); border-radius: 12px; box-shadow: var(--shadow); }
table { width: 100%; border-collapse: collapse; background: rgba(16, 22, 34, .88); font-size: 13px; }
th { color: #cfe2ff; background: var(--panel-2); text-align: start; font-size: 11px; letter-spacing: .055em; text-transform: uppercase; }
th, td { padding: 13px 15px; border-block-end: 1px solid var(--line); vertical-align: top; }
tr:last-child td { border-block-end: 0; }
tbody tr:hover { background: rgba(99, 169, 255, .035); }
.badge { display: inline-block; vertical-align: middle; margin-inline-end: 9px; padding: 2px 8px; border-radius: 5px; font-size: 10px; letter-spacing: .08em; line-height: 1.6; }
.badge.p0 { color: #ffd4d0; background: rgba(255, 124, 117, .15); border: 1px solid rgba(255, 124, 117, .3); }
.badge.p1 { color: #ffe0c4; background: var(--orange-soft); border: 1px solid rgba(255, 171, 99, .3); }
.badge.p2 { color: #d3e8ff; background: var(--blue-soft); border: 1px solid rgba(99, 169, 255, .3); }
.evidence-details { border: 1px solid var(--line); border-radius: 12px; background: var(--panel); overflow: hidden; }
.evidence-details summary { cursor: pointer; padding: 16px 20px; color: var(--blue); font-weight: 700; }
.evidence-details > :not(summary) { margin-inline: 20px; }
.evidence-details .table-wrap { margin-inline: 20px; }
.back-top { position: fixed; inset: auto 24px 24px auto; width: 42px; height: 42px; display: grid; place-items: center; border: 1px solid var(--line); border-radius: 50%; background: rgba(16, 22, 34, .9); color: var(--ink); box-shadow: var(--shadow); }
@media (max-width: 980px) {
  .layout { display: block; }
  .sidebar { position: relative; height: auto; max-height: none; border-inline-end: 0; border-block-end: 1px solid var(--line); padding: 24px; }
  .sidebar nav { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); max-height: 300px; overflow: auto; }
  .main { padding-top: 36px; }
}
@media (max-width: 620px) {
  .sidebar nav { display: block; max-height: 240px; }
  .main { padding-inline: 18px; }
  h2 { font-size: 24px; }
  th, td { padding: 11px; }
}
@media print {
  :root { color-scheme: light; }
  body { background: white; color: #172033; }
  .sidebar, .back-top, .progress { display: none; }
  .layout { display: block; }
  .main { padding: 0; }
  .content { max-width: none; }
  h2 { break-after: avoid; }
  table, blockquote { break-inside: avoid; }
  .table-wrap { box-shadow: none; }
}
"""

script = r"""
const progress = document.querySelector('.progress');
const links = [...document.querySelectorAll('.sidebar nav a')];
const headings = links.map(link => document.getElementById(link.hash.slice(1))).filter(Boolean);
function update() {
  const max = document.documentElement.scrollHeight - innerHeight;
  progress.style.width = `${max > 0 ? Math.min(100, scrollY / max * 100) : 0}%`;
  let current = headings[0];
  for (const heading of headings) if (heading.getBoundingClientRect().top < 150) current = heading;
  links.forEach(link => link.classList.toggle('active', current && link.hash === `#${current.id}`));
}
addEventListener('scroll', update, { passive: true });
addEventListener('resize', update);
update();
"""

html = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="Evidence-backed full repository audit of SALIS AUTO, 2026-11-11.">
<title>SALIS AUTO — Full Repository Audit</title>
<style>{css}</style>
</head>
<body>
<div class="progress" aria-hidden="true"></div>
<div class="layout">
<aside class="sidebar">
  <div class="brand">
    <div class="brand-kicker">SALIS AUTO</div>
    <div class="brand-title">Full Repository Audit</div>
    <span class="status">NO-GO</span>
  </div>
  <div class="nav-label">Report sections</div>
  <nav aria-label="Report navigation">{nav_html}</nav>
  <div class="sidebar-foot">Reviewed branch: feature/port-16-boards<br>HEAD: 553de2568<br>Audit date: 2026-11-11</div>
</aside>
<main class="main"><article class="content">{str(soup)}</article></main>
</div>
<a class="back-top" href="#" aria-label="Back to top">↑</a>
<script>{script}</script>
</body>
</html>
"""
TARGET.write_text(html, encoding="utf-8")
print(f"Wrote {TARGET.name}: {len(html):,} characters; {len(nav_items):,} navigation headings")
