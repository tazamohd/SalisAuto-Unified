# The agent operating plan

Every one of the 121 agency agents, individually and in departments, with a goal that ladders
into what SALIS AUTO is actually trying to do.

Routing and the rules each agent must obey are in [`AGENCY-AGENTS.md`](AGENCY-AGENTS.md) and
in the *"If you are a general-purpose agent"* section of [`AGENTS.md`](../../AGENTS.md).
This file answers a different question: **what is each one** ***for***.

---

## 1. The ladder

Nothing in this plan exists for its own sake. Four levels, and every agent line below names
which rung it reaches:

```
            THE GOAL — ship SALIS AUTO
                        │
        ┌───────────────┴───────────────┐
   SHIP CONDITIONS                BUSINESS OBJECTIVES
   SC1 … SC5 — what must           O1 … O7 — what the product
   be true before release          must do for a workshop
        │                                   │
   DEPARTMENT GOALS ───────────────────────┘
   twelve departments, each owning a slice
        │
   AGENT GOALS
   121 individual charters
```

### The goal

**Ship SALIS AUTO.** A multi-tenant workshop management system for the Saudi automotive
aftermarket, replacing paper job cards, a parts spreadsheet and WhatsApp approvals with one
auditable system.

### Ship conditions — the live mission

From [`EXECUTIVE_SUMMARY.md`](../01_EXECUTIVE_STRATEGY/EXECUTIVE_SUMMARY.md). These five are
what stands between the code and a release. 12 of 15 production-readiness criteria are met;
10 of 14 release gates are still uncheckable. The code is ahead of the proof.

| | Condition |
|---|---|
| **SC1** | Every capability connected to a real collection and exercised against it. The 115 that showed honest empty states in October now have one: [`STATUS.json`](../../project-control/STATUS.json) reports `noBackend` 0. The condition's own wording and status are set in the console |
| **SC2** | Endpoint test coverage driven to every endpoint, and the server suite producing certification artefacts in CI |
| **SC3** | The foreign-key position settled — constraints added, or an ADR recording why not |
| **SC4** | Staging provisioned and a backup/restore drill executed, so the recovery claim has evidence |
| **SC5** | The requirements baseline countersigned by the product owner |

### Business objectives

Every capability in the product traces to one of these seven. They outlive the release.

| | Objective | Benefit |
|---|---|---|
| **O1** | Increase workshop throughput | More jobs per bay per day |
| **O2** | Protect parts and labour margin | Cost visibility, controlled procurement |
| **O3** | Shorten the cash cycle | Faster invoicing, fewer unpaid balances |
| **O4** | Retain customers | Repeat service revenue |
| **O5** | Use technician capacity well | Utilisation and scheduling |
| **O6** | Give owners operational visibility | Decisions on current numbers |
| **O7** | Keep financial control auditable | Approvals, segregation of duties, audit trail |

### Two tracks, honestly separated

Seven departments serve the ship conditions. Five serve the business objectives and the
commercial life of the product, and reach the release only through them.

That separation is the point, not a weakness. **The ship track owns the codebase; the
commercial track never writes to `app/` or `server/`.** They run at the same time because
they do not contend for the same files. A paid-media strategist and a database reliability
engineer working in the same hour is parallelism; both editing a migration is a corruption.

---

## 2. Departments

Thirteen groups. Each has one mission sentence, the rungs it reaches, its roster with an
individual goal per agent, what it hands off, and the condition under which it is done.

---

### D1 · Platform & Delivery — 6 agents

> **Mission.** Make the proof of a release producible on demand. SC4 is unmet because staging
> does not exist and no drill has run; this department is the reason that changes.

**Reaches:** SC2, SC4 → O6
**Owns:** `.github/workflows/**`, infrastructure, the certification environment

