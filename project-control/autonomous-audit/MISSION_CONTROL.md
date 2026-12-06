# Mission Control — source requirements and proposal

# **SalisAuto — Centralized AI Agent & Execution Control Center**

You need a single centralized platform that monitors, retrieves, manages and coordinates execution across all your AI agents, development environments, repositories, automation services and deployment platforms.

Rather than creating another standalone dashboard, I recommend extending your existing **SalisAuto Delivery Control Center** into a complete **AI Agent Orchestration & Execution Control Center**.

It should operate independently of any individual AI provider, so switching between Claude, GPT, GLM, Kimi, Hermes or other agents does not mean losing your execution history or project progress.

## **1. Platforms and agents to monitor**

| Platform / Agent    | Execution to monitor                                    |
| ------------------- | ------------------------------------------------------- |
| ChatGPT             | Conversations, tasks and available execution records    |
| ChatGPT Work        | Long-running work and deliverables                      |
| ChatGPT Automations | Scheduled tasks and results                             |
| OpenAI Codex        | Coding tasks and repository changes                     |
| Claude Code         | Sessions, agents, subagents and tool execution          |
| Claude API          | Requests, responses, usage and errors                   |
| GLM / Z.ai          | Coding and autonomous execution                         |
| Kimi / Moonshot     | Agent sessions and API execution                        |
| Hermes Agent        | Agent runs, tools and workflows                         |
| Google Gemini CLI   | Coding and terminal execution                           |
| Google Jules        | Autonomous development tasks                            |
| DeepSeek            | API and reasoning execution                             |
| Qwen Code           | Coding sessions                                         |
| OpenCode            | Multi-model coding sessions                             |
| Cursor              | Coding agent activities                                 |
| Windsurf            | Agent execution                                         |
| Cline / Roo Code    | Tasks and tool calls                                    |
| Aider               | Coding sessions and commits                             |
| Replit Agent        | Development and deployment tasks                        |
| GitHub Copilot      | Coding agent tasks and PRs                              |
| GitHub Actions      | CI/CD, workflows and tests                              |
| Vercel              | Builds, deployments and runtime errors                  |
| Hostinger           | Hosting and server monitoring                           |
| n8n                 | Automation workflows                                    |
| Local computer      | Terminal commands and running processes                 |
| Cloud servers       | Background agents and services                          |
| Docker              | Containers, resources and logs                          |
| Custom agents       | Any agent supporting an adapter, API or event reporting |

Integration availability will vary. Some platforms expose APIs and logs, while others require local collectors or manual imports.

## **2. Proposed system architecture**

The central registry becomes the source of truth, rather than relying on the conversation history of each AI platform.

## **3. Dashboard preview**

The following is an illustrative interface, not live execution data.

## **SALIS | Mission Control**

Universal AI execution management

Demo

Agents

# **10**

Running

# **3**

Completed

# **2**

Failed

# **1**

Interrupted

# **1**

Review

# **1**

All

Running

Failed

Interrupted

**Claude Code**

Backend development

Running

72%

**GLM**

Frontend implementation

Running

46%

**Kimi**

Architecture analysis

Completed

100%

**Hermes**

Workflow orchestration

Running

63%

**Codex**

Repository fixes

Review required

90%

**ChatGPT Work**

Product audit

Interrupted

55%

**GitHub Actions**

CI/CD verification

Failed

80%

**Gemini CLI**

Security review

Queued

0%

**DeepSeek**

Database optimization

Completed

100%

**Replit Agent**

UI development

Paused

35%

## **4. Complete dashboard sections**

| ID | Section             | Function                                    |
| -- | ------------------- | ------------------------------------------- |
| 01 | Executive Overview  | Overall execution and project health        |
| 02 | Agent Registry      | Register and configure all AI agents        |
| 03 | Live Execution      | Monitor active sessions                     |
| 04 | Execution History   | Retrieve previous executions                |
| 05 | Session Recovery    | Recover interrupted work                    |
| 06 | Task Management     | Create, assign and prioritize tasks         |
| 07 | Master Orchestrator | Coordinate multiple agents                  |
| 08 | Agent Communication | Agent-to-agent messages and handovers       |
| 09 | Workflow Builder    | Define multi-agent execution sequences      |
| 10 | Prompt Library      | Store reusable prompts                      |
| 11 | Shared Memory       | Maintain project context across agents      |
| 12 | Knowledge Base      | Centralized documentation                   |
| 13 | Repository Monitor  | Branches, commits, PRs and conflicts        |
| 14 | CI/CD Monitor       | Build and workflow results                  |
| 15 | Testing Center      | Unit, integration and E2E results           |
| 16 | Deployment Center   | Production and staging deployments          |
| 17 | Terminal Monitor    | Local and remote commands                   |
| 18 | Infrastructure      | Servers, containers and resources           |
| 19 | Automation Center   | Scheduled and triggered executions          |
| 20 | Error Center        | Failures, exceptions and blockers           |
| 21 | Approval Center     | Human and architect approvals               |
| 22 | Evidence Center     | Proof of completed implementation           |
| 23 | Cost Management     | Tokens, API costs and budgets               |
| 24 | Agent Performance   | Success rates, speed and quality            |
| 25 | Security Center     | Permissions, credentials and audit logs     |
| 26 | Notifications       | Alerts and escalation rules                 |
| 27 | Integration Hub     | APIs, MCP servers and webhooks              |
| 28 | MVP Delivery        | SalisAuto module completion                 |
| 29 | Project Management  | Multiple projects and workspaces            |
| 30 | Reports             | Daily, weekly and monthly execution reports |

