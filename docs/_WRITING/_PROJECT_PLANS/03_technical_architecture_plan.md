# 03 — Technical Architecture Plan

## 1. Architecture principles

1. **Boring tech for plumbing, sharp tech for differentiation.** PostgreSQL, Next.js, Node, Redis — proven. Vector search / ML only where the value is obvious.
2. **Multi-tenant by default, single-tenant on request.** Row-level isolation via tenant_id everywhere; physical isolation reserved for Enterprise tier.
3. **Compliance is an architecture concern.** ZATCA XML signing, QR generation, audit log immutability are first-class services, not features bolted on.
4. **RTL is a layout default, not an override.** Every component renders correctly in RTL without conditional logic.
5. **Observability before features.** Logs, traces, metrics, and product analytics are wired before the first paying customer.

## 2. High-level architecture

```
                    Customers / Owners / Staff
                              |
                    [ Cloudflare CDN + WAF ]
                              |
                    [ Next.js Web (RTL/LTR) ]
                              |
                  +-----------+-----------+
                  |                       |
            [ Public API ]        [ Internal API ]
            (REST, versioned)     (RPC, internal)
                  |                       |
                  +-----------+-----------+
                              |
                    [ Application Services ]
        +------------+------------+-------------+-------------+
        |            |            |             |             |
   [ Auth ]   [ Workshop ]   [ Inventory ]  [ Billing &   [ Customer ]
                                              ZATCA ]      Portal ]
                              |
              +---------------+----------------+
              |               |                |
       [ Postgres ]      [ Redis ]        [ Object Storage ]
       (RLS-aware)       (cache/queue)    (S3-compatible, KSA region)
              |
       [ Read replica ]
              |
       [ Backup + WAL archive ]
```

## 3. Technology stack

| Layer | Choice | Rationale |
|---|---|---|
| Frontend | Next.js 14 (App Router), React 18, TypeScript | Best RTL support, mature SSR, large hiring pool |
| UI components | shadcn/ui + Tailwind (with RTL plugin) | Owned components, no lock-in |
| State / data | TanStack Query + URL-as-state | Avoid global stores |
| Backend | Node.js (LTS) + Fastify | Same language as frontend, fast |
| ORM | Prisma | Type-safe, migrations, multi-tenant patterns documented |
| Database | PostgreSQL 16 (managed in KSA region) | RLS, JSONB, mature in region |
| Cache / queue | Redis (managed) + BullMQ | Mature in Node ecosystem |
| Object store | S3-compatible (in-Kingdom provider preferred) | PDPL data-residency requirement |
| Search | Postgres FTS first; OpenSearch only if needed | Defer complexity |
| Email | Local Saudi SMTP relay + transactional template store | Better delivery in-Kingdom |
| SMS / WhatsApp | Twilio + Unifonic (local fallback) | Coverage redundancy |
| Auth | NextAuth (passwordless OTP) + WebAuthn for admins | OTP is the Saudi default for B2B |
| Payments | Mada, Apple Pay, STC Pay via Hyperpay / Moyasar | Local rails first |
| ZATCA Phase-2 | In-house signer + Fatoora portal client | Cannot outsource the keys |
| Logs | Loki + Grafana | Self-hostable, cheap |
| Metrics | Prometheus + Grafana | Standard |
| Traces | OpenTelemetry -> Tempo | Standard |
| Product analytics | PostHog (self-hosted, in-Kingdom) | PDPL friendly |
| Error tracking | Sentry (self-hosted) | PDPL friendly |
| CI / CD | GitHub Actions -> Docker -> managed K8s in KSA region | Standard |
| IaC | Terraform | Standard |
| Secrets | Vault or KMS-backed env | Standard |

## 4. Multi-tenancy model

- Every tenant-owned row carries a `tenant_id` column.
- PostgreSQL Row-Level Security policies enforce tenant isolation at the DB layer.
- Application-layer middleware sets the `app.current_tenant` GUC at the start of every request.
- Background jobs explicitly pass tenant_id and never run cross-tenant.
- Tenants on Enterprise tier can opt into a dedicated DB schema or dedicated DB instance.

## 5. Data model (core entities)

- `tenants` — garage organization
- `users` — owners, managers, technicians, accountants, parts-agents, customer-service
- `roles` and `role_permissions` — RBAC
- `customers` — vehicle owners (individuals + corporate)
- `vehicles` — plate, VIN, make/model, ownership history
- `job_cards` — the central workflow object
- `services` — line items on a job card (labor)
- `parts` — line items on a job card (materials)
- `parts_master` — catalog
- `inventory_lots` — stock by location/bin
- `suppliers`
- `purchase_orders`, `purchase_receipts`
- `invoices` — both B2C simplified and B2B tax invoices
- `payments`
- `appointments`
- `customer_portal_sessions`
- `audit_log` — immutable, hash-chained
- `tenant_settings`, `tenant_branding`

## 6. ZATCA Phase-2 architecture

- **Signer service.** Isolated microservice that holds the tenant's CSR/Compliance certificates in KMS-backed storage.
- **Document model.** Invoices are serialized to UBL 2.1 XML, hashed (SHA-256), signed (RSA via certificate), QR-coded (TLV per ZATCA spec).
- **Clearance.** B2B invoices go to Fatoora portal in real time; clearance status stored on the invoice.
- **Reporting.** B2C invoices reported in batches within 24 hours.
- **Failure handling.** Queued retries with exponential backoff; daily reconciliation report; manual override only for admins with audit log entry.
- **Test mode vs production.** Environment flag at the tenant level; tenants in sandbox cannot collect real payments.

## 7. Reliability targets

| Layer | Target |
|---|---|
| Web availability | 99.9% (SAR-region) |
| API availability | 99.9% |
| ZATCA clearance success (B2B) | 99.5% |
| Backup RPO | 5 minutes (WAL streaming) |
| RTO | 4 hours |
| Pagerduty acknowledgment | 15 minutes |
| Severity-1 resolution | 4 hours |

## 8. Performance targets

| Surface | P95 |
|---|---|
| Web page TTFB | < 400 ms |
| API GET endpoint | < 200 ms |
| Job-card mutation | < 600 ms |
| ZATCA sign+QR | < 1.5 s |
| Customer portal "track" | < 500 ms |

## 9. Security architecture (summary; full detail in plan 13)

- All traffic TLS 1.2+, HSTS preload
- OWASP Top 10 controls audited every release
- Secrets in Vault, never in env files on disk
- DB encrypted at rest, backups encrypted
- ZATCA private keys in HSM-equivalent KMS
- Penetration test pre-GA and every 12 months
- PDPL data-subject rights endpoints (access, rectification, erasure)

## 10. Scalability plan

- Vertical scaling on Postgres until 10k tenants
- Read replicas behind a connection pool (PgBouncer)
- Background workers horizontally scaled, partitioned by tenant_id hash
- Object storage offloads PDFs, photos, signed XML
- CDN for static assets and customer portal

## 11. Open architecture decisions

- Monorepo vs polyrepo — leaning monorepo (Turborepo)
- gRPC vs REST internal — leaning REST + JSON, gRPC if hot path emerges
- Native mobile vs PWA — PWA for v1, native shell only if PWA hits limits
- In-Kingdom managed-K8s provider selection — needs vendor comparison
- Vector DB — defer until AI features land

## 12. Reference architecture diagrams

Stored in `_WRITING/_PROJECT_PLANS/diagrams/` and re-rendered on each architecture review.
