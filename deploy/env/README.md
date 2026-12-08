# Environments

One codebase, one branch, three environments. They differ only in
configuration and data; the same commit moves from one to the next.

| | stage | delivery | production |
|---|---|---|---|
| Purpose | internal testing | client acceptance (sign-off) | real customers |
| Deployed by | `deploy-api-stage.yml` | `deploy-api-delivery.yml` | `deploy-api-production.yml` |
| Trigger | green CI on `main` (when `STAGING_AUTO_DEPLOY=true`) | tag `vX.Y.Z-rc.N` | tag `vX.Y.Z`, then a reviewer approves |
| Data | synthetic seed | UAT tenant | real |
| Host root | `/opt/salis/staging` | `/opt/salis/delivery` | `/opt/salis/production` |
| `.env` template | [`stage/.env.example`](stage/.env.example) | [`delivery/.env.example`](delivery/.env.example) | [`production/.env.example`](production/.env.example) |

All three run the same stack, [`deploy/stack/`](../stack/README.md): the API
container behind Caddy, the guarded migrator (backup, lock, RLS check) before
every start, and the verified/previous rollback images. `deploy/stack/env.sh`
turns the environment name into the paths and image names; nothing else in the
stack spells an environment.

Each environment has its own host, database, domain and secrets. Never point
two environments at one database, and never reuse a secret between them.

## Release flow

1. Merge to `main`. CI runs; when it is green, stage deploys.
2. When stage is good, tag a release candidate on `main` and push it:
   `git tag v1.4.0-rc.1 && git push origin v1.4.0-rc.1`. Delivery deploys it.
3. The client tests on delivery. Fix on `main`, tag `-rc.2`, repeat.
4. When the client signs off, tag the same commit as the release:
   `git tag v1.4.0 <rc commit> && git push origin v1.4.0`. The production run
   waits for a reviewer, then deploys.

Delivery and production only deploy a commit that is on `main` and has a
successful CI run, so a tag cannot ship untested code.

## GitHub setup (once, by a repository admin)

Settings > Environments: create `stage`, `delivery` and `production`. In each,
add these **environment** secrets and variables (not repository-level ones):

| Kind | Name | Value |
|---|---|---|
| Secret | `DEPLOY_SSH_HOST` | that environment's host |
| Secret | `DEPLOY_SSH_USER` | the deploy user on it |
| Secret | `DEPLOY_SSH_KEY` | that user's private key |
| Secret | `DEPLOY_SSH_PORT` | optional, default 22 |
| Secret | `DEPLOY_SSH_KNOWN_HOSTS` | recommended: `ssh-keyscan -p <port> <host>` |
| Variable | `DEPLOY_API_DOMAIN` | the API hostname, same as `API_DOMAIN` in that host's `.env` |

For `production` also:

- **Required reviewers**: at least one person other than the one who tags.
- **Deployment branches and tags**: tags matching `v*`.
- Variable `PRODUCTION_REVIEW_REQUIRED` = `true`, once the reviewer rule is in
  place. The production workflow refuses to run without it, so a production
  environment that GitHub created on the fly (with no reviewer) cannot deploy.

Stage keeps working with the existing repository-level `STAGING_SSH_*` secrets
and the `API_DOMAIN` variable until the `stage` environment has its own.
Delivery and production never fall back to them.
