**Status:** OPERATOR CHECKLIST — unexecuted · **Owner of the values:** tazamohd · **Written:** 2026-11-12

# Production setup — one page, commands filled in

The short version of [`GO_LIVE_RUNBOOK.md`](GO_LIVE_RUNBOOK.md) and
[`deploy/stack/README.md`](../../deploy/stack/README.md): what to rent, what to type, in order.

**Decided 2026-11-12 (OA-14).** The API and database go on **Google Cloud in the Dammam
region (`me-central2`)**, purchased through the reseller **CNTXT**, and SMS goes to
**Unifonic**.

**Two assumptions still used throughout.** Change them everywhere if you decide otherwise
(hostname is owner decision OA-26, still open):

- API hostname: **`api.salisauto.app`**
- Web app origin: **`https://salisauto.app`** (already on Vercel — which the in-Kingdom
  constraint does not cover; see SP-01 in the sub-processor register)

**This uses the `deploy/stack/` machinery with `SALIS_ENV=production`.** That stack is
the only deploy path the repository ships, for stage, delivery and production alike — one VPS, Caddy for TLS, an external
PostgreSQL 16, and a guarded migrator. There is no separate production stack to build.

> **Settle this before Step 1 (found 2026-12-14).** `api.salisauto.app` answers from the
> staging VPS today, and this page gives that name to production. Pointing it at the new VPS
> would take staging offline. Either move staging first (`deploy/env/stage/.env.example`
> suggests `api.stage.salisauto.app`) or give production another name.

---

## Step 0 — Rent these five things

