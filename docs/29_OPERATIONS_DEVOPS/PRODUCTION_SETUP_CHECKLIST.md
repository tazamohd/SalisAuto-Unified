**Status:** OPERATOR CHECKLIST — unexecuted · **Owner of the values:** tazamohd · **Written:** 2026-11-12

# Production setup — one page, commands filled in

The short version of [`GO_LIVE_RUNBOOK.md`](GO_LIVE_RUNBOOK.md) and
[`deploy/staging/README.md`](../../deploy/staging/README.md): what to rent, what to type, in order.

**Decided 2026-11-12 (OA-14).** The API and database go on **Google Cloud in the Dammam
region (`me-central2`)**, purchased through the reseller **CNTXT**, and SMS goes to
**Unifonic**.

**Two assumptions still used throughout.** Change them everywhere if you decide otherwise
(hostname is owner decision OA-26, still open):

- API hostname: **`api.salisauto.app`**
- Web app origin: **`https://salisauto.app`** (already on Vercel — which the in-Kingdom
  constraint does not cover; see SP-01 in the sub-processor register)

**This reuses the `deploy/staging/` machinery, pointed at production values.** That stack is
the only deploy path the repository actually ships — one VPS, Caddy for TLS, an external
PostgreSQL 16, and a guarded migrator. There is no separate production stack to build.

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

| # | What | Spec that matters | Notes |
|---|---|---|---|
| 1 | Linux VM from a CST Category C provider | 2 vCPU / 4 GB, Ubuntu 22.04+, Docker Engine with **compose plugin ≥ 2.23** | In-Kingdom region. The `deploy/staging/` machinery needs a plain VM with root — not a platform-as-a-service |
| 2 | Managed PostgreSQL **16** | Must be 16 — the client tools' major version has to match the server's | Same in-Kingdom region as the VM |
| 3 | DNS A record | `api.salisauto.app` → VPS IP (AAAA too if IPv6) | Caddy cannot issue a certificate until it resolves |
| 4 | Firewall open | **80/tcp, 443/tcp, 443/udp** inbound | Port 80 is needed for the certificate challenge even though traffic is HTTPS |
| 5 | SMS + email providers | Unifonic (SMS), an in-Kingdom SMTP relay | Without these: no OTP login, no password reset, no staff invites. Unifonic states a CST licence, in-Kingdom hosting, ISO 27001/27017/27018/42001, CSA STAR Level 2 and SOC 2 Type I and II — all self-reported; ask for the residency documentation in writing |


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
| 6 | **Payments — Moyasar** | `PAYMENT_GATEWAY=moyasar`, `MOYASAR_SECRET_KEY`, `MOYASAR_PUBLISHABLE_KEY`, `MOYASAR_WEBHOOK_SECRET` | Only if you take card payment in-app | Invoices still issue and are still settled however you settle them today. Already named in the DPA |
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
sudo adduser --disabled-password --gecos "" deploy && sudo usermod -aG docker deploy && sudo install -d -o deploy -g deploy -m 750 /opt/salis/staging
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

## Step 3 — Write `/opt/salis/staging/.env` on the VPS

Copy the connection strings **whole, from the provider dashboard** — do not assemble them by
hand. A lost `postgresql://user:pass@` head is defect DEF-092 and cost this project every
staging deploy from 2026-10-14 onward. Percent-encode `@ : / ? # [ ] %` and spaces in passwords.

```
API_DOMAIN=api.salisauto.app
NODE_ENV=production
LOG_LEVEL=info

DATABASE_URL=postgresql://salis_app:<app-pw>@<db-host>:5432/salis_auto?sslmode=require
DATABASE_ADMIN_URL=postgresql://<owner>:<owner-pw>@<db-host>:5432/salis_auto?sslmode=require

JWT_SECRET=<openssl rand -base64 48>
FIELD_ENCRYPTION_KEYS=1:<openssl rand -base64 32>
FIELD_ENCRYPTION_KEY_VERSION=1
AUTH_ENCRYPTION_KEY=<openssl rand -hex 32>

PUBLIC_LEAD_ORG_ID=00000000000000000000000000
APPROVAL_LINK_URL_BASE=https://salisauto.app/estimate-approval
APP_PUBLIC_URL=https://salisauto.app
CORS_ORIGINS=
```

```bash
sudo -u deploy chmod 600 /opt/salis/staging/.env
```

Five of those **block boot** in production (`server/src/env.ts`): `JWT_SECRET` (≥ 32 bytes),
`PUBLIC_LEAD_ORG_ID` (must not be the demo org), `FIELD_ENCRYPTION_KEYS`,
`APPROVAL_LINK_URL_BASE` (must not be localhost), and both database URLs. The placeholder
`PUBLIC_LEAD_ORG_ID` above is for the first deploy only — Step 6 replaces it.

`PORT`, `TRUST_PROXY`, the storage paths and `SALIS_SEED_DEMO` are pinned in
`deploy/staging/docker-compose.yml` and cannot be set here. Single-quote any value
containing `$` — compose treats it as substitution.

---

## Step 4 — GitHub secrets and variables

Settings → Secrets and variables → Actions.

| Kind | Name | Value |
|---|---|---|
| Secret | `STAGING_SSH_HOST` | VPS IP or hostname |
| Secret | `STAGING_SSH_USER` | `deploy` |
| Secret | `STAGING_SSH_KEY` | the **private** key file, whole, including BEGIN/END lines |
| Secret | `STAGING_SSH_KNOWN_HOSTS` | output of `ssh-keyscan api.salisauto.app` — recommended |
| Secret | `STAGING_DATABASE_ADMIN_URL` | same value as the `.env` admin URL |
| Secret | `STAGING_DATABASE_URL` | same value as the `.env` app URL |
| Variable | `API_DOMAIN` | `api.salisauto.app` — must match the `.env` |
| Variable | `STAGING_AUTO_DEPLOY` | leave unset until you trust the pipeline |

Do **not** set `STAGING_DEMO_PASSWORD`. Unset is the safe default: the seeded demo accounts
then have no usable password on an internet-facing database.

Pre-flight the values before pasting them in. The checker prints names and pass/fail only,
never any part of a value, so its output is safe to keep as evidence:

```bash
node tools/staging/staging-config-check.mjs
```

---

## Step 5 — First deploy

Actions → **Deploy API to staging VPS** → Run workflow, ref `main`. Or, on the VPS:

```bash
bash /opt/salis/staging/src/deploy/staging/deploy.sh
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
VPS `.env`, and deploy again so the API restarts with it. Then confirm login:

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
| 4 | **Copy the VPS backups off-host** | `/opt/salis/staging/backups` stays on the VPS and is never pruned for you |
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
bash /opt/salis/staging/src/deploy/staging/rollback.sh --reason "what failed and the check that showed it" --dry-run
```

Only an image that passed the workflow's external HTTPS check is a rollback target, so a
broken deploy can never overwrite the last known-good one. Migrations move **forward only** —
confirm the older code runs on the newer schema before rolling back. Logs and state:

```bash
cd /opt/salis/staging/src/deploy/staging && docker compose --env-file /opt/salis/staging/.env logs -f api
```

Full procedures: [`DEPLOY_ROLLBACK_REHEARSAL.md`](DEPLOY_ROLLBACK_REHEARSAL.md) and
[`BACKUP_RESTORE_DRILL.md`](BACKUP_RESTORE_DRILL.md) §8.
