# Operations Runbooks

_Wave-1 expansion drafted on 2026-06-15 for theme `theme_12_dr_bcp_tabletop`. Source: `_ORGANIZED/overview/operations_runbooks_v3.md`. Target ~4000 words. This expansion takes the source content and develops the Theme 12 Dr Bcp Tabletop angle in depth._

## Executive summary

The SalisAuto operations runbooks codify the platform's production contract — how it gets deployed, how it gets monitored, how it gets backed up, and how it gets released. Four master documents anchor the runbook set: a deployment guide spanning Replit (primary), Docker, Render, Railway, and Neon serverless Postgres, with custom domain setup wired through a single DNS CNAME plus an automatically-issued SSL certificate; a monitoring and logging guide that combines Replit's built-in CPU/memory/network metrics with a planned three-phase upgrade through Winston structured logging, Sentry error tracking, and centralized log aggregation; a backup and recovery procedure built on Neon continuous point-in-time recovery plus daily manual exports, with documented RTO (1–2 hours for full failure, 15–30 minutes for recent data loss) and RPO (under 1 minute on PITR); and a chronological release notes document tracking 30+ versions between v0.1.0 (October 2024) and v14.0.0 (March 2026), with the v10.0.0 / v1.0.0 production milestone in November 2025 delivering 151+ modules, 290+ tables, 24 roles, and 174 UI pages. The 99.5% uptime target, the 10-year ZATCA financial-record retention rule, and the

## 1. Theme 12 Dr Bcp Tabletop - regulatory and policy context

KPI Framework (5 Categories) 8. Backup and Disaster Recovery 9. Release Notes Chronology 10. Performance Optimization 11.

## 2. Source-document key facts

Incident Response 12. Cross-References and Sources SalisAuto is a Node.js + React full-stack application. The Express API and Vite-built React frontend run as a single Node process on port 5000 by default. The deployment surface spans five supported targets, with Replit as the primary production target.

## 3. Technical surface area

The canonical local-development sequence: ```bash git clone <repo-url> && cd SLIS-GMS npm install cp .env.example .env npm run db:push npm run db:seed npm run dev ``` The repository ships `embedded-postgres` as a dev dependency, so a developer can boot a fully working local instance without installing PostgreSQL separately. Data persists in `./pg-data/` across restarts. The Replit deployment is the path of least resistance for production. The five-step deployment: 1.

## 4. Operational workflows

Open Replit Secrets, add all required environment variables. Push schema: `npm run db:push`. Verify build: `npm run build`. Click Publish / Deploy.

## 5. Compliance and audit posture

Choose Reserved VM or Autoscale. Configure custom domain (optional). Enable always-on for 24/7 production. Verify the app is available at `https://[repl-name].replit.app` and that `curl https://your-domain.replit.app/api/health` returns `{"status":"ok"}`.

## 6. Risk and exposure analysis

Docker is the path for self-hosted production. A single-container deploy against an external Postgres: ```bash docker build -t slis-gms . docker run -p 5000:5000 \ -e DATABASE_URL="postgresql://user:pass@host:5432/slis_gms" \ -e SESSION_SECRET="your-random-64-char-string" \ -e NODE_ENV=production \ slis-gms ``` Docker Compose ships with Postgres 16 plus a healthcheck. The app waits for DB readiness before starting.

## 7. Stakeholder map

After first start, `docker-compose exec app sh` followed by `npm run db:push && npm run db:seed`. The repository includes `render.yaml` for Blueprint deploys. Render auto-provisions the web service (`slis-gms`) plus a PostgreSQL DB (`slis-gms-db`). After deploy, use Render Shell to run `npm run db:push && npm run db:seed`.

## 8. Implementation checklist

The repository includes `railway.json` with the Nixpacks builder and a `/api/health` healthcheck. Bootstrap: ```bash npm install -g @railway/cli railway login railway init railway add --plugin postgresql railway variables set SESSION_SECRET="your-random-64-char-string" railway up railway run npm run db:push railway run npm run db:seed ``` Neon serverless Postgres is the recommended DB layer because `server/db.ts` auto-detects Neon URLs and uses the serverless WebSocket driver, which scales transparently. Branching in Neon lets a team clone the production schema and data instantly for a staging branch — a workflow that's prohibitively expensive on traditional Postgres providers. Vercel is optimized for serverless and edge functions and does not natively support a long-running Express server.

## 9. KPIs and observability

