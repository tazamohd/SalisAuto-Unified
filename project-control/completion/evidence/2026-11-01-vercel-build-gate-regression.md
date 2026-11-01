# Vercel builds fail on `main` — the new API-deployment build gate has no Vercel env

Found 2026-11-01 while verifying PR #227 and #230. Checked against `origin/main`
at `1acb67fae`.

## The symptom

Every Vercel deployment attached to this repository now fails, on every branch
and on `main` itself:

| ref | head | Vercel statuses |
| --- | --- | --- |
| `main` | `1acb67fae` | `salisauto-app` **failure**, `salisco-site` **failure**, `salisauto-unified` **failure** — "Deployment has failed" (2026-11-01T01:45Z) |
| #227 head | `d678461ac` | all three **success** |
| #229 head | `82cf244a2` | all three **success** |
| #230 head | `212832579` | all three **failure** — "Deployment was blocked" (2026-10-31T14:21Z) |

The branch pattern is the tell: **#227 and #229 were built before the gate
existed; `main` and #230 are built after it.** `main`'s newest commit is
`1acb67fae` — *"feat(app): the API-deployment build gate, and the workflows that
declare what a build is"* (2026-11-01 04:36 +0300). #230 was pushed 2026-10-31
14:21Z, after that commit's content was on the branch's base.

## The cause

`app/package.json`'s build script is now:

```
node scripts/check-api-config.mjs && tsc -b && vite build && node scripts/build-sw.mjs
```

`app/scripts/check-api-config.mjs` refuses a build whose kind is not declared:

```js
if (!config.buildKind) {
  fail(
    'SALIS_BUILD_KIND is not set. A build must declare what it is before it can be ' +
      'delivered: "production" (real API required), "demo" (fixtures, shown with the ' +
      'demo badge) or "test" (CI and E2E builds). Workflows set it in the build step\'s ' +
      '`env`; locally, `SALIS_BUILD_KIND=demo npm run build`.'
  )
}
```

**The three GitHub workflows declare it; Vercel does not.**

| build entry point | declares `SALIS_BUILD_KIND`? |
| --- | --- |
| `.github/workflows/ci.yml` | **yes** |
| `.github/workflows/deploy-pages.yml` | **yes** |
| `.github/workflows/mobile.yml` | **yes** |
| `vercel.json` (`buildCommand: cd app && npm install && npm run build`) | **no** |

`vercel.json` sets `buildCommand`, `outputDirectory`, `framework` and `rewrites`,
and declares no `env`. So every Vercel build — the three projects
(`salisauto-app`, `salisauto-unified`, `salisco-site`) and every branch preview —
runs the gate with `SALIS_BUILD_KIND` unset and exits 1 before `tsc` ever runs.

The commit's own message says the workflows were updated to declare what a build
is. The Vercel path was not: `vercel.json` is a build entry point too, and it was
missed.

## Why this is a real outage and not a red herring

- **It is not the CI Actions billing block.** That is separate and still open
  (OA-10): every `ci.yml` run is `startup_failure` in ~1s with zero jobs. This
  failure is in Vercel's build log, after checkout, in the build step.
- **It is not caused by any open PR.** It reproduces on `main`'s own head.
- **It is not the app's code.** `tsc -b` and `vite build` never run; the gate
  refuses before them.
- **It blocks production deploys, not just previews.** `salisauto-app` and
  `salisauto-unified` are the API-facing deployments.

## The fix

**Owner action (Vercel dashboard — a secret/env value per project, per
environment):**

| project | environment | value |
| --- | --- | --- |
| `salisauto-unified` | Production | `SALIS_BUILD_KIND=production` **and** `VITE_API_URL=/api/v1` (same-origin, so `API_CSP_ORIGINS` stays empty) |
| `salisauto-app` | Production | as above |
| `salisco-site` | Production | the site build is not the API app — confirm whether it runs `app`'s build script at all before setting it |

**The alternative, if the owner prefers the repository to carry it:** add the
variable to `vercel.json`'s `build.env`:

```json
"build": { "env": { "SALIS_BUILD_KIND": "production" } }
```

This is *not* recommended as the only fix, for the reason the gate itself gives:
`SALIS_BUILD_KIND=production` with no `VITE_API_URL` is refused too, because it
would deliver a fixture-rendered demo to production with nothing on screen saying
its data is not real. The two values have to be set together, and the API origin
differs per project and per environment — which is environment configuration, not
a constant that belongs in a committed file. `vercel.json` is the place for the
*shape*; the values are the owner's.

## What this means for the open PRs

| PR | effect |
| --- | --- |
| **#230** (`fix/server-tests-green`) | Its Vercel failures are **this**, not its diff. The branch adds one server test file and five JSON/Markdown evidence files — nothing the app build reads. It also carries the `zatca-chain-migration.test.ts` fix, which is server-side. Once the Vercel env is set, its deployments should go green. |
| **#227** | Its Vercel statuses are **success** — but they were recorded *before* the gate landed, so they are stale evidence, not proof the branch still deploys. After #227 is updated onto today's `main` (see `2026-11-01-pr-227-remaining-work.md`), its deployments will hit the same gate. |
| **#229** | Same: stale success, and the same gate applies once it is rebased. It deletes `audits/fixes/` and edits `DECISIONS.md` — no app build input — so the gate is its only build risk. |

## What was checked, and what was not

**Checked:** the build script chain in `app/package.json`; the exact refusal text
and its condition in `app/scripts/check-api-config.mjs`; the presence of
`SALIS_BUILD_KIND` in `ci.yml`, `deploy-pages.yml` and `mobile.yml` versus its
absence from `vercel.json`; the Vercel status states and timestamps for `main`,
#227, #229 and #230; that #227/#229's successes predate the gate commit.

**Reproduced locally.** The gate was run directly against `main`'s tree
(`app/scripts/check-api-config.mjs`, at `1acb67fae`):

```
check-api-config: this build cannot be delivered as configured:

  - SALIS_BUILD_KIND is not set. A build must declare what it is before it can be
    delivered: "production" (real API required), "demo" (fixtures, shown with the
    demo badge) or "test" (CI and E2E builds). Workflows set it in the build step's
    `env`; locally, `SALIS_BUILD_KIND=demo npm run build`.
```

This is the refusal a Vercel build hits with no env set — the same message the
gate prints, from the same script the build script runs first.

**Not checked, and named:**

- **The Vercel build log itself was not read.** The cause is established from the
  commit that added the gate, the gate's own refusal text (reproduced locally
  above), the absence of the variable in `vercel.json`, and the branch-vs-`main`
  split of the statuses. The owner should still confirm against the deployment
  log before acting — the log line will name `SALIS_BUILD_KIND`.
- **The Vercel project settings were not read** (they need dashboard access).
  Whether `SALIS_BUILD_KIND` is already set as a project-level env var and only
  the *value* is wrong — versus not set at all — is a fact only the dashboard
  holds. The failure is consistent with either.
- **Whether `salisco-site` builds `app/` at all** was not determined. Its
  `buildCommand` may be the site build, in which case the failure there has a
  different cause and needs its own log.
- **The app build was not reproduced locally** — the verify worktree has
  `server/node_modules` but not `app/node_modules`, so `npm run build` was not
  run. The gate's condition is read directly from its source instead.

## What this does NOT change

- It does not affect the server suite result: `server/` has no dependency on the
  app build, and the gate runs in `app/`'s build script only.
- It does not affect the green-suite claim for #230.
- It does not affect the G-16 decision pack or the feature-gate verification.
