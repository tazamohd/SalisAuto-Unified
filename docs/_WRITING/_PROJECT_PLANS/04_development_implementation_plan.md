# 04 — Development & Implementation Plan

## 1. Delivery model

Two-week sprints, demo at the end of every sprint, hard release every 4 weeks. The product roadmap (plan 02) drives sprint themes; this plan covers how teams execute.

## 2. Team structure (Y1)

| Role | Headcount Y1 | Reports to |
|---|---|---|
| Tech Lead / Architect | 1 | Founder |
| Senior Full-stack | 2 | Tech Lead |
| Mid Full-stack | 2 | Tech Lead |
| Junior Full-stack | 1 | Tech Lead |
| QA / Test automation | 1 | Tech Lead |
| DevOps / Platform | 1 | Tech Lead |
| Product Designer (Arabic-fluent) | 1 | Founder |
| Product Manager | 1 | Founder |
| Customer Success / Pilot Manager | 1 | Founder |
| Founder | 1 | — |

Total Y1 engineering + product: 11. Plan 10 covers HR / hiring rhythm.

## 3. Sprint cadence

- Sprint planning: Monday week 1, 90 min, sprint backlog locked.
- Daily standup: 15 min, async-first via Slack threads + sync only when needed.
- Mid-sprint groom: Thursday week 1, 60 min.
- Sprint review: Friday week 2, 60 min, demo to design partners when relevant.
- Retrospective: Friday week 2, 45 min after review.

## 4. Branch / release policy

- `main` is always shippable.
- Feature branches off `main`, PRs only via review.
- Two reviewers required for any change touching billing, ZATCA, auth, or RLS policy.
- Trunk-based with feature flags for half-baked work.
- Release train every 4 weeks, hot-fix branches off the release tag.
- Conventional Commits for changelog automation.

## 5. Definition of Ready (story can enter a sprint)

- Acceptance criteria written.
- Arabic copy drafted.
- RTL screenshot for any UI work.
- Data model impact documented.
- Telemetry events listed.
- Test plan summary listed.

## 6. Definition of Done (story can be merged)

- Code reviewed by 1 (2 for hot paths).
- Unit tests passing.
- Integration tests passing on CI.
- Linter + type check clean.
- Storybook / component preview attached for UI.
- Arabic copy reviewed by Arabic-fluent reviewer.
- Telemetry events firing in staging.
- Documentation updated (`_WRITING/` brief or topic file).

## 7. Environments

| Env | Purpose | Data | Refreshed |
|---|---|---|---|
| local | Developer workstations | Faker-generated | On checkout |
| ci | Per-PR ephemeral | Snapshot fixtures | Per build |
| dev | Integration | Synthetic | Daily |
| staging | Pre-prod | Anonymized prod copy (PDPL-cleansed) | Weekly |
| sandbox | Customer-facing test mode | Tenant-isolated | Never |
| prod | Live | Live | Never |
| audit | Read-only mirror for auditors | Last full month | Monthly |

## 8. Implementation timeline (M0–M12)

### Phase 0 (M0) — Foundation
- Repo bootstrap, CI, infra-as-code, dev environment
- Authn + multi-tenant RLS + audit log skeleton
- ZATCA Phase-2 signer prototype against sandbox Fatoora

### Phase 1 (M1–M3) — Private beta MVP
- Core entities (tenant, user, customer, vehicle, job_card, invoice)
- Job-card lifecycle UI
- ZATCA invoicing end-to-end (B2C + B2B)
- Onboarding 5 design partners

### Phase 2 (M4–M6) — Public beta
- Multi-role RBAC
- Parts inventory module
- Customer portal v0
- Payment integration
- Reporting v1

### Phase 3 (M7–M9) — Paid launch
- Appointment + bay capacity
- Technician mobile PWA
- Reminders / re-engagement
- Pricing & billing back office

### Phase 4 (M10–M12) — GA
- Multi-branch consolidation
- Public REST API
- Performance pass
- Hardening for GA

## 9. Engineering KPIs

| KPI | Target |
|---|---|
| PR merge time (P50) | < 24 h |
| PR merge time (P95) | < 72 h |
| CI green rate on main | > 95% |
| Sprint commitment hit rate | > 80% |
| Defect escape rate (post-release bugs / total) | < 5% |
| Sev-1 incidents per quarter | <= 1 |
| Production deploy frequency | >= weekly post-GA |

## 10. Technical debt policy

- Every sprint allocates 15% capacity to debt.
- Quarterly debt review: rank by `(impact x reach) / cost`, top 5 enter the next quarter.
- Architecture decision records (ADRs) checked into the repo; debt items reference the ADR they violate.

## 11. Build vs buy decisions

| Component | Decision | Rationale |
|---|---|---|
| ZATCA signer | Build | Keys can't leave Kingdom; vendor mark-up is huge |
| Email delivery | Buy (with local relay fallback) | Commodity |
| SMS / WhatsApp | Buy (Unifonic + Twilio) | Commodity |
| Payment processing | Buy (Hyperpay / Moyasar) | Regulated, commodity |
| Mada tokenization | Buy | Regulated |
| Customer portal SMS notifier | Build atop SMS buy | Workflow is ours |
| Reporting | Build (Postgres + simple views) | Will need to be ours long-term |
| Analytics | Buy (PostHog self-hosted) | Saves months |
| Auth | Hybrid (NextAuth + WebAuthn + OTP) | Standard pattern |
| Search | Build (Postgres FTS) | Defer OpenSearch |

## 12. Risk-driven implementation order

Work that depends on external integrations starts first because they have the most uncertainty:

1. ZATCA Fatoora portal sandbox integration (longest lead time)
2. Mada / payment integration (medium lead time)
3. SMS / WhatsApp provider integration
4. In-Kingdom hosting provisioning
5. Internal product work

## 13. Code quality and review

- Style: Prettier + ESLint preset, no hand-formatting.
- Types: TypeScript strict mode, no `any` except documented escape hatches.
- Tests: Vitest for unit, Playwright for E2E, Pact for API contracts.
- Coverage target: 70% unit, 50% E2E on critical journeys (auth, ZATCA, billing).
- Reviews: Conventional checklist on every PR.

## 14. Documentation rhythm

Engineering writes:
- README per service
- ADR per non-trivial decision (Architecture Decision Record)
- Runbook per on-call alert
- API reference auto-generated from OpenAPI
- Changelog per release

Documentation lives in `_WRITING/` for product/strategy and in the repo for engineering specifics.
