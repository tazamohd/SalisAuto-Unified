# GraphQL at SalisAuto — API Strategy Alongside REST, Federation, and Subgraph Design

**Document type:** Engineering practice deep dive
**Audience:** Engineering managers, tech leads, API platform team, frontend engineers, integration architects
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/api_design.md`, `theme_03/15_internal_api_governance.md`

---

## Executive Summary

REST has served SalisAuto well as the foundational API style — predictable, cacheable, well-understood by partners, and trivially debuggable with curl. But REST is showing strain at the seams: customer-portal pages making 12-15 round-trips to compose a single view, mobile-technician app payloads sized for desktop and then truncated by mobile clients, integration partners building elaborate aggregation layers on top of SalisAuto endpoints because the endpoint design pre-dates their use case. GraphQL addresses these strains for a subset of clients while leaving REST in place where it is strong. This document specifies the SalisAuto GraphQL strategy: where GraphQL is the right answer and where it isn't, the federation architecture that lets domain teams own their subgraphs, the design rules for subgraph boundaries, the operational and security considerations, and the migration path that adopts GraphQL without forcing it.

---

## Table of Contents

1. Why GraphQL, and Why Not for Everything
2. The Federation Architecture
3. Subgraph Design Rules
4. Operational Concerns — Caching, N+1, Cost
5. Security and Authorization in GraphQL
6. Migration Path from REST
7. The Tooling and Developer Experience
8. Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. Why GraphQL, and Why Not for Everything

### 1.1 Where REST is Strong

REST is strong where the resource model is stable, the caller's needs are predictable, and the operational simplicity of HTTP-level caching, observability, and routing matters. SalisAuto's public API for partner integrations remains REST. SalisAuto's machine-to-machine integration with government platforms (ZATCA, Qiwa, GOSI, Mowarad) is REST or REST-like. The dealer-facing partner API is REST. These should stay REST.

### 1.2 Where GraphQL Earns Its Keep

GraphQL earns its keep where the caller's view is composite and dynamic. The dealership-customer-portal home page composes: customer profile, active job-cards, vehicle records, payment history, recent communications, loyalty status. The mobile technician app composes: assigned job-cards, parts availability, technician schedule, customer context. Each of these views aggregates across multiple domains. With REST the frontend either makes a dozen calls (latency, complexity) or a back-end-for-frontend assembles a custom JSON payload (proliferating endpoints). With GraphQL the frontend declares the shape it needs and the server delivers it.

### 1.3 The Decision Framework

The decision rule used at SalisAuto:

- **Stable resource, predictable callers, machine-to-machine** → REST
- **Composite views, multiple consumers each wanting a slightly different slice, evolving requirements** → GraphQL
- **Internal services calling each other for specific work** → gRPC where latency matters, REST otherwise; rarely GraphQL

### 1.4 The Coexistence Posture

REST and GraphQL coexist. The same backend data is exposed through both styles. The GraphQL layer is built on top of the same underlying service boundary that the REST layer is built on. A change to a domain concept is reflected in both APIs through generated or hand-maintained schemas. There is no migration cliff.

## 2. The Federation Architecture

### 2.1 The Federated Model

GraphQL Federation lets multiple subgraphs — each owned by a domain team — compose into a single unified schema seen by clients. SalisAuto's subgraph boundaries align with domain ownership: Customer subgraph (owned by the CRM domain team), Vehicle subgraph (owned by the asset-management team), Job-Card subgraph (owned by the workshop-operations team), Parts subgraph, Billing subgraph, Communications subgraph. Each subgraph is independently developed and deployed; the federation gateway composes them.

### 2.2 The Gateway

The federation gateway is the entry point for GraphQL clients. The gateway holds the composed schema, routes operation fields to their owning subgraphs, plans the query execution across subgraphs, and stitches the results. The gateway is operated by the platform team with subgraph teams retaining ownership of their domain logic.

### 2.3 The Entity Resolution

Federation centres on entities — Customer, Vehicle, JobCard — that span subgraphs. The Customer entity is owned by the CRM subgraph for its identity and demographics; the Workshop subgraph extends Customer with the job-cards collection; the Billing subgraph extends Customer with the invoices collection; the Communications subgraph extends Customer with the message-history collection. Federation's entity-resolution mechanism stitches the extensions together at query time.

### 2.4 The Schema Registry

The composed schema is held in the schema registry. Subgraph schema changes are published to the registry with the composition checks; breaking changes are blocked at the registry; the gateway picks up the validated composed schema. The registry is the schema's source of truth and the platform-team's governance touch-point.

```
+--------------------------------------------------------------+
|                  GraphQL Federation Topology                 |
+--------------------------------------------------------------+
|                                                              |
|                       Client (Web, Mobile)                   |
|                              |                               |
|                              v                               |
|                       Federation Gateway                     |
|                       (Composed schema)                      |
|                              |                               |
|        +---------------------+---------------------+         |
|        |          |          |          |          |         |
|        v          v          v          v          v         |
|     Customer   Vehicle   Job-Card    Parts      Billing      |
|     subgraph   subgraph  subgraph    subgraph   subgraph     |
|     (CRM team) (Asset)   (Workshop)  (Parts)    (Finance)    |
|        |          |          |          |          |         |
|        v          v          v          v          v         |
|     [Customer  [Vehicle   [JobCard    [Parts     [Billing    |
|      DB]        DB]        DB]         DB]        DB]        |
|                                                              |
+--------------------------------------------------------------+
```

## 3. Subgraph Design Rules

### 3.1 Ownership Aligns with Domain

A subgraph is owned by one team. The team owns the schema definition, the resolver implementation, the persistence layer, and the operational responsibility. Ownership ambiguity is a major source of subgraph trouble; the team-level ownership rule prevents it.

### 3.2 Boundaries Align with the Underlying Service

A subgraph boundary tracks the underlying service boundary. The Customer subgraph corresponds to the Customer service (or service set); the Job-Card subgraph corresponds to the Workshop service set. A subgraph does not span multiple service teams' code.

### 3.3 Extensions Are Lightweight

A subgraph extending another subgraph's entity does so with a minimal, focused extension. The Billing subgraph extending Customer adds the invoices field — not a re-definition of Customer demographics. The discipline keeps the federation graph clean and prevents shadow-ownership of fields.

### 3.4 Type Names Are Canonical

Type names are agreed across subgraphs and treated as a shared vocabulary. Customer means the same thing in every subgraph; Vehicle means the same thing. The shared types are managed through the schema registry's type-coordination layer.

### 3.5 Mutation Boundaries

Mutations follow the underlying service boundaries strictly. A mutation on Customer is owned by the Customer service. A mutation that spans services (e.g., createJobCardWithCustomer) is implemented as a sequence of single-service mutations orchestrated by the client or by an orchestration service; it is not a federated cross-subgraph mutation. The orchestration discipline matches the underlying transactional reality.

## 4. Operational Concerns — Caching, N+1, Cost

### 4.1 The Caching Reality

GraphQL caching is fundamentally different from REST caching. HTTP-level caching is largely unavailable because every query has a unique shape; CDN-level caching can be made to work with persisted queries; application-level caching at the resolver layer is the most effective approach. The SalisAuto practice is persisted-query for high-traffic operations (allowing CDN edge caching) and DataLoader-style batching at the resolver layer.

### 4.2 The N+1 Problem

The classic GraphQL N+1: a query returning 100 job-cards each with the customer triggers 1 job-card query and 100 customer queries. The DataLoader pattern batches the 100 customer lookups into one. Every resolver that touches an external service must use a batching loader. The discipline is enforced through schema review.

### 4.3 The Cost Analysis

Unrestricted GraphQL allows clients to construct expensive queries (deep nesting, broad fan-out). The query-cost analysis assigns a cost to each field and rejects queries exceeding the per-client budget. The SalisAuto gateway implements query-cost analysis with conservative defaults and per-client overrides for trusted callers.

### 4.4 The Operational Visibility

GraphQL operations are observable through per-operation metrics (operation name, duration, error rate), per-field metrics (which fields are slow, which fields are unused), and per-client metrics (which clients are over-using). The persisted-query practice supports rich per-operation observability because operations have stable identifiers.

## 5. Security and Authorization in GraphQL

### 5.1 The Authentication Layer

Authentication is handled at the gateway, normalised into a request-context that is propagated to all subgraph calls. The authentication token is validated once; the validated identity context is the input to authorization decisions across subgraphs.

### 5.2 The Authorization Model

Authorization is enforced at the field level. Each sensitive field has the authorization rule expressing who can read it. The field-level rule is implemented in the resolver (with shared authorization helpers) and enforced at execution. The gateway does not by-itself authorize; the subgraph resolvers do.

### 5.3 The Tenant-Isolation Concern

SalisAuto is multi-tenant. Tenant isolation is enforced by the request context carrying the tenant identifier and every data-access path being tenant-scoped. The discipline applies in GraphQL exactly as in REST; the GraphQL gateway propagates the tenant context to all subgraph calls.

### 5.4 The Introspection Posture

Schema introspection is enabled in development environments and disabled in production. Introspection in production leaks the schema shape; disabling it forces clients to use the published schema reference. The discipline is reviewed periodically as the security-and-DX trade-off may shift.

## 6. Migration Path from REST

### 6.1 The Strategic Posture

The migration is not a rip-and-replace. REST endpoints stay; GraphQL is added for the use cases that benefit. Some clients use both — REST for stable per-resource operations, GraphQL for composite views.

### 6.2 The First Subgraph

The first subgraph is typically Customer — high-volume read traffic, multiple consumers, well-understood domain. The Customer subgraph is deployed alongside the existing Customer REST endpoints. Clients adopt the GraphQL layer where it benefits them; the REST layer continues to serve everything else.

### 6.3 The Subgraph Adoption Sequence

The adoption sequence follows the demand: Customer, then Vehicle, then Job-Card, then Parts, then Billing. Each subgraph is a multi-quarter investment from the owning team — the team produces the schema, the resolver implementation, the operational instrumentation, and the documentation.

### 6.4 The Client Migration Posture

Clients adopt GraphQL where it benefits them. The customer-portal team adopts first because their composite-view pain is highest. The mobile-technician team follows. Partner-facing APIs largely stay REST because partner code-bases are slow-moving.

## 7. The Tooling and Developer Experience

### 7.1 The Schema-First Workflow

Subgraph development uses a schema-first workflow: the team designs the schema, validates it through the registry's composition check, and implements the resolvers. The discipline keeps schema design as the design conversation rather than an implementation by-product.

### 7.2 The Code Generation

Client-side code generation produces typed query clients from the published schema. TypeScript clients for the customer-portal and the mobile app are generated from the composed schema; the generated types catch shape mismatches at build time.

### 7.3 The Local Development

Local development supports the federation: developers can run a local subgraph against the staging gateway, against a local gateway with mocked other subgraphs, or against a full local environment. The local-development experience is a substantial DX investment.

### 7.4 The Operational Tooling

Operational tooling includes the schema registry, the query-cost analyzer, the persisted-query store, the operational dashboards, and the per-operation tracing. The tooling is owned by the platform team and used by all subgraph teams.

| Use Case | Pre-GraphQL Latency | Post-GraphQL Latency | Round-Trips Before | Round-Trips After |
|---|---|---|---|---|
| Customer portal home page | 1.8s (15 REST calls) | 380ms (1 GraphQL) | 15 | 1 |
| Mobile technician dashboard | 1.2s (12 REST calls) | 280ms (1 GraphQL) | 12 | 1 |
| Workshop manager overview | 980ms (9 REST calls) | 240ms (1 GraphQL) | 9 | 1 |
| Customer-detail drill-down | 720ms (8 REST calls) | 210ms (1 GraphQL) | 8 | 1 |
| Single-resource fetch | 80ms (1 REST call) | 95ms (1 GraphQL) | 1 | 1 |

## 8. Use Cases

**Use Case 1 — Customer Portal Home Page Migration.** The customer-portal home page was the team's first GraphQL adoption. Pre-migration: 15 REST calls in sequence (some parallel, some sequential because the latter needed the former's data), total time 1.8 seconds, 32% of users abandoned before completion on slow connections. Post-migration: 1 GraphQL operation, total time 380 milliseconds, abandonment dropped to under 9%. The migration took 6 weeks for the customer-portal team and 4 weeks for the CRM team's customer subgraph.

**Use Case 2 — Mobile Technician App Payload Optimisation.** The mobile-technician app pre-migration received the full job-card payload designed for the desktop workshop UI — 14 KB per job-card, with the mobile UI using approximately 35% of the data. Post-migration: the app requests exactly the fields it shows — 4.2 KB per job-card. The bandwidth saving is meaningful in field-service locations with weak data connectivity; the response-time saving is meaningful for the technician's daily 40-60 job-card interactions.

**Use Case 3 — Partner Integration Resisting GraphQL.** A long-standing partner integration (the Saudi Customs broker integration) was considered for GraphQL conversion in a review of legacy API surface. The decision: stay REST. The integration is machine-to-machine, the resource model is stable, the partner's code base is C# with limited GraphQL tooling, the operational simplicity of REST is preferred. The decision was documented in the API governance register; the GraphQL conversion debt does not exist for this integration.

## 9. Related Topics

- `theme_03/15_internal_api_governance.md` — API design and governance
- `theme_03/17_websocket_at_scale.md` — Real-time push to clients
- Persisted query strategy
- DataLoader patterns and N+1 prevention
- Multi-tenant context propagation
- API versioning and breaking-change management

## 10. Sources

- GraphQL specification and federation specification
- Apollo Federation documentation
- SalisAuto internal RFC on GraphQL adoption
- DataLoader pattern reference materials
- Industry case studies on REST-to-GraphQL migration

## 11. Audiences

- API platform engineering team
- Customer-portal frontend team
- Mobile-technician app team
- Domain teams contemplating subgraph ownership
- Partner-integration teams (for the REST coexistence decision)
- Engineering leadership reviewing the API strategy
