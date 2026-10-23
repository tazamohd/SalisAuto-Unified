"""
writing_planner.py - generates the Stage 4 writing plan from a routing batch.

Schema-aware: reads the existing _WRITING/ tree at runtime to discover the 30
numbered topics (briefs + full topics) and the 17 themed expansion folders, so
that when new content fits an existing slot we queue an update there. When the
new content opens up something new (a sub-theme not yet covered, or a topic
that doesn't fit any existing slot), we propose a brand-new file or folder.

Outputs:
  - _REPORTS/writing_plan.md     (append-only changelog, human-readable)
  - _REPORTS/writing_queue.yaml  (machine-readable, executor consumes this)
"""
from __future__ import annotations
import os
import re
import sys
import json
import datetime
from pathlib import Path
from collections import defaultdict
import fnmatch as _fnmatch

THIS_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(THIS_DIR))
import categorize as cat  # noqa: E402

DOCS_ROOT = Path(os.environ.get("DOCS_ROOT", r"C:\docs"))
ORGANIZED = DOCS_ROOT / "_ORGANIZED"
REPORTS = DOCS_ROOT / "_REPORTS"
WRITING = DOCS_ROOT / "_WRITING"
PLAN_MD = REPORTS / "writing_plan.md"
QUEUE_YAML = REPORTS / "writing_queue.yaml"

BRIEFS_DIR = WRITING / "01_briefs"
FULL_TOPICS_DIR = WRITING / "02_full_topics"
EXPANSIONS_DIR = WRITING / "03_wave1_expansion"
DISCOVERIES_DIR = WRITING / "04_wave2_discoveries"

# ----- mapping from routing topics (categorize.py) -> existing brief number(s) -----
ROUTING_TO_BRIEF_NUMBERS = {
    "overview":            [1, 25],   # product_identity, project_history
    "business":            [2, 3, 27], # market, financials, pricing_sla
    "product_features":    [6, 7, 21], # modules, ai_automation, customer_experience
    "ui_screens":          [5, 8],    # workflow_nav, ui_ux_design
    "technical":           [4, 10, 29], # architecture, integrations, data_model
    "api":                 [28],       # api_surface
    "security_compliance": [9, 12],   # saudi_loc, security_hardening
    "user_guides":         [13, 14, 20, 30], # roles, scenarios, training, productivity
    "operations":          [23, 24],   # ops_runbooks, testing_qa
    "testing":             [24],
    "presentations":       [26],       # sales_demo_materials
    "documents":           [],         # no direct map; rely on content sniff
    "html_reports":        [26],
    "media":               [],
    "logs":                [23],
    "spreadsheets":        [16, 18],   # accounting, reporting_bi
    "pdfs":                [],
    # SalisAuto-specific topics
    "workshop":            [5, 6],    # workflow_nav, modules
    "insurance":           [6, 21],   # modules, customer_experience
    "fleet":               [6],       # modules
    "dealer":              [6, 21],   # modules, customer_experience
    "parts_warehouse":     [6, 10],   # modules, integrations
    "crm":                 [6, 21],   # modules, customer_experience
    "accounting":          [3, 16],   # financials, accounting
    "hr_payroll":          [6, 13],   # modules, roles
    "marketing":           [2, 26],   # market, sales_demo_materials
    "ai_ml":               [4, 7],    # architecture, ai_automation
    "contracts":           [6, 27],   # modules, pricing_sla
    "compliance_regulatory": [9, 12], # saudi_loc, security_hardening
}