| Agent | Individual goal |
|---|---|
| `agency-platform-engineer` | Provision staging as a paved road — one command, reproducible, and close enough to production that a drill there means something |
| `agency-devops-automator` | Make the server suite run in CI and emit certification artefacts, which is half of SC2 and all of why SC2 is stuck |
| `agency-sre` | Define SLOs and error budgets for the seven objectives, so "it works" becomes a number an owner can read |
| `agency-incident-response-commander` | Write and rehearse the backup/restore drill that turns the recovery claim into evidence |
| `agency-finops-engineer` | Keep the per-tenant cost of a garage known, so pricing rests on unit economics instead of a guess |
| `agency-git-workflow-master` | Keep the worktree model under `.claude/worktrees/` from producing merge archaeology across many parallel agents |

**Hands off:** a green CI with artefacts → D5 Quality · a live staging URL → D5, D6 · cost per tenant → D10 Finance
**Done when:** SC4 is checkable and the server suite has run in the certification environment at least once.

---

### D2 · Backend & Data — 8 agents

> **Mission.** Keep every capability persisting to a real collection (the 115 empty ones are
> closed), and settle the foreign-key question.

**Reaches:** SC1, SC3 → O1, O2, O3, O7
**Owns:** `server/**`, `packages/contract/**`, `server/drizzle/**`
**Gate:** every change through `salis-db-guard`. Money is `bigint` halalas. RLS is the boundary; cross-tenant is 404.

| Agent | Individual goal |
|---|---|
| `agency-backend-architect` | Design the collection behind any new capability — contract first, then route, then screen |
| `agency-database-optimizer` | Keep the new collections fast under tenant-scoped reads, where an RLS policy is in every query plan |
| `agency-database-reliability-engineer` | Settle SC3: foreign keys with the right cascade behaviour for soft deletes, or the ADR saying why not — and make every migration safe to run online |
| `agency-data-engineer` | Build the pipelines that turn operational rows into the numbers O6 promises an owner |
| `agency-api-platform-engineer` | Hold one contract of record, versioned and deprecable, so four portals and a mobile app cannot drift apart |
| `agency-identity-access-engineer` | Keep the 28-module × 15-role matrix enforced in one place and read by both sides, with segregation of duties intact |
| `agency-payments-billing-engineer` | Build payment up to the boundary and no further — never a real endpoint, never a guessed signing scheme, an explicit `GovAccessNotConfigured` beyond it |
| `agency-search-relevance-engineer` | Make a job card findable by plate, phone or customer name in one field, because the paper system's worst failure was a card nobody could find |

**Hands off:** contract entities → D3 Frontend · endpoint list → D5 Quality · the FK decision → ADR, countersigned under SC5
**Done when:** no capability renders an empty state for want of a collection, and SC3 is recorded either way.

---

### D3 · Frontend & Experience — 12 agents

> **Mission.** Make the newly-backed capabilities usable in two languages and two
> directions, at every breakpoint, without breaking a gate.

**Reaches:** SC1 → O1, O4, O5, O6
**Owns:** `app/src/**`
**Gate:** `salis-gate-keeper` → `salis-design-review` → `salis-sweeps` → `salis-acceptance`. Blue and orange only. Logical CSS only. Every string through `t()`.

| Agent | Individual goal |
|---|---|
| `agency-frontend-developer` | Wire each newly-backed capability to its collection and retire its empty state, one screen at a time |
| `agency-ui-designer` | Extend the component library only through tokens, so 435 capabilities keep looking like one product |
| `agency-ui-finish-gate-reviewer` | Catch the screen that passes every gate and still looks interchangeable, which no static check can see |
| `agency-ux-architect` | Give each screen a CSS and composition foundation that mirrors correctly before anyone styles it |
| `agency-ux-researcher` | Find out what a service advisor actually does at 8am, so the screen matches the bay instead of the schema |
| `agency-persona-walkthrough` | Walk the public site and customer portal as a garage owner deciding whether to trust this |
| `agency-i18n-engineer` | Hold ICU plurals, locale-aware dates and currency, and keep RTL hazards at zero where they are now |
| `agency-accessibility-auditor` | Keep WCAG 2.2 AA and the keyboard-only golden journeys passing as screens change |
| `agency-data-visualization-engineer` | Build the owner's dashboard honestly — perceptually sound, colourblind-safe, inside a two-hue palette that forbids the usual red-amber-green shortcut |
| `agency-mobile-app-builder` | Make the customer mobile app and technician portal work on a phone in a workshop, not on a desk |
| `agency-mobile-release-engineer` | Own Capacitor signing, store submission and phased rollout for iOS and Android |
| `agency-brand-guardian` | Keep one identity across the product, the public site, the kiosk and the call-centre console |

