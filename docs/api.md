# SALIS AUTO — API Reference

## Base URL

The server (Fastify) listens on `PORT` (default `3001`) and serves every API route under the `/api/v1` prefix — the health endpoints (`/health`, `/ready`) sit at the root. The frontend connects via `VITE_API_URL`, which must include the prefix (e.g. `http://localhost:3001/api/v1`); unset, the app runs on its design fixtures.

CORS is configured via the `CORS_ORIGINS` environment variable: a comma-separated list of allowed origins. When unset, CORS is disabled entirely (same-origin only) — there is no `*` option, by design.

## Health Check

```
GET /health
```

Returns `200 OK` with `{ status: "ok" }`. No authentication required.

---

## Authentication

All auth endpoints are prefixed with `/auth`. Passwords are hashed with bcrypt. Tokens use HMAC-SHA256 (HS256) via the `jsonwebtoken` library.

### POST /auth/login

Authenticate a user and receive token pair.

**Request body:**

```json
{
  "email": "string (valid email)",
  "password": "string (min 1 char)"
}
```

**Response `200`:**

```json
{
  "accessToken": "JWT string",
  "refreshToken": "opaque hex string (48 bytes)",
  "user": {
    "id": "string",
    "email": "string",
    "name": "string",
    "ar": "string (Arabic name)",
    "role": "RoleId",
    "scope": "DataScope",
    "orgId": "string",
    "branchId": "string",
    "roleLabel": "string",
    "approvalLimit": "number | null",
    "destination": "string (default route for role)"
  }
}
```

**Error `401`:** `{ error: { code: "invalid_credentials", message: "Email or password is incorrect" } }`

The error is identical for unknown email and wrong password — no account enumeration.

### POST /auth/refresh

Rotate a refresh token pair. The used refresh token is revoked and a new pair is issued.

**Request body:**

```json
{
  "refreshToken": "string"
}
```

**Response `200`:** Same shape as login response (`accessToken`, `refreshToken`, `user`).

**Error `401`:** Token invalid, expired, or already revoked.

### POST /auth/logout

Revoke a refresh token.

**Request body:**

```json
{
  "refreshToken": "string"
}
```

**Response:** `204 No Content`

### GET /auth/me

Return the current authenticated user.

**Headers:** `Authorization: Bearer <accessToken>`

**Response `200`:**

```json
{
  "user": { /* same user shape as login */ }
}
```

**Error `401`:** Missing or invalid access token.

---

## Access Token Claims

The JWT access token embeds these claims:

| Claim | Type | Description |
|-------|------|-------------|
| `sub` | string | User ID |
| `role` | RoleId | One of 14 role identifiers |
| `org_id` | string | Organization (tenant) ID |
| `branch_id` | string | Branch within the organization |
| `scope` | DataScope | Row-level data visibility scope |

**Token TTLs:**

| Token | Default | Env Variable |
|-------|---------|-------------|
| Access token | 15 minutes (900s) | `ACCESS_TOKEN_TTL` |
| Refresh token | 14 days | `REFRESH_TOKEN_TTL` |

---

## RBAC Middleware

Every data endpoint runs two middleware functions in sequence:

1. **`requireAuth`** — Extracts the Bearer token from the `Authorization` header, verifies the JWT, and attaches `req.user` (the decoded claims).
2. **`requireModule(module, action)`** — Checks the RBAC permission matrix for the user's role against the specified module and action. Returns `403 Forbidden` if the role lacks the action.

### Roles (14)

| ID | Label | Default Scope |
|----|-------|---------------|
| `owner` | Owner | `platform` |
| `superadmin` | Super Admin | `all` |
| `manager` | Manager | `branch` |
| `advisor` | Service Advisor | `branch` |
| `technician` | Technician | `assigned` |
| `qc` | QC Inspector | `branch` |
| `parts` | Parts Manager | `branch` |
| `accountant` | Accountant | `org` |
| `hr` | HR Manager | `org` |
| `frontdesk` | Front Desk | `branch` |
| `callcenter` | Call Center Agent | `branch` |
| `procurement` | Procurement Officer | `org` |
| `supplier` | Supplier | `external` |
| `customer` | Customer | `self` |

