# SALIS AUTO — Architecture (summary)

**Last reviewed:** 2026-12-24 against `origin/main` be6a3010

This page used to describe a client-only prototype with no server. That is no
longer the system. It is kept so the links to it still resolve, and it now
summarises the current shape and points to the documents that own the detail:

- [`ARCHITECTURE.md`](../ARCHITECTURE.md): folder map, layer rules, environments.
- [Master architecture](14_SOLUTION_ARCHITECTURE/MASTER_ARCHITECTURE.md): the
  normative architecture document, per the documentation migration manifest
  (`MERGE` into `14_SOLUTION_ARCHITECTURE`).
- [C4 model](15_C4_ARCHITECTURE_DIAGRAMS/C4_MODEL.md): generated views.

Counts (tables, endpoints, screens, tests) are not repeated here. They live in
the registries under `project-control/` and in
[the documentation status](00_DOCUMENT_CONTROL/DOCUMENTATION_STATUS.md).

---

## Shape today

| Part | What it is | Where |
|---|---|---|
| SPA | React 18, Vite 6, TanStack Query, Tailwind 4. Packaged for iOS and Android with Capacitor 8 | `app/` |
| API | Fastify 5, Drizzle ORM, Zod | `server/` |
| Database | PostgreSQL 16 with FORCE row-level security on every tenant table; hand-written SQL migrations | `server/drizzle/` |
| Shared contract | Zod entities, the permission matrix, pure business-rule functions | `packages/contract/` |

**Data flow**

```
Screen → data/ hooks (useCollection) → data/repository/http.ts request()
       → Fastify route → requirePermission → withTenant (SET LOCAL app.org_id)
       → module service → module repository → PostgreSQL (RLS)
```

**Authorization** is enforced on the server, on every request, before any query
runs. The SPA's copy of the matrix only decides what a screen shows;
`server/tests/rbac-parity.test.ts` asserts the two copies are identical.

**Tenant isolation** is the database's job: an RLS policy keyed on `app.org_id`,
not a `WHERE` clause. A cross-tenant read returns 404, never 403.

**Money** is a `bigint` count of halalas. Totals, VAT and rounding are computed
on the server; the client never supplies a figure the server trusts.

---

## Generated, not maintained

| Generator | Reads | Writes |
|---|---|---|
| `app/scripts/build-registry.mjs` | routes, screens, specs, RBAC, e2e suites | `project-control/MASTER_REGISTRY.json`, `STATUS.json`, the scope, gap, RBAC, ownership and dependency docs |
| `tools/docs/generate.mjs` | the code, the registries and the extractors | the GENERATED documents under `docs/` |
| `project-control/release-gates.mjs` | the server suite, `npm audit`, the ledgers | `project-control/RELEASE_GATES.json` |
| the static gates (`check-tokens`, `check-no-fake`, `check-layers`, …) | source plus a ratchet baseline | pass or fail; counts may fall, never rise |

A count written into a document is a dated snapshot. The registry is the fact.

---

## Deliberate departures from the prototypes

Recorded because each was a decision, not an accident. They still hold.

- **Theme and language persist.** Every prototype read `localStorage` into a prop
  that always resolved to that file's own default, so the stored value was never
  applied.
- **Totals are derived.** `Payments` showed SAR 8,090 outstanding above five
  invoices totalling 9,065. The headline is now computed, so the two agree.
- **Segregation of duties is enforced**, not just documented: a technician
  cannot pass QC on their own repair.
- **Table rows are keyboard-reachable.** The prototypes put the click handler on
  `<tr>`, making every list mouse-only.
- **`InvoiceCreate` actually creates.** Its "Add Line" button was decorative and
  its totals were fixed strings.
- **The brand palette wins over the screenshots.** The reference app used green
  and purple, which the brand forbids; the screenshots contribute structure and
  content only.
