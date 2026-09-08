# a — Core Reference Set

The concise, canonical reference for SALIS AUTO. Eight folders, each holding three or four documents that state the current position on their subject without narrative or history. When two documents in this workspace disagree, this set is the one to trust.

| | |
|---|---|
| **Audience** | Engineering, product, operations, and anyone who needs the current answer rather than the story behind it |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |

| Folder | What it covers |
|---|---|
| `01_Strategy` | Vision and positioning, market and competitive landscape, business model and pricing, three-year roadmap |
| `02_Requirements` | Product requirements summary, functional requirements by module, non-functional requirements, user stories and acceptance criteria |
| `03_Architecture` | System architecture, backend and API architecture, frontend architecture, deployment and infrastructure |
| `04_Data` | Data model overview, core entities and relationships, database operations and migrations, data governance and hardening |
| `05_UIUX` | Design system and tokens, navigation and information architecture, component patterns and states, accessibility and right-to-left localisation |
| `06_Operations` | Runbook index and on-call, deployment and release procedure, monitoring and incident response, backup recovery and disaster recovery |
| `07_Study_Guide` | How to study the platform, module-by-module study notes, glossary, self-check questions |
| `09_Expert_Training` | Expert curriculum, power-user techniques, administration mastery, certification assessment |

There is no folder numbered 08; the numbering follows the original folder layout and has been left as found.

## Reading paths

- **New engineer:** `03_Architecture`, then `04_Data`, then `06_Operations`.
- **New product manager:** `01_Strategy`, then `02_Requirements`, then `05_UIUX`.
- **New designer:** `05_UIUX`, then `02_Requirements`.
- **New customer success manager or trainer:** `07_Study_Guide`, then `09_Expert_Training`.
- **Technical due diligence:** `03_Architecture` and `04_Data`, then `../f/2-Technical and System Specification Documents_`.

## How this set relates to the rest of the workspace

| If you need | Go to |
|---|---|
| The delivery story and operating handbook | `../b` |
| Company operating material and executive packs | `../c` |
| The formal corporate handbook | `../d` |
| The knowledge base programme | `../e` |
| A single pack to hand to an outsider | `../f` |
| A readable book-length treatment | `../h` |