## **5. Retrieve and recover execution**

This is one of the most important capabilities.

Every execution should have a permanent execution ID and retain its original prompt, assigned agent, session identifier, logs, files, repository state, checkpoints, errors and remaining tasks.

| Recovery action | Description                                    |
| --------------- | ---------------------------------------------- |
| Retrieve        | Open historical execution records              |
| Reconnect       | Reconnect to an active session where supported |
| Resume          | Continue from a saved checkpoint               |
| Retry           | Re-execute a failed task                       |
| Replay          | Start a new execution using recorded inputs    |
| Transfer        | Assign unfinished work to another agent        |
| Fork            | Create an alternative execution path           |
| Rollback        | Revert approved repository changes safely      |
| Compare         | Compare results from different agents          |
| Export          | Export execution history and evidence          |

### **Example: Automatic execution recovery**

Illustrative multi-agent workflow

1. Claude Code starts Accounting API implementation.
2. The collector saves execution logs, checkpoints and repository changes.
3. Claude execution is interrupted.
4. The orchestrator identifies unfinished tasks.
5. GLM or Kimi receives the recovery package.
6. The replacement agent continues from the verified repository state.
7. Architect agent reviews implementation and test evidence.
8. Task is closed after acceptance criteria pass.

**Important limitation:** You cannot guarantee recovery of old ChatGPT, Claude, Kimi or other sessions if the provider does not expose their history or execution state. The system must distinguish native session recovery from reconstructing work using saved logs, prompts and files.

## **6. Multi-agent organizational structure**

Agents should be assigned according to their capabilities and verified performance, not permanently tied to a specific AI provider.

The architect must have authority to accept, reject or return work. Agents should not approve their own high-risk changes.

## **7. Recommended technology**

I recommend a separate cloud-hosted control plane connected to SalisAuto, rather than embedding autonomous agent infrastructure directly inside the production automotive platform.

| Component                 | Recommended technology              |
| ------------------------- | ----------------------------------- |
| Dashboard                 | Next.js + React + TypeScript        |
| Backend                   | FastAPI or NestJS                   |
| Central database          | PostgreSQL                          |
| Execution queue           | Redis                               |
| Durable orchestration     | Temporal                            |
| Automation integrations   | n8n                                 |
| Real-time updates         | WebSocket / SSE                     |
| Agent integration         | MCP, REST APIs, CLI adapters        |
| Local agent collector     | Python service                      |
| Execution telemetry       | OpenTelemetry                       |
| System monitoring         | Grafana + Prometheus                |
| Log management            | Grafana Loki                        |
| File and artifact storage | S3-compatible storage               |
| Agent isolation           | Docker                              |
| Cloud deployment          | VPS or managed cloud infrastructure |
| Authentication            | RBAC + MFA                          |
| Credentials               | Encrypted secrets manager           |

## **8. Implementation roadmap**

## **01**

**Foundation**

Week 1

Central database, authentication, project registry, agent registry and execution IDs.

## **02**

**Execution collection**

Week 2

Local collector, CLI wrappers, logs, checkpoints, terminal monitoring and GitHub integration.

## **03**

**Multi-provider integration**

Weeks 3–4

Claude, Codex, GLM, Kimi, Hermes, Gemini and other supported agent adapters.

## **04**

**Recovery and history**

Week 5

Execution retrieval, session recovery, retry, handover and artifact management.

## **05**

**Master orchestration**

Weeks 6–7

Task assignment, dependency management, parallel execution, architect review and approval controls.

## **06**

**SalisAuto integration**

Week 8

MVP capability matrix, repository evidence, testing, CI/CD and release gates.

## **07**

**Advanced operations**

Weeks 9–10

Cost controls, performance evaluation, security, notifications and autonomous recovery.