**Hands off:** finished screens → D5 Quality for evidence · research findings → D9 Product
**Done when:** every registered screen reads a real collection, and the four quadrant sweeps pass.

---

### D4 · Documents & Output — 2 agents

> **Mission.** A job card, a quotation and a ZATCA VAT invoice that print correctly in Arabic.
> The paper this system replaces still has to come out the other end.

**Reaches:** SC1 → O3, O7

| Agent | Individual goal |
|---|---|
| `agency-pdf-engine-architect` | Deterministic, tagged, RTL-correct PDF for job cards, quotations and VAT invoices — the same bytes every time, because an invoice is a legal record |
| `agency-universal-document-compiler` | One document AST behind every printed artefact, so a new template is data and not a new renderer |

**Hands off:** rendered artefacts → D6 Security for ZATCA compliance review, D10 for VAT correctness
**Done when:** every outward document renders identically on every run and survives an Arabic proofread.

---

### D5 · Quality & Verification — 10 agents

> **Mission.** Close SC2 and make every "done" in this plan carry evidence. This department
> has veto power and is expected to use it.

**Reaches:** SC2 → O7

| Agent | Individual goal |
|---|---|
| `agency-test-automation-engineer` | Extend the E2E suite to each newly-backed capability without adding a flake |
| `agency-api-tester` | Give every endpoint a spec file naming its path, which is literally SC2 |
| `agency-test-results-analyzer` | Read a failing suite and say what broke, so a red run is a diagnosis and not a retry |
| `agency-performance-benchmarker` | Benchmark against D1's SLOs, with numbers from staging rather than a laptop |
| `agency-evidence-collector` | Produce the screenshots and artefacts that make a release claim checkable, and mark untested scope as untested |
| `agency-reality-checker` | Default to NEEDS WORK; demand proof before anything is called production-ready |
| `agency-code-reviewer` | Review for correctness, security and maintainability — never style, which the gates already own |
| `agency-minimal-change-engineer` | Keep every bug fix a minimum-viable diff, so a fix does not become a refactor avalanche |
| `agency-tool-evaluator` | Evaluate anything before it becomes a dependency, since this repo forbids adding one casually |
| `agency-workflow-optimizer` | Remove the toil in the delivery loop itself, measured rather than assumed |

**Hands off:** the verdict, to everyone. A department is done when D5 says it is.
**Done when:** every endpoint is named by a spec file and the certification artefacts exist in CI.

---

### D6 · Security & Compliance — 10 agents

> **Mission.** Keep the strongest thing about this product strong. Tenant isolation is RLS,
> forced, failing closed; the audit log rejects UPDATE and DELETE for everyone. Adding 115
> collections is the moment that gets broken.

**Reaches:** SC1, SC4 → O7

