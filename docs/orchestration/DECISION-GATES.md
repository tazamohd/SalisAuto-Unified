# Decision gates — work no agent can close

73 of 241 tasks need a human decision, an external system, or credentials. Agents may gather evidence and draft the decision, but the task stays open until the named owner records it. Every one of these blocks downstream work, so clear them in wave order.

| ID | P | Wave | Why it is gated | Who decides | Unblocks |
|---|---|---:|---|---|---|
| REM-T00 | P0 | 0 | names the authoritative tree; every other task edits what it declares | Repo owner | 175 task(s) |
| SET-001 | P0 | 0 | authorizes which of the 75 boards are in scope at all | Product | 78 task(s) |
| REM-T10 | P1 | 1 | credential rotation happens in provider consoles, never in the repo | Security owner | 2 task(s) |
| UNF-012 | P1 | 1 | GitHub branch-protection settings and plan permissions | Security owner | 0 task(s) |
| SET-002 | P0 | 1 | design-source precedence decision | Product | 78 task(s) |
| SET-004 | P0 | 1 | immutable design-source archive must be supplied | Product | 80 task(s) |
| UNF-003 | P0 | 1 | owner actions OA-08/OA-10–OA-33 sign-offs | Operations / release | 0 task(s) |
| UNF-013 | P1 | 1 | staging credentials held by the credential owner | Operations / release | 0 task(s) |
| UNF-008 | P2 | 2 | possible key material; security owner disposition | Security owner | 0 task(s) |
| SET-003 | P0 | 2 | dashboard direction decision | Product | 2 task(s) |
| UNF-005 | P1 | 2 | government register reconciliation | Legal / compliance | 0 task(s) |
| SAL-PARITY | P0 | 2 | needs the deployed SHA and hosting target recorded per batch | Repo owner | 28 task(s) |
| SAL-D1 | P1 | 3 | demo-write contract: refusal vs labelled temporary write | Product | 6 task(s) |
| SAL-D2 | P1 | 3 | estimate approval eligibility rule — **decided 2026-12-19: staff may approve or decline a draft** (see `docs/tasks/07-workshop-jobs-and-approvals.md#sal-d2`) | Product | 1 task(s) |
| SAL-D3 | P1 | 3 | integration status vocabulary | Product | 1 task(s) |
| SAL-D4 | P1 | 3 | public claims and hosting-root policy | Product | 6 task(s) |
| REM-T21 | P1 | 6 | device/native builds and production recovery drills need real infrastructure | Operations / release | 3 task(s) |
| UNF-021 | P3 | 7 | named Arabic-speaking reviewer | Arabic reviewer | 0 task(s) |
| UNF-014 | P1 | 7 | alert must reach a named on-call person | Operations / release | 0 task(s) |
| UNF-015 | P1 | 7 | certified database and backup host | Operations / release | 0 task(s) |
| API-010 | P1 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-002 | P1 | 8 | product disposition — **decided 2026-12-22: connected for this release** (see `docs/tasks/07-workshop-jobs-and-approvals.md#api-002`) | Product | 0 task(s) |
| API-003 | P1 | 8 | product disposition — **decided 2026-12-22: connected for this release** (see `docs/tasks/07-workshop-jobs-and-approvals.md#api-003`) | Product | 0 task(s) |
| API-004 | P1 | 8 | product disposition — **decided 2026-12-22: connected for this release** (see `docs/tasks/07-workshop-jobs-and-approvals.md#api-004`) | Product | 0 task(s) |
| API-043 | P2 | 8 | product disposition — **decided 2026-12-26: connected for this release** (see `docs/tasks/07-workshop-jobs-and-approvals.md#api-043`) | Product | 0 task(s) |
| API-044 | P2 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-005 | P1 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 1 task(s) |
| API-009 | P1 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-031 | P2 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-041 | P2 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-001 | P1 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-008 | P1 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-022 | P2 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-023 | P2 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-024 | P2 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-032 | P2 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-033 | P2 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-034 | P2 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-035 | P2 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-036 | P2 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-037 | P2 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-038 | P2 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-039 | P2 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-040 | P2 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-045 | P2 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-006 | P1 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-007 | P1 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-021 | P2 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-025 | P2 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-028 | P2 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-029 | P2 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-030 | P2 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-011 | P1 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-012 | P1 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-013 | P1 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-014 | P1 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-015 | P1 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-016 | P1 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-017 | P1 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-018 | P1 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-019 | P1 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-020 | P1 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-027 | P2 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| API-042 | P2 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| UNF-004 | P0 | 8 | authoritative provider/owner evidence | Legal / compliance | 0 task(s) |
| API-026 | P2 | 8 | product disposition: connect for this release, or truthful not-configured | Product | 0 task(s) |
| REM-T25 | P2 | 9 | deletes files; owner approves each removal | Repo owner | 3 task(s) |
| REM-T22 | P1 | 9 | legal, government, payment and commercial sign-off | Legal / compliance | 3 task(s) |
| UNF-025 | P1 | 10 | merge/prune decisions on unmerged work | Repo owner | 0 task(s) |
| UNF-006 | P0 | 10 | counsel questions (payment/ZATCA/PDPL) | Legal / compliance | 0 task(s) |
| UNF-009 | P1 | 10 | privacy/DPA approval | Legal / compliance | 0 task(s) |
| REM-T26 | P0 | 10 | final GO/NO-GO signature | Release owner | 0 task(s) |
| UNF-001 | P0 | 10 | host/region, operators, on-call rota, countersignatures | Operations / release | 0 task(s) |

## Ask these first

The four decisions below unblock the most work. Put them in front of the owner before wave 1 starts.

- **REM-T00** (175 direct dependents) — Preserve and rebaseline the authoritative working tree. names the authoritative tree; every other task edits what it declares
- **SET-004** (80 direct dependents) — Archive an immutable design source. immutable design-source archive must be supplied
- **SET-001** (78 direct dependents) — Confirm authorized board scope. authorizes which of the 75 boards are in scope at all
- **SET-002** (78 direct dependents) — Decide design-source precedence. design-source precedence decision
- **SAL-PARITY** (28 direct dependents) — Establish release/source parity before each focused batch. needs the deployed SHA and hosting target recorded per batch
- **SAL-D1** (6 direct dependents) — Confirm one demo-write contract. demo-write contract: refusal vs labelled temporary write