The ten-week schedule is a preliminary estimate, not a verified development commitment.

## **9. Master implementation prompt**

Use this prompt with your preferred coding agent.

# Build SALIS Mission Control — Universal AI Agent Orchestration & Execution Monitoring Platform

## Objective

Build a production-ready, provider-independent, cloud-hosted platform that centrally monitors, retrieves, manages, coordinates and recovers AI agent executions across multiple projects.

The platform must initially support SalisAuto and subsequently support unlimited independent projects.

## Agent integrations

Design an extensible adapter architecture for:

- ChatGPT, ChatGPT Work and Automations
- OpenAI Codex
- Claude Code and Claude API
- GLM / Z.ai
- Kimi / Moonshot
- Hermes Agent
- Gemini CLI and Jules
- DeepSeek
- Qwen Code
- OpenCode
- Cursor, Windsurf, Cline and Roo Code
- Aider and Replit Agent
- GitHub Copilot and GitHub Actions
- Vercel, Hostinger and cloud servers
- n8n, Docker and local terminal processes
- Future custom agents

Verify each provider's actual API, session, execution and recovery capabilities. Never simulate unsupported integrations as functional.

## Core requirements

1. Create a centralized execution registry.
2. Assign permanent IDs to tasks, sessions, runs and agents.
3. Collect execution logs and events in real time.
4. Persist prompts, responses, checkpoints, artifacts and repository evidence.
5. Support retrieval of historical executions.
6. Support native resume where available.
7. Support checkpoint-based reconstruction where native resume is unavailable.
8. Allow agent-to-agent task handovers.
9. Support sequential and parallel workflows.
10. Implement a master architect and orchestration layer.
11. Implement independent reviewer and approval agents.
12. Prevent conflicting concurrent repository modifications.
13. Track execution dependencies and blockers.
14. Monitor GitHub repositories, CI/CD and deployments.
15. Track token consumption, costs and execution performance.
16. Provide searchable centralized logs.
17. Implement configurable notifications and escalation rules.
18. Support local and cloud execution collectors.
19. Implement role-based permissions and encrypted credential storage.
20. Provide complete audit trails and human approval controls.

## SalisAuto integration

Connect the platform to SalisAuto-Unified and the existing Delivery Control Center.

Track frontend, backend, database, APIs, integrations, mobile applications, infrastructure, testing, documentation and deployment.

Preserve the approved MVP scope:

- Garage Management System
- Spare Parts v1 and network
- Client mobile application
- Basic Fleet contracts and memberships
- Basic Insurance workflows
- Garage-scoped technician management
- Required shared business modules

Keep full Fleet, full Insurance, standalone Mechanics marketplace and Rental outside the initial MVP unless explicitly approved.

## Execution methodology

Before implementation:

- Audit existing infrastructure and repositories.
- Identify reusable components.
- Verify available integration capabilities.
- Produce architecture diagrams and a database schema.
- Define the universal execution event contract.
- Create a dependency-ordered implementation backlog.
- Define acceptance criteria and test requirements for every task.

Implement in small, independently verifiable phases.

Do not mark any integration or task complete without evidence.

Do not expose credentials, bypass provider restrictions, overwrite existing work or deploy to production without authorization.

The system must remain operational when individual AI providers are unavailable.

## Final deliverables

- Interactive execution control dashboard
- Central execution database
- Agent adapter SDK
- Local and cloud collectors
- Orchestration engine
- Session recovery engine
- Task and workflow management
- Shared project knowledge
- Approval and security controls
- SalisAuto delivery integration
- Automated tests
- Deployment configuration
- Installation and operational documentation

Start with Phase 0: discovery, architecture, feasibility matrix and implementation planning. Then proceed through the approved implementation phases with verifiable evidence.

## **10. Where I recommend starting**

Build these five components first:

| Priority | Component                           |
| -------- | ----------------------------------- |
| P0       | Universal Execution Registry        |
| P0       | Local and Cloud Execution Collector |
| P0       | Persistent Logs and Checkpoints     |
| P1       | Central Monitoring Dashboard        |
| P1       | Agent Recovery and Handover Engine  |

These components solve your original problem of losing execution sessions before introducing complex autonomous orchestration.

The ultimate goal is to make **the project independent of the AI agent executing it**. If Claude stops, GLM can continue. If Kimi reaches a limit, Hermes can coordinate reassignment. If your laptop shuts down, cloud-hosted execution can continue independently.

I would name the platform **SALIS Mission Control**, keeping it independent enough to manage SalisAuto and all your future software projects.

No live integrations have been established or verified in this proposal; the dashboard above is an interactive concept preview.

✕قارن مع AITOPIA