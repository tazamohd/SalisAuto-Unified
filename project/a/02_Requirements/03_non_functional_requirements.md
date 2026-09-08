# Non-Functional Requirements

| | |
|---|---|
| **Audience** | Engineering leads, architects, QA, security and compliance reviewers |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_product_requirements_summary.md](01_product_requirements_summary.md) · `../03_Architecture/` · `../06_Operations/` · `../../2/srs.md` |

## Summary

This document restates the non-functional requirements (NFRs) for SALIS AUTO from the Software Requirements Specification and the platform fact sheet: performance, security, scalability, reliability, usability, accessibility, localisation and compliance. Each requirement carries the SRS identifier so test cases can trace to it.

## Performance

| ID | Requirement | Target | Maximum |
|---|---|---|---|
| NFR-001 | API read, single record | under 100 ms | 200 ms |
| NFR-002 | API read, paginated list | under 150 ms | 300 ms |
| NFR-003 | API write | under 200 ms | 500 ms |
| NFR-004 | Job card state transition | under 200 ms | 500 ms |
| NFR-005 | Initial page load (LCP) | under 2 s | 3 s |
| NFR-006 | Client-side navigation | under 500 ms | 1 s |
| NFR-007 | Time to interactive on 4G | under 3 s | 5 s |
| NFR-008 | Concurrent users per business-tier tenant | 100 | |
| NFR-009 | Initial JS bundle, gzipped | under 200 KB | 350 KB |
| NFR-010 | CSV export up to 50,000 rows | under 5 s | 10 s |
| NFR-011 | Arabic translation load | under 200 ms | 500 ms |
| NFR-012 | DataTable render, 200 rows | under 200 ms | 500 ms |

Platform-level targets from the fact sheet: initial load under 3 s, API under 200 ms average, SLA 95th percentile under 500 ms. Peak-hour design point: the 08:00 to 10:00 drop-off window produces 3 to 5 times normal write volume and targets must hold. Client caching uses TanStack Query with 60-second stale time, invalidation on mutation, and automatic refetch on 409 conflicts.

## Security

| ID | Requirement | Detail |
|---|---|---|
| NFR-013 | Token architecture | Short-lived access tokens (15 min) and rotating refresh tokens with family-based theft detection; production also supports Passport.js server sessions stored in PostgreSQL |
| NFR-014 | Password hashing | Argon2id with OWASP parameters (bcrypt/scrypt in the legacy path) |
| NFR-015 | Triple-layer RBAC | Navigation hiding, screen gating, API middleware; client and server read the same matrix |
| NFR-016 | OWASP Top 10 | Parameterised queries via Drizzle, React escaping plus CSP, SameSite cookies |
| NFR-017 | Encryption | TLS 1.3 in transit; AES-256 at rest for PII and financial data |
| NFR-018 | Audit trail | Append-only (DB trigger refuses update and delete), credential scrubbing, same-transaction writes, request-ID correlation |
| NFR-019 | Field-level redaction | 7 server-side rules; protected values nulled before serialisation |
| NFR-020 | Account lockout | 8 failed attempts, 300-second lockout, per identity |
| NFR-021 | Rate limiting | Auth 20/min/IP, login 10/min/IP, export 5/min/user; platform defaults 200 requests per 15 minutes globally and 10 per 15 minutes on auth |
| NFR-022 | Input validation | Zod schema on every request body; server-owned keys stripped from client input |

Tenant isolation is enforced by `garageId` at storage, API, session and database layers. Cross-tenant reads return 404, not 403, so entity existence is never disclosed.

## Scalability

| ID | Requirement | Detail |
|---|---|---|
| NFR-023 | Horizontal app scaling | Stateless verification, no sticky sessions, any instance serves any tenant |
| NFR-024 | Multi-tenant isolation | 54 tenant-scoped tables with row-level security and per-tenant unique constraints |
| NFR-025 | Connection pooling | Pooled PostgreSQL with RLS context set per transaction |
| NFR-026 | Partitioning | Hash partitioning by tenant for high-volume tables (audit log, inventory movements, job cards) |
| NFR-027 | Pagination ceiling | 200 rows per page; export ceiling 50,000 rows; no unpaginated list endpoints |
| NFR-028 | Static assets | CDN with content-addressed filenames, immutable one-year cache, `index.html` never cached |
| NFR-029 | Idempotency | Idempotency-key table; same key and body returns the stored response; different body returns 409 |

