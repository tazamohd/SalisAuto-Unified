# Platform — Automotive Super App

The standalone home for the **automotive super app** initiative (formerly planned inside
SALIS-GMS). This repo holds the strategy, the AI agent army, the skills, and the build plan.
SALIS AUTO remains a separate product and acts as the **garage/supply backbone** that this
platform integrates with.

> Split out of `salis-gms` to start fresh. The **fleet** section (and the other mini-apps) will be
> built here.

## Concept (one line)
A Saudi/GCC, Arabic-first **super app** for everything automotive — garage booking, parts, roadside,
**fleet**, insurance, rentals, ride-share — on shared rails (Identity · Wallet/Ledger · Payments ·
Notifications · Orders), with SALIS as the supply backbone.

## What's in this repo

| Path | What |
|---|---|
| `docs/super-app/` | The full plan: strategy, architecture, tech stack, roadmap & resourcing, team roles, delivery model, **agent org**, and the **master plan + sprint schedule**. Start at `docs/super-app/README.md`. |
| `.claude/agents/` | 17 specialist subagents (orchestrator + analysts, architects, build/security/QA/marketing leads). See `.claude/agents/README.md`. |
| `.claude/skills/` | 25 curated dev skills + `marketing-content-studio` (distilled marketing templates). |
| `.mcp.json` | Registers the **ruflo** agent-orchestration MCP server (one-time trust approval on first interactive `claude`). |
| `docs/super-app/marketing/` | Marketing content studio reference + the 70-GPT helper catalog. |

## Start here
1. Read `docs/super-app/README.md` (the "START POINT").
2. Drive the build with the orchestrator: *"`superapp-orchestrator`: run the S0 planning round."*
3. Next concrete step in the plan: design the shared-rail Drizzle schema (Identity, Wallet/Ledger,
   Catalog, Orders), then the **fleet** mini-app (Wave 2 — fleet management + Wasl + telematics).

## Stack (target)
TypeScript end-to-end · React 18 + Vite (web) · React Native/Expo (mobile) · Express/BFF ·
PostgreSQL + Drizzle + PostGIS · Redis · WebSockets · OpenAI. See `docs/super-app/02-tech-stack.md`.
