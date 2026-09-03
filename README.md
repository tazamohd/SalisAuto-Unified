# SALIS AUTO monorepo (consolidated from 16 tazamohd repositories, 3 Sep 2026)

| Path | Origin | What it is |
|---|---|---|
| `app/`, `server/`, `packages/`, `docs/`, `project/`, `project-control/` | SlClNe main | The current SALIS AUTO product: React app, Express server, e2e suite, CI and release gates. This is the root and the line to build on. |
| `apps-v2/` | sicine `feat/salisauto-implementation` | Prisma-based rewrite (`apps/web`, `apps/api`, `packages/shared`). Kept beside the root app until it reaches parity. |
| `legacy/salis-gms/` | SALIS-GMS `clean-source` | The Replit-era Garage Management System, newest line (73 route files, 243 server tests). Other lines live on `import/salis-gms/*` branches. |
| `legacy/gms-design-system/` | GMS | Design-system rebuild scaffold (14 pages). |
| `legacy/erp-scaffold/` | platform | Vite ERP scaffold (16 pages). |
| `platform/super-app/` | platformgf | Automotive super-app plan, 17 agents, 25 skills, wallet module. |
| `audits/` | mnus (+ CDX, gpt) | Platform audit reports, fixes package, bilingual video series, design blueprint. CDX and gpt were identical copies and were not imported. |
| `site/` | salisco-site | Salisco corporate site. |
| `tools/opencode/` | opncode | OpenCode command bundle and ECC agent tracker (without `node_modules`). |

Not imported: `design`, `ss`, `GOO`, `platform-`, `slisco-cd` (empty). Tracked secrets (`GMS/.env`, `user_credentials.csv`) were excluded and must be rotated.

---

# CODING AGENTS: READ THIS FIRST

This is a **handoff bundle** from Claude Design (claude.ai/design).

A user mocked up designs in HTML/CSS/JS using an AI design tool, then exported this bundle so a coding agent can implement the designs for real.

## What you should do — IMPORTANT

**Read the chat transcripts first.** There are 8 chat transcript(s) in `chats/`. The transcripts show the full back-and-forth between the user and the design assistant — they tell you **what the user actually wants** and **where they landed** after iterating. Don't skip them. The final HTML files are the output, but the chat is where the intent lives.

**Read `project/SALIS AUTO - Language Selection.html` in full.** The user had this file open when they triggered the handoff, so it's almost certainly the primary design they want built. Read it top to bottom — don't skim. Then **follow its imports**: open every file it pulls in (shared components, CSS, scripts) so you understand how the pieces fit together before you start implementing.

**If anything is ambiguous, ask the user to confirm before you start implementing.** It's much cheaper to clarify scope up front than to build the wrong thing.

## About the design files

The design medium is **HTML/CSS/JS** — these are prototypes, not production code. Your job is to **recreate them pixel-perfectly** in whatever technology makes sense for the target codebase (React, Vue, native, whatever fits). Match the visual output; don't copy the prototype's internal structure unless it happens to fit.

**Don't render these files in a browser or take screenshots unless the user asks you to.** Everything you need — dimensions, colors, layout rules — is spelled out in the source. Read the HTML and CSS directly; a screenshot won't tell you anything they don't.

## Bundle contents

- `README.md` — this file
- `chats/` — conversation transcripts (read these!)
- `project/` — the `Continuing previous work` project files (HTML prototypes, assets, components)