### Permission Actions

| Code | Meaning |
|------|---------|
| `v` | View |
| `c` | Create |
| `e` | Edit |
| `x` | Delete |
| `a` | Approve |

### Permission Modules (28)

`dashboard`, `jobcards`, `appointments`, `estimates`, `checkin`, `inspection`, `qc`, `delivery`, `customers`, `vehicles`, `feedback`, `invoices`, `payments`, `inventory`, `technicians`, `hr`, `crm`, `accounting`, `reports`, `admin`, `settings`, `integrations`, `network`, `procurement`, `callcenter`, `ai`, `portals`, `kiosk`

### Separation of Duties (6 pairs)

| Actor A | Actor B |
|---------|---------|
| Raise Purchase Order | Approve Purchase Order |
| Create Supplier | Approve Payment |
| Post Journal Entry | Approve Journal Entry |
| Perform Repair | Pass Quality Check |
| Issue Stock | Adjust Stock Count |
| Create Employee | Approve Payroll |

---

## Data Collections

All collection endpoints follow the same REST conventions. Each is RBAC-gated by its permission module.

### Query Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `page` | integer ≥ 1 | 1 | Page number |
| `pageSize` | integer 1–200 | 50 | Rows per page |
| `sort` | string | — | Sort field and direction: `field:asc` or `field:desc` |
| `q` | string (max 200) | — | Free-text search across searchable columns (case-insensitive `ILIKE %q%`) |
| `filter[field]` | string | — | Exact-match filter on any returned column |

### Response Format

List endpoints return a bare JSON array of row objects. Detail endpoints return a single row object.

### Collection Endpoints (21)

#### Operations

| Method | Path | Module | Columns | Searchable | Detail |
|--------|------|--------|---------|------------|--------|
| GET | `/jobs` | `jobcards` | id, cust, veh, svc, st, pr | id, cust, veh | `GET /jobs/:id` |
| GET | `/appointments` | `appointments` | time, cust, veh, plate, svc, status, bay, tech, mins | cust, veh, plate, tech | — |
| GET | `/estimates` | `estimates` | id, cust, veh, amount, status | id, cust, veh | `GET /estimates/:id` |
| POST | `/estimates/:id/issue-approval-link` | `estimates` | — | — | mints a single-use 24h customer-approval link |
| POST | `/estimates/:id/revoke-approval-link` | `estimates` | — | — | kills the active link, body `{ reason }` |

#### Customer-approval (public)

| Method | Path | Auth | Body | Result |
|--------|------|------|------|--------|
| GET | `/public/estimates/:token` | token in URL | — | `PublicEstimate` (estimate, lines, customer, vehicle, advisor, version, expiry) |
| POST | `/public/estimates/:token/request-otp` | token in URL | — | `{ challengeId, expiresAt, destination }` — refuses 503 when SMS unconfigured |
| POST | `/public/estimates/:token/verify-otp` | token in URL | `{ code }` | `{ verified: true, challengeId }` |
| POST | `/public/estimates/:token/sign` | token in URL | `ApprovalLinkSign` | `PublicSignResult` (action + estimate status + evidence id) |

The token in the URL is the entire authentication surface. The server hashes it
(SHA-256) and looks the row up by hash; only the customer who received the SMS
or email knows the plaintext. Outcomes are 410 Gone for expired or already-used
links (`link_expired`, `link_used`) and 404 for an unknown token (`not_found`).

#### Finance

| Method | Path | Module | Columns | Searchable | Detail |
|--------|------|--------|---------|------------|--------|
| GET | `/invoices` | `invoices` | id, cust, amount, due, status | id, cust | `GET /invoices/:id` |
| GET | `/receipts` | `payments` | id, date, customer, invoice, method, amount, status | id, customer, invoice | `GET /receipts/:id` |

