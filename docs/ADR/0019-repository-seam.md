# ADR-0019: Screens reach data only through a repository seam

- **Status:** Accepted
- **Date:** 2026-09-06 (recorded retrospectively)
- **Owner:** 04 UI Foundation
- **Source:** `app/src/data/repository.ts`, `app/src/data/http/repository.ts`, `app/src/data/useCollection.ts`

## Context

The UI was built before the API existed, against fixture tables. The obvious
approach — screens importing the fixtures directly — makes the eventual switch
to a real API a change to every screen that reads data, which is most of them.
It also means the switch cannot be done incrementally or reversed.

## Decision

A `Repository` interface is the seam between screens and their data. Screens
never import the mock tables. Two implementations satisfy the same interface:
the fixture-backed one and the HTTP one in `app/src/data/http/repository.ts`.
Selecting between them is a matter of setting `VITE_API_URL`; no screen moves.

The full path is:

```
UI → hook → repository → HTTP API → service → DB
```

`useCollection.ts` holds the TanStack Query bindings, and **persistence logic
lives there and nowhere else**. A visual component never knows about cache
keys, rollback or version conflicts.

Update, delete and bulk follow the same shape: apply optimistically, on success
reconcile, on failure roll back **and surface the error**, then invalidate. The
UI is never left showing a state the server rejected.

Create is the exception (amended 2026-12-27). Before the server answers, the
client holds only the form's input, which has no id, code, status or totals.
Shown as a row, it crashed the screens that read those fields. `useCreate`
therefore adds the row when the server returns it, then invalidates.

The interface carries the standard list query — page, pageSize, sort, free-text
`q`, filters, and `includeDeleted` — plus a pagination envelope, so paging and
sorting are uniform across every collection rather than re-invented per screen.

## Alternatives considered

- **Screens importing fixtures directly.** Fast to start, and the migration
  cost lands on every screen at once.
- **Fetch calls in components.** Scatters cache keys, error handling and
  rollback across the component tree; no two screens would behave the same on
  a conflict.
- **A generated client from OpenAPI.** No OpenAPI document exists, and it would
  give a transport without giving the cache and rollback discipline that
  `useCollection` centralises.

## Consequences

- Swapping fixtures for the API is configuration, not a refactor, and can be
  done collection by collection.
- **Money crossing this boundary is already formatted by the server.** A row
  also carries the underlying halalas so a screen can compare two amounts —
  but a total a screen computes is a display convenience, never a value the
  server will accept back. This is the client-side half of
  [ADR-0002](0002-money-as-integer-halalas.md).
- Optimistic-update behaviour is uniform across update, delete and bulk, so a version conflict
  ([ADR-0009](0009-optimistic-concurrency.md)) is handled the same way
  everywhere.
- `repository.ts` and `useCollection.ts` are shared files and serialisation
  points; a domain agent requests changes rather than editing them.
- The seam is only as good as its discipline: a component that calls `fetch`
  directly bypasses every guarantee above, and nothing currently detects that.

## Related

[ADR-0001](0001-shared-contract-package.md) · [ADR-0009](0009-optimistic-concurrency.md) · [Component reference](../components.md)