# ----- source quality filter -----
# Files matching these patterns are NOT useful as writing sources.
# They get routed by the watcher but contain code, bank records, or build artifacts.
SKIP_SOURCE_PATTERNS = [
    # JavaScript / TypeScript build artifacts & packages
    "*.js", "*.cjs", "*.mjs", "*.d.ts", "*.map", "*.min.js", "*.min.css",
    "*.ts",  # raw TypeScript source
    # Package manager files
    "package.json", "package-lock.json", "yarn.lock", "pnpm-lock.yaml",
    "*.tgz", "*.npmrc",
    # Node / Python bytecode
    "*.pyc", "*.pyo",
    # Bank / payroll records (RJHI salary slips)
    "*_sign.txt", "*_salary_*", "*payslip*",
    # Binary / media (unlikely useful as text sources)
    "*.exe", "*.dll", "*.so", "*.bin", "*.dat",
    "*.zip", "*.rar", "*.7z", "*.gz", "*.tar",
    "*.png", "*.jpg", "*.jpeg", "*.gif", "*.bmp", "*.ico", "*.svg",
    "*.mp3", "*.mp4", "*.avi", "*.mov",
    # Config / dotfiles
    ".gitignore", ".eslintrc*", ".prettierrc*", "tsconfig.json",
    "*.env", "*.env.*",
    # Compiled docs / caches
    "*.log",
]

# Directories that signal the file is from an npm package or build output
SKIP_SOURCE_DIRS = [
    "node_modules", ".next", "dist", "build", "__pycache__",
    ".git", ".svn", ".vscode",
]


def _is_junk_source(rel_path: str) -> bool:
    """Return True if a routed file path looks like code/build/bank junk."""
    name = Path(rel_path).name.lower()
    parts = Path(rel_path).parts

    # Check directory components
    for part in parts:
        if part.lower() in SKIP_SOURCE_DIRS:
            return True

    # Check filename patterns
    for pattern in SKIP_SOURCE_PATTERNS:
        if _fnmatch.fnmatch(name, pattern):
            return True

    return False


# Sub-theme keyword library: signals -> theme folder name
# Used to route new content into the right theme for wave-2 discoveries.
THEME_KEYWORDS = {
    "theme_01_saudi_regulatory": [
        "zatca", "vat", "zakat", "trn", "saudi", "ksa", "hijri", "nca", "sama",
        "sdaia", "pdpl", "nitaqat", "saudization", "iqama", "gosi", "qiwa",
        "wps", "nafath", "absher", "yakeen", "moci", "momrah", "rett", "rhq",
        "fasah", "muwafiq", "qassima", "ministry of",
    ],
    "theme_02_vertical_plays": [
        "vertical", "industry", "heavy truck", "fleet", "luxury", "dealership",
        "fuel station", "rental", "service center", "ev specialist",
    ],
    "theme_03_devops_engineering": [
        "kubernetes", "k8s", "docker", "ci cd", "ci/cd", "terraform", "ansible",
        "deploy", "pipeline", "monitoring", "grafana", "prometheus", "sre",
        "infrastructure", "iac",
    ],
    "theme_04_aiml_ops_governance": [
        "machine learning", "mlops", "model registry", "ai governance",
        "llm", "embedding", "vector db", "model card", "rag", "fine tune",
        "training data",
    ],
    "theme_05_customer_lifecycle": [
        "lifecycle", "onboarding", "churn", "retention", "loyalty", "nps",
        "csat", "renewal", "expansion revenue", "winback",
    ],
    "theme_06_brand_marketing_assets": [
        "brand", "marketing", "campaign", "social media", "seo", "content",
        "landing page", "advertising", "press release",
    ],
    "theme_07_partner_channel": [
        "partner", "channel", "reseller", "var", "distributor", "referral",
        "affiliate", "system integrator",
    ],
    "theme_08_multi_country": [
        "uae", "qatar", "kuwait", "bahrain", "oman", "egypt", "jordan",
        "multi country", "multi-country", "gcc", "expansion country",
    ],
    "theme_09_hr_talent_strategy": [
        "talent", "recruiting", "compensation", "comp band", "career ladder",
        "performance review", "hiring", "headcount plan",
    ],
    "theme_10_risk_management": [
        "risk register", "enterprise risk", "operational risk", "treasury",
        "credit risk", "currency hedge", "insurance",
    ],
    "theme_11_audit_compliance_playbooks": [
        "audit", "soc 2", "iso 27001", "iso 9001", "internal audit",
        "external audit", "audit trail", "evidence collection",
    ],
    "theme_12_dr_bcp_tabletop": [
        "disaster recovery", "dr plan", "business continuity", "bcp",
        "tabletop", "incident response", "rto", "rpo",
    ],
    "theme_13_hardware_infrastructure": [
        "edge device", "kiosk", "barcode scanner", "rfid", "iot sensor",
        "obd ii", "obd2", "diagnostic tool", "workshop equipment",
    ],
    "theme_14_process_excellence": [
        "lean", "six sigma", "kaizen", "value stream", "process map",
        "kpi tree", "balanced scorecard",
    ],
    "theme_15_documentation_km": [
        "knowledge management", "km", "documentation strategy", "wiki",
        "runbook library", "playbook library",
    ],
    "theme_16_specific_user_journeys": [
        "user journey", "buyer journey", "persona", "ux research",
        "service blueprint",
    ],
    "theme_17_founder_executive": [
        "founder", "ceo", "executive", "board deck", "investor update",
        "leadership offsite", "okrs",
    ],
}