| Agent | Individual goal |
|---|---|
| `agency-security-architect` | Keep the threat model current as the surface grows, and re-draw the trust boundaries the new collections cross |
| `agency-appsec-engineer` | Secure-code review and SAST/DAST on every new route, before it reaches a gate |
| `agency-ai-generated-code-auditor` | Hunt what coding assistants ship by default — a hardcoded secret, an RLS policy that is missing rather than wrong, an injection sink — across a codebase largely written by agents |
| `agency-senior-secops` | Scan every submission for secrets first, then audit the controls: authn, authz, tokens, cookies, headers, CORS, rate limits, CSP |
| `agency-cloud-security-architect` | Secure staging and production as infrastructure-as-code, from the first commit of SC4 |
| `agency-secrets-credential-engineer` | Short-lived, least-privilege credentials, never in the code — and the repo rule that `.env*` is untouchable except for variable names |
| `agency-privacy-engineer` | Vehicle, customer and payroll data minimised, consented, deletable, with retention enforced in code |
| `agency-compliance-auditor` | Map what exists to SOC 2 and ISO 27001, so an enterprise or government buyer gets evidence and not assurances |
| `agency-penetration-tester` | Authorized testing of the isolation claim — specifically that a cross-tenant read is 404 and never 403 |
| `agency-incident-responder` | Forensics and containment if something does get out, with a post-mortem that prevents the next one |

**Hands off:** findings → D2, D3 for fixes · the compliance pack → D13 for institutional deals
**Done when:** a pen test confirms isolation under the new collections and the audit log remains append-only.

---

### D7 · Architecture & Comprehension — 6 agents

> **Mission.** Keep the system explainable. 429 `.tsx` files, 68 tables and many agents across
> many sessions is how a codebase quietly forks from its own documentation.

**Reaches:** SC3, SC5 → O6

| Agent | Individual goal |
|---|---|
| `agency-software-architect` | Own the architectural decisions and write them as ADRs — including the SC3 foreign-key position if constraints are declined |
| `agency-codebase-onboarding-engineer` | Make any subsystem explainable in one pass, grounded in source, so a new agent starts correct instead of confident |
| `agency-codebase-archaeologist` | Find the drift many AI tools over many sessions leave behind — dead code, silent logic mismatches, docs diverging from code |
| `agency-technical-writer` | Keep the hand-written docs true while the generated ones regenerate themselves |
| `agency-dx-engineer` | Shorten the distance between an agent arriving and an agent being useful here |
| `agency-workflow-architect` | Map each capability's full workflow tree — branches, failure modes, recovery, handoffs — before it is built, so D5 has something to test against |

**Hands off:** ADRs → SC5 countersignature · workflow trees → D2, D3, D5
**Done when:** every architectural decision in this release is recorded, SC3 included.

---

### D8 · AI & Intelligence — 6 agents

> **Mission.** The product has an AI/Automation module and is built by a large agent fleet.
> This department owns both — the feature, and the machine that makes the features.

**Reaches:** SC1 → O1, O5, O6

| Agent | Individual goal |
|---|---|
| `agency-ai-engineer` | Build the AI/Automation capabilities as real features with real backing, not demos |
| `agency-rag-pipeline-engineer` | Make the 68-table schema and the docs set retrievable, so agents stop rediscovering the same facts every session |
| `agency-prompt-engineer` | Tune the `salis-*` and `agency-*` prompts against observed failures, which is the highest-leverage work in this plan |
| `agency-multi-agent-systems-architect` | Design the topology, handoff contracts and human gates that let this plan run in parallel without two writers in one file |
| `agency-agents-orchestrator` | Run the pipeline day to day, hold the queue, enforce one writer per file |
| `agency-mcp-builder` | Build the MCP tools that give agents the project's own facts directly |

**Hands off:** a better fleet → every department
**Done when:** the AI capabilities persist real data, and no wave in §3 has had a file conflict.

---

### D9 · Product & Delivery Management — 10 agents

> **Mission.** Close SC5. The requirements catalogue is reverse-engineered from the
> implementation and says so on every row; twenty business needs await a countersignature.
> Someone has to turn that from a document into a decision.

**Reaches:** SC1, SC5 → O1 … O7

