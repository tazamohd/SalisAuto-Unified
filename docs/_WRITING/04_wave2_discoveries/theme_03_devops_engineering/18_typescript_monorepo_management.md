# TypeScript Monorepo Management — Turborepo, Nx, Shared Packages, and Build Caching at SalisAuto

**Document type:** Engineering practice deep dive
**Audience:** Frontend engineers, full-stack engineers, platform engineers, build engineers, tech leads
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/04_platform_architecture.md`, `_TOPIC_FULL/19_frontend_architecture.md`

---

## Executive Summary

The SalisAuto codebase is a TypeScript monorepo housing the SLIS-GMS web client, the mobile technician application's shared business logic, the customer-portal experience, the admin tooling, the shared component library, the shared TypeScript types and API client packages, and the supporting build infrastructure. The monorepo organisation lets the team share code aggressively across these applications without the dependency-management nightmare of separate repositories with published packages. But monorepos at scale create their own engineering problems — build times balloon, type-check operations become bottlenecks, dependency hygiene gets harder, and the change-impact analysis required for safe deployment gets non-trivial. This document specifies the SalisAuto monorepo architecture, the Turborepo task pipeline, the shared package discipline, the build-cache strategy, the type-check strategy, and the operational practices that keep the monorepo a productive tool rather than a productivity tax.

---

## Table of Contents

1. The SalisAuto Monorepo Layout
2. Turborepo as the Task Orchestrator
3. Shared Package Discipline
4. Build Caching Strategy
5. Type-Checking Strategy at Scale
6. Dependency Management
7. CI Pipeline Architecture
8. Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. The SalisAuto Monorepo Layout

The monorepo follows a conventional `apps/*` and `packages/*` layout. Apps are deployable units; packages are reusable libraries shared across apps. The split is enforced — apps cannot import from other apps; apps import from packages; packages can depend on other packages.

```
salisauto-monorepo/
+-- apps/
|   +-- web/                  SLIS-GMS main web client
|   +-- mobile/               React Native mobile technician app
|   +-- portal/               Customer portal
|   +-- admin/                Internal admin tooling
|   +-- workshop-display/     Workshop floor displays
+-- packages/
|   +-- ui/                   Shared component library
|   +-- design-tokens/        Design system tokens
|   +-- api-client/           Generated API client (OpenAPI)
|   +-- types/                Shared TypeScript types
|   +-- i18n/                 Translation bundles and helpers
|   +-- utils/                Shared utility functions
|   +-- analytics/            Telemetry and analytics SDK
|   +-- forms/                Form schema, validation, components
|   +-- auth-client/          Authentication SDK
|   +-- date/                 Date and time utilities (Hijri-aware)
+-- tooling/
|   +-- eslint-config/        Shared lint rules
|   +-- ts-config/            Shared tsconfig presets
|   +-- jest-config/          Shared test config
+-- turbo.json                Turborepo pipeline configuration
+-- package.json              Root package with workspaces
+-- pnpm-workspace.yaml       pnpm workspace configuration
```

The team uses `pnpm` for package management — its workspace support is more efficient than npm/Yarn for monorepos, and its strict node_modules structure catches phantom dependencies (a common monorepo hazard). Every `package.json` declares its dependencies explicitly; reliance on hoisted dependencies is forbidden.

## 2. Turborepo as the Task Orchestrator

Turborepo orchestrates the tasks (build, test, lint, type-check, dev) across the monorepo, with awareness of inter-package dependencies and aggressive caching. The team chose Turborepo over Nx after a comparative evaluation — Turborepo's smaller surface area and conceptual simplicity won, with the recognition that Nx offers more powerful project-graph features that the team didn't need.

The `turbo.json` configuration defines tasks and their inputs/outputs:

```json
{
  "pipeline": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**", ".next/**"]
    },
    "test": {
      "dependsOn": ["^build"],
      "outputs": ["coverage/**"]
    },
    "lint": {
      "outputs": []
    },
    "type-check": {
      "dependsOn": ["^build"],
      "outputs": []
    },
    "dev": {
      "cache": false,
      "persistent": true
    }
  }
}
```

The `dependsOn: ["^build"]` notation means "depends on the build task of all upstream dependencies." Running `turbo build` for `apps/web` triggers `build` for every package web depends on first, in topological order, in parallel where possible.

Pipeline benefits:

- Parallelism — independent packages build concurrently.
- Caching — task outputs cached and reused when inputs unchanged.
- Determinism — task dependencies make ordering explicit.
- Filtering — `turbo build --filter=web` builds only what web needs.

## 3. Shared Package Discipline

Shared packages succeed or fail on their stability and discoverability. Unstable shared packages create downstream chaos — every API churn forces consumers to update. Undiscoverable shared packages get re-implemented in each app, defeating the point of sharing.

The team's shared-package practice:

- Every shared package has a stated purpose and a documented public API.
- Internal vs public API distinction enforced via `index.ts` exports.
- Breaking changes require a documented migration path for consumers.
- Major API redesigns happen as new packages with the old preserved for a deprecation window.
- The `@salisauto/ui` package is owned by a design-engineering pairing with documented review gates for additions.

The "do not create another package" discipline is intentional. Each new package adds cognitive load on the team. New packages require: a clear purpose, ownership, documentation, and a credible answer to "why is this not a folder in an existing package." The team has rejected several proposals where a folder in `utils` would have served better than a new package.

The version discipline: shared packages are versioned as `0.x` internally because the breaking-change discipline is enforced through code review rather than semver. External-facing packages (rare in this monorepo) follow strict semver.

| Package | Purpose | Stability Level | Owner |
|---|---|---|---|
| `@salisauto/ui` | Component library | Stable | Design Engineering |
| `@salisauto/types` | Shared TypeScript types | Stable | Platform |
| `@salisauto/api-client` | Generated API client | Generated | API team |
| `@salisauto/utils` | Utility functions | Stable | Platform |
| `@salisauto/i18n` | Translation infrastructure | Stable | i18n team |
| `@salisauto/auth-client` | Authentication SDK | Stable | Auth team |
| `@salisauto/date` | Hijri-aware date utilities | Stable | Platform |
| `@salisauto/forms` | Forms infrastructure | Beta | Forms team |
| `@salisauto/analytics` | Telemetry SDK | Beta | Analytics team |

## 4. Build Caching Strategy

Build caching is the single biggest productivity lever in a monorepo. Without caching, every developer rebuilds every package every time; with caching, only what changed (and its dependents) rebuilds.

Turborepo's local cache stores task outputs keyed by an input hash. The hash inputs include: package source files, package.json dependencies, the turbo.json definition for the task, environment variables declared as task inputs. Any change to any input invalidates the cache for the task and its dependents.

The team uses Turborepo's remote cache (self-hosted, backed by S3) shared across the team and the CI runners. The shared cache means a developer's first build after pulling main branch is fast — the CI has already built and cached the artefacts. The cache hit rate on developer machines averages 78%; on CI it averages 64%.

Cache management:

- Hash inputs explicitly include the relevant config files (next.config.js, vite.config.ts, etc.).
- Hash inputs explicitly exclude unstable inputs that would always invalidate (build timestamps, source-control metadata).
- Cache invalidation on Node.js major version change is automatic via the dependencies' lockfile hash.
- Remote cache TTL is 30 days; older entries garbage-collected.

The cache is not a substitute for fast builds. Builds that are slow even with cache hits (slow type-checking, slow bundling) get attention regardless. The team's standard: any app's full build should complete in under 4 minutes warm-cache; any package's full build in under 90 seconds warm-cache.

## 5. Type-Checking Strategy at Scale

TypeScript type-checking is a global operation — changing a shared type can cascade-fail many consumers. At monorepo scale, this is the dominant CI-time consumer if not managed.

The team's strategy:

- **Project references.** TypeScript project references let each package have its own `tsconfig.json` with explicit declarations of upstream packages. Type-checking can run incrementally per-project rather than globally.
- **Build mode (`tsc --build`).** Project-references-aware compilation with dependency tracking. Incremental builds across the monorepo respect the dependency graph.
- **Type emit only for shared packages.** Apps don't emit `.d.ts` (they're not consumed by others); shared packages do.
- **Strict mode everywhere.** Every package has `strict: true` and the noUnusedLocals/noUnusedParameters flags. Type-checking catches more before runtime.
- **Per-package type-check task in Turborepo pipeline.** Cached when inputs unchanged.

The pipeline impact: a developer changing a single package's internal types runs type-check only on that package and its dependents. A developer changing a widely-depended-on shared type triggers a cascade — but the cascade is parallelised across the workers and benefits from cache for unaffected branches of the dependency graph.

```
+--------------------------------------------------------------+
|         Type-Check Cascade After Shared Type Change         |
+--------------------------------------------------------------+
|                                                              |
|  Change: @salisauto/types/customer.ts                        |
|                                                              |
|  Dependents (must re-check):                                 |
|    +-- @salisauto/api-client                                 |
|    +-- @salisauto/forms                                      |
|    +-- @salisauto/ui (customer card components)              |
|    +-- apps/web (consumes customer types)                    |
|    +-- apps/mobile (consumes customer types)                 |
|    +-- apps/admin (consumes customer types)                  |
|                                                              |
|  Not affected (cache hit):                                   |
|    +-- @salisauto/date                                       |
|    +-- @salisauto/i18n                                       |
|    +-- @salisauto/auth-client                                |
|    +-- apps/workshop-display                                 |
|                                                              |
|  Parallelism: 6 dependent type-checks run concurrently       |
|  Wall-clock impact: ~90 seconds vs serial ~5 minutes         |
|                                                              |
+--------------------------------------------------------------+
```

## 6. Dependency Management

Dependency management in monorepos has two failure modes — duplicate copies of the same package at different versions (bundle bloat, runtime conflicts) and the phantom-dependency anti-pattern (a package using something it didn't declare a dependency on).

The team's discipline:

- pnpm's strict resolution catches phantom dependencies at install time.
- `npm dedupe`-style cleanup runs as part of dependency-update workflow.
- Renovate Bot manages dependency updates with grouped PRs by ecosystem (React, Node.js, build tooling).
- Major version updates require an architectural review.
- Security updates are auto-merged when CI passes (within agreed risk tolerance).

The dependency-version strategy:

- React major version is pinned at the workspace root.
- TypeScript version is pinned at the workspace root.
- Build-tool versions (Vite, Webpack where used, Next.js) are pinned per-app but coordinated across the monorepo to share dependencies.
- Library versions are managed per-package with consolidation when version skew exceeds a small N.

## 7. CI Pipeline Architecture

The CI pipeline leverages the monorepo structure for efficient builds. The pipeline:

- Uses `turbo` with the remote cache to skip unchanged work.
- Uses `--filter` to identify affected packages based on git diff.
- Runs lint, type-check, test, and build in parallel where possible.
- Uses GitHub Actions runners with cache hydration from the remote Turborepo cache.

The pipeline's intelligence: a PR touching only `apps/web` triggers builds for `apps/web` and its dependents but not for unrelated apps. A PR touching `packages/types` triggers builds for everything that depends on types but not for unrelated packages.

Cache hit rates in CI averaged 64% in the last quarter, meaning roughly two-thirds of the pipeline's potential work is skipped. The remaining one-third is the actual work — what changed, what depends on what changed.

| CI Job | Avg Duration Warm Cache | Avg Duration Cold Cache | Cache Hit Rate |
|---|---|---|---|
| Lint | 45 sec | 4 min | 82% |
| Type-check | 90 sec | 6 min | 71% |
| Test | 3 min | 12 min | 58% |
| Build | 4 min | 18 min | 64% |
| **Full pipeline** | **6 min** | **22 min** | **65%** |

## 8. Use Cases

**Use Case 1 — Shared Component Adoption.** A team adds a new design-system component to `@salisauto/ui`. Other teams adopt the component as their UI work brings them in contact with the relevant patterns. Within a quarter, the component is used across all four web-facing apps and the mobile app. The discipline of single source-of-truth eliminated four parallel implementations that would have drifted in styling and behaviour.

**Use Case 2 — Shared Type Refactoring.** A platform engineer refactors the customer type to support a new business requirement. The change cascades to 6 packages and 3 apps. Turborepo orchestrates the cascading type-check and build in 90 seconds wall-clock; CI confirms green status; the PR merges in the same day. Without the monorepo, the change would have required coordinated PRs across 9 repositories with manual ordering and a multi-day rollout.

**Use Case 3 — Build-Time Performance Regression.** A new dependency added to `@salisauto/forms` accidentally pulled in a heavy transitive dependency that bloated the bundle size by 380KB. The CI's bundle-size check caught the regression on the PR; the team investigated, found the cause, replaced the dependency, and confirmed the bundle returned to baseline. Without the monorepo's CI integration with bundle-size tracking, the regression would have shipped silently.

## 9. Related Topics

- Frontend architecture and bundling strategy
- React performance optimisation (19_react_performance_optimization.md)
- Build caching with Turborepo remote cache
- CI/CD pipeline design
- Dependency management and Renovate
- TypeScript project references

## 10. Sources

- Turborepo official documentation
- pnpm workspace documentation
- TypeScript project-references documentation
- Nx vs Turborepo comparative analysis (multiple sources)
- "Monorepos in practice" engineering blog literature
- SalisAuto internal frontend engineering practice documents

## 11. Audiences

- Frontend engineers working in the monorepo
- Platform engineers maintaining the monorepo infrastructure
- Build engineers tuning the CI pipeline
- Tech leads making package-organisation decisions
- Engineering managers planning frontend capacity
- New engineers onboarding to the codebase
