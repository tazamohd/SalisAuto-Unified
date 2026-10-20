# Salisauto Architecture System Design Pack

_Wave-2 discovery doc drafted on 2026-06-23 for theme `theme_12_dr_bcp_tabletop`. Source: `_ORGANIZED/overview/salisauto_architecture_system_design_pack.md`. Target ~2500 words. This sub-topic is NEW to the theme - watcher detected the gap; this doc explains why it matters now._

## Executive summary

This markdown captures the canvas content: ERD DDL notes, OpenAPI starter, RBAC, sequence diagrams, state machines, BPMN, integration contracts, caching/consistency, search/analytics, security/compliance, reliability/performance, delivery/ops, product/quality. - Multi-tenant via `account_id` on all tables. - History tables (e.g., `work_orders_history` with trigger). - Partitioned logs: `payment_events`, `audit_logs` (monthly partitions). - Idempotency registry: `idempotency_keys (account_id, idempotency_key)`. - Helpful indexes (VIN, SKU, statuses, timestamps).

## Why this sub-topic matters now

The watcher detected `_ORGANIZED/overview/salisauto_architecture_system_design_pack.md` as material that belongs in theme `theme_12_dr_bcp_tabletop` but was not yet covered by any wave-1 expansion. This doc surfaces the sub-topic so future curation can decide whether to merge it into an existing expansion, promote it to its own expansion, or quarantine it.

## Source-document core facts

```yaml openapi: 3.1.0 info: { title: SalisAuto Public API, version: 0.1.0 } servers: [ { url: https://api.salisauto.com/v1 } ] security: [ { bearerAuth: [] } ] components: securitySchemes: { bearerAuth: { type: http, scheme: bearer, bearerFormat: JWT } } paths: /appointments: { post: { summary: Create appointment (idempotent) } } /appointments/{id}/reschedule: { post: { summary: Reschedule appointment (idempotent) } } /work-orders: { post: { summary: Open a work order } } /payments/intents: { post: { summary: Create payment intent (idempotent) } } /webhooks/payments: { post: { summary: Provider webhook (signed) } } ``` Roles: super_admin, account_admin, branch_manager, service_advisor, technician, parts_manager, storekeeper, finance, supplier_user, fleet_admin, client. Data-scopes: super_admin=all, account_admin=tenant, branch_manager/Advisor/Parts/Storekeeper=branch, technician=own WOs, finance=tenant, supplier_user=supplier docs, fleet_admin=tenant(fleet), client=own. ```mermaid sequenceDiagram autonumber actor U as User (Client) participant W as Web/App participant IDP as IdP (OIDC) participant API as Salis API participant MFA as MFA Provider (TOTP/SMS) U->>W: Login (email) W->>IDP: /authorize (PKCE) IDP-->>W: auth_code W->>IDP: /token (code+verifier) IDP-->>W: id_token + access_token W->>API: /v1/auth/me (JWT) API-->>W: MFA_required=true W->>MFA: enroll/verify MFA-->>W: challenge_ok W->>API: /v1/auth/mfa/confirm API-->>W: session established ``` ```mermaid sequenceDiagram autonumber actor C as Customer participant FE as Frontend participant API as Salis API participant DB as DB (Postgres) C->>FE: Pick slot + vehicle FE->>API: POST /appointments (Idempotency-Key) API->>DB: insert appointment DB-->>API: ok API-->>FE: 201 Appointment C->>FE: Reschedule FE->>API: POST /appointments/{id}/reschedule API->>DB: update times + check conflicts API-->>FE: 200 Appointment ``` ```mermaid sequenceDiagram autonumber actor Adv as Service Advisor participant API as Salis API participant DB as DB participant INV as Inventory Adv->>API: POST /work-orders API->>DB: create WO (open) Adv->>API: PATCH /work-orders/{id} (add ops) Adv->>API: Link parts to ops API->>INV: reserve lots (stock_moves = reserve) INV-->>API: reservations ok API-->>Adv: WO updated ``` ```mermaid sequenceDiagram autonumber actor Cust as Customer participant FE as Frontend participant API as Salis API participant PG as Payment Gateway (Stripe/Tap) participant WH as Webhooks FE->>API: POST /payments/intents API->>PG: create intent PG-->>API: client_secret API-->>FE: 201 {clientSecret} Cust->>PG: confirm (3DS/Mada) PG-->>WH: webhook event (succeeded) WH->>API: /webhooks/payments (signed) API->>API: verify signature + mark invoice paid API-->>WH: 200 ack ``` ```mermaid sequenceDiagram autonumber participant PM as Parts Manager participant API as Salis API participant SUP as Supplier API (cXML/REST) participant DB as DB PM->>API: POST /suppliers/purchase-orders API->>DB: create PO (sent) API->>SUP: cXML OrderRequest / REST JSON SUP-->>API: ACK with supplier_po_no API->>DB: update PO (ack) SUP-->>API: ASN/Invoice hooks API->>DB: goods_receipts + inventory_lots ``` ```mermaid stateDiagram-v2 [*] --> draft draft --> held: slot_hold held --> confirmed draft --> canceled held --> no_show: hold_expiry confirmed --> checked_in checked_in --> completed completed --> [*] no_show --> [*] canceled --> [*] ``` ```mermaid stateDiagram-v2 [*] --> open open --> diagnosing diagnosing --> awaiting_parts awaiting_parts --> in_progress in_progress --> qc qc --> ready ready --> invoiced invoiced --> closed closed --> reopened reopened --> in_progress ``` ```mermaid stateDiagram-v2 [*] --> draft draft --> sent sent --> ack ack --> partially_received partially_received --> received received --> invoiced invoiced --> closed sent --> rejected ``` ```mermaid stateDiagram-v2 [*] --> draft draft --> issued issued --> partially_paid partially_paid --> paid issued --> written_off paid --> refunded ``` ```mermaid stateDiagram-v2 [*] --> available available --> reserved reserved --> installed reserved --> returned installed --> [*] returned --> available ``` ```mermaid flowchart LR subgraph Client A[Service Intake] B[Approval] Z[Payment] end subgraph Advisor C[Create WO + Estimate] D[Customer Consent] end subgraph Technician E[Diagnosis] F[Repair] G[QC Test Drive] end subgraph Parts H[Reserve Parts] I[PO to Supplier] J[Receive + Putaway] end subgraph Finance K[Invoice] L[Close WO] end A-->C-->D D-->|approved|E-->H-->F-->G-->K-->Z-->L D-->|declined|L H-->|shortage|I-->J-->H ``` - Payment provider webhooks (HMAC, idempotent apply by `provider_intent_id`). - SMS/Email templates with retry + DLQ.

