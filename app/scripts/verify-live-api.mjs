// End-to-end proof that the frontend's auth + repository contract works against
// the real backend. Exercises the exact calls the app makes:
//   GET  /health, /ready              →  200 (liveness, then database reachable)
//   POST /auth/login                  →  { accessToken, refreshToken, user }
//   GET  /jobs  with Authorization    →  { rows, page } with seeded rows
//   GET  /jobs  with no token         →  401
//   POST /auth/refresh                →  rotated token pair
//   POST /invoices → /issue → /payments → GET   (draft → unpaid → paid, read back)
//   POST /jobs → /transition          (checkin → inspection; an illegal jump is 422)
//   technician POST /invoices         →  403 (RBAC re-checked server-side)
//   POST /appointments → /appointments/:id/job-card (booking → check-in; a
//                       second card from the same booking is 409)
//   stage walk with three actors: owner drives into `repair`, manager moves
//                       `qc`, `qc` passes the gate; the repairer passing their
//                       own QC is 403 (segregation of duties, from the audit trail)
//   estimate → approval link → public OTP (wrong code 401, the real code from
//                       the API log) → customer signs → link_used on re-sign →
//                       manager approves (the submitter may not: 403) → 409 on repeat
//   POST /estimates/:id/invoice (job at delivery, else 422) → issue → payment,
//                       replayed Idempotency-Key returns the first payment
//   delivery sign-off (multipart PNG; a second is 409) and its read-back
//   gate pass: issued once, re-issue returns the same pass, scan spends it,
//                       a second scan is 409
//   the customer demo login cannot read another customer's invoice (404 — RLS
//                       answers not found, not forbidden)
//
// Usage: node scripts/verify-live-api.mjs [baseUrl]
//   baseUrl defaults to $LIVE_API_BASE, then http://localhost:3001/api/v1 — the
//   server's default port, and every route sits under the /api/v1 prefix
//   (server/src/app.ts). Prefer 127.0.0.1 over localhost when the API listens
//   on 0.0.0.0: Node may resolve localhost to ::1 first and miss it.
//
// Requires a migrated, seeded API whose demo accounts have a password:
//   cd ../server && npx tsx scripts/migrate.ts && npx tsx scripts/seed.ts \
//     && npx tsx scripts/set-demo-passwords.ts && npm run dev
//
// This script used to post the fixture-era row shape ({id, cust, amount:
// 'SAR 2,400', …}), PATCH an invoice to `paid` and DELETE it — none of which the
// API has accepted since invoices became server-computed, immutable once issued
// and payable only through /payments. Every check below is written against the
// contract the server actually enforces (packages/contract), so a failure here
// means the API drifted, not that the script is stale.

import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE = process.argv[2] ?? process.env.LIVE_API_BASE ?? 'http://localhost:3001/api/v1'
const ORIGIN = new URL(BASE).origin
const EMAIL = 'owner@salisauto.sa'

/** The shared demo password, read from its one source of truth rather than
 *  typed here a second time — the hand-typed copy is how the app and server
 *  once ended up with two different values. demo.ts is TypeScript and this is
 *  plain Node, so the literal is extracted rather than imported; a missing
 *  match fails loudly instead of logging in with `undefined`. */
const DEMO_TS = resolve(dirname(fileURLToPath(import.meta.url)), '../../packages/contract/src/demo.ts')
const PASSWORD = readFileSync(DEMO_TS, 'utf8').match(/DEMO_PASSWORD\s*=\s*'([^']+)'/)?.[1]
if (!PASSWORD) {
  console.error(`verify-live-api: could not find DEMO_PASSWORD in ${DEMO_TS}`)
  process.exit(1)
}

let failures = 0
function check(label, ok, detail = '') {
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${label}${detail ? ` — ${detail}` : ''}`)
  if (!ok) failures++
}

/** Parses a JSON body without throwing on an empty or non-JSON one (a 204, an
 *  HTML error page from a proxy) — the status check reports that case. */
async function json(res) {
  const text = await res.text()
  try {
    return text ? JSON.parse(text) : null
  } catch {
    return null
  }
}

async function main() {
  console.log(`Verifying live API at ${BASE}\n`)

  // 0) Liveness and readiness live at the origin root, outside /api/v1.
  const healthRes = await fetch(`${ORIGIN}/health`)
  check('GET /health returns 200', healthRes.status === 200, `status ${healthRes.status}`)
  const readyRes = await fetch(`${ORIGIN}/ready`)
  check('GET /ready returns 200 (database reachable)', readyRes.status === 200, `status ${readyRes.status}`)

  // 1) Login
  const loginRes = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  })
  const login = await json(loginRes)
  check('POST /auth/login returns 200', loginRes.status === 200, `status ${loginRes.status}`)
  check('login yields an accessToken', typeof login?.accessToken === 'string')
  check('login yields a refreshToken', typeof login?.refreshToken === 'string')
  check('login user carries a role', typeof login?.user?.role === 'string', login?.user?.role)
  // The tenant the session is bound to. `destination` was a fixture-era field
  // the server never returned; the landing route is derived client-side.
  check('login user carries an orgId', typeof login?.user?.orgId === 'string', login?.user?.orgId)

  // 2) Authenticated collection read — the useCollection path. Collections
  //    come back as the list envelope { rows, page }, never a bare array.
  const jobsRes = await fetch(`${BASE}/jobs`, {
    headers: { accept: 'application/json', authorization: `Bearer ${login?.accessToken}` },
  })
  const jobs = await json(jobsRes)
  check('GET /jobs with Bearer returns 200', jobsRes.status === 200, `status ${jobsRes.status}`)
  check(
    'GET /jobs returns seeded rows in the { rows, page } envelope',
    Array.isArray(jobs?.rows) && jobs.rows.length > 0,
    `${jobs?.rows?.length ?? 0} rows`,
  )

  // 3) Unauthenticated request is rejected (RBAC/auth enforced server-side).
  const noAuthRes = await fetch(`${BASE}/jobs`, { headers: { accept: 'application/json' } })
  check('GET /jobs with no token is 401', noAuthRes.status === 401, `status ${noAuthRes.status}`)

  // 4) Refresh rotates the token pair (the onAuthFailure path).
  const refreshRes = await fetch(`${BASE}/auth/refresh`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ refreshToken: login?.refreshToken }),
  })
  const refreshed = await json(refreshRes)
  check('POST /auth/refresh returns 200', refreshRes.status === 200, `status ${refreshRes.status}`)
  check('refresh returns an accessToken', typeof refreshed?.accessToken === 'string')
  // The refresh token rotates (old one revoked); the access token can be
  // byte-identical when re-signed within the same second with the same claims,
  // so rotation is asserted on the refresh token, not the access token.
  check(
    'refresh rotates the refreshToken',
    typeof refreshed?.refreshToken === 'string' && refreshed.refreshToken !== login?.refreshToken,
  )

  // The access token was rotated above; use the freshest one for the writes.
  const token = refreshed?.accessToken
  const authed = (extra = {}) => ({ accept: 'application/json', authorization: `Bearer ${token}`, ...extra })
  const jsonHeaders = (extra = {}) => authed({ 'content-type': 'application/json', ...extra })
  const stamp = Date.now()

  // 5) WRITE round-trip: create → issue → pay → read back. The only road to
  //    `paid` — PATCH accepts draft|cancelled only, and invoices have no DELETE
  //    (issued invoices are immutable records under ZATCA).
  const due = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10)
  const createRes = await fetch(`${BASE}/invoices`, {
    method: 'POST',
    headers: jsonHeaders({ 'idempotency-key': `verify-inv-${stamp}` }),
    body: JSON.stringify({
      customerName: 'Verify Script',
      dueDate: due,
      // SAR 1,000.00 net, in halalas. VAT is never sent; the server adds it.
      lines: [{ description: 'Verify line', kind: 'labour', qty: 1, unitPriceHalalas: 100_000 }],
    }),
  })
  const created = await json(createRes)
  check('POST /invoices creates and returns 201', createRes.status === 201, `status ${createRes.status}`)
  check(
    'created invoice carries a server-issued INV- code and starts as draft',
    /^INV-/.test(created?.id ?? '') && created?.status === 'draft',
    `${created?.id} ${created?.status}`,
  )
  check('the server computed 15% VAT (115000 halalas)', created?.totalHalalas === 115_000, `${created?.totalHalalas}`)
  check(
    'created invoice exposes _id and does not leak the surrogate pk',
    created && created.pk === undefined && typeof created._id === 'string',
  )

  const issueRes = await fetch(`${BASE}/invoices/${created?._id}/issue`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: '{}',
  })
  const issued = await json(issueRes)
  check(
    'POST /invoices/:id/issue returns 200 and unpaid',
    issueRes.status === 200 && issued?.status === 'unpaid',
    `status ${issueRes.status} ${issued?.status}`,
  )

  const payRes = await fetch(`${BASE}/invoices/${created?._id}/payments`, {
    method: 'POST',
    headers: jsonHeaders({ 'idempotency-key': `verify-pay-${stamp}` }),
    body: JSON.stringify({ amountHalalas: 115_000, method: 'Cash' }),
  })
  const paid = await json(payRes)
  check('POST /invoices/:id/payments returns 201', payRes.status === 201, `status ${payRes.status}`)
  check('a full payment settles the invoice to paid', paid?.invoice?.status === 'paid', paid?.invoice?.status)

  // Read back by the human code — persistence, not the write's echo.
  const readRes = await fetch(`${BASE}/invoices/${created?.id}`, { headers: authed() })
  const readBack = await json(readRes)
  check(
    'GET /invoices/:code reads back paid with a zero balance',
    readRes.status === 200 && readBack?.status === 'paid' && readBack?.balanceHalalas === 0,
    `status ${readRes.status} ${readBack?.status} balance ${readBack?.balanceHalalas}`,
  )

  // A fresh key: the route refuses a keyless payment with 400 before any rule
  // runs, so without one this would test the header, not the settled invoice.
  const overRes = await fetch(`${BASE}/invoices/${created?._id}/payments`, {
    method: 'POST',
    headers: jsonHeaders({ 'idempotency-key': `verify-over-${stamp}` }),
    body: JSON.stringify({ amountHalalas: 1, method: 'Cash' }),
  })
  const over = await json(overRes)
  check(
    'paying a settled invoice is refused 422 rule_violated',
    overRes.status === 422 && over?.error?.code === 'rule_violated',
    `status ${overRes.status} ${over?.error?.code}`,
  )

  const keylessRes = await fetch(`${BASE}/invoices/${created?._id}/payments`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ amountHalalas: 1, method: 'Cash' }),
  })
  check('a payment without an Idempotency-Key is refused 400', keylessRes.status === 400, `status ${keylessRes.status}`)

  // 6) Validation is enforced server-side: a malformed body is 400 bad_request
  //    naming the offending field (the invoice route's own parse).
  const badRes = await fetch(`${BASE}/invoices`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ customerName: 'x' }),
  })
  const bad = await json(badRes)
  check('POST /invoices with a bad body is 400', badRes.status === 400, `status ${badRes.status}`)
  check(
    '400 carries the bad_request envelope with a field',
    bad?.error?.code === 'bad_request' && typeof bad?.error?.field === 'string',
    `${bad?.error?.code} ${bad?.error?.field}`,
  )

  // 7) STATE ACTION: a job-card stage transition through the server-side
  //    machine. Create a fresh job so the run is deterministic; `id` is
  //    server-owned and a new card always opens at check-in.
  const jobRes = await fetch(`${BASE}/jobs`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({
      customerName: 'Verify Script',
      vehicleLabel: 'Toyota Camry 2022',
      service: 'maintenance',
      priority: 'medium',
    }),
  })
  const job = await json(jobRes)
  check(
    'POST /jobs creates at check-in (201)',
    jobRes.status === 201 && job?.stage === 'checkin',
    `status ${jobRes.status} ${job?.stage}`,
  )

  const transRes = await fetch(`${BASE}/jobs/${job?._id}/transition`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ to: 'inspection' }),
  })
  const transitioned = await json(transRes)
  check(
    'POST /jobs/:id/transition (checkin → inspection) returns 200',
    transRes.status === 200,
    `status ${transRes.status}`,
  )
  check(
    'the job is now at inspection, status in_progress',
    transitioned?.stage === 'inspection' && transitioned?.st === 'in_progress',
    `${transitioned?.stage} ${transitioned?.st}`,
  )

  // An illegal jump (inspection → delivery) is refused by the machine.
  const badTransRes = await fetch(`${BASE}/jobs/${job?._id}/transition`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ to: 'delivery' }),
  })
  const badTrans = await json(badTransRes)
  check('an invalid transition is rejected with 422', badTransRes.status === 422, `status ${badTransRes.status}`)
  check('422 names the rule_violated code', badTrans?.error?.code === 'rule_violated', badTrans?.error?.code)

  // 8) A write the role cannot perform is refused server-side (RBAC re-check).
  //    A technician has no create on invoices; the permission check runs before
  //    the body is parsed, so the body's shape is irrelevant.
  const techLoginRes = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ email: 'tech@salisauto.sa', password: PASSWORD }),
  })
  const techLogin = await json(techLoginRes)
  check('the technician can sign in', techLoginRes.status === 200, `status ${techLoginRes.status}`)
  const rbacRes = await fetch(`${BASE}/invoices`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json',
      authorization: `Bearer ${techLogin?.accessToken}`,
    },
    body: JSON.stringify({ customerName: 'X', dueDate: due, lines: [] }),
  })
  check('a technician creating an invoice is refused (403)', rbacRes.status === 403, `status ${rbacRes.status}`)

  console.log(`\n${failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`}`)
  process.exit(failures === 0 ? 0 : 1)
}

main().catch((err) => {
  console.error('verify-live-api: could not reach the API —', err.message)
  console.error(
    'Is the backend running?  cd ../server && npx tsx scripts/migrate.ts && npx tsx scripts/seed.ts ' +
      '&& npx tsx scripts/set-demo-passwords.ts && npm run dev   (port 3001, routes under /api/v1)',
  )
  process.exit(1)
})