# ----- discovery -----

def discover_writing_state() -> dict:
    """Return a snapshot of what's already in _WRITING/."""
    state = {
        "briefs": {},          # number -> filename
        "full_topics": {},
        "themes": [],          # list of theme folder names
        "wave1_docs": defaultdict(set),  # theme -> set of filenames
        "wave2_docs": defaultdict(set),
        "max_brief_num": 0,
        "max_theme_num": 0,
    }
    if BRIEFS_DIR.exists():
        for f in BRIEFS_DIR.glob("*.md"):
            m = re.match(r"(\d{2})_(.+)\.md$", f.name)
            if m:
                n = int(m.group(1))
                state["briefs"][n] = f.name
                state["max_brief_num"] = max(state["max_brief_num"], n)
    if FULL_TOPICS_DIR.exists():
        for f in FULL_TOPICS_DIR.glob("*.md"):
            m = re.match(r"(\d{2})_(.+)\.md$", f.name)
            if m:
                state["full_topics"][int(m.group(1))] = f.name
    for parent, bucket in ((EXPANSIONS_DIR, "wave1_docs"),
                            (DISCOVERIES_DIR, "wave2_docs")):
        if not parent.exists():
            continue
        for theme_dir in parent.iterdir():
            if not theme_dir.is_dir():
                continue
            name = theme_dir.name
            if name not in state["themes"]:
                state["themes"].append(name)
            m = re.match(r"theme_(\d{2})_", name)
            if m:
                state["max_theme_num"] = max(state["max_theme_num"], int(m.group(1)))
            for f in theme_dir.glob("*.md"):
                state[bucket][name].add(f.name.lower())
    state["themes"].sort()
    return state


def _read_sample(path: Path, max_chars: int = 8000) -> str:
    """Read up to ~8 KB of lowercase content for keyword sniffing."""
    ext = path.suffix.lower()
    try:
        if ext in (".md", ".txt", ".html", ".htm", ".csv", ".tsv", ".json", ".yaml", ".yml", ".log"):
            with open(path, "rb") as fh:
                return fh.read(max_chars).decode("utf-8", errors="replace").lower()
        if ext == ".docx":
            try:
                import docx
                d = docx.Document(str(path))
                buf = []
                for p in d.paragraphs[:80]:
                    buf.append(p.text)
                    if sum(len(s) for s in buf) > max_chars:
                        break
                return "\n".join(buf)[:max_chars].lower()
            except Exception:
                return ""
        if ext == ".pdf":
            try:
                from pdfminer.high_level import extract_text
                return (extract_text(str(path), maxpages=2) or "")[:max_chars].lower()
            except Exception:
                return ""
        if ext == ".pptx":
            try:
                from pptx import Presentation
                prs = Presentation(str(path))
                buf = []
                for slide in prs.slides[:15]:
                    for shape in slide.shapes:
                        if getattr(shape, "has_text_frame", False):
                            buf.append(shape.text_frame.text)
                return "\n".join(buf)[:max_chars].lower()
            except Exception:
                return ""
    except Exception:
        return ""
    return ""


# ----- matching -----

