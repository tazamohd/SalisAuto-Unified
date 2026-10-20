# 65 — Engineering Excellence Handbook

## 1. Purpose

The day-to-day discipline behind plans 03, 04, 12. Standards, rituals, and norms that make SLIS-GMS engineering consistently fast, safe, and pleasant to work in.

## 2. Principles

1. Simplicity is the highest virtue. Complexity must justify itself.
2. Production safety first; clever second.
3. Boring tech for plumbing.
4. Pay back debt every sprint.
5. Strong opinions, loosely held; data resolves disagreements.

## 3. Coding standards

- TypeScript strict mode; no `any` except documented escape hatches
- Prettier + ESLint preset; no hand-formatting
- Naming: verbs for functions, nouns for types, kebab-case files, camelCase symbols
- File length soft cap 300 lines; if it grows, split
- Function length soft cap 60 lines
- Comment intent, not code
- Logging at INFO for state changes; DEBUG for diagnostics
- Errors with codes that map to remediation

## 4. Code-review standards

- Two reviewers for hot paths (billing, ZATCA, auth, RLS)
- One reviewer otherwise
- PRs < 400 lines preferred
- Description includes context + screenshots + test plan
- Approve or request changes within 24 h
- "LGTM" only after read + run
- Author addresses every comment

## 5. Architecture Decision Records (ADRs)

- Required for non-trivial decisions
- Format: title, status, context, decision, alternatives, consequences
- Stored in `/docs/adr/`
- Linked from code that depends on the decision
- Reviewed quarterly

## 6. Testing standards (cross-link plan 12)

- Unit tests with mocked boundaries
- Integration tests against test containers
- E2E for P0 journeys
- Performance budgets enforced
- Accessibility budgets enforced

## 7. CI/CD pipeline

- PR pipeline: lint, type, unit, integration, security scan, build, preview deploy
- Main pipeline: above + E2E + visual regression + perf
- Release pipeline: tag, build, deploy staging, smoke test, deploy production with canary
- Rollback in 1 command

## 8. Branch and release policy

- Trunk-based development
- Short-lived branches
- Feature flags for incomplete work
- Conventional Commits
- Release cadence per plan 04

## 9. Observability standards

- Every service exposes:
  - Health endpoint
  - Metrics (Prometheus format)
  - Structured logs with trace ID
  - OpenTelemetry traces
- Dashboards per service
- Alerts mapped to runbooks
- SLOs published

## 10. On-call rotation

- Primary + secondary
- Weekly rotation
- 24/7 coverage post-GA
- Pager response SLA (15 min ack)
- Comp / time-off in lieu for on-call burden
- Friendly hand-off shift change

## 11. Incident management

- Sev definitions per plan 13
- Incident commander + scribe + comms lead
- War room channel
- Status updates every 30 min
- Postmortem within 5 BD
- Blameless culture

## 12. Performance discipline

- Budget per surface (plan 38)
- Regression flags in CI
- Quarterly perf audit
- Slow queries surfaced; indexed within sprint

## 13. Security discipline

- Threat modeling on new features touching sensitive surfaces
- Pen-test pre-GA + annual
- Secret rotation cadence
- Dependency scanning in CI
- Privileged-access reviews quarterly

## 14. Tech-debt discipline

- 15% sprint capacity for debt
- Quarterly debt ranking
- "Boy-scout rule" — leave code better
- ADRs document debt taken on intentionally
- Debt items reference the ADR they violate

## 15. Documentation discipline

- README per service
- Runbook per alert
- ADR per non-trivial decision
- API reference auto-generated
- Changelog per release
- "What you would have wanted on day 1" for newcomers

## 16. Pairing and reviews

- Pair-programming encouraged on hard problems
- Solo for routine work
- Mob programming for incident learning sessions
- Architecture reviews monthly

## 17. Developer experience

- Local dev environment installed via one command
- Tests run in < 5 min on PR
- Build < 10 min
- Dev productivity surveyed quarterly
- Friction eliminated as a Tech-Lead KPI

## 18. Hiring and onboarding

- Engineering interview loop:
  - Recruiter screen
  - Hiring-manager screen
  - Technical screen (live or take-home)
  - Onsite: design + coding + system + culture
  - Founder closing
- New-hire 30/60/90 plan
- Buddy program
- First-week PRs

## 19. Engineering rituals

- Daily async standup
- Weekly engineering review
- Bi-weekly tech talk (internal lightning)
- Monthly architecture review
- Quarterly debt review
- Quarterly retro (process)
- Annual offsite

## 20. Quality KPIs (engineering)

| KPI | Target |
|---|---|
| Deployment frequency | >= weekly post-GA |
| Lead time (commit-to-prod) | < 24 h |
| Change-failure rate | < 10% |
| MTTR (Sev-1) | < 4 h |
| Code-review turnaround (P50) | < 24 h |
| Test-suite latency on PR | < 5 min |
| Coverage (unit) | >= 70% |
| Sev-1 incidents per quarter | <= 1 |
| Defect escape rate | < 5% |
| On-call satisfaction | > 4 / 5 |
| Pages per on-call week | < 5 outside business hours |
