# Module Development Guide

| | |
|---|---|
| **Audience** | Engineers adding or extending a module |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | `01_api_quickstart.md`, `03_testing_and_release_checklist.md`, `../02_Developer_Pack/03_local_setup_and_conventions.md` |

## Summary

How a module is added end to end in this codebase: schema, storage, routes, validation, client, and tests, with tenancy and compliance treated as requirements rather than as afterthoughts. Following this order avoids the rework that comes from building the interface first.

## Build order

Build from the data outward. Each step depends on the one before, and skipping ahead produces work that has to be redone.

1. Schema
2. Storage layer
3. Validation schemas
4. Routes
5. Client data layer
6. Client interface
7. Tests, alongside each step rather than at the end
8. Translations
9. Documentation

## 1. Schema

Add tables to the shared schema module. The schema is the source of truth for both database structure and TypeScript types, so a well-shaped schema removes duplicated type definitions later.

| Requirement | Detail |
|---|---|
| Tenant column | Every tenant-scoped table carries the garage identifier, indexed |
| Foreign keys | Real constraints, not conventions |
| Timestamps | Created and updated, populated by the layer not by callers |
| Soft deletion | For anything with financial or audit consequence, prefer a status over a hard delete |
| Migration | Every schema change ships with its migration; a change without one breaks everyone else |

## 2. Storage layer

Add the module's data access to the storage layer. Route handlers never construct queries; this is the boundary that makes tenant isolation reliable rather than hopeful.

- Every function takes the tenant identifier and applies it.
- Return domain shapes, not raw rows, where the two differ.
- Keep queries bounded. A list function without pagination will eventually be called against a tenant with years of history.

## 3. Validation schemas

Define Zod schemas for every request body and for query parameters that matter. Derive types from the schema rather than declaring them separately, so the two cannot drift.

Validate what the domain requires, not just what the database will accept: a quantity of at least one, a unit price above zero, a status transition that is legal from the current state.

## 4. Routes

Add a route file in the appropriate domain directory rather than extending the legacy monolith, which is being decomposed rather than grown.

| Concern | Practice |
|---|---|
| Path | Plural resource nouns under the `/api` prefix; nest only where ownership is genuine, one level deep |
| Method | GET reads, POST creates, PATCH modifies, DELETE removes |
| Authorisation | Declare the required role; do not check ad hoc inside the handler |
| Tenancy | Resolve from the session; never accept it as input |
| Errors | Return the standard envelope; never leak internal detail |
| Thin handlers | Validate, call storage, shape the response. Business logic belongs below the handler |

## 5. Client data layer

Use the server-state library for all server data. Do not copy server state into client state; derive what you need instead.

- One query key convention per resource, so invalidation is predictable.
- Invalidate precisely after a mutation rather than refetching everything.
- Handle loading, empty, error, and permission-denied states explicitly. Every list needs all four.

## 6. Client interface

Use the design system components rather than styling from scratch. A module is expected to provide, where relevant: a list view with filter, search, saved views, bulk actions, and pagination; a detail view with header, tabs, timeline, attachments, related records, and audit history; create and edit forms with validation and draft handling; and the empty, loading, error, permission-denied, and offline states.

Both desktop and mobile layouts are expected. Technicians work from phones, so a module touching the workshop floor is mobile-first, not mobile-tolerated.

## 7. Tenancy and permissions review

Before the module is considered complete, answer these explicitly:

| Question | Required answer |
|---|---|
| Can a user reach another tenant's data through any path? | No, and the storage layer enforces it |
| Which of the 24 roles can read this, and which can write? | Named, and implemented |
| What happens to this data when a tenant is deleted? | Defined |
| Does it contain personal data? | If yes, retention and subject-access handling are defined |
| Does it affect financial records or the audit trail? | If yes, corrections rather than deletions, and audit entries written |

## 8. Localisation

Every user-visible string goes through the translation layer with a key; none are hard-coded. Arabic is the primary right-to-left locale, so check the layout mirrored, not only translated. Dates, numbers, and currency go through the shared formatters.

## 9. Documentation

A module is not done when it works. Update the endpoint documentation for its domain, add or update the user manual section, and note anything an administrator must configure.

## Common mistakes in this codebase

- Building the interface first and discovering the data shape is wrong.
- Constructing a query in a route handler, bypassing the storage layer and its tenant enforcement.
- A list endpoint without pagination.
- Hard-coded strings that fail the moment the interface is switched to Arabic.
- Deleting financial records instead of cancelling them.
- A schema change merged without its migration.

## Open items

- Confirm the current domain directory layout for new route files, since decomposition is ongoing `[to confirm]`.