#### Registry

| Method | Path | Module | Columns | Searchable | Detail |
|--------|------|--------|---------|------------|--------|
| GET | `/customers` | `customers` | name, phone, vehicles, spent, last | name, phone | — |
| GET | `/vehicles` | `vehicles` | plate, make, owner, mileage, last, status | plate, make, owner | — |
| GET | `/fleets` | `vehicles` | name, vehicles, active, contract | name | — |

#### Inventory

| Method | Path | Module | Columns | Searchable | Detail |
|--------|------|--------|---------|------------|--------|
| GET | `/inventory` | `inventory` | name, sku, stock, reorder, price | name, sku | — |

#### Team

| Method | Path | Module | Columns | Searchable | Detail |
|--------|------|--------|---------|------------|--------|
| GET | `/technicians` | `technicians` | name, specialty, jobs, rating | name, specialty | — |

#### CRM

| Method | Path | Module | Columns | Searchable | Detail |
|--------|------|--------|---------|------------|--------|
| GET | `/crm/leads` | `crm` | name, company, value, source, stage, date, score | name, company | — |
| GET | `/crm/opportunities` | `crm` | name, company, value, stage, prob, close, owner | name, company, owner | — |
| GET | `/crm/tasks` | `crm` | title, assigned, due, priority, status, type | title, assigned | — |
| GET | `/crm/segments` | `crm` | name, count, rules, lastUpdated | name, rules | — |
| GET | `/crm/campaigns` | `crm` | name, type, status, reach, opens, clicks, conversions, budget, spent | name | — |

#### Accounting

| Method | Path | Module | Columns | Searchable | Detail |
|--------|------|--------|---------|------------|--------|
| GET | `/accounting/coa` | `accounting` | code, name, type, balance, children | code, name, type | `GET /accounting/coa/:id` |
| GET | `/accounting/journal-entries` | `accounting` | id, date, ref, narration, debit, credit, status | id, ref, narration | `GET /accounting/journal-entries/:id` |
| GET | `/accounting/expenses` | `accounting` | id, date, category, vendor, amount, status | id, category, vendor | `GET /accounting/expenses/:id` |

#### AI Platform

| Method | Path | Module | Columns | Searchable | Detail |
|--------|------|--------|---------|------------|--------|
| GET | `/ai/agents` | `ai` | name, role, model, status, tasks, success, icon | name, role, model | — |
| GET | `/ai/conversations` | `ai` | title, user, msgs, date, tokens | title, user | — |

#### Knowledge Base

| Method | Path | Module | Columns | Searchable | Detail |
|--------|------|--------|---------|------------|--------|
| GET | `/kb/procedures` | `ai` | id, title, ar, cat, make, mins, torque, ar_torque, steps, views, tsb, media | id, title, cat, make | `GET /kb/procedures/:id` |

### Collections Without API Endpoints (10)

These `CollectionKey` values in the frontend's endpoint map return `null`. Accessing them throws `MissingEndpointError` at runtime — this is intentional so mock data never leaks to production.

`invoiceLines`, `invoicePayments`, `approvalLines`, `diagStages`, `diagFindings`, `diagParts`, `diagLabour`, `diagCopies`, `obdDevices`, `dtcCodes`

---

## Error Envelope

All API errors follow a consistent envelope format:

```json
{
  "error": {
    "code": "string",
    "message": "string",
    "field": "string (optional)"
  }
}
```

### Error Codes

The line between 400 and 422 is whether the server could form a domain question
out of the request at all. A body that does not match the schema is a 400 — the
server never got as far as asking. A body that matches the schema and is then
refused by a rule is a 422. Both carry `field` where one field is to blame, so
`field` does not distinguish them.

