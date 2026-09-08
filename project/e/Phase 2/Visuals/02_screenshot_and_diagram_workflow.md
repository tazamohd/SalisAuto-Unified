# Screenshot and Diagram Workflow

| | |
|---|---|
| **Audience** | Writers, designer owning `screens/` and `visuals/`, reviewers, translators |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_visual_standards_for_kb.md`, `../../Phase 1/File Analysis/02_inventory_findings.md`, `../../Phase 4/Admin & Maintenance/02_review_and_update_cadence.md` |

## Summary

Two asset stores already exist under PROJECT: `screens/` with 210 PNG captures named by feature (plus a `Videos/` sub-folder) and `visuals/` with 3,540 PNG exports, almost all auto-named `PNG_<number>.png`, plus `System_Architecture_Diagram.png` and a `Videos/` sub-folder. A third store, `app pages/`, holds 305 HTML page captures. This workflow says how a writer finds or creates an image, how it is named and registered, and when it is re-captured. The first job is an asset register, because 3,540 unnamed files cannot be reused safely.

## Asset stores and their roles

| Store | Count (2026-09-05) | Role in the workflow |
|---|---|---|
| `PROJECT/screens/` | 210 PNG | Curated feature captures; the first place a writer looks |
| `PROJECT/visuals/` | 3,540 PNG, 1 named diagram | Bulk exports; mined into `screens/` via the register, otherwise left alone |
| `PROJECT/app pages/` | 305 HTML, 1 TXT | Static page captures used to re-shoot a screen when the live app is unavailable or the state is hard to reproduce |
| `screens/Videos/`, `visuals/Videos/` | not counted | Short clips; referenced by title only |

Counts were taken with `ls <store> | wc -l`; re-run before each quarterly review.

## Finding an existing image

1. Search `screens/` by feature name: `ls screens | grep -i invoice`.
2. If found, check it against the visual standard (theme, language, demo data, crop). Reuse only if it passes; otherwise re-capture.
3. If not found, check the asset register for a `visuals/` entry with a matching subject.
4. If still not found, capture a new image.

## Capturing a new screenshot

1. Sign in to the demo garage as the role the article is written for (roles determine which menus appear).
2. Set language (English or Arabic) and theme per the standard.
3. Navigate to the screen using the exact menu path the article states.
4. Put the screen in the state the step describes (for example an invoice in **Draft**).
5. Capture at 100% zoom, 1440-wide desktop viewport, or device frame for mobile portals.
6. Crop to the relevant region; annotate only if the action is ambiguous, in action orange.
7. Optimise to PNG under 300 KB.
8. Name and store per the next section; add a register row.
9. In the article, reference the image with alt text that says what to notice.

For screens that need an integration key (SMS, WhatsApp, email, OpenAI, ZATCA, online card payment), capture the state the reader will actually see (the configuration prompt or the development result), not a mocked success.

## Naming and storage

| Item | Rule | Example |
|---|---|---|
| File name | kebab-case, subject then step or state, language suffix for Arabic | `create-invoice-step-3.png`, `create-invoice-step-3.ar.png` |
| Location | `screens/` for anything referenced by an article; mirror the KB category as a prefix rather than a sub-folder (no new folders are created in Phase 2) | `finance-create-invoice-step-3.png` |
| Diagram source | `visuals/` keeps the editable source (`.excalidraw`, `.d2`, `.mmd`) next to the export | `system-architecture.excalidraw`, `system-architecture.svg` |
| Video | Title-cased file name in the `Videos/` sub-folder; referenced by title, not embedded | |

Existing `screens/` files use snake_case (`accounts_payable.png`); they are not renamed in bulk. A file is renamed to kebab-case only when it is first referenced by a KB article, and the register records both names.

## The asset register

A single Markdown table `[to confirm]` location (proposed `e/Phase 2/Visuals/` is closed to new files in this phase; the designer keeps it in `a/05_UIUX` or the future docs repository).

| Column | Content |
|---|---|
| Asset ID | `img-0001` sequential |
| File | Current path |
| Subject | Screen and state in words |
| Surface | `surface:` tag value |
| Language | `en`, `ar` |
| Theme | `dark`, `light` |
| Captured | ISO date and product version |
| Used by | KB node IDs |
| Status | `current`, `stale`, `retired` |

Bootstrap procedure for `visuals/`: sample 50 files, classify subjects, and decide whether the store is worth registering in full or archived as Tier 0 with only named files kept. The `PNG_<number>` pattern suggests bulk export from a design or capture tool; the number alone does not identify the subject.

## Diagrams

1. Write the diagram as Mermaid inside the article whenever the shape allows (flow, sequence, entity relationship).
2. For architecture views, start from `System_Architecture_Diagram.png`, redraw in Excalidraw, and export SVG; keep the source in `visuals/`.
3. Label arrows; keep to 12 nodes; use portal and role names exactly as the product does.
4. Arabic articles get Arabic labels by editing the Mermaid text, not by re-drawing.

## Re-capture triggers

| Trigger | Action |
|---|---|
| Release changes a screen referenced by an article | Re-capture within the release cycle; mark old asset `stale` |
| Design system major version change | Audit all `current` assets |
| Quarterly review (Phase 4 cadence) | Sample 10% of `current` assets against the live app |
| Feedback flags an outdated image | Re-capture within the feedback SLA |
| Article translated | Capture the Arabic variant at the same time |

## Roles

| Role | Responsibility |
|---|---|
| Writer | Requests or captures images; writes alt text; adds register rows |
| Designer | Owns the stores and register; runs the `visuals/` bootstrap; maintains diagram sources |
| Reviewer | Checks images against the standard before publish |
| Translator | Requests Arabic captures alongside translation |

## Open items

- `[to confirm]` Location of the asset register.
- `[to confirm]` Whether `visuals/` is registered in full or archived after sampling.
- `[to confirm]` Whether `app pages/` HTML captures render faithfully enough to re-shoot from.