Throughput target from the architecture brief: 10,000 transactions per minute.

## Reliability and recovery

| ID | Requirement | Detail |
|---|---|---|
| NFR-030 | Platform availability | 99.9% SLO (about 43 minutes downtime per month); tier SLAs 99.5% / 99.9% / 99.95% |
| NFR-031 | Database availability | 99.95% SLO |
| NFR-032 | RPO | Under 1 hour via backups and WAL archiving (architecture brief target: 15 minutes) |
| NFR-033 | RTO | Under 4 hours with documented failover (architecture brief target: 2 hours) |
| NFR-034 | Optimistic concurrency | Integer version column on all tenant tables; conflict returns 409 |
| NFR-035 | Soft deletes | `deleted_at` marker, no physical removal, restorable |
| NFR-036 | Transactions | Data and audit written in one transaction; automatic rollback on error |
| NFR-037 | Graceful degradation | Mock repository for offline demo; SSO and WebAuthn return 503 when unconfigured; OTP transport degrades explicitly |

## Usability and accessibility

| ID | Requirement | Detail |
|---|---|---|
| NFR-038 | Task completion | Above 95% for check-in through delivery |
| NFR-039 | NPS | Above 40 across roles |
| NFR-040 | Typography | System UI fonts plus JetBrains Mono for codes; Arabic glyphs via system fonts |
| NFR-041 | Component library | Standard Button (4 variants), Card, KpiCard, DataTable/MobileCard, Badge, Modal, Drawer, Toast, Alert, EmptyState, Skeleton, WorkflowStepper, Timeline, Kanban, Calendar |
| NFR-043 | Mobile-first dual layout | 860 px breakpoint; stacked cards below, full table above; no horizontal scroll |
| NFR-044 | WCAG 2.1 AA | All screens; AAA stretch for critical workflows |
| NFR-045 to 047 | ARIA, keyboard, screen readers | Tab patterns, focus trapping, skip links, landmarks, `lang` attribute for bilingual content |
| NFR-048 | Contrast | 4.5:1 normal text, 3:1 large text and UI components; status uses icon plus text plus colour |
| NFR-049 | Touch targets | Minimum 44 by 44 CSS pixels; content reflows at 320 px |

## Localisation and compliance

| ID | Requirement | Detail |
|---|---|---|
| NFR-050 | Bilingual EN/AR | 2,000+ translation keys (SRS counts ~2,122 generated entries); three-level fallback so no label renders empty; 7 UI languages on the platform |
| NFR-051 | RTL | `dir="rtl"` on root; CSS logical properties throughout |
| NFR-052 | Locale formatting | SAR currency, Hijri and Gregorian dates, locale digits, +966 phones |
| NFR-054 | Bilingual data | `_ar` suffixed columns across 15+ tables; API returns both languages |
| NFR-055 | ZATCA Phase 2 | UBL 2.1 XML, 5-tag TLV QR, SHA-256 hash chain, X.509 signing, B2B and B2C invoice types |
| NFR-056 | PDPL | PII inventory across 7 tables, redaction, credential scrubbing, data minimisation, residency in Saudi Arabia |
| NFR-057 | Saudi labour law | Leave types, working-hour limits (8 per day, 48 per week, Ramadan reduction), WPS-compatible payroll |
| NFR-058 | Financial controls | SOD enforcement, audit trail on all financial transactions, approval ceilings |
| NFR-059 | Retention | Financial records 7 years; PII 3 years post-relationship; audit log indefinite; backups 90 days; application logs 1 year |

## Open items

- RPO and RTO differ between the SRS (1 h / 4 h) and the architecture brief (15 min / 2 h). The tighter figures should be the published target once verified in a DR test `[to confirm]`.
- The SRS specifies JWT while the production platform documents Passport.js sessions; both mechanisms are described in `../03_Architecture/02_backend_and_api_architecture.md`.