| HTTP Status | Code | When |
|-------------|------|------|
| 400 | `bad_request` | The request does not match the schema: a required field is missing, an unknown field is present, a value is the wrong type or outside the enum, or a required header (`Idempotency-Key`) is absent. Includes `field`. |
| 401 | `unauthorized` | Missing/invalid/expired token |
| 401 | `invalid_credentials` | Wrong email or password |
| 403 | `forbidden` | Role lacks required permission |
| 404 | `not_found` | Resource does not exist |
| 409 | `conflict` | The resource is in a state that refuses the operation — issuing an already-issued invoice, a stale `_version` |
| 422 | `rule_violated` | Schema-valid, refused by a domain rule: a transfer to a branch outside the org, stock that would go negative, a stage transition the machine does not allow. Includes `field`. |
| 422 | `validation_failed` | Reserved for the same class as `rule_violated`; carried by the contract enum and used where a rule refusal is better described as validation. |

Worked example, both against `POST /parts/:id/movements`:

```
{ "type": "transfer", "qty": 2 }                       → 400  field: toBranchId
{ "type": "transfer", "qty": 2, "toBranchId": "<other org's branch>" }
                                                       → 422  field: toBranchId
```

The first is missing a field. The second is a complete, well-formed request that
names a branch the caller may not transfer to — the server understood it and
refused.

---

## Database Schema

The server uses Drizzle ORM with PostgreSQL (or PGlite for local development). All tables use a surrogate `pk` (serial primary key) that is never exposed in API responses.

### Tables (23)

| Table | Key Columns | Notes |
|-------|-------------|-------|
| `users` | id, email, name, ar, role, scope, orgId, branchId, passwordHash | Multi-tenant user accounts |
| `refresh_tokens` | token, userId, expiresAt, revoked | Token rotation store |
| `jobs` | id, cust, veh, svc, st, pr | Job cards / work orders |
| `appointments` | time, cust, veh, plate, svc, status, bay, tech, mins | Service appointments |
| `estimates` | id, cust, veh, amount, status | Cost estimates |
| `invoices` | id, cust, amount, due, status | Billing invoices |
| `receipts` | id, date, customer, invoice, method, amount, status | Payment receipts |
| `customers` | name, phone, vehicles, spent, last | Customer registry |
| `vehicles` | plate, make, owner, mileage, last, status | Vehicle registry |
| `fleets` | name, vehicles, active, contract | Fleet management |
| `parts` | name, sku, stock, reorder, price | Parts inventory |
| `technicians` | name, specialty, jobs, rating | Technician roster |
| `leads` | name, company, value, source, stage, date, score | CRM leads |
| `opportunities` | name, company, value, stage, prob, close, owner | CRM opportunities |
| `crm_tasks` | title, assigned, due, priority, status, type | CRM tasks |
| `segments` | name, count, rules, lastUpdated | Customer segments |
| `campaigns` | name, type, status, reach, opens, clicks, conversions, budget, spent | Marketing campaigns |
| `chart_of_accounts` | code, name, type, balance, children | Chart of accounts |
| `journal_entries` | id, date, ref, narration, debit, credit, status | Journal entries |
| `expenses` | id, date, category, vendor, amount, status | Expense tracking |
| `ai_agents` | name, role, model, status, tasks, success, icon | AI agent registry |
| `conversations` | title, user, msgs, date, tokens | AI conversations |
| `kb_procedures` | id, title, ar, cat, make, mins, torque, ar_torque, steps, views, tsb, media | Knowledge base procedures |

---

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PORT` | No | `3001` | Server listen port |
| `CORS_ORIGINS` | No | unset (CORS disabled) | Allowed origins (comma-separated) |
| `JWT_SECRET` | **Yes** (in production) | none — the process refuses to boot without it | HMAC secret for JWT signing |
| `ACCESS_TOKEN_TTL_MINUTES` | No | `15` | Access token lifetime |
| `REFRESH_TOKEN_TTL_DAYS` | No | `30` | Refresh token lifetime |
| `DEMO_PASSWORD` | No | `salis1234` | Shared password for demo/seed accounts |
| `DATABASE_URL` | No | — | PostgreSQL connection string. Omit for PGlite (zero-setup local dev) |