## Connection to the parent theme

- Supplier cXML/REST for PO/ASN/Invoice. - Cache: catalog, slots, JWT, flags. TTLs: 24h/5–15m/15m/5m. PubSub invalidation.

## Differences from existing wave-1 expansions

- Idempotency persistence 24h; Sagas for booking, parts install, supplier PO. - STRIDE mapped; RBAC policy checks; audit retention 400d online, 7y archive. - PII map and deletion/anonymization policy. KMS-managed secrets (rotate 90d).

## Open questions raised

- SLO p95 ≤ 250ms read / 500ms write, 99.9% uptime. - Capacity: 50 TPS bookings; 30 TPS payments; burst x3. - Observability: logs/metrics/traces; alerts for SLO burn, 5xx, webhook errors. - CI/CD: quality gates, canary, rollback; DR: RPO ≤ 15m, RTO ≤ 1h.

## Recommended next steps

_(Pending - source document exhausted; revisit when more discovery sources are routed.)_

## Practical use case

**Curation triage.** A knowledge owner reviewing the `theme_12_dr_bcp_tabletop` theme should use this doc to decide:
1. Is this sub-topic substantive enough to promote to a wave-1 expansion?
2. Should it be merged into an existing expansion?
3. Or should it be quarantined as low-signal?

## Sources

- `_ORGANIZED/overview/salisauto_architecture_system_design_pack.md`

## Related topics

- Theme overview: `_WRITING/03_wave1_expansion/theme_12_dr_bcp_tabletop/00_theme_overview.md`
- Wave-1 expansions in the same theme: `_WRITING/03_wave1_expansion/theme_12_dr_bcp_tabletop/`

## Audiences

- Knowledge owners curating wave-2 discoveries.
- Theme leads deciding promotion/merge/quarantine.
- Watcher operators auditing the discovery pipeline.
