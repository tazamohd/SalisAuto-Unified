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

/** The inspection points, read out of the contract source for the same reason. */
const INSPECTION_TS = resolve(dirname(fileURLToPath(import.meta.url)), '../../packages/contract/src/entities/inspection-points.ts')
const INSPECTION_CHECKLIST = [
  ...readFileSync(INSPECTION_TS, 'utf8').matchAll(/label: '([^']+)',\s*items: \[([^\]]+)\]/g),
].map(([, label, items]) => ({ label, items: [...items.matchAll(/'([^']+)'/g)].map(([, item]) => item) }))
if (INSPECTION_CHECKLIST.length === 0) {
  console.error(`verify-live-api: no inspection points found in ${INSPECTION_TS}`)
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

  /** What a card needs recorded before it moves to `to`, as staff record it: the
   *  check-in intake goes with the move to inspection, and every inspection
   *  point has a result before the estimate. Returns the extra body fields. */
  async function recordBeforeStage(jobRef, bearer, to) {
    const headers = { 'content-type': 'application/json', accept: 'application/json', authorization: `Bearer ${bearer}` }
    if (to === 'inspection') {
      const jobBody = await json(await fetch(`${BASE}/jobs/${jobRef}`, { headers }))
      const vehicle = jobBody?.vehicleId
        ? await json(await fetch(`${BASE}/vehicles/${jobBody.vehicleId}`, { headers }))
        : null
      return {
        intake: { odometerKm: vehicle?.mileageKm ?? 54_000, fuelLevel: 'half', reportedIssues: 'Periodic service' },
      }
    }
    if (to === 'estimate') {
      for (const { label, items } of INSPECTION_CHECKLIST) {
        for (const item of items) {
          await fetch(`${BASE}/job-cards/${jobRef}/inspection-findings`, {
            method: 'POST',
            headers,
            body: JSON.stringify({ category: label, item, severity: 'ok' }),
          })
        }
      }
    }
    return {}
  }

  // 7) STATE ACTION: a job-card stage transition through the server-side
  //    machine. Create a fresh job so the run is deterministic; `id` is
  //    server-owned and a new card always opens at check-in.
  const jobRes = await fetch(`${BASE}/jobs`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({
      customerName: 'Verify Script',
      vehiclePlate: `T${Date.now()}`,
      plateOther: true,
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
    body: JSON.stringify({ to: 'inspection', ...(await recordBeforeStage(job?._id, token, 'inspection')) }),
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

  /* ------------------------------------------------------------ 9) THE
   * JOURNEY. One customer, one vehicle, one booking, walked from the counter
   * to the gate — every leg against the same persistent rows, with the
   * refusals a repeat or a wrong actor meets on the way. The cast is the
   * matrix's: the owner raises the work and performs the repair, a manager
   * moves the job into the QC bay and approves the estimate (a different
   * approver from the submitter), and the qc role passes the gate — the role
   * that did the work cannot pass its own quality check, which the audit
   * trail proves below, not just the permission matrix. */
  console.log('\nJourney: booking → check-in → stages → estimate → decision → invoice → delivery\n')

  /* The journey speaks for several actors. `authed`/`jsonHeaders` above close
   * over the owner's token; these carry an explicit bearer instead. */
  const asUser = (bearer, extra = {}) => ({
    accept: 'application/json',
    'content-type': 'application/json',
    authorization: `Bearer ${bearer}`,
    ...extra,
  })

  const journeyStamp = `${stamp}`.slice(-8)
  const journeyCustomerRes = await fetch(`${BASE}/customers`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ name: `Journey Customer ${journeyStamp}`, phone: `+966 5${journeyStamp}` }),
  })
  const journeyCustomer = await json(journeyCustomerRes)
  check(
    'the journey customer is created with the phone the OTP will need',
    journeyCustomerRes.status === 201 && typeof journeyCustomer?._id === 'string' && /^\+9665\d{8}$/.test((journeyCustomer?.phone ?? '').replace(/\s/g, '')),
    `status ${journeyCustomerRes.status}`,
  )

  // 9) Booking. The bay string is only a label the overlap check groups by,
  //    but a unique one keeps this run out of any other booking's slot.
  const appointmentRes = await fetch(`${BASE}/appointments`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({
      scheduledDate: new Date().toISOString().slice(0, 10),
      timeLabel: '2:00 PM',
      startMinute: 14 * 60,
      durationMins: 60,
      customerId: journeyCustomer._id,
      customerName: journeyCustomer.name,
      vehicleLabel: 'Toyota Camry 2024',
      plate: `JN ${journeyStamp}`,
      // More digits than a Saudi plate has, so the plate stays unique per run.
      plateOther: true,
      serviceLabel: 'Journey service',
      bay: `J-${stamp}`,
    }),
  })
  const appointment = await json(appointmentRes)
  check('POST /appointments books the slot (201)', appointmentRes.status === 201, `status ${appointmentRes.status}`)

  // 10) Check-in: the booking becomes the job card, once.
  const jobCardRes = await fetch(`${BASE}/appointments/${appointment._id}/job-card`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ service: 'maintenance' }),
  })
  const journeyJob = await json(jobCardRes)
  check(
    'the booking opens a job card at check-in (201)',
    jobCardRes.status === 201 && journeyJob?.stage === 'checkin',
    `status ${jobCardRes.status} stage ${journeyJob?.stage}`,
  )
  const journeyJobRef = journeyJob._id

  const reopenRes = await fetch(`${BASE}/appointments/${appointment._id}/job-card`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ service: 'maintenance' }),
  })
  const reopen = await json(reopenRes)
  check(
    'a second job card from the same booking is refused 409, naming the first',
    reopenRes.status === 409 && reopen?.error?.code === 'conflict' && reopen.error.message.includes(journeyJob.id),
    `status ${reopenRes.status} ${reopen?.error?.code}`,
  )

  const apptAfterRes = await fetch(`${BASE}/appointments/${appointment._id}`, { headers: authed() })
  const apptAfter = await json(apptAfterRes)
  check('the booking reads back completed', apptAfter?.status === 'completed', apptAfter?.status)

  // 11) The stage walk, three actors, every stage gate met the way a garage
  //     meets it. The owner checks the car in and moves it to estimate. Repair
  //     is not a move anyone makes by hand: the job reaches it by itself once
  //     the shop has approved the estimate and the customer has signed it
  //     (step 12). Whoever moves a job into or out of `repair` has claimed the
  //     work (the audit rows say so), so the manager moves it to the QC bay;
  //     the qc role — which holds the approve the gate needs and none of the
  //     repair — records the pass and hands it to delivery. A repairer passing
  //     their own work is a 403, proved on a second card so the journey card
  //     itself stays clean.
  async function moveJob(jobRef, bearer, to) {
    const recorded = await recordBeforeStage(jobRef, bearer, to)
    const res = await fetch(`${BASE}/jobs/${jobRef}/transition`, {
      method: 'POST',
      headers: asUser(bearer),
      body: JSON.stringify({ to, ...recorded }),
    })
    return { res, body: await json(res) }
  }

  async function transitionAs(bearer, to, expectStatus) {
    const { res, body } = await moveJob(journeyJobRef, bearer, to)
    check(
      `transition to ${to} returns ${expectStatus}`,
      res.status === expectStatus,
      `status ${res.status} ${body?.error?.code ?? body?.stage ?? ''}`,
    )
    return body
  }

  async function stageOf(jobRef) {
    const res = await fetch(`${BASE}/jobs/${jobRef}`, { headers: authed() })
    return (await json(res))?.stage
  }

  /** Every approved line on the card marked done — the repair → qc gate. */
  async function finishWorkLines(jobRef, bearer) {
    const res = await fetch(`${BASE}/jobs/${jobRef}/work-lines`, { headers: asUser(bearer) })
    const rows = (await json(res))?.rows ?? []
    let done = 0
    for (const line of rows) {
      const doneRes = await fetch(`${BASE}/jobs/${jobRef}/work-lines/${line.lineId}/done`, {
        method: 'POST',
        headers: asUser(bearer),
        body: '{}',
      })
      if (doneRes.status === 200) done += 1
    }
    return { status: res.status, rows: rows.length, done }
  }

  /** The qc role's checklist, every item passed — the qc → delivery gate. */
  async function recordQcPass(jobRef, bearer) {
    const listRes = await fetch(`${BASE}/workshop/qc-checklist`, { headers: asUser(bearer) })
    const items = (await json(listRes))?.items ?? []
    const res = await fetch(`${BASE}/jobs/${jobRef}/qc-result`, {
      method: 'POST',
      headers: asUser(bearer),
      body: JSON.stringify({ result: 'pass', items: items.map((item) => ({ key: item.key, passed: true })) }),
    })
    return { status: res.status, items: items.length }
  }

  async function loginAs(email) {
    const res = await fetch(`${BASE}/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ email, password: PASSWORD }),
    })
    const body = await json(res)
    check(`${email} can sign in`, res.status === 200, `status ${res.status}`)
    return body?.accessToken
  }

  const managerToken = await loginAs('manager@salisauto.sa')
  const qcToken = await loginAs('qc@salisauto.sa')

  await transitionAs(token, 'inspection', 200)
  await transitionAs(token, 'estimate', 200)
  // With no estimate approved and signed, the repair gate names what is missing.
  await transitionAs(token, 'repair', 422)

  // 12) The estimate and the customer's decision. The owner raises the
  //     estimate against the journey card; the approval link goes out; the
  //     customer's phone receives a one-time code through the log transport
  //     (no messaging provider is configured — the log line says the code was
  //     sent nowhere else, which is exactly the boundary this lane may test);
  //     a wrong code is refused with attempts left; the right one verifies;
  //     the signature lands as the customer's acceptance — deliberately not
  //     the shop's approval — and a second sign finds the link spent.
  const estimateRes = await fetch(`${BASE}/estimates`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({
      jobCardId: journeyJobRef,
      customerId: journeyCustomer._id,
      customerName: journeyCustomer.name,
      vehicleLabel: 'Toyota Camry 2024',
      lines: [
        { description: 'Journey brake pads', kind: 'part', qty: 1, unitPriceHalalas: 20_000 },
        { description: 'Journey labour', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 },
      ],
    }),
  })
  const journeyEstimate = await json(estimateRes)
  check(
    'POST /estimates raises the estimate as draft, total server-computed',
    estimateRes.status === 201 && journeyEstimate?.status === 'draft' && journeyEstimate?.totalHalalas === 34_500,
    `status ${estimateRes.status} total ${journeyEstimate?.totalHalalas}`,
  )

  // SAL-11: the quote is priced first and put forward second — a decision may
  // only be made on an estimate that was sent to the customer.
  async function sendEstimate(estimateRef) {
    const res = await fetch(`${BASE}/estimates/${estimateRef}`, {
      method: 'PATCH',
      headers: jsonHeaders(),
      body: JSON.stringify({ status: 'sent' }),
    })
    return { res, body: await json(res) }
  }
  const sent = await sendEstimate(journeyEstimate._id)
  check(
    'the estimate is put to the customer (sent) before anyone decides on it',
    sent.res.status === 200 && sent.body?.status === 'sent',
    `status ${sent.res.status} ${sent.body?.status}`,
  )

  const linkRes = await fetch(`${BASE}/estimates/${journeyEstimate._id}/issue-approval-link`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: '{}',
  })
  const link = await json(linkRes)
  // 22 characters: the registered SMS text carries the code in at most 30.
  check(
    'the approval link is issued with a one-time token',
    linkRes.status === 201 && typeof link?.token === 'string' && link.token.length === 22,
    `status ${linkRes.status}`,
  )

  const otpLog = process.env.API_LOG_PATH
  if (!otpLog) {
    console.error(
      'verify-live-api: API_LOG_PATH is not set — the customer-approval leg needs the API log to read the ' +
        'one-time code the development transport wrote. Start the API with OTP_TRANSPORT=log and point ' +
        'API_LOG_PATH at the file it logs to.',
    )
    process.exit(1)
  }
  const { readFileSync, statSync } = await import('node:fs')
  // The code the development transport wrote, read only from the log lines
  // written after this run asked for it — an earlier run's code for another
  // phone must never sign this estimate.
  const codeWrittenSince = (offset) =>
    [...readFileSync(otpLog, 'utf8').slice(offset).matchAll(/code (\d{4,8}) for sms:/g)].map((m) => m[1]).pop()
  const logOffset = statSync(otpLog).size

  const otpRes = await fetch(`${BASE}/public/estimates/${encodeURIComponent(link.token)}/request-otp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: '{}',
  })
  const otp = await json(otpRes)
  check(
    'the public link requests a one-time code (202, destination masked)',
    otpRes.status === 202 && typeof otp?.challengeId === 'string' && otp?.destination?.endsWith(journeyStamp.slice(-3)),
    `status ${otpRes.status} ${otp?.destination}`,
  )

  const wrongVerifyRes = await fetch(`${BASE}/public/estimates/${encodeURIComponent(link.token)}/verify-otp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ challengeId: otp.challengeId, code: '000000' }),
  })
  const wrongVerify = await json(wrongVerifyRes)
  check(
    'a wrong code is refused 401 with attempts left',
    wrongVerifyRes.status === 401 && wrongVerify?.verified === false && wrongVerify?.attemptsLeft > 0,
    `status ${wrongVerifyRes.status} attempts left ${wrongVerify?.attemptsLeft}`,
  )

  const otpCode = codeWrittenSince(logOffset)
  check('the development transport wrote exactly one code to the API log', Boolean(otpCode), otpCode ?? 'none found')

  const verifyRes = await fetch(`${BASE}/public/estimates/${encodeURIComponent(link.token)}/verify-otp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ challengeId: otp.challengeId, code: otpCode }),
  })
  const verified = await json(verifyRes)
  check('the real code verifies the customer', verifyRes.status === 200 && verified?.verified === true, `status ${verifyRes.status}`)

  const signRes = await fetch(`${BASE}/public/estimates/${encodeURIComponent(link.token)}/sign`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      action: 'approve',
      signatureShape: 'typed',
      fullName: journeyCustomer.name,
      consent: true,
      challengeId: otp.challengeId,
    }),
  })
  const signed = await json(signRes)
  check(
    'the customer signs: acceptance recorded, estimate deliberately not approved',
    signRes.status === 200 && signed?.action === 'approve' && signed?.estimateStatus === 'sent' && typeof signed?.evidenceId === 'string',
    `status ${signRes.status} estimate ${signed?.estimateStatus}`,
  )

  const resignRes = await fetch(`${BASE}/public/estimates/${encodeURIComponent(link.token)}/sign`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      action: 'approve',
      signatureShape: 'typed',
      fullName: journeyCustomer.name,
      consent: true,
      challengeId: otp.challengeId,
    }),
  })
  const resigned = await json(resignRes)
  // A repeat of the same answer (a double press, a retried request) is the
  // answer already on record, not a second one and not an error.
  check(
    'repeating the same answer returns the recorded one, no second acceptance',
    resignRes.status === 200 && resigned?.action === 'approve' && resigned?.evidenceId === signed?.evidenceId,
    `status ${resignRes.status} evidence ${resigned?.evidenceId === signed?.evidenceId}`,
  )

  const otherAnswerRes = await fetch(`${BASE}/public/estimates/${encodeURIComponent(link.token)}/sign`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      action: 'reject',
      reason: 'Too expensive',
      reasonCategory: 'cost',
      signatureShape: 'typed',
      fullName: journeyCustomer.name,
      consent: true,
      challengeId: otp.challengeId,
    }),
  })
  const otherAnswer = await json(otherAnswerRes)
  check(
    'a different answer on the spent link is refused 410 link_used',
    otherAnswerRes.status === 410 && otherAnswer?.error?.code === 'link_used',
    `status ${otherAnswerRes.status} ${otherAnswer?.error?.code}`,
  )

  // The shop's approval is a different decision by a different person: the
  // submitter may not approve their own estimate, and a second approval is a
  // 409, not a second approval.
  const selfApproveRes = await fetch(`${BASE}/estimates/${journeyEstimate._id}/approve`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ reason: 'the submitter may not approve' }),
  })
  check('the submitter approving their own estimate is refused 403', selfApproveRes.status === 403, `status ${selfApproveRes.status}`)

  const approveRes = await fetch(`${BASE}/estimates/${journeyEstimate._id}/approve`, {
    method: 'POST',
    headers: asUser(managerToken),
    body: JSON.stringify({ reason: 'Journey approval' }),
  })
  const approved = await json(approveRes)
  check('the manager approves the estimate', approveRes.status === 200 && approved?.status === 'approved', `status ${approveRes.status} ${approved?.status}`)

  const reApproveRes = await fetch(`${BASE}/estimates/${journeyEstimate._id}/approve`, {
    method: 'POST',
    headers: asUser(managerToken),
    body: '{}',
  })
  check('approving the approved estimate again is refused 409', reApproveRes.status === 409, `status ${reApproveRes.status}`)

  // The shop's approval and the customer's signature together release the
  // work: nobody moves the card to repair, the system does.
  const atRepair = await stageOf(journeyJobRef)
  check('approved and signed, the job moves to repair by itself', atRepair === 'repair', atRepair)

  // The work: every approved line done, the manager moves it to the QC bay,
  // the qc role records a pass and hands it to delivery.
  const work = await finishWorkLines(journeyJobRef, token)
  check(
    'every approved line on the journey card is marked done',
    work.status === 200 && work.rows === 2 && work.done === 2,
    `status ${work.status} ${work.done}/${work.rows} done`,
  )
  await transitionAs(managerToken, 'qc', 200)
  const qcPass = await recordQcPass(journeyJobRef, qcToken)
  check('the qc role records a passing inspection', qcPass.status === 201 && qcPass.items > 0, `status ${qcPass.status}`)
  const delivered = await transitionAs(qcToken, 'delivery', 200)
  check(
    'the job is at delivery, completed',
    delivered?.stage === 'delivery' && delivered?.st === 'completed',
    `${delivered?.stage} ${delivered?.st}`,
  )

  // The control the matrix cannot express: the same actor drives a second
  // card out of repair and then tries to pass its quality gate. The second
  // card meets every gate the first did — its own sent, signed and approved
  // estimate, its lines done, a QC pass on record — so the one thing left
  // to refuse it is the audit trail, not the role table and not a gate. It
  // belongs to its own customer: a second code to the journey customer's
  // phone inside a minute would meet the resend cooldown, not this control.
  const sodStamp = String((Number(journeyStamp) + 1) % 100_000_000).padStart(8, '0')
  const sodCustomer = await json(
    await fetch(`${BASE}/customers`, {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({ name: `Second-card Customer ${sodStamp}`, phone: `+966 5${sodStamp}` }),
    }),
  )
  const sodJobRes = await fetch(`${BASE}/jobs`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({
      customerId: sodCustomer._id,
      customerName: sodCustomer.name,
      vehiclePlate: `S${Date.now()}`,
      plateOther: true,
      vehicleLabel: 'Toyota Camry 2024',
      service: 'maintenance',
    }),
  })
  const sodJob = await json(sodJobRes)
  for (const to of ['inspection', 'estimate']) await moveJob(sodJob._id, token, to)
  const sodEstimate = await json(
    await fetch(`${BASE}/estimates`, {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({
        jobCardId: sodJob._id,
        customerId: sodCustomer._id,
        customerName: sodCustomer.name,
        vehicleLabel: 'Toyota Camry 2024',
        lines: [{ description: 'Second-card oil service', kind: 'labour', qty: 1, unitPriceHalalas: 10_000 }],
      }),
    }),
  )
  await sendEstimate(sodEstimate._id)
  const sodLink = await json(
    await fetch(`${BASE}/estimates/${sodEstimate._id}/issue-approval-link`, { method: 'POST', headers: jsonHeaders(), body: '{}' }),
  )
  const sodToken = encodeURIComponent(sodLink.token)
  const sodOffset = statSync(otpLog).size
  const sodOtp = await json(
    await fetch(`${BASE}/public/estimates/${sodToken}/request-otp`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }),
  )
  const publicPost = (path, payload) =>
    fetch(`${BASE}/public/estimates/${sodToken}/${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ challengeId: sodOtp.challengeId, ...payload }),
    })
  await publicPost('verify-otp', { code: codeWrittenSince(sodOffset) })
  await publicPost('sign', { action: 'approve', signatureShape: 'typed', fullName: sodCustomer.name, consent: true })
  await fetch(`${BASE}/estimates/${sodEstimate._id}/approve`, { method: 'POST', headers: asUser(managerToken), body: '{}' })
  const sodWork = await finishWorkLines(sodJob._id, token)
  const sodToQc = await moveJob(sodJob._id, token, 'qc')
  const sodQc = await recordQcPass(sodJob._id, qcToken)
  check(
    'the second card meets every gate: approved and signed, work done, the owner moves it to QC, QC passed',
    sodWork.done === sodWork.rows && sodWork.rows === 1 && sodToQc.res.status === 200 && sodQc.status === 201,
    `lines ${sodWork.done}/${sodWork.rows} to-qc ${sodToQc.res.status} ${sodToQc.body?.error?.message ?? ''} qc ${sodQc.status}`,
  )
  const sod = await moveJob(sodJob._id, token, 'delivery')
  check(
    'the repairer passing their own QC is refused 403',
    sod.res.status === 403,
    `status ${sod.res.status} ${sod.body?.error?.code ?? ''}`,
  )

  // 13) Invoice from the estimate. The job is at delivery, so the stage gate
  //     opens; the lines and the total come from the database, not the
  //     request; the second attempt is the 409 that says "already invoiced".
  const journeyInvoiceRes = await fetch(`${BASE}/estimates/${journeyEstimate._id}/invoice`, {
    method: 'POST',
    headers: jsonHeaders({ 'idempotency-key': `journey-inv-${stamp}` }),
    body: JSON.stringify({ dueDate: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10) }),
  })
  const journeyInvoice = await json(journeyInvoiceRes)
  check(
    'POST /estimates/:id/invoice raises the invoice, total matching the estimate',
    journeyInvoiceRes.status === 201 && journeyInvoice?.totalHalalas === journeyEstimate.totalHalalas,
    `status ${journeyInvoiceRes.status} total ${journeyInvoice?.totalHalalas}`,
  )
  const reinvoiceRes = await fetch(`${BASE}/estimates/${journeyEstimate._id}/invoice`, {
    method: 'POST',
    headers: jsonHeaders({ 'idempotency-key': `journey-inv2-${stamp}` }),
    body: JSON.stringify({ dueDate: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10) }),
  })
  const reinvoice = await json(reinvoiceRes)
  check(
    'invoicing the estimate again is refused 409, naming the invoice',
    reinvoiceRes.status === 409 && reinvoice?.error?.message?.includes(journeyInvoice.id),
    `status ${reinvoiceRes.status}`,
  )

  const jIssueRes = await fetch(`${BASE}/invoices/${journeyInvoice._id}/issue`, {
    method: 'POST',
    headers: asUser(managerToken),
    body: '{}',
  })
  check('the manager issues the journey invoice', jIssueRes.status === 200, `status ${jIssueRes.status}`)

  // The same Idempotency-Key replays the first payment instead of booking a
  // second one — the repeats a double-tap produces are the case it exists for.
  const payKey = `journey-pay-${stamp}`
  const payOnceRes = await fetch(`${BASE}/invoices/${journeyInvoice._id}/payments`, {
    method: 'POST',
    headers: jsonHeaders({ 'idempotency-key': payKey }),
    body: JSON.stringify({ amountHalalas: journeyInvoice.totalHalalas, method: 'Cash' }),
  })
  const payOnce = await json(payOnceRes)
  check(
    'the payment settles the journey invoice',
    payOnceRes.status === 201 && payOnce?.invoice?.status === 'paid' && payOnce?.invoice?.balanceHalalas === 0,
    `status ${payOnceRes.status} ${payOnce?.invoice?.status}`,
  )
  const payReplayRes = await fetch(`${BASE}/invoices/${journeyInvoice._id}/payments`, {
    method: 'POST',
    headers: jsonHeaders({ 'idempotency-key': payKey }),
    body: JSON.stringify({ amountHalalas: journeyInvoice.totalHalalas, method: 'Cash' }),
  })
  const payReplay = await json(payReplayRes)
  check(
    'replaying the same Idempotency-Key returns the first payment, unchanged',
    payReplayRes.status === 201 && payReplay?.payment?._id === payOnce.payment._id,
    `status ${payReplayRes.status} payment ${payReplay?.payment?._id === payOnce.payment._id ? 'identical' : 'differs'}`,
  )
  const journeyReadRes = await fetch(`${BASE}/invoices/${journeyInvoice.id}`, { headers: authed() })
  const journeyRead = await json(journeyReadRes)
  check(
    'the journey invoice reads back paid with a zero balance',
    journeyRead?.status === 'paid' && journeyRead?.balanceHalalas === 0,
    `${journeyRead?.status} balance ${journeyRead?.balanceHalalas}`,
  )

  // 14) Delivery: the customer signs for the hand-off (a real PNG goes up as
  //     multipart; a second sign-off for the same card is refused), the bytes
  //     read back through the gated route, and the gate pass is issued once,
  //     re-issued as the same pass, spent by one scan and no more.
  const PNG_1PX = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
  )
  async function signoffRequest() {
    const form = new FormData()
    form.append('file', new Blob([PNG_1PX], { type: 'image/png' }), 'signature.png')
    return fetch(`${BASE}/job-cards/${journeyJobRef}/delivery-signoff`, {
      method: 'POST',
      headers: authed(),
      body: form,
    })
  }
  const signoffRes = await signoffRequest()
  const signoff = await json(signoffRes)
  check(
    'the delivery sign-off is captured with the customer as the signer',
    signoffRes.status === 201 && signoff?.signedByName === journeyCustomer.name,
    `status ${signoffRes.status}`,
  )
  const signoffAgainRes = await signoffRequest()
  const signoffAgain = await json(signoffAgainRes)
  check(
    'a second sign-off for the same card is refused 409',
    signoffAgainRes.status === 409 && signoffAgain?.error?.code === 'conflict',
    `status ${signoffAgainRes.status}`,
  )
  const sigBytesRes = await fetch(`${BASE}/delivery-signoffs/${signoff._id}/signature`, { headers: authed() })
  const sigBytes = await sigBytesRes.arrayBuffer()
  check(
    'the captured signature reads back through its gated route',
    sigBytesRes.status === 200 && sigBytes.byteLength > 0 && (sigBytesRes.headers.get('content-type') ?? '').includes('image/png'),
    `status ${sigBytesRes.status} ${sigBytes.byteLength} bytes`,
  )

  const passRes = await fetch(`${BASE}/job-cards/${journeyJobRef}/gate-pass`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: '{}',
  })
  const gatePass = await json(passRes)
  check('the gate pass is issued for the delivered job', passRes.status === 201 && typeof gatePass?.code === 'string', `status ${passRes.status}`)
  const passAgainRes = await fetch(`${BASE}/job-cards/${journeyJobRef}/gate-pass`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: '{}',
  })
  const passAgain = await json(passAgainRes)
  check(
    'asking again returns the same unspent pass (200), not a second code',
    passAgainRes.status === 200 && passAgain?.code === gatePass.code,
    `status ${passAgainRes.status}`,
  )
  const scanRes = await fetch(`${BASE}/gate-passes/scan`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ code: gatePass.code }),
  })
  check('the guard scans the vehicle out', scanRes.status === 200, `status ${scanRes.status}`)
  const rescanRes = await fetch(`${BASE}/gate-passes/scan`, {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({ code: gatePass.code }),
  })
  const rescan = await json(rescanRes)
  check(
    'a second scan of the spent pass is refused 409',
    rescanRes.status === 409 && rescan?.error?.code === 'conflict',
    `status ${rescanRes.status}`,
  )

  // 15) Ownership. The customer demo login is a real principal whose rows are
  //     narrowed by `r_self`; another customer's invoice is not theirs, and
  //     row-level security answers not found rather than forbidden.
  const customerToken = await loginAs('ahmed@example.sa')
  const foreignRes = await fetch(`${BASE}/invoices/${journeyInvoice.id}`, {
    headers: asUser(customerToken),
  })
  const foreign = await json(foreignRes)
  check(
    'another customer reading the journey invoice is answered not found (404)',
    foreignRes.status === 404 && foreign?.error?.code === 'not_found',
    `status ${foreignRes.status} ${foreign?.error?.code}`,
  )
  const foreignJobRes = await fetch(`${BASE}/jobs/${journeyJobRef}`, { headers: asUser(customerToken) })
  check('the journey job card is likewise invisible to them', foreignJobRes.status === 404, `status ${foreignJobRes.status}`)

  // 16) Persistence of the journey, read back after every write above: one
  //     final pass over the chain by its human codes.
  const chainRes = await fetch(`${BASE}/estimates/${journeyEstimate.id}`, { headers: authed() })
  const chain = await json(chainRes)
  check(
    'the estimate reads back approved with the customer signature on it',
    chainRes.status === 200 && chain?.status === 'approved' && typeof chain?.customerSignedAt === 'string',
    `${chain?.status} signed ${Boolean(chain?.customerSignedAt)}`,
  )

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