The runbook explicitly recommends against it; if Vercel is required, the path is to deploy the Vite frontend on Vercel and host the Express API separately. ``` +-------------+----------------+-------------+------------------+ | Target | Primary use | DB option | Always-on? | +-------------+----------------+-------------+------------------+ | Replit | Production | Neon (auto) | Yes (Reserved VM)| | Docker | Self-hosted | External PG | Yes | | Render | Production | Render PG | Yes (Blueprint) | | Railway | Production | Railway PG | Yes | | Neon | DB only | - | - | | Vercel | Not supported | - | - | +-------------+----------------+-------------+------------------+ ``` The platform's environment variable contract is intentionally minimal. Only two variables are required; every other integration is optional and degrades gracefully when unset.

## 10. Roadmap and open questions

| Variable | Description | |---|---| | `DATABASE_URL` | PostgreSQL connection string | | `SESSION_SECRET` | Random 32+ char string (64+ preferred) for signing session cookies | The full integration surface: | Variable | Integration | |---|---| | `NODE_ENV` | `development` / `production` | | `PORT` | Server port (default 5000) | | `APP_URL` | Public URL for callbacks/links | | `CORS_ORIGIN` | Allowed CORS origin in production | | `AUTH_BYPASS` | Skip auth (DEV ONLY) | | `STRIPE_SECRET_KEY` / `STRIPE_PUBLISHABLE_KEY` | Payment processing | | `PAYPAL_CLIENT_ID` / `PAYPAL_CLIENT_SECRET` | PayPal payments | | `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_PHONE_NUMBER` | SMS/WhatsApp | | `OPENAI_API_KEY` | AI features (chatbot, sentiment, etc.) | | `AI_INTEGRATIONS_OPENAI_BASE_URL` / `AI_INTEGRATIONS_OPENAI_API_KEY` | Custom OpenAI-compatible endpoint | | `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google APIs (Calendar, Gmail) | | `GETRESPONSE_API_KEY` | Email marketing | | `TECDOC_API_URL` / `TECDOC_API_KEY` | TecDoc parts catalog | | `ZATCA_API_URL` / `ZATCA_CSID` | ZATCA e-invoicing (Saudi tax) | In production, secrets live in the deployment platform's secret manager — Replit Secrets, Render Environment, Railway Variables, or Docker secret files. The runbook prohibits hardcoded secrets in code, mandates a strong `SESSION_SECRET` (32+ characters, 64+ preferred), and requires the `AUTH_BYPASS` flag to be unset or false in production. The pre-deployment checklist that every release goes through: - All required environment variables configured in the secret manager - `AUTH_BYPASS` removed or set to `false` - Strong `SESSION_SECRET` (32+ random chars) - `NODE_ENV=production` - No hardcoded secrets in code - Test credentials changed or removed - Database provisioned (Neon recommended) - `npm run db:push` executed against production DB - Initial seed run if needed - Backup created before deploy - HTTPS enabled (automatic on Replit) - Secure cookie flags set - All tests pass (`npm test`) - No LSP/TypeScript errors (`npm run check`) - Build succeeds (`npm run build`) - Critical user flows tested Schema management uses Drizzle. The relevant commands: ```bash npm run db:push # Push Drizzle schema to DB npm run db:generate # Generate migration files npm run db:studio # Open Drizzle Studio npm run db:verify # Verify tables exist ``` In production, `db:push` is run once at deploy time.

## Practical use cases

1. **Theme 12 Dr Bcp Tabletop compliance review** - Use this expansion to brief auditors and regulators on the Operations Runbooks surface.
2. **Implementation partner enablement** - KSA channel partners can use this as a single-document briefing on the Operations Runbooks module's Theme 12 Dr Bcp Tabletop angle.
3. **Internal training** - Engineering, ops, and compliance teams can use this expansion to align on the Operations Runbooks architecture from a Theme 12 Dr Bcp Tabletop lens.

## Related topics

- Brief and full-topic counterparts for `Operations Runbooks` (if canonical slots exist).
- Theme overview `00_theme_overview.md` for `theme_12_dr_bcp_tabletop`.
- Other expansions in the same theme bucket: `_WRITING/03_wave1_expansion/theme_12_dr_bcp_tabletop/`.

## Sources

- `_ORGANIZED/overview/operations_runbooks_v3.md`

## Audiences

- Compliance officers and theme 12 dr bcp tabletop subject-matter experts.
- Implementation partners and KSA channel teams.
- Internal engineering, operations, and product leadership.
