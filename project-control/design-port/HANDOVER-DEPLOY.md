# HANDOVER — deploy the API and switch the app to RBAC (production build)

Written 2026-11-04 ~18:35 UTC by the T10 session, stopped by the orchestrator at its context limit.
No secret values appear here, and none were ever seen by this session.

## What the owner asked
1. "I don't want to run demo, I want to activate RBAC": the Vercel app builds must stop being
   fixture/demo builds and talk to a real API, where `requirePermission(...)` and Postgres RLS apply.
2. "Deploy the server on Railway."

## Why the Vercel builds fail today
Both Vercel projects with root `app/`, `salisauto-unified` (prj_pxnULTsA5IrDI5DyzJG6PYksgLuK) and
`salisauto-app` (prj_VpaC7Ks0Bppp25Cfka7yaOlBpLti), team `team_dmW12iIEqYQ5bUuqXqivYt8l`, have
**no environment variables at all**. `npm run build` starts with `app/scripts/check-api-config.mjs`,
which refuses when `SALIS_BUILD_KIND` is unset. This failure predates the T10 commits; the same
two projects were already red on c3e2439, 32ef50d and 16b2262. `salisco-site` is unaffected.

## Done
- Read what a production build needs (`app/scripts/check-api-config.mjs`, `app/api-config.mjs`,
  `server/src/env.ts`, `server/Dockerfile`, `server/docker-entrypoint.sh`, `server/scripts/migrate.ts`,
  `deploy/staging/README.md`) and gave the owner Railway steps:
  - Build from the repo root with `RAILWAY_DOCKERFILE_PATH=server/Dockerfile`, because the image
    needs `packages/contract` and `app/src/data/generated`. Healthcheck path `/ready`.
  - Mount a volume at `/repo/server/var` (media and documents).
  - Variables: `NODE_ENV=production`, `DATABASE_ADMIN_URL=${{Postgres.DATABASE_URL}}`,
    `DATABASE_URL=postgresql://salis_app:<pw>@${{Postgres.PGHOST}}:${{Postgres.PGPORT}}/${{Postgres.PGDATABASE}}`
    (the migrator creates `salis_app` from this URL on first boot), `JWT_SECRET` (>= 32 bytes),
    `FIELD_ENCRYPTION_KEYS=1:<key>`, `PUBLIC_LEAD_ORG_ID` (placeholder `00000000000000000000000000`
    on the first deploy, per the staging README), `CORS_ORIGINS=https://<vercel app domain>`,
    `APPROVAL_LINK_URL_BASE=https://<vercel app domain>/estimate-approval`.
- This session has no Railway CLI, token or connector, so the owner deployed it themselves.
- **No file was changed for the deploy work.** The only commit is this handover file.

## Blocker (as of 18:30 UTC)
The owner reports the API is live, but from this container both domains answer with Railway's
own edge error, not with the SALIS server:
- `https://salis-api.up.railway.app/ready` → `404 {"message":"Application not found"}`
- `https://salis-api-production.up.railway.app/ready` → same 404 (request ids mdikwsbzSMScgtXgBhdwDg,
  nbYcA0YuRzGV45RGGbGh5g); `POST /api/v1/auth/login` → same 404.
Likely causes: the domain is not attached to the API service, there is no Active deployment
(crashed or still building), or the target port is wrong. The owner was asked to check
Networking, Deployments and the port, and to paste the last log lines, secrets redacted.

## Next steps (fresh session)
1. When the owner says it is fixed: `curl https://<domain>/ready` must return 200 from the SALIS
   server. Also check that an invalid login gets the server's 401/400, and that a preflight with the
   Vercel origin returns `access-control-allow-origin`.
2. In `app/api-config.mjs` set `API_CSP_ORIGINS = ["https://<api-domain>"]`, then from `app/` run
   `npm run gen:headers`, `npm run gates`, `npm run typecheck` and `npm test`; commit.
3. With the owner's explicit OK (these are their Vercel settings), set on both Vercel projects:
   `SALIS_BUILD_KIND=production` and `VITE_API_URL=https://<api-domain>/api/v1`; redeploy.
4. First admin: `POST https://<api-domain>/api/v1/auth/register` (body in `deploy/staging/README.md` §4);
   replace `PUBLIC_LEAD_ORG_ID` with the real organization id on Railway.

## Other open state on PR #232 (not deploy work)
- GitHub returns 503 to this container (API and git) since ~17:05 UTC; the 18:08 check-in could
  not run, and no further check-in is scheduled.
- Last seen head b0204b0. The PR conflicts with `main` (482e641, #227) in 8 files: 6 generated ones,
  `docs/gov-access/REGISTER.md` and `app/src/screens/workshop/JobCardDetail.tsx` (the last needs an
  owner decision). None of these is a T10 file.
- 12 open bot review threads, all on the Nov-1 design-system foundation, none on T10 files.
- T10 itself is complete and pushed: 9375b75, 4d36232, 349afd1, 86b6efc (see HANDOVER-T10.md).