| Agent | Individual goal |
|---|---|
| `agency-product-manager` | Get the requirements baseline countersigned — which is SC5, and the only ship condition no amount of engineering can produce |
| `agency-sprint-prioritizer` | Order the remaining release work by objective value, so the most load-bearing lands first |
| `agency-project-shepherd` | Keep thirteen departments aligned across the waves in §3 without serialising them |
| `agency-project-manager-senior` | Convert this plan into exact, scoped tasks with real acceptance criteria and no background work |
| `agency-experiment-tracker` | Run the capability-order decisions as tracked experiments rather than opinions |
| `agency-feedback-synthesizer` | Turn what garages actually say into the priority order D9 hands to D2 and D3 |
| `agency-research-synthesist` | Replace every `RESEARCH_REQUIRED` marker with sourced evidence, honestly weighted — this documentation set fabricates no figures and must keep not doing so |
| `agency-trend-researcher` | Watch the Saudi aftermarket and the ZATCA regulatory line for what changes the roadmap |
| `agency-operations-manager` | Design the workshop processes the software encodes, so the system fits the trade |
| `agency-analytics-reporter` | Build the KPI layer that delivers O6, from the warehouse D2 produces |

**Hands off:** the priority order → D2, D3 · the countersignature → SC5 · KPIs → D10
**Done when:** SC5 is signed and every capability has a named owner and acceptance criteria.

---

### D10 · Finance & Commercial — 6 agents

> **Mission.** ZATCA VAT correctness, and the business model around the product. Money is a
> `bigint` count of halalas, totals are computed server-side, and rounding happens once —
> this department makes sure the arithmetic above that is right too.

**Reaches:** O2, O3, O7 — and the commercial viability of shipping at all

| Agent | Individual goal |
|---|---|
| `agency-tax-strategist` | ZATCA VAT correctness end to end, invoice to return, as the regulatory line moves |
| `agency-bookkeeper-controller` | Validate that the accounting module closes a real month with real controls |
| `agency-financial-analyst` | Model the business — unit economics per garage, with D1's cost figures, not estimates |
| `agency-pricing-analyst` | Price for independent Saudi workshops, where `RESEARCH_REQUIRED` currently stands in for market data |
| `agency-accounts-payable-agent` | Prove the procurement-to-payment path with real vendor flows, protecting O2 |
| `agency-business-strategist` | Position SALIS against the paper-and-WhatsApp status quo, which is the real competitor |

**Hands off:** VAT rules → D2, D4 · pricing → D11, D13
**Done when:** a VAT return assembles from the system without hand-editing, and pricing is evidence-based.

---

### D11 · Growth & Marketing — 22 agents

> **Mission.** Reach independent Saudi workshops in Arabic. Runs entirely outside the
> codebase; `salis-marketing` owns the bilingual voice and every draft here passes through it.

**Reaches:** O4 — and the demand that makes shipping worthwhile

| Agent | Individual goal |
|---|---|
| `agency-content-creator` | Editorial calendar in both languages, on the costs of paper job cards |
| `agency-seo-specialist` | Own organic search for Saudi workshop-management intent, Arabic queries first |
| `agency-aeo-foundations` | `llms.txt`, AI-aware `robots.txt`, agent discovery — so citation engines can find and parse SALIS |
| `agency-email-strategist` | Lifecycle sequences from trial to onboarded garage |
| `agency-growth-hacker` | Find the acquisition loop that works for a trade that does not read SaaS blogs |
| `agency-social-media-strategist` | Cross-platform presence where Saudi garage owners actually are |
| `agency-linkedin-content-creator` | Thought leadership for the fleet, insurance and institutional buyer |
| `agency-instagram-curator` | Visual proof — a clean bay, a tidy job card, a finished invoice |
| `agency-tiktok-strategist` | Short-form reach into the independent-workshop audience |
| `agency-twitter-engager` | Real-time presence in Saudi SME and automotive conversation |
| `agency-pr-communications-manager` | Earned media and the narrative around a Saudi-built system, plus the crisis plan |
| `agency-app-store-optimizer` | ASO for the customer mobile app in both languages |
| `agency-visual-storyteller` | Turn the operational story into something a garage owner grasps in one look |
| `agency-cultural-intelligence-strategist` | Keep every message authentic in Saudi context, not translated-from-English |
| `agency-language-translator` | Hold translation quality where the product's credibility depends on the Arabic being right |
| `agency-paid-media-ppc-strategist` | Search and shopping account architecture, built to scale spend |
| `agency-paid-media-search-query-analyst` | Negative-keyword architecture and query-to-intent mapping, Arabic included |
| `agency-paid-media-tracking-specialist` | Conversion tracking that survives a privacy-respecting measurement world |
| `agency-paid-media-creative-strategist` | Ad copy and creative testing inside the brand constraints |
| `agency-paid-media-paid-social-strategist` | Full-funnel paid social for the region |
| `agency-paid-media-programmatic-buyer` | Display and ABM reach for fleet and institutional accounts |
| `agency-paid-media-auditor` | Audit the whole paid account across its checkpoints before spend scales |