**Owner constraint, recorded 2026-11-12 (OA-14): every sub-processor must be authorized in
the Kingdom.** For hosting that means a provider registered with the Communications, Space
and Technology Commission in Category C, running the workload in an in-Kingdom region. Check
the chosen provider against the
[CST register of cloud computing service providers](https://www.cst.gov.sa/en/knowledge-center/digital-knowledge/cloud-computing/registered-cloud-computing-services-providers)
before signing — the claims below are vendor-stated and were not confirmed against the
register when this was written.

Candidates that are Class C **and** give the plain Linux VM plus managed PostgreSQL 16 this
stack needs: **Google Cloud (Dammam)**, **Oracle OCI (Jeddah / Riyadh)**, **Huawei Cloud
(Riyadh)** and **stc Cloud (Riyadh / Jeddah)**. AWS and Microsoft Azure had no live Saudi
region when this was written. Hetzner, DigitalOcean, Linode, Vultr, Railway, Render and
Fly.io have no in-Kingdom presence and are excluded by the constraint.

**Checked 2026-11-12 — Google Cloud Dammam (`me-central2`).** Google's own documentation
states the CST licence covers the Qualifying and Class A, B and C tiers, granted on an
assessment by the National Cybersecurity Authority against its Essential Cybersecurity
Controls and Cloud Cybersecurity Controls. Compute Engine has zones `me-central2-a/-b/-c`
and Cloud SQL for PostgreSQL is available in the region, though the machine series on offer
there are narrower than in Google's larger regions. **Two things to plan around:** an account
with a KSA billing address must buy Dammam services through the reseller **CNTXT**, not
directly from Google, so budget lead time for that contract; and confirm PostgreSQL **16**
specifically at instance-creation time, since this stack's `pg_dump` and `pg_restore` must
match the server's major version.

| # | What | Spec that matters | Indicative monthly cost | Notes |
|---|---|---|---|---|
| 1 | Linux VM from a CST Category C provider | 2 vCPU / 4 GB, Ubuntu 22.04+, Docker Engine with **compose plugin ≥ 2.23** | **~$78** on-demand (`e2-standard-2`, 2 vCPU / 8 GB, Dammam). ~$49 on a 1-year commitment, ~$35 on 3 years. `n2-standard-2` is ~$91 | In-Kingdom region. The `deploy/stack/` machinery needs a plain VM with root — not a platform-as-a-service. There is no 2 vCPU / 4 GB shape in the Dammam catalogue, so the 8 GB tier is the realistic floor |
| 2 | Managed PostgreSQL **16** | Must be 16 — the client tools' major version has to match the server's | **Get a quote.** The only Dammam figure found was ~$411 compute-only for `db-standard-4` (4 vCPU). No 2 vCPU rate was found. Expect the database to cost **more than the VM** | Same in-Kingdom region as the VM |
| 3 | DNS A record | `api.salisauto.app` → VPS IP (AAAA too if IPv6) | Negligible — part of the domain registration | Caddy cannot issue a certificate until it resolves |
| 4 | Firewall open | **80/tcp, 443/tcp, 443/udp** inbound | None | Port 80 is needed for the certificate challenge even though traffic is HTTPS |
| 5 | SMS + email providers | Unifonic (SMS), an in-Kingdom SMTP relay | **SMS: get a quote.** Unifonic publishes no rates — priced per use case, volume and recipient prefix. A third-party comparison benchmarks it at ~SAR 0.056 per message, so 10,000 messages a month is roughly SAR 560 (~$150). **SMTP: get a quote** — not researched | Without these: no OTP login, no password reset, no staff invites. Unifonic states a CST licence, in-Kingdom hosting, ISO 27001/27017/27018/42001, CSA STAR Level 2 and SOC 2 Type I and II — all self-reported; ask for the residency documentation in writing |

### What the in-Kingdom constraint costs

**Dammam is the most expensive Google Cloud region there is** — ranked 42nd of 42 on an
instance-basket average, about 88% above the cheapest region. The same `e2-standard-2` that
costs ~$78 a month in Dammam is ~$49 at its global minimum.

Put beside the non-compliant option that was on the table before the constraint — a Hetzner
or DigitalOcean VPS at €6–12 plus managed PostgreSQL at $15–25, so roughly **$20–40 a month
all in** — an in-Kingdom deployment is likely to land somewhere around **$300–500 a month**
once the database and SMS are counted. That is close to an order of magnitude, and it is the
real price of the residency commitment in the DPA. It is a reasonable price to pay for a
claim you intend to keep; it is worth knowing before the first invoice rather than after.

Three caveats on every figure above:

- **None of these are quotes.** The compute numbers come from third-party price aggregators,
  not Google's own pricing page, and some of their pages are months old. The Cloud SQL and
  SMS figures are weaker still.
- **List price may not be your price.** A KSA billing address buys Dammam through the
  reseller **CNTXT**, so the rate on your order form is whatever CNTXT quotes.
- **Commitment discounts are the main lever.** A 1-year commitment takes the VM from ~$78 to
  ~$49, and 3 years to ~$35 — worth asking CNTXT about once the deployment is stable, and
  worth *not* committing to before it is.

Get the real numbers from the
[Google Cloud pricing calculator](https://cloud.google.com/products/calculator) with
`me-central2` selected, and from CNTXT and Unifonic directly. Record them here when you have
them, and replace this section.


### Which APIs you need at the start

**No external provider blocks the API from booting.** Every one of them defaults to
`unconfigured` and refuses with `503 external_dependency_unavailable`, naming the settings
that are missing. Nothing silently fakes a result. What blocks boot is a different list —
the secrets and URLs in Step 3.

**Staff sign-in needs no provider at all.** Email-and-password login works with every
integration switched off, so a single-workshop pilot can run on hosting alone and add
providers afterwards. What the providers buy you is everything that reaches a *customer*,
and everything that involves a *second* staff member.

| # | Service | Set | Needed | Without it |
|---|---|---|---|---|
| 1 | **SMS — Unifonic** | `MESSAGING_TRANSPORT=unifonic`, `OTP_TRANSPORT=live`, `MESSAGING_PROVIDER_URL`, `MESSAGING_PROVIDER_TOKEN`, `MESSAGING_SENDER_ID` | **Day one** | No estimate approval. `estimate-otp.ts` calls it "an e-signature over SMS" — the code typed from the customer's phone *is* the signature, so there is no fallback channel. No appointment reminders, no customer-app phone sign-in. Staff login is unaffected |
| 2 | **Transactional email — SMTP** | `EMAIL_TRANSPORT=smtp`, `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` | **Day one if more than one person uses it** | No staff invites and no password reset. The first owner account still works, so this is survivable for exactly one user. Set SPF and DKIM first — `deploy/email/SENDING_DOMAIN.md` |
| 3 | **Authenticator-app MFA (TOTP)** | `AUTH_ENCRYPTION_KEY` only | Day one, and free | No second factor for staff. There is **no vendor here** — `totpConfigured` is just that key being present and well-formed, and you are generating it in Step 2 anyway |
| 4 | **ZATCA e-invoicing** | `ZATCA_MODE`, `ZATCA_API_BASE`, `ZATCA_KEY_ENCRYPTION_KEY` | **Whenever your ZATCA wave says**, not when you feel ready | Defaults to `off`: invoices issue as before and nothing is cleared or reported. This is the one item on the page with a *regulatory* date rather than a product one — check the notice ZATCA sent you, not this table |
| 5 | **Object storage — S3-compatible** | `STORAGE_DRIVER=s3`, `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | When photos start mattering | Falls back to `local`: media sits on the VPS disk at `MEDIA_STORAGE_DIR`. `media.ts` puts it plainly — a single disk does not survive losing that disk — and the directory is not in the database backup, so a lost VPS loses every photo and document |
| 6 | **Payments — Moyasar** | `PAYMENT_GATEWAY=moyasar`, `PAYMENT_CALLBACK_URL`, `AUTH_ENCRYPTION_KEY`; each workshop's owner enters its own keys in the app | Only if you take card payment in-app | Invoices still issue and are still settled however you settle them today. Already named in the DPA |
| 7 | **Saved cards — payment tokeniser** | `PAYMENT_TOKENISER_TRANSPORT`, `PAYMENT_TOKENISER_URL`, `PAYMENT_TOKENISER_KEY` | With the customer app, if at all | Customers cannot store a card in the customer app |
| 8 | **AI assistant** | `ANTHROPIC_API_KEY` | Optional, and **in tension with the in-Kingdom rule** | The deterministic recommenders, predictions, damage drafts and automation all still work — they need no key. Only the assistant and explanations refuse. The shipped sub-processor is `Anthropic, PBC` / `United States`, and each organization must separately consent in Model Settings before any call is made (SP-14) |
| 9 | **Official document verification** | Government access, per `docs/gov-access/vehicle-driver-documents.md` | When you need the official check | The screen shows the check as unavailable and the route refuses. Documents are still recorded and verified by hand |
| 10 | **OBD bridge, vision QC** | — | Not available | No provider exists for either in any environment this code has run in. Both refuse by design rather than return a plausible number. The QC decision of record is the human `qc → delivery` transition |

**The honest minimum to open the doors:** hosting, database, Unifonic and an SMTP relay.
Items 3 and 4 cost you nothing extra — one is a key you already hold, the other is a
switch. Everything from 5 down can wait, with the single caveat that item 5's `local`
fallback puts your photos outside the backup.

Pre-flight whatever you set before the first deploy. The checker prints names and
pass/fail only, never any part of a value:

```bash
node tools/staging/staging-config-check.mjs
```

---

## Step 1 — Prepare the VPS (once)

```bash
sudo adduser --disabled-password --gecos "" deploy && sudo usermod -aG docker deploy && sudo install -d -o deploy -g deploy -m 750 /opt/salis/production
```

```bash
sudo apt-get update && sudo apt-get install -y postgresql-client-16
```

```bash
node --version
```

Node must be **≥ 22** for the deploy user. The guarded migrator runs **on the host**, not in
the container, so `node`, `npm`, `pg_dump` and `pg_restore` all have to be there.

Then, on your laptop, make the deploy key and install the public half:

```bash
ssh-keygen -t ed25519 -N "" -f salis-prod-deploy
```

```bash
ssh-copy-id -i salis-prod-deploy.pub deploy@api.salisauto.app
```

---

## Step 2 — Generate the four secrets

Run each on your laptop and keep the output in a password manager. **None of these can be
recovered if lost**, and each loss has a different cost.

```bash
openssl rand -base64 48
```
`JWT_SECRET` — lose it and everyone is signed out.

```bash
openssl rand -base64 32
```
`FIELD_ENCRYPTION_KEYS` value — lose it and the sealed iqama/licence numbers are unreadable forever.

```bash
openssl rand -hex 32
```
`AUTH_ENCRYPTION_KEY` — lose it and every enrolled authenticator app breaks.

```bash
openssl rand -base64 32
```
`ZATCA_KEY_ENCRYPTION_KEY` — only if `ZATCA_MODE` is not `off`; lose it and every org re-onboards.

Also create **two separate database roles**. The app role must **not** be a superuser —
row-level security is bypassed by superusers, which silently turns off tenant isolation.
`deploy.sh` refuses to run if the admin and app URLs name the same role.

---

## Step 3 — Write `/opt/salis/production/.env` on the VPS

Copy the connection strings **whole, from the provider dashboard** — do not assemble them by
hand. A lost `postgresql://user:pass@` head is defect DEF-092 and cost this project every
staging deploy from 2026-10-14 onward. Percent-encode `@ : / ? # [ ] %` and spaces in passwords.

```
API_DOMAIN=api.salisauto.app
NODE_ENV=production
APP_ENV=production
LOG_LEVEL=info

DATABASE_URL=postgresql://salis_app:<app-pw>@<db-host>:5432/salis_auto?sslmode=require
DATABASE_ADMIN_URL=postgresql://<owner>:<owner-pw>@<db-host>:5432/salis_auto?sslmode=require

JWT_SECRET=<openssl rand -base64 48>
FIELD_ENCRYPTION_KEYS=1:<openssl rand -base64 32>
FIELD_ENCRYPTION_KEY_VERSION=1
AUTH_ENCRYPTION_KEY=<openssl rand -hex 32>

PUBLIC_LEAD_ORG_ID=00000000000000000000000000
PUBLIC_LEAD_BOOTSTRAP=true
APPROVAL_LINK_URL_BASE=https://salisauto.app/estimate-approval
APP_PUBLIC_URL=https://salisauto.app
CORS_ORIGINS=

DATABASE_POOL_MAX=25
RATE_LIMIT_MAX=1200
```

**Sizing those last two.** The shipped defaults were raised to these values on 2026-11-14,
so you only need the lines above if you want to go further.

- `DATABASE_POOL_MAX` is connections held by **each** API process. Check it against the
  managed instance's own `max_connections` before raising it again — alert **A-16** watches
  `instances x DATABASE_POOL_MAX` against that limit, and overshooting swaps a short queue
  inside the pool for outright refusals at the database. On a small Cloud SQL tier the
  server's ceiling is lower than you would expect, so check, do not assume.
- `RATE_LIMIT_MAX` is per minute per `orgId:ip`. Because the key pairs one organization with
  one address, **a whole workshop behind one office connection shares a single bucket**.
  Size it as staff count x ~20 requests a minute. It is not the credential defence —
  `AUTH_RATE_LIMIT_PER_MINUTE` (20) and `LOGIN_RATE_LIMIT_PER_MINUTE` (10) are separate,
  per-IP and should be left alone.

Neither value has been load-tested. `docs/testing/load-testing-plan.md` (SA-TST-002) is
approved and specifies k6, but **no k6 script exists in the repository and no run is
recorded**, so the 25 / 100 / 500 concurrent-user tiers in
`docs/requirements/non-functional/performance.md` §3.1 are design targets, not measurements.
Write that script before onboarding past roughly 100 concurrent users.

```bash
sudo -u deploy chmod 600 /opt/salis/production/.env
```

Five of those **block boot** in production (`server/src/env.ts`): `JWT_SECRET` (≥ 32 bytes),
`PUBLIC_LEAD_ORG_ID` (must not be a placeholder: not the demo org, and not an id of one
repeated character), `FIELD_ENCRYPTION_KEYS`, `APPROVAL_LINK_URL_BASE` (must not be
localhost), and both database URLs. The placeholder `PUBLIC_LEAD_ORG_ID` above is for the
first deploy only, and only boots because `PUBLIC_LEAD_BOOTSTRAP=true` sits next to it —
Step 6 replaces the id and deletes that line.

`PORT`, `TRUST_PROXY`, the storage paths and `SALIS_SEED_DEMO` are pinned in
`deploy/stack/docker-compose.yml` and cannot be set here. Single-quote any value
containing `$` — compose treats it as substitution.

---

## Step 4 — GitHub secrets and variables

Settings → Environments → **New environment** → `production`
([`deploy/env/README.md`](../../deploy/env/README.md) has the same list for every environment).

| Kind | Name | Value |
|---|---|---|
| Secret | `DEPLOY_SSH_HOST` | VPS IP or hostname |
| Secret | `DEPLOY_SSH_USER` | `deploy` |
| Secret | `DEPLOY_SSH_KEY` | the **private** key file, whole, including BEGIN/END lines |
| Secret | `DEPLOY_SSH_KNOWN_HOSTS` | output of `ssh-keyscan api.salisauto.app` — **required** for production |
| Variable | `DEPLOY_API_DOMAIN` | `api.salisauto.app` — must match the `.env` |
| Variable | `PRODUCTION_REVIEW_REQUIRED` | `true`, after you add the reviewer below |

In the same environment: **Required reviewers** (at least one person other than whoever
tags releases) and **Deployment branches and tags** limited to tags matching `v*`. These are
environment secrets, not repository-level ones: the production deploy never reads the
`STAGING_*` secrets.

Never set `STAGING_DEMO_PASSWORD` for production: the seeded demo accounts must have no
usable password on an internet-facing database.

Pre-flight the values before pasting them in. The checker prints names and pass/fail only,
never any part of a value, so its output is safe to keep as evidence:

```bash
node tools/staging/staging-config-check.mjs
```

---

## Step 5 — First deploy

Tag the commit the client signed off on delivery and push the tag; the run waits for the
reviewer, then deploys:

```bash
git tag v1.0.0 <commit> && git push origin v1.0.0
```

Or, on the VPS:

```bash
SALIS_ENV=production bash /opt/salis/production/src/deploy/stack/deploy.sh
```

It takes a `pg_dump` backup, migrates under an advisory lock, verifies RLS afterwards,
builds the image, starts the stack, and waits for `/ready`. If the migration fails the API is
never touched. The first run is a minute or two slower while Caddy gets the certificate.

```bash
curl -sS https://api.salisauto.app/ready
```

---

## Step 6 — Create the first organization, then redeploy

No demo data is ever seeded here. Make the real first owner through public sign-up:

```bash
curl -sS -X POST https://api.salisauto.app/api/v1/auth/register -H 'content-type: application/json' -d '{"name":"Motaz","email":"you@salisauto.app","password":"<strong password>","organizationName":"SALIS AUTO"}'
```

Take `user.orgId` (26 characters) from the response, put it in `PUBLIC_LEAD_ORG_ID` in the
VPS `.env`, **delete the `PUBLIC_LEAD_BOOTSTRAP=true` line**, and deploy again so the API
restarts with it. If the bootstrap line stays, boot stops refusing the placeholder and the
marketing form goes on accepting leads that fail their foreign key. Then confirm login:

```bash
curl -sS -X POST https://api.salisauto.app/api/v1/auth/login -H 'content-type: application/json' -d '{"email":"you@salisauto.app","password":"<strong password>"}'
```

Sign-in locks an address after 8 failures for 300 seconds. If you lock yourself out, wait it out.

---

## Step 7 — Connect the web app (the step that is easy to get wrong)

The app currently reads **design fixtures** — the deployed bundle has no API origin. Setting
`VITE_API_URL` alone is **not enough**: the shipped Content-Security-Policy is
`connect-src 'self'`, so a browser refuses every cross-origin API call regardless of CORS.

**Recommended — proxy through Vercel, same origin, no CSP change. The rewrite is already in
the repository** (2026-11-12), as `rewrites[0]` of both `vercel.json` and `app/vercel.json`,
above the catch-all `/(.*)` entry because Vercel evaluates rewrites top-down:

```json
{ "source": "/api/(.*)", "destination": "https://api.salisauto.app/api/$1" }
```

It is in both files because which config the Vercel project uses is a project setting, still
unconfirmed in the dashboard (OA-26). A `npm run gen:headers` write pass was run afterwards
and preserved it — that script rewrites only the `headers` key — and `npm run check-headers`
reports all four deploy configs in sync.

**What is left for you, in the Vercel dashboard:** set the build environment variable
`VITE_API_URL=/api/v1` and redeploy. That is the switch that moves the app off design
fixtures. Leave `CORS_ORIGINS` empty and keep `AUTH_REFRESH_TRANSPORT=body` — same-origin
means no CORS is involved, and the native Capacitor shell is not same-site with the API.

The rewrite points at `api.salisauto.app`. If the API lands on another hostname, change the
`destination` in both files — nothing else in the app has to move.

**Alternative — cross-origin.** Add `https://api.salisauto.app` to `connect-src` in
`app/security-headers.mjs`, run `npm run gen:headers` in `app/`, build with
`VITE_API_URL=https://api.salisauto.app/api/v1`, and set `CORS_ORIGINS=https://salisauto.app`.
This path is tracked and **not implemented yet**.

Either way: `main` deploys to Vercel on every push, so apply the branch-protection ruleset
(OA-11) first, or any push is an unreviewed production deploy.

---

## Step 8 — Turn on the providers you actually need

Everything external is `unconfigured` and returns a clean `503` rather than faking a result.
Minimum for a usable product:

```
OTP_TRANSPORT=live
MESSAGING_TRANSPORT=unifonic
MESSAGING_PROVIDER_URL=
MESSAGING_PROVIDER_TOKEN=
MESSAGING_SENDER_ID=
EMAIL_TRANSPORT=smtp
SMTP_HOST=
SMTP_USER=
SMTP_PASSWORD=
EMAIL_FROM="SALIS AUTO" <no-reply@mail.salisauto.app>
```

Set up SPF and DKIM for the sending domain first — see
[`deploy/email/SENDING_DOMAIN.md`](../../deploy/email/SENDING_DOMAIN.md). Selecting `live`
with a credential missing stays `unconfigured` and names what is missing; it never falls back
to a fake. Payments (Moyasar), S3 storage, ZATCA and AI are later, independent switches.

---

## Step 9 — Before a real customer's data lands

| # | Item | Why it is not optional |
|---|---|---|
| 1 | **Backup/restore drill against this database**, then commit the record | The only drill on file ran against `localhost`. That proves the tooling, not that your backups restore. Release gate RB-12 fails on a record older than 30 days |
| 2 | **Restore GitHub Actions runners** (OA-10) | Dispatches have failed with `startup_failure` since 2026-10-20. Without CI there is no gate run at the commit you deploy |
| 3 | **Branch protection on `main`** (OA-11) | Vercel deploys every push |
| 4 | **Copy the VPS backups off-host** | `/opt/salis/production/backups` stays on the VPS and is never pruned for you |
| 5 | **Legal: counsel sign-off, DPA correction, real CR number** | The DPA names Stripe while the product uses Moyasar, and claims KSA hosting with no host chosen |

```bash
cd server && npm run ops:restore-drill
```

Items 1–4 are yours to run. Item 5 is the 17-row prerequisite list in
[`GO_LIVE_RUNBOOK.md`](GO_LIVE_RUNBOOK.md) §3, and it matters the moment a workshop that is
not yours transacts on this.

---

## Rollback card — keep this to hand

```bash
SALIS_ENV=production bash /opt/salis/production/src/deploy/stack/rollback.sh --reason "what failed and the check that showed it" --dry-run
```

Only an image that passed the workflow's external HTTPS check is a rollback target, so a
broken deploy can never overwrite the last known-good one. Migrations move **forward only** —
confirm the older code runs on the newer schema before rolling back. Logs and state:

```bash
cd /opt/salis/production/src/deploy/stack && SALIS_COMPOSE_PROJECT=salis-production docker compose --env-file /opt/salis/production/.env logs -f api
```

Full procedures: [`DEPLOY_ROLLBACK_REHEARSAL.md`](DEPLOY_ROLLBACK_REHEARSAL.md) and
[`BACKUP_RESTORE_DRILL.md`](BACKUP_RESTORE_DRILL.md) §8.