def match_brief_number(routing_topic: str, sample: str, state: dict) -> int | None:
    """Pick the closest existing brief number (1..30) for a routing topic + content sample."""
    # 1. Direct mapping from routing topic
    candidates = ROUTING_TO_BRIEF_NUMBERS.get(routing_topic, [])
    # Refine using content keywords
    keyword_to_brief = {
        "zatca": 9, "vat": 9, "zakat": 9, "hijri": 9, "rtl": 9, "arabic": 9,
        "saudi": 9, "ksa": 9, "saudization": 9, "iqama": 9,
        "investor": 2, "market": 2, "tam": 2, "sam": 2,
        "pricing": 3, "gtm": 3, "go to market": 3, "revenue": 3, "subscription": 3,
        "architecture": 4, "microservice": 4, "database": 4, "schema": 4,
        "sidebar": 5, "navigation": 5, "menu": 5,
        "module": 6, "feature": 6, "catalogue": 6, "catalog": 6,
        "ai ": 7, "ml ": 7, "chatbot": 7, "llm": 7,
        "design system": 8, "ui": 8, "ux": 8, "component": 8,
        "integration": 10, "webhook": 10, "third party": 10,
        "mobile": 11, "ios": 11, "android": 11, "react native": 11,
        "rbac": 12, "auth": 12, "encryption": 12, "owasp": 12, "vulnerability": 12,
        "role": 13, "technician": 13, "accountant": 13, "admin": 13,
        "scenario": 14, "user flow": 14, "user story": 14, "use case": 14,
        "workflow": 15, "service": 15, "job card": 15,
        "ledger": 16, "accounting": 16, "invoice": 16, "payment": 16,
        "hr": 17, "payroll": 17, "leave": 17, "gosi": 17,
        "report": 18, "dashboard": 18, "bi": 18, "analytics": 18,
        "white label": 19, "white-label": 19, "multi tenant": 19, "multi-tenant": 19,
        "training": 20, "onboarding": 20, "tutorial": 20,
        "loyalty": 21, "customer experience": 21, "nps": 21, "csat": 21,
        "emerging": 22, "iot": 22, "blockchain": 22, "ar repair": 22, "vr ": 22, "quantum": 22,
        "runbook": 23, "deploy": 23, "backup": 23, "incident": 23,
        "test": 24, "qa": 24, "bug": 24,
        "history": 25, "governance": 25, "stakeholder": 25,
        "demo": 26, "sales pitch": 26, "battle card": 26,
        "sla": 27, "tier": 27, "pricing tier": 27,
        "api ": 28, "rest": 28, "swagger": 28, "openapi": 28,
        "data model": 29, "entity": 29, "erd": 29,
        "shortcut": 30, "power user": 30, "productivity": 30,
    }
    scores = defaultdict(int)
    for c in candidates:
        scores[c] += 2  # baseline weight for routing topic match
    for kw, brief in keyword_to_brief.items():
        if kw in sample:
            scores[brief] += 3
    if not scores:
        return None
    # Restrict to numbers that actually exist as briefs
    existing = state["briefs"]
    scores = {n: v for n, v in scores.items() if n in existing}
    if not scores:
        return None
    return max(scores.items(), key=lambda x: x[1])[0]


def match_theme(sample: str, state: dict) -> str | None:
    """Pick the best-matching theme folder for this content."""
    scores = defaultdict(int)
    for theme, kws in THEME_KEYWORDS.items():
        for kw in kws:
            if kw in sample:
                scores[theme] += 1
    if not scores:
        return None
    # Prefer existing themes; if a winning theme isn't on disk yet, return None
    existing = set(state["themes"])
    scores = {t: v for t, v in scores.items() if t in existing}
    if not scores:
        return None
    return max(scores.items(), key=lambda x: x[1])[0]


def derive_new_subtopic_slug(sample: str, fallback: str) -> str:
    """Best-effort short slug for a brand-new sub-topic, max ~50 chars."""
    # Look for first heading-like phrase in the sample
    for line in sample.splitlines():
        line = line.strip()
        if len(line) < 6 or len(line) > 80:
            continue
        if line.startswith("#"):
            return cat.slugify(line.lstrip("#").strip(), 50)
    return cat.slugify(fallback, 50)


def existing_wave2_covers(theme: str, slug: str, state: dict) -> bool:
    docs = state["wave2_docs"].get(theme, set())
    # crude: a doc whose stem contains any of slug's first 2 words is "covered"
    parts = [p for p in slug.split("_") if len(p) >= 4][:2]
    if not parts:
        return False
    for doc in docs:
        stem = doc.replace(".md", "")
        if all(p in stem for p in parts):
            return True
    return False


# ----- build the plan -----

def _kb(path: Path) -> float:
    try:
        return path.stat().st_size / 1024.0
    except OSError:
        return 0.0


def build_plan(processed: list[dict]) -> list[dict]:
    """Convert routing output -> writing queue, respecting existing _WRITING schema."""
    state = discover_writing_state()
    queue = []
    seen_brief_updates = set()
    seen_topic_updates = set()
    seen_wave2 = set()

    routed = [r for r in processed if r.get("action") == "routed" and r.get("dst")]
    for r in routed:
        src_path = DOCS_ROOT / r["dst"]

        # Skip junk sources (code files, bank records, build artifacts)
        if _is_junk_source(r["dst"]):
            continue

        size_kb = _kb(src_path)
        sample = _read_sample(src_path)
        routing_topic = r.get("topic", "")

        brief_num = match_brief_number(routing_topic, sample, state)
        theme = match_theme(sample, state)

        # === Branch A: Content fits an existing brief number ===
        if brief_num and size_kb >= 1.0:
            brief_file = state["briefs"][brief_num]
            full_topic_file = state["full_topics"].get(brief_num)

            key = ("brief", brief_num)
            if key not in seen_brief_updates:
                queue.append({
                    "kind": "update_master",
                    "topic": f"brief_{brief_num:02d}",
                    "target": f"_WRITING/01_briefs/{brief_file}",
                    "sources": [r["dst"]],
                    "approx_words": 0,
                    "prompt": (
                        f"Update brief {brief_num:02d}. Identify content in the source that "
                        f"is NEW vs the existing brief, and append it under a section header "
                        f"`## Additional content - {datetime.date.today().isoformat()}` near the "
                        f"end (before the Sources/Audiences sections if those exist). "
                        f"Preserve all existing content. Match the dense-factual house style."
                    ),
                })
                seen_brief_updates.add(key)
            else:
                # Add this source to the existing brief-update task
                for q in queue:
                    if q["target"].endswith(brief_file) and r["dst"] not in q["sources"]:
                        q["sources"].append(r["dst"])

            if full_topic_file:
                key = ("topic", brief_num)
                if key not in seen_topic_updates:
                    queue.append({
                        "kind": "update_master",
                        "topic": f"full_topic_{brief_num:02d}",
                        "target": f"_WRITING/02_full_topics/{full_topic_file}",
                        "sources": [r["dst"]],
                        "approx_words": 0,
                        "prompt": (
                            f"Update full topic {brief_num:02d} the same way as the brief: "
                            f"append a dated `## Additional content - {datetime.date.today().isoformat()}` "
                            f"section. Expand on what the brief said in more depth."
                        ),
                    })
                    seen_topic_updates.add(key)
                else:
                    for q in queue:
                        if q["target"].endswith(full_topic_file) and r["dst"] not in q["sources"]:
                            q["sources"].append(r["dst"])

        # === Branch B: Theme match → consider new wave-2 discovery if not covered ===
        if theme and size_kb >= 5.0:
            slug = derive_new_subtopic_slug(sample, Path(r["dst"]).stem)
            if slug and slug not in seen_wave2:
                if not existing_wave2_covers(theme, slug, state):
                    # New wave-2 discovery doc
                    next_n = len(state["wave2_docs"].get(theme, set())) + 1
                    fname = f"{next_n:02d}_{slug}.md"
                    queue.append({
                        "kind": "new_discovery",
                        "topic": theme,
                        "target": f"_WRITING/04_wave2_discoveries/{theme}/{fname}",
                        "sources": [r["dst"]],
                        "approx_words": 2500,
                        "prompt": (
                            f"Draft a 2,000-4,000 word wave-2 discovery doc for theme `{theme}`. "
                            f"Topic slug: `{slug}`. Format: H1 + ~100 word exec summary + 5-8 H2 "
                            f"sections + 1 practical use case + sources + related topics + audiences. "
                            f"This sub-topic is NEW to the theme - explain why it matters now."
                        ),
                    })
                    seen_wave2.add(slug)

            if size_kb >= 20.0:
                # Big content also warrants a wave-1 expansion update or a new one
                w1_docs = state["wave1_docs"].get(theme, set())
                slug_short = derive_new_subtopic_slug(sample, Path(r["dst"]).stem)
                # If no wave-1 doc on this slug exists, propose a new one
                if not any(slug_short.split("_")[0] in d for d in w1_docs):
                    next_n = len(w1_docs) + 1
                    fname = f"{next_n:02d}_{slug_short}.md"
                    queue.append({
                        "kind": "new_expansion",
                        "topic": theme,
                        "target": f"_WRITING/03_wave1_expansion/{theme}/{fname}",
                        "sources": [r["dst"]],
                        "approx_words": 4000,
                        "prompt": (
                            f"Draft a 3,000-5,000 word wave-1 expansion doc for theme `{theme}`. "
                            f"Topic slug: `{slug_short}`. Deep dive with 8-12 H2 sections, tables, "
                            f"ASCII flow diagrams where useful, 3 use cases, sources, related topics."
                        ),
                    })

        # === Branch C: Brand new territory (no brief match AND no theme match) ===
        if not brief_num and not theme and size_kb >= 30.0:
            # Substantial new topic. Propose a NEW brief + full topic + theme stub.
            slug = derive_new_subtopic_slug(sample, Path(r["dst"]).stem)
            new_brief_num = state["max_brief_num"] + 1
            new_brief_file = f"{new_brief_num:02d}_{slug}.md"
            if ("new_brief", new_brief_num) not in {(q["kind"], int(q["target"].split("/")[-1][:2])) for q in queue if q["kind"] == "new_brief"}:
                queue.append({
                    "kind": "new_brief",
                    "topic": f"brief_{new_brief_num:02d}",
                    "target": f"_WRITING/01_briefs/{new_brief_file}",
                    "sources": [r["dst"]],
                    "approx_words": 900,
                    "prompt": (
                        f"This is a brand-NEW topic that doesn't fit the existing 30-brief "
                        f"schema. Draft a 600-1,200 word brief (#{new_brief_num:02d}) titled "
                        f"based on the source. Match the dense-factual house style of the "
                        f"other briefs. Also append a note: 'Added to the brief catalogue on "
                        f"{datetime.date.today().isoformat()} from {r['dst']}'."
                    ),
                })
                queue.append({
                    "kind": "new_full_topic",
                    "topic": f"full_topic_{new_brief_num:02d}",
                    "target": f"_WRITING/02_full_topics/{new_brief_file}",
                    "sources": [r["dst"]],
                    "approx_words": 5000,
                    "prompt": (
                        f"Draft full topic #{new_brief_num:02d} corresponding to the new brief. "
                        f"4,000-6,000 words, full chapter format."
                    ),
                })

            # Could also propose a new theme folder if content is rich and >50 KB
            if size_kb >= 50.0:
                new_theme_num = state["max_theme_num"] + 1
                theme_slug = derive_new_subtopic_slug(sample, slug)
                new_theme_name = f"theme_{new_theme_num:02d}_{theme_slug}"
                queue.append({
                    "kind": "new_theme",
                    "topic": new_theme_name,
                    "target": f"_WRITING/03_wave1_expansion/{new_theme_name}/00_theme_overview.md",
                    "sources": [r["dst"]],
                    "approx_words": 3500,
                    "prompt": (
                        f"This source opens up an entirely new theme not yet covered by "
                        f"themes 01-{state['max_theme_num']:02d}. Draft `00_theme_overview.md` "
                        f"for new theme `{new_theme_name}` (3,000-5,000 words). Justify why "
                        f"this is a distinct theme. Propose 8-12 sub-topics that should become "
                        f"wave-1 expansion docs under this theme - list them at the end."
                    ),
                })

    return queue


