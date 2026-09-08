# Diagram and Screenshot Standards

| | |
|---|---|
| **Audience** | Technical writers, designers, engineers documenting features, marketing and sales producing collateral |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_visual_asset_inventory.md`, `03_brand_visual_identity.md`, `../05_Architecture & Design/02_design_system.md` |

## Summary

Screenshots and diagrams appear in the user manual, training tracks, sales decks, the press kit, and investor material. This document sets the rules for producing them so that every new asset matches the existing library, respects the brand, protects customer data, and works in both Arabic and English. Follow the checklists at the end before adding any image to the documentation set.

## Screenshot standards

### Environment and data

| Rule | Detail |
|---|---|
| Source environment | The seeded demo environment (AutoFix Garage and QuickCare Motors, 70 staff users, 200 customers, 6,250+ records) or the sandbox; never a live customer tenant |
| Personal data | No real customer names, phone numbers, plates, VINs, Iqama numbers, or TRNs; demo data only; redact anything that slipped through |
| Secrets | Never capture settings screens that display API keys, connection strings, or tokens; blur if unavoidable |
| Role | Capture as the role the document is written for; a technician guide shows the technician portal, not the admin view |
| Plan | Capture on a plan that unlocks the feature (PRO for AI and emerging tech, ENTERPRISE for franchise) |

### Theme, language, and viewport

| Rule | Detail |
|---|---|
| Theme | Dark theme is the default for product documentation (the design system is dark-first); capture light theme in addition for user-manual chapters aimed at front-desk staff; both themes for any component that has a state difference |
| Language | English for the engineering documentation; Arabic RTL for user-facing manuals, training, and any sales material for the Saudi market; where a page is shown once, prefer Arabic with an English caption |
| Desktop viewport | 1440 x 900 as the standard; 1920 x 1080 for full-dashboard shots |
| Mobile viewport | 390 x 844 for the customer and technician PWAs; capture inside a plain device frame or none, not a branded phone mock-up |
| Sidebar | Default width 280 px, all groups expanded unless the point is to show collapsing |
| Zoom | 100% browser zoom; no scaling |

### Naming and format

- Filename in snake_case matching the module route or portal page, as in the `screens/` folder: `job_cards.png`, `client_portal_live_tracking.png`.
- Add a suffix for variants: `_ar` for Arabic, `_light` for light theme, `_mobile` for mobile viewport, `_v2` for a later capture. Example: `job_cards_ar_mobile.png`.
- PNG for UI captures; WebP only where a web page needs a smaller file; never JPEG for UI.
- Keep the original full-size capture; crop copies are named with `_crop`.
- No annotations baked into the master file; annotated copies get `_annotated`.

### Annotation style

- Callout numbers in circles using the brand blue gradient; text in Inter (Latin) or IBM Plex Arabic (Arabic).
- Highlight boxes 2 px in brand blue; never red or green, which conflict with state colours.
- Arrows only when order matters; otherwise numbered callouts.
- Blur with a solid block, not pixelation, when redacting.

## Diagram standards

### Diagram types and when to use them

| Type | Use for | Preferred tool |
|---|---|---|
| System context and container | Architecture overviews, portal and integration maps | Mermaid or draw.io exported to SVG |
| Sequence | Request lifecycles, ZATCA clearance, payment webhooks | Mermaid sequenceDiagram |
| Flowchart | Job-card lifecycle, appointment transitions, approval flows | Mermaid flowchart |
| State | Job card and appointment status machines | Mermaid stateDiagram |
| Entity relationship | Data model excerpts | Mermaid erDiagram |
| Org and RBAC | Role scopes and reporting lines | Table first; diagram only if hierarchy matters |
| Timeline and roadmap | Phases, release calendar | Mermaid gantt or a table |

Prefer a table when a diagram would have fewer than five nodes.

### Notation and palette

- One diagram, one question. Title states the question it answers.
- Boxes are nouns (systems, roles, records); arrows are verbs (calls, publishes, becomes).
- Palette: deep navy #0B1F3B for containers and headers, brand blue #0A5ED7 to #0BB3FF for primary flows and highlights, neutral greys for supporting nodes, action orange #F97316 only for warnings, failure paths, or pending states. Never use orange for success or emphasis.
- Text in Inter; Arabic labels in IBM Plex Arabic; minimum 12 px equivalent at final size.
- Legends only when more than two line styles are used.
- Mark anything not yet built as "planned" in the label; never draw planned components in the same style as live ones.

### RTL and bilingual diagrams

- Flow direction for Arabic-primary material runs right to left; Mermaid `flowchart RL` or mirrored layouts.
- Bilingual labels use "Arabic / English" on one line where space allows; otherwise produce two files with `_ar` and `_en` suffixes.
- Directional icons (chevrons, arrows) mirror under RTL.

### File format and source control

- Keep the Mermaid or draw.io source next to the exported image with the same basename.
- Export SVG for documents and PNG at 2x for slides.
- Filename convention: `diagram_<topic>_<type>.svg`, for example `diagram_zatca_clearance_sequence.svg`.
- Diagrams that encode counts (modules, tables, endpoints) must carry the date of the count in a footnote because counts drift.

## Accessibility

- Every image in a document has alt text that states what the reader would learn from it.
- Do not rely on colour alone to convey state in a diagram; add a label or icon.
- Contrast for text on navy is verified against WCAG 2.1 AA, matching the product's target.

## Checklists

**Before adding a screenshot**

- [ ] Captured from demo or sandbox data, no real customer information
- [ ] No secrets visible
- [ ] Correct role and plan for the audience
- [ ] Theme and language match the document's rules
- [ ] Standard viewport, 100% zoom, default sidebar width
- [ ] Snake_case filename with correct suffixes
- [ ] Master file unannotated; annotated copy named separately
- [ ] Alt text written

**Before adding a diagram**

- [ ] Title states the question the diagram answers
- [ ] Brand palette; orange only for warnings or failure paths
- [ ] Planned components marked as planned
- [ ] Source file saved alongside the export
- [ ] Counts dated in a footnote
- [ ] RTL variant produced if the document is Arabic-primary
- [ ] Alt text written

## Open items

- Whether a shared annotation template (callout circles, highlight boxes) exists as a design file `[to confirm]`.
- Standard device-frame policy for mobile screenshots in marketing material, as opposed to documentation, is a brand decision still open.
