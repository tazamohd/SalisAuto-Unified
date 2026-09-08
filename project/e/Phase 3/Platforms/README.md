# Phase 3 / Platforms — Index

This folder selects where the SALIS AUTO knowledge base is published and defines the pipeline that gets Markdown from the working archive onto those surfaces with checks passing. Four options are compared (Markdown in a repository, static site generator, in-app help centre, wiki) against criteria drawn from the access model, the bilingual requirement, and the docs-as-code practice in theme 15. Readers: documentation lead, engineering lead, platform configurator, and the person who runs releases.

| File | What it covers |
|---|---|
| `01_platform_options_and_selection.md` | The four options, selection criteria, scoring, the recommended combination, and what each surface serves |
| `02_publishing_pipeline.md` | Repository layout, branch and review rules, CI checks (front matter, Markdownlint, Vale, links, class), builds per tier, deployment, rollback, and observability |

## Recommendation in brief

Markdown in a Git repository is the single source; a static site generator builds the public and partner sites; the in-app help centre (`/knowledge-base` route) serves tenant content from the same Markdown via the pipeline; an internal wiki is used only for meeting notes and decision capture, never for KB articles.

See also: `../Permissions/` (what the pipeline must enforce), `../../Phase 4/Export/` (bundles produced from the same pipeline), `/c/DOCWRITR/DEPLOYMENT.md` (production stack the in-app surface runs on).