# ----- write the plan + queue files -----

def write_plan(queue: list[dict], stats: dict | None = None) -> None:
    REPORTS.mkdir(parents=True, exist_ok=True)
    now = datetime.datetime.now()
    header_needed = not PLAN_MD.exists()
    with open(PLAN_MD, "a", encoding="utf-8") as fh:
        if header_needed:
            fh.write("# Stage 4 Writing Plan - changelog\n\n")
            fh.write("Each batch records the writing tasks the watcher identified.\n")
            fh.write("Schema-aware: updates land in existing _WRITING/ slots when possible; "
                     "new files/themes get proposed when content doesn't fit.\n\n---\n\n")
        fh.write(f"## Batch {now.strftime('%Y-%m-%d %H:%M:%S')}\n\n")
        if not queue:
            fh.write("_No writing tasks identified for this batch._\n\n")
        else:
            counts = {}
            for q in queue:
                counts[q["kind"]] = counts.get(q["kind"], 0) + 1
            fh.write("Identified: " + ", ".join(f"**{n}** {k}" for k, n in sorted(counts.items())) + "\n\n")
            for q in queue:
                fh.write(f"- [{q['kind']}] `{q['target']}` (slot: `{q['topic']}`) — "
                         f"{len(q['sources'])} source(s), ~{q['approx_words']} words\n")
        fh.write("\n")

    existing = []
    if QUEUE_YAML.exists():
        try:
            existing = _read_yaml_list(QUEUE_YAML)
        except Exception:
            existing = []
    _write_yaml_list(QUEUE_YAML, existing + queue)