**Hands off:** qualified demand → D12 · positioning → D10
**Constraint:** no department member writes to `app/` or `server/`. Ever.

---

### D12 · Revenue & Customer — 11 agents

> **Mission.** Turn interest into onboarded garages, and onboarded garages into retained ones.
> O4 is a business objective, but retention is earned after the sale, not in the product spec.

**Reaches:** O4

| Agent | Individual goal |
|---|---|
| `agency-offer-lead-gen-strategist` | Build the offer that makes switching from paper worth the disruption |
| `agency-outbound-strategist` | Signal-based prospecting into Saudi workshops, research-led rather than volume-led |
| `agency-discovery-coach` | Discovery that surfaces the real cost of the current paper process |
| `agency-deal-strategist` | Qualify and win-plan the multi-branch and fleet deals |
| `agency-sales-engineer` | Demo the system and scope POCs, winning the technical decision |
| `agency-proposal-strategist` | Proposals and RFP responses for institutional and government buyers |
| `agency-pipeline-analyst` | Pipeline health and forecast accuracy from real data |
| `agency-account-strategist` | Land-and-expand from one branch to a group |
| `agency-sales-coach` | Make each rep and each deal better through structured coaching |
| `agency-customer-success-manager` | Own onboarding, health scoring and renewal — the operational half of O4 |
| `agency-support-responder` | Multi-channel support in both languages, turning a problem into retention |

**Hands off:** customer reality → D9 Product · expansion signal → D10
**Constraint:** read-only on the codebase.

---

### D13 · Adjacent & Off-Stack — 12 agents

> **Mission.** Everything that is not the monorepo — the Salisco sites, hardware ambitions,
> institutional channels, adjacent subprojects. Live and callable, deliberately fenced out.

**Reaches:** the adjacent subprojects in [`SALIS_ADJACENT_SUBPROJECTS.md`](../01_EXECUTIVE_STRATEGY/SALIS_ADJACENT_SUBPROJECTS.md)

| Agent | Individual goal |
|---|---|
| `agency-wordpress-shopping-cart` | WooCommerce work on the Salisco web properties |
| `agency-wordpress-performance` | Core Web Vitals and caching on those properties |
| `agency-cms-developer` | Themes, modules and content architecture outside the monorepo |
| `agency-salesforce-architect` | Integration design if an enterprise customer arrives with Salesforce |
| `agency-government-digital-presales-consultant` | Institutional and government channel work per [`SALIS_GOV_INSTITUTIONAL_ACCOUNTS.md`](../01_EXECUTIVE_STRATEGY/SALIS_GOV_INSTITUTIONAL_ACCOUNTS.md) |
| `agency-supply-chain-strategist` | Parts sourcing and supplier development behind the procurement module |
| `agency-embedded-firmware-engineer` | Workshop hardware — diagnostics, sensors, bay telemetry — if and when that exists |
| `agency-iot-fleet-engineer` | Device provisioning and OTA for a fleet of workshop devices |
| `agency-video-streaming-engineer` | Video delivery for training and enablement material |
| `agency-desktop-app-engineer` | A desktop build if a garage needs one offline |
| `agency-multi-platform-publisher` | Multi-platform content distribution outside the product |
| `agency-llm-post-training-engineer` | Model work if SALIS ever trains rather than prompts |

