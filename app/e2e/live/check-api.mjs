// Preflight for the live e2e lane: run by the live webServer command before the
// build. Without it, a missing API costs a full production build and then every
// spec timing out on its login — thirty identical failures that say nothing
// about the cause. One request to /ready (the API is up AND its database
// answers) says it in one line.
//
// Plain .mjs so Playwright never mistakes it for a spec.

const API = process.env.LIVE_API_URL ?? 'http://127.0.0.1:3101'

try {
  const res = await fetch(`${API}/ready`, { signal: AbortSignal.timeout(5_000) })
  if (res.status !== 200) throw new Error(`GET /ready answered ${res.status}`)
  console.log(`live e2e: API ready at ${API}`)
} catch (err) {
  console.error(`live e2e: no ready API at ${API} — ${err.message}

Start one against a DEDICATED database (migrate --reset drops the public schema):
  cd server
  export DATABASE_ADMIN_URL=postgresql://salis:salis@localhost:5432/<db>
  export DATABASE_URL=postgresql://salis_app:salis_app@localhost:5432/<db>
  export NODE_ENV=test JWT_SECRET=<any> PORT=3101 CORS_ORIGINS=http://localhost:4273
  export RATE_LIMIT_MAX=100000 AUTH_RATE_LIMIT_PER_MINUTE=1000 LOGIN_RATE_LIMIT_PER_MINUTE=1000
  export OTP_TRANSPORT=log   # one-time codes go to the API's log (workshop-full-flow reads them)
  npx tsx scripts/migrate.ts --reset && npx tsx scripts/seed.ts && npx tsx scripts/set-demo-passwords.ts
  npx tsx src/index.ts > /tmp/salis-live-api.log 2>&1 &
then, from app/:  LIVE_API_URL=${API} LIVE_API_LOG=/tmp/salis-live-api.log npm run e2e:live`)
  process.exit(1)
}