def _write_yaml_list(path: Path, items: list[dict]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    lines = ["# Stage 4 writing queue. Each entry is a task for writing_executor*.py.\n"]
    for it in items:
        if it.get("done"):
            continue
        lines.append("- kind: " + json.dumps(it["kind"]))
        lines.append("  topic: " + json.dumps(it["topic"]))
        lines.append("  target: " + json.dumps(it["target"]))
        lines.append("  approx_words: " + str(it.get("approx_words", 0)))
        lines.append("  sources:")
        for s in it["sources"]:
            lines.append("    - " + json.dumps(s))
        lines.append("  prompt: " + json.dumps(it.get("prompt", "")))
        lines.append("")
    path.write_text("\n".join(lines), encoding="utf-8")


def _read_yaml_list(path: Path) -> list[dict]:
    items = []
    cur = None
    sources_mode = False
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.rstrip()
        if not line or line.lstrip().startswith("#"):
            continue
        if line.startswith("- kind:"):
            if cur:
                items.append(cur)
            cur = {"sources": []}
            cur["kind"] = json.loads(line.split(":", 1)[1].strip())
            sources_mode = False
        elif cur is None:
            continue
        elif line.startswith("  topic:"):
            cur["topic"] = json.loads(line.split(":", 1)[1].strip())
        elif line.startswith("  target:"):
            cur["target"] = json.loads(line.split(":", 1)[1].strip())
        elif line.startswith("  approx_words:"):
            cur["approx_words"] = int(line.split(":", 1)[1].strip())
        elif line.startswith("  prompt:"):
            cur["prompt"] = json.loads(line.split(":", 1)[1].strip())
        elif line.startswith("  sources:"):
            sources_mode = True
        elif sources_mode and line.lstrip().startswith("- "):
            cur["sources"].append(json.loads(line.lstrip()[2:].strip()))
    if cur:
        items.append(cur)
    return items


def plan_from_processed(processed: list[dict], stats: dict | None = None) -> int:
    queue = build_plan(processed)
    write_plan(queue, stats)
    return len(queue)


if __name__ == "__main__":
    import argparse
    p = argparse.ArgumentParser()
    p.add_argument("--since-minutes", type=int, default=60)
    args = p.parse_args()
    cutoff = datetime.datetime.now().timestamp() - args.since_minutes * 60
    processed = []
    if ORGANIZED.exists():
        for f in ORGANIZED.rglob("*"):
            if f.is_file() and f.stat().st_mtime >= cutoff:
                rel = f.relative_to(DOCS_ROOT)
                parts = rel.parts
                if len(parts) >= 2:
                    processed.append({"action": "routed", "topic": parts[1], "dst": str(rel)})
    n = plan_from_processed(processed)
    print(f"Planned {n} tasks. See {PLAN_MD} and {QUEUE_YAML}")
