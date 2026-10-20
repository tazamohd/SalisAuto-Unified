# Project Management Documentation - Methodology Index

_Living document, last updated 2026-06-23. Watcher-maintained._

## What lives here

This folder (`_WRITING/proj_documentation/pm_doc/`) holds SalisAuto's working reference for every project management methodology the org touches. Each methodology has a folder with:

- `README.md` - intro (one-pager): when to use, when not to use, key artifacts, SalisAuto fit.
- `roles.md` / `ceremonies.md` / `artifacts.md` / `metrics.md` / `case_studies.md` / `tooling.md` - sub-pages populated by the watcher as relevant source content arrives in `_ORGANIZED/`.

## The methodology catalogue

| Slug | Methodology | Family |
|---|---|---|
| [`agile`](./agile/README.md) | Agile (umbrella) | Agile |
| [`scrum`](./scrum/README.md) | Scrum | Agile |
| [`kanban`](./kanban/README.md) | Kanban | Agile |
| [`xp`](./xp/README.md) | Extreme Programming (XP) | Agile |
| [`lean`](./lean/README.md) | Lean | Agile |
| [`safe`](./safe/README.md) | SAFe (Scaled Agile Framework) | Agile / Scaled |
| [`less`](./less/README.md) | LeSS (Large Scale Scrum) | Agile / Scaled |
| [`crystal`](./crystal/README.md) | Crystal | Agile |
| [`fdd`](./fdd/README.md) | Feature Driven Development (FDD) | Agile |
| [`dad`](./dad/README.md) | Disciplined Agile Delivery (DAD) | Agile |
| [`prince2`](./prince2/README.md) | PRINCE2 (PRojects IN Controlled Environments) | Plan-driven |
| [`waterfall`](./waterfall/README.md) | Waterfall | Plan-driven |
| [`pmbok`](./pmbok/README.md) | PMBOK / PMI | Plan-driven |
| [`cpm`](./cpm/README.md) | Critical Path Method (CPM) | Plan-driven |
| [`ccpm`](./ccpm/README.md) | Critical Chain Project Management (CCPM) | Plan-driven |
| [`rup`](./rup/README.md) | Rational Unified Process (RUP) | Plan-driven / Iterative |
| [`six_sigma`](./six_sigma/README.md) | Six Sigma / Lean Six Sigma | Quality / Hybrid |
| [`devops`](./devops/README.md) | DevOps | Hybrid / Engineering |
| [`rad`](./rad/README.md) | Rapid Application Development (RAD) | Iterative |
| [`xpm`](./xpm/README.md) | Extreme Project Management (XPM) | Adaptive |
| [`apf`](./apf/README.md) | Adaptive Project Framework (APF) | Adaptive |
| [`prism`](./prism/README.md) | PRiSM (Projects integrating Sustainable Methods) | Hybrid |
| [`event_chain`](./event_chain/README.md) | Event Chain Methodology | Specialised |
| [`hybrid`](./hybrid/README.md) | Hybrid (Water-Scrum-Fall) | Hybrid |

## How this folder is kept continuously updated

1. The watcher (`C:\docs\_TOOLS\writer_pipeline.py`) detects new files in `_ORGANIZED/`.
2. The relevance gate keeps PM-methodology-related content and quarantines the rest.
3. The writing planner is configured (see `_REPORTS/writing_planner_config.yaml`) to route methodology-tagged sources into `_WRITING/proj_documentation/pm_doc/<methodology>/<subpage>.md`.
4. The Stage 4 executor (one of `run_all_kinds.py` / `run_grounded_briefs.py`) generates / extends the sub-pages and marks the task done.
5. Each sub-page gets a dated `## Additional content - YYYY-MM-DD` section appended on subsequent runs - existing content is preserved.

## Cross-methodology cheat sheet

| Scenario | Recommended methodology mix |
|---|---|
| SalisAuto product engineering (default) | Scrum + XP + DevOps |
| Support / on-call / parts ordering | Kanban + Lean |
| ZATCA / ISO certification submission | Waterfall + PMBOK |
| KSA government / Vision 2030 procurement | PRINCE2 + PRiSM |
| Multi-site dealership rollout | Critical Path Method + Hybrid (Water-Scrum-Fall) |
| AI / damage-assessment R&D | XPM + APF |
| Enterprise dealership-group rollout | RUP + PMBOK |
| Manufacturing-defect-style process improvement | Lean Six Sigma |

## Audiences

- SalisAuto project managers picking the right method for an engagement.
- Customer-success leads briefing implementation partners.
- Knowledge owners auditing methodology coverage.
- New hires onboarding into a methodology-specific role.

## Sources

- Scaffolded on 2026-06-23 by `_TOOLS/build_pm_doc.py`.
- Subsequent updates flow in via the watcher pipeline.