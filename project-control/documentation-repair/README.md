# Documentation repair — launch instructions

Seventeen sequential tasks repair the SalisAuto-Unified documentation found in the 2026-10-06 audit. Together they cover all **704 files** in the plan. Each prompt registers itself on the SAHEL dashboard (**docs** tab, polls every 3 seconds).

## Before you start

1. Open the SalisAuto-Unified repository in Codex, in the **same shared cloud workspace** where the dashboard runs.
2. Start the dashboard if it is not running:

   ```bash
   node project-control/documentation-repair/control.mjs serve
   ```

   Then open `http://127.0.0.1:8787/` → **docs** (forward port 8787 if your browser is outside the workspace).
3. Check that all tasks show **QUEUED**: `node project-control/documentation-repair/control.mjs status`.

## Run order

Run **one task at a time, in order**. A task cannot start until the previous one is DONE (the control script enforces this).

| # | Task | Model | Reasoning | Category | Files | Prompt |
| --- | --- | --- | --- | --- | ---: | --- |
| 01 | API extractor repair | `gpt-6-astra` | High | upstream / final | — | [prompts/DOC-01.md](prompts/DOC-01.md) |
| 02 | Schema/security extractor repair | `gpt-6-astra` | High | upstream / final | — | [prompts/DOC-02.md](prompts/DOC-02.md) |
| 03 | MVP scope and acceptance | `gpt-6-astra` | High | 01 MVP scope, requirements and acceptance | 29 | [prompts/DOC-03.md](prompts/DOC-03.md) |
| 04 | Architecture and decisions | `gpt-6-astra` | High | 02 Architecture, diagrams and decisions | 95 | [prompts/DOC-04.md](prompts/DOC-04.md) |
| 05 | APIs and integrations | `gpt-6.1-sol` | High | 03 API contracts and external integrations | 54 | [prompts/DOC-05.md](prompts/DOC-05.md) |
| 06 | Database and integrity | `gpt-6.1-sol` | High | 04 Database, relationships and integrity | 16 | [prompts/DOC-06.md](prompts/DOC-06.md) |
| 07 | Security and privacy | `gpt-6-astra` | High | 05 Security, authentication and privacy | 18 | [prompts/DOC-07.md](prompts/DOC-07.md) |
| 08 | Setup and operations | `gpt-6.1-sol` | High | 07 Development setup, deployment and operations | 33 | [prompts/DOC-08.md](prompts/DOC-08.md) |
| 09 | UI, Arabic and accessibility | `gpt-6.1-sol` | High | 08 UI/UX, Arabic, accessibility and mobile | 13 | [prompts/DOC-09.md](prompts/DOC-09.md) |
| 10 | Agent instructions | `gpt-6.1-sol` | High | 09 Agent instructions and repository entrypoints | 21 | [prompts/DOC-10.md](prompts/DOC-10.md) |
| 11 | Commercial and legal claims | `gpt-6.1-sol` | High | 10 Commercial, marketing and legal claims | 62 | [prompts/DOC-11.md](prompts/DOC-11.md) |
| 12 | Governance and delivery | `gpt-6.1-sol` | High | 11 Project governance, ownership and delivery | 69 | [prompts/DOC-12.md](prompts/DOC-12.md) |
| 13 | Documentation migration | `gpt-6.1-sol` | Medium | 12 Documentation governance, migration and history | 51 | [prompts/DOC-13.md](prompts/DOC-13.md) |
| 14 | Guides and training | `gpt-6.1-sol` | Medium | 13 User guides, training and published resources | 184 | [prompts/DOC-14.md](prompts/DOC-14.md) |
| 15 | Business workflows | `gpt-6.1-sol` | High | 14 Business domains, processes and workflows | 35 | [prompts/DOC-15.md](prompts/DOC-15.md) |
| 16 | Testing and release evidence | `gpt-6-astra` | High | 06 Testing, release readiness and evidence | 24 | [prompts/DOC-16.md](prompts/DOC-16.md) |
| 17 | Regeneration and final verification | `gpt-6.1-sol` | High | upstream / final | — | [prompts/DOC-17.md](prompts/DOC-17.md) |

Category tasks total 704 files (14 categories). DOC-01, DOC-02 and DOC-17 work on tooling and regenerated outputs across categories.

## For each task

1. Open the prompt file and copy everything below the `---` line.
2. Start a **new** Codex session attached to this workspace.
3. Select the recommended model and reasoning level (if your picker shows different names, choose the closest equivalent).
4. Paste and run. Its first command registers it as **RUNNING** on the dashboard.
5. Watch progress in the **docs** tab. Start the next task only after this one shows **DONE**.

## Lifecycle commands

| Command | Effect on dashboard |
| --- | --- |
| `start <ID> --model <m> --note <n>` | QUEUED → RUNNING (fails if the previous task is not DONE or this one is already running) |
| `progress <ID> --progress <0-99> --note <n>` | Updates the progress bar; must increase |
| `blocked <ID> --note <n>` | BLOCKED; resume with `progress` |
| `failed <ID> --note <n>` | FAILED; can be restarted with `start` |
| `done <ID> --note <n> --evidence <report>` | DONE, 100% (evidence required) |
| `status` | Prints the full state as JSON |

A RUNNING task with no update for 15 minutes shows as **STALE**.

## Notes

- Choosing a model in the picker is not detected; only the registration command makes a run visible.
- Progress is reported by the model. Review each `reports/DOC-xx.md` before you accept the work.
- All 17 tasks share the usage quota of the account that runs them.
- Remote dashboards: set `SALIS_DASHBOARD_URL` (HTTPS or localhost) and `SALIS_DASHBOARD_TOKEN`. Unauthenticated writes are refused.
- Owner decisions (MVP scope, provider substitution, native phase, RC sign-off) stay **PENDING**; no task may take them for you.