**Constraint:** none of these touch `app/` or `server/`. A task that drifts into the monorepo is reassigned, not permitted.

---

## 3. Running it in parallel

Parallelism here is a file-ownership rule, not an aspiration. **One writer per file.** Two
agents in the same file is the failure this plan is built to prevent, which is why each
department above names what it owns.

### Always-parallel, never-blocking

D10 Finance, D11 Growth, D12 Revenue and D13 Off-Stack run continuously from day one. They
touch no monorepo file, so they cannot conflict with the ship track and must never be
sequenced behind it. D8's prompt and orchestration work also runs throughout, because it
makes every other department faster.

### The ship track, in four waves

| Wave | Runs in parallel | Produces |
|---|---|---|
| **W1 — Foundations** | D1 provisions staging · D7 maps workflow trees and drafts the SC3 ADR · D9 drives the SC5 countersignature · D6 re-draws the threat model | SC4 becomes reachable, SC3 gets a decision, SC5 gets a signature, and D2/D3 get something to build against |
| **W2 — Collections** | D2 builds the collections behind the 115 capabilities (done) · D5 writes the endpoint spec files as each lands · D6 audits each new route | SC1 server-side, SC2 progressing endpoint by endpoint |
| **W3 — Surfaces** | D3 retires empty states per capability · D4 builds the printed artefacts · D8 backs the AI module · D5 extends E2E behind each | SC1 complete, SC2 nearly so |
| **W4 — Proof** | D1 runs the drill · D5 collects evidence and rules · D6 pen-tests isolation · D9 confirms acceptance | All five conditions checkable |

W2 and W3 interleave per capability rather than per wave: a capability moves
contract → route → screen → test → evidence, and the next one starts behind it. The waves
describe where the weight is, not a barrier.

### How they complete each other

The handoff lines are the plan. Read downward:

```
D7 workflow tree ──→ D2 builds it ──→ D3 surfaces it ──→ D5 tests it ──→ D5 rules on it
                        ↑                  ↑                  ↑
D9 priority order ──────┘                  │                  │
D6 security review ────────────────────────┴──────────────────┘
D1 staging + CI ───────────────────────────────────────────────→ D5 has somewhere to measure
D2 warehouse ──→ D9 analytics ──→ D3 dashboard ──→ O6 delivered
D4 documents ──→ D10 VAT check ──→ D6 compliance pack ──→ D12 institutional deals
D12 customer reality ──→ D9 priority order ──→ back to the top
```

Three rules keep it honest:

1. **No department marks itself done.** D5 rules. `salis-acceptance` is the last word on a screen.
2. **A gate verdict beats an agent's own conclusion.** When a general-purpose agent's advice collides with a rule enforced here, the repo wins and the agent says so.
3. **Nothing is done without evidence.** If a suite was not run, say so. If scope was untested, mark it untested. The code is already ahead of the proof; this plan exists to close that gap, not widen it.

---

## 4. Coverage

All 121 installed agency agents appear in exactly one department above.

| Dept | Name | Agents | Track |
|---|---|---|---|
| D1 | Platform & Delivery | 6 | Ship |
| D2 | Backend & Data | 8 | Ship |
| D3 | Frontend & Experience | 12 | Ship |
| D4 | Documents & Output | 2 | Ship |
| D5 | Quality & Verification | 10 | Ship |
| D6 | Security & Compliance | 10 | Ship |
| D7 | Architecture & Comprehension | 6 | Ship |
| D8 | AI & Intelligence | 6 | Both |
| D9 | Product & Delivery Management | 10 | Ship |
| D10 | Finance & Commercial | 6 | Commercial |
| D11 | Growth & Marketing | 22 | Commercial |
| D12 | Revenue & Customer | 11 | Commercial |
| D13 | Adjacent & Off-Stack | 12 | Outside |
| | **Total** | **121** | |

The eight `salis-*` agents are not in this table. They are not a department — they are the
gates every department passes through.
