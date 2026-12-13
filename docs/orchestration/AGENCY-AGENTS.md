# Agency agents in SALIS AUTO

121 agents from [msitarzewski/agency-agents](https://github.com/msitarzewski/agency-agents)
(MIT) are installed and live. This file says where they are, what they are allowed to do here,
and which one to call for which SALIS job.

They are **depth without context**: each one is strong in its craft and knows nothing about
this repository until you tell it. The rules it needs are in the
*"If you are a general-purpose agent"* section of [`AGENTS.md`](../../AGENTS.md), which every
agent inherits inside this repo. Read that before delegating anything that writes code.

## Where they live

| | |
|---|---|
| Active roster | `~/.claude/agents/agency/` — 121 `agency-*.md`, loaded every session |
| Full library | `~/.claude/agency-agents/` — all 271 agents plus the NEXUS playbook and four runbook rosters. Not loaded; a copy-one-file source |
| This repo | nothing. `.claude/agents/` holds only the eight `salis-*` agents |

Installed globally on purpose. `.claude/agents/` is tracked, so a project install would commit
121 third-party files and would still miss every worktree under `.claude/worktrees/` unless it
were carried on each branch. Global reaches every worktree with a zero-line repo diff.

Upstream bodies are byte-identical; only the frontmatter `name:` was rewritten to an
`agency-`-prefixed slug, so a re-download and re-install reapplies cleanly.

## Routing — SALIS job to agent

Name the agent explicitly. With roughly 290 descriptions in context, automatic selection is a
coin flip between near-identical specialists, and the wrong pick costs a whole turn.

### Frontend and design

| Job | Agent | Then |
|---|---|---|
| New or reskinned screen | `agency-frontend-developer` | `salis-gate-keeper` → `salis-design-review` → `salis-sweeps` → `salis-acceptance` |
| Component or design-system work | `agency-ui-designer` | `salis-gate-keeper` |
| Screen feels generic or unfinished | `agency-ui-finish-gate-reviewer` | — |
| Arabic/RTL, plurals, locale formatting | `agency-i18n-engineer` | `salis-sweeps` |
| WCAG 2.2 AA audit | `agency-accessibility-auditor` | `salis-sweeps` |
| Conversion read of a public page | `agency-persona-walkthrough` | — |
| Capacitor iOS/Android build and release | `agency-mobile-release-engineer` | — |

### Server and data

| Job | Agent | Then |
|---|---|---|
| Route, service or API shape | `agency-backend-architect` | `salis-db-guard` if it touches data |
| Query plans, indexes, slow reads | `agency-database-optimizer` | `salis-db-guard` |
| Replication, backups, zero-downtime migration | `agency-database-reliability-engineer` | `salis-db-guard` |
| OAuth/OIDC, SSO, sessions, RBAC/ABAC | `agency-identity-access-engineer` | `salis-db-guard` |
| Payment provider integration | `agency-payments-billing-engineer` | read `docs/gov-access/REGISTER.md` first |
| Public/partner API contract, versioning | `agency-api-platform-engineer` | — |
| Job cards, quotations, VAT invoices as PDF | `agency-pdf-engine-architect` | — |
| Document AST and paged layout | `agency-universal-document-compiler` | — |

### Security and compliance

| Job | Agent |
|---|---|
| Threat model, trust boundaries | `agency-security-architect` |
| Secure code review, SAST/DAST | `agency-appsec-engineer` |
| Audit of AI-written code — secrets, broken RLS, injection sinks | `agency-ai-generated-code-auditor` |
| Secrets lifecycle and rotation | `agency-secrets-credential-engineer` |
| PII, consent, DSAR, retention | `agency-privacy-engineer` |
| SOC 2 / ISO 27001 / PCI readiness | `agency-compliance-auditor` |
| Authorized pen test | `agency-penetration-tester` |

### Testing and delivery

| Job | Agent |
|---|---|
| Playwright/Cypress E2E, flake removal | `agency-test-automation-engineer` |
| API contract testing | `agency-api-tester` |
| Performance benchmarking | `agency-performance-benchmarker` |
| Reading a failing suite | `agency-test-results-analyzer` |
| Screenshot-backed evidence | `agency-evidence-collector` |
| "Is this really done?" | `agency-reality-checker` |
| Smallest possible diff for a bug fix | `agency-minimal-change-engineer` |
| CI/CD pipelines | `agency-devops-automator` |
| SLOs, error budgets, observability | `agency-sre` |
| Incident command and post-mortem | `agency-incident-response-commander` |

### Codebase comprehension

| Job | Agent |
|---|---|
| Onboarding a new engineer or agent to a subsystem | `agency-codebase-onboarding-engineer` |
| Drift from many AI tools over many sessions | `agency-codebase-archaeologist` |
| Architecture and DDD decisions | `agency-software-architect` |
| Developer docs, API reference, READMEs | `agency-technical-writer` |

### Business, marketing and sales

`salis-marketing` owns the product's bilingual voice. The agency marketing agents are for
channel craft underneath it — brief them, let them draft, then have `salis-marketing` set the
voice.

| Job | Agent |
|---|---|
| Positioning and competitive strategy | `agency-business-strategist` |
| Pricing model for the Saudi market | `agency-pricing-analyst` |
| VAT, ZATCA, multi-jurisdiction tax | `agency-tax-strategist` |
| Books, reconciliation, month-end close | `agency-bookkeeper-controller` |
| Forecasting and financial models | `agency-financial-analyst` |
| Technical SEO | `agency-seo-specialist` |
| llms.txt, AI-crawler discovery | `agency-aeo-foundations` |
| Google/Meta/Microsoft paid media | the seven `agency-paid-media-*` agents |
| Lifecycle email | `agency-email-strategist` |
| Outbound, discovery, deals, proposals | `agency-outbound-strategist`, `agency-discovery-coach`, `agency-deal-strategist`, `agency-proposal-strategist` |
| Pre-sales engineering and demos | `agency-sales-engineer` |
| Onboarding, health, renewal | `agency-customer-success-manager` |
| Arabic ↔ English cultural read | `agency-cultural-intelligence-strategist` |

### Agent infrastructure

| Job | Agent |
|---|---|
| Writing or tuning an agent prompt | `agency-prompt-engineer` |
| Designing a multi-agent pipeline | `agency-multi-agent-systems-architect` |
| Mapping a workflow tree before building | `agency-workflow-architect` |
| Building an MCP server | `agency-mcp-builder` |

## Installed but off-stack

Live and callable, kept for work outside the monorepo — the Salisco sites, hardware, and
side projects. None of them should touch `app/` or `server/`.

`agency-wordpress-shopping-cart` · `agency-wordpress-performance` · `agency-cms-developer` ·
`agency-salesforce-architect` · `agency-embedded-firmware-engineer` · `agency-iot-fleet-engineer` ·
`agency-video-streaming-engineer` · `agency-desktop-app-engineer` ·
`agency-llm-post-training-engineer` · `agency-government-digital-presales-consultant` ·
`agency-supply-chain-strategist` · `agency-multi-platform-publisher`

## Cost

Every agent's `description` loads into context each session: about 290 of them across the
121 agency agents, 161 other global agents and the 8 `salis-*` agents. That is the price of
breadth, and it was chosen deliberately. Two consequences worth remembering: name agents
explicitly rather than relying on routing, and if a session ever needs the context back,
moving a file out of `~/.claude/agents/agency/` into the library parks that agent without
losing it.

## There is no UI

The upstream repository ships markdown agents, bash installers and CI lint scripts — no
dashboard, no web app. The interface to these agents is Claude Code itself: the `/agents`
command, and the agent picker in the desktop app.
