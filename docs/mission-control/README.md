# SALIS Mission Control — Phase 0

Provider-independent registry, collectors, checkpoints and recovery for AI-agent executions, starting with SalisAuto. Phase 2 track; not part of the MVP.

| Doc | Contents |
|---|---|
| [01-INFRASTRUCTURE-AUDIT.md](01-INFRASTRUCTURE-AUDIT.md) | What exists today (Delivery Control Center, conductor, SALIS Fleet, registries) and what to reuse |
| [02a-FEASIBILITY-CODING-AGENTS.md](02a-FEASIBILITY-CODING-AGENTS.md) | Verified capability matrix for coding agents and LLM APIs |
| [02b-FEASIBILITY-PLATFORMS.md](02b-FEASIBILITY-PLATFORMS.md) | Verified capability matrix for CI, hosting, automation and local collection |
| [03-ARCHITECTURE.md](03-ARCHITECTURE.md) | Components, diagrams, data flows, deployment, security |
| [04-EVENT-CONTRACT.md](04-EVENT-CONTRACT.md) | Universal execution event envelope `mc.event/1` |
| [05-DATA-MODEL.md](05-DATA-MODEL.md) | PostgreSQL schema and recovery package shape |
| [06-RECOVERY-MODEL.md](06-RECOVERY-MODEL.md) | The ten recovery actions, native vs reconstructed |
| [07-BACKLOG.md](07-BACKLOG.md) | Dependency-ordered tasks, acceptance criteria, owner decisions |

Status: proposal. Items marked "unverified" in 02a/02b must not be presented as working integrations.
