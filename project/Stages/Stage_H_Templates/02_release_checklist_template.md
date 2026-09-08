# Release Checklist Template

| | |
|---|---|
| **Audience** | Engineering lead, QA, DevOps, product manager, customer success (release notes) |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_prd_template.md`, `../Stage_I_Templates/01_runbook_template.md`, `/c/docs/_WRITING/01_briefs/24_testing_and_qa.md`, `/c/docs/_WRITING/01_briefs/23_operations_runbooks.md` |

## Summary
This checklist is the gate every SALIS AUTO release passes through: tests, compliance, performance, localisation, security, documentation, rollout, and rollback. It is built from the QA brief's test pyramid and production-readiness reports and the operations runbook brief's deployment and backup rules. The worked example shows the checklist as applied to a minor platform release.

## Purpose and when to use
Run it for every production release, including hotfixes (use the abbreviated hotfix path in section 5). A release is not done until post-release checks pass and release notes are published. Keep a completed copy per release with the version number.

## Fill-in structure

| Field | Entry |
|---|---|
| Release version | |
| Release owner | |
| Planned date and window | |
| Scope (PRDs and tickets) | |
| Rollback owner | |

Each gate below is ticked with initials and time. A "No" on any blocking gate stops the release.

## 1. Pre-release gates

### Quality
| Gate | Blocking | Check |
|---|---|---|
| Unit tests pass with coverage at or above the 70% thresholds (branches, functions, lines, statements) | Yes | Jest with ts-jest |
| Integration tests pass against the Express API | Yes | Supertest |
| End-to-end suite passes for affected modules | Yes | Playwright or Cypress; `data-testid` hooks present |
| Zero TypeScript errors | Yes | Build output |
| Route check: no 404 or 500 on registered routes | Yes | HTTP sweep (January 2026 check covered 215 of 246 routes with 0 × 404 and 0 × 500) |
| Open critical bugs in the bugs log: none affecting release scope | Yes | Bugs log review |

### Compliance and data
| Gate | Blocking | Check |
|---|---|---|
| ZATCA conformance: sample B2B invoice clears; B2C reporting within 24 hours unaffected; QR TLV tags 1 to 5 intact | Yes if invoicing touched | Sandbox run |
| Tenant isolation by `garageId` verified on new endpoints | Yes | Security review |
| Database migration reviewed; backup taken before migration (Neon PITR plus manual export) | Yes | DevOps |
| PDPL: no new personal data field without consent and retention entry | Yes | Product |

### Localisation and UX
| Gate | Blocking | Check |
|---|---|---|
| New strings present in all 7 locale files (en, ar, fr, es, de, zh, hi) | Yes | Missing-key check |
| Arabic RTL layout verified on a phone and desktop | Yes | Designer |
| Accessibility: keyboard, contrast, reduced motion on new screens | Recommended | Designer, QA |

### Performance and security
| Gate | Blocking | Check |
|---|---|---|
| API average under 200 ms and 95th percentile under 500 ms on affected endpoints | Yes | Load test |
| Initial page load under 3 seconds | Recommended | Lighthouse |
| No secrets in code or logs; env vars referenced by name | Yes | Scan |
| Dependency vulnerability scan clean of critical findings | Yes | Scan |

### Documentation
| Gate | Blocking | Check |
|---|---|---|
| Release notes drafted (Arabic and English) | Yes | Product, CS |
| User manual and knowledge base updated for changed screens | Recommended | Documentation |
| Runbook updated if operations change | Yes if applicable | DevOps |

## 2. Release execution
1. Announce the window internally; customer notice if downtime is expected (announced maintenance is excluded from the SLA uptime calculation).
2. Confirm backup completed and restore point recorded.
3. Deploy to staging; run smoke tests; run the ZATCA sandbox invoice if invoicing is touched.
4. Deploy to production (Docker Compose stack with Caddy, Postgres, Redis, Uptime Kuma, or the platform target in use).
5. Verify health endpoints: basic health, readiness (database connectivity), liveness, and the OpenAPI document.
6. Run production smoke tests on login, job card, invoice, and customer portal.

## 3. Post-release checks (first 24 hours)
| Check | Threshold |
|---|---|
| Error rate | under 1% |
| Response time | under 1,000 ms alert threshold; target under 500 ms |
| CPU and memory | CPU under 80%, memory under 800 MB on the reference deployment |
| Uptime monitor | external 5-minute ping returns 200 |
| ZATCA clearance success | 99.5% or higher |
| Support tickets tagged to the release | reviewed at 4 hours and 24 hours |

## 4. Rollback
- Trigger: any blocking threshold breached for 15 minutes, or a data-integrity issue.
- Action: redeploy the previous image; restore the database from the pre-migration point if the migration is not backward compatible (recovery objectives: recent loss RTO 15 to 30 minutes, RPO under 1 minute; complete database failure RTO 1 to 2 hours).
- Communicate: status page, customer notice if customer-facing, incident record.

## 5. Hotfix path
Unit and integration tests for the touched area, tenant-isolation check, backup, deploy, smoke test, post-release checks for 4 hours, release note line. Skip localisation gates only if no strings changed.

## SALIS AUTO worked example (excerpt of a completed checklist)
| Field | Entry |
|---|---|
| Release version | v14.0.x `[to confirm]` |
| Scope | Customer status notifications (PRD in this folder) |
| Blocking gates | All passed; ZATCA gate marked not applicable (invoicing untouched); 7-locale check passed after adding 18 keys |
| Post-release | Delivery success 98.6% at 24 hours; no error-rate breach |
| Release note | "Customers now receive Arabic-first WhatsApp status updates with a portal link." |

## Open items
- Confirm the current production deployment target (Replit reserved VM versus the Docker Compose stack) for step 4 `[to confirm]`.
- Confirm whether the 70% coverage threshold or the 80% team standard applies as the blocking value.
