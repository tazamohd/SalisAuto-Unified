/** The Diagnostic Report's write path: `POST /job-cards/:id/diagnostic-…`.
 *
 *  Five routes, one per collection. What is pinned:
 *
 *   - each creates a record against the card in the URL and answers 201 with
 *     the presented row;
 *   - a fresh read — the report's own `?filter[jobCardId]=…`, made by another
 *     user after the write — returns each record on its own card and on no
 *     other card of the same tenant: reopening the job shows what was recorded
 *     there and nothing from the job beside it;
 *   - what was not sent is recorded honestly: the defaults, riyals presented
 *     from integer halalas, a stage key from the label and a time label from
 *     the server's clock;
 *   - a blank record is a 400 and writes nothing;
 *   - another tenant's card is a 404 — the card is read under the caller's own
 *     scope before anything is written — and nothing lands anywhere;
 *   - a technician who is not assigned the card is refused it the same way;
 *   - a role without `jobcards:e` is refused;
 *   - each create is audited under its own entity.
 *
 *  The read side — two cards in one tenant, a record past page one, unlinked
 *  historical rows — is `diagnostic-report-scope.test.ts`.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { startHarness, SEED, type Harness } from './harness'
import { testPlate } from './plates'

let harness: Harness
let app: FastifyInstance

beforeAll(async () => {
  harness = await startHarness()
  app = harness.app
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

type Json = Record<string, any>

async function call(method: 'GET' | 'POST', url: string, bearer: string, body?: unknown) {
  const response = await app.inject({
    method,
    url: `/api/v1${url}`,
    headers: {
      authorization: `Bearer ${bearer}`,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { payload: JSON.stringify(body) }),
  })
  let parsed: Json = {}
  try {
    parsed = response.json()
  } catch {
    parsed = {}
  }
  return { status: response.statusCode, body: parsed, text: response.body }
}

/** One record of each kind, as it would be typed at the desk: the body, the
 *  text it carries (`created`), and where that text is read back on the
 *  presented row (`text`). The request and the row do not always use one name
 *  for it — a part is `description` going in and `desc` coming out. */
const RECORDS = [
  {
    kind: 'stages',
    path: 'diagnostics/stages',
    body: { role: 'technician', label: 'Diagnostic check', ownerName: 'Saeed Al-Zahrani', action: 'Send to reception' },
    created: 'Diagnostic check',
    text: (row: Json) => row.label,
  },
  {
    kind: 'findings',
    path: 'diagnostics/findings',
    body: { dtc: 'P0301', finding: 'Cylinder 1 misfire under load', system: 'Engine', severity: 'critical', evidence: 'photo' },
    created: 'Cylinder 1 misfire under load',
    text: (row: Json) => row.finding,
  },
  {
    kind: 'parts',
    path: 'diagnostics/parts',
    body: { partSku: 'BP-TC-2101', description: 'Brake pads — front (genuine)', qty: 1, priceHalalas: 42000, stock: 'order', eta: '2 days' },
    created: 'Brake pads — front (genuine)',
    text: (row: Json) => row.desc,
  },
  {
    kind: 'labour',
    path: 'diagnostics/labour',
    body: { task: 'Brake pads & rotors — front', hours: 1.5, rateHalalas: 15000 },
    created: 'Brake pads & rotors — front',
    text: (row: Json) => row.task,
  },
  {
    kind: 'copies',
    path: 'diagnostics/copies',
    body: { recipient: 'Reception', state: 'sent' },
    created: 'Reception',
    text: (row: Json) => row.to,
  },
] as const

/** One entry of RECORDS. Named `RecordOf` because a type named `Record` would
 *  shadow TypeScript's own, and every `Record<…>` above would then resolve to
 *  this one instead of the utility it names. */
type RecordOf = (typeof RECORDS)[number]

async function card(bearer: string, label: string): Promise<string> {
  const res = await call('POST', '/jobs', bearer, {
    customerName: 'Diagnostic Write',
    vehiclePlate: testPlate(), vehicleLabel: 'Toyota Camry 2022',
    service: 'diagnostic',
    complaint: label,
  })
  expect(res.status, res.text).toBe(201)
  return res.body._id as string
}

/** The rows a collection returns, and the server's total. */
async function listed(path: string, bearer: string, query = '') {
  const res = await call('GET', `/${path}${query ? `?${query}` : ''}`, bearer)
  return { rows: (res.body.rows ?? []) as Json[], total: Number(res.body.page?.total ?? 0), status: res.status, text: res.text }
}

const scoped = (path: string, bearer: string, id: string) => listed(path, bearer, `filter[jobCardId]=${id}&pageSize=200`)
const write = (kind: string, bearer: string, id: string, body: unknown) =>
  call('POST', `/job-cards/${id}/diagnostic-${kind}`, bearer, body)

describe('the diagnostic report’s write path', () => {
  let owner: string
  let advisor: string
  let neighbour: string
  let cardA: string
  let cardB: string

  beforeAll(async () => {
    owner = await harness.token('owner')
    advisor = await harness.token('advisor')
    neighbour = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    cardA = await card(owner, 'card A')
    cardB = await card(owner, 'card B')
  })

  it.each(RECORDS)('$kind: creates a record against the card in the URL', async (record: RecordOf) => {
    const res = await write(record.kind, advisor, cardA, record.body)
    expect(res.status, res.text).toBe(201)
    expect(res.body.jobCardId).toBe(cardA)
    expect(record.text(res.body)).toBe(record.created)
    expect(res.body._id ?? res.body.id).toBeTruthy()
  })

  it('returns each record on its own card only, on a fresh read by another user', async () => {
    for (const record of RECORDS) {
      /* Reopened by the owner after the advisor wrote: the card's report holds
       * the record, and every row on it names this card. */
      const own = await scoped(record.path, owner, cardA)
      expect(own.status, record.kind).toBe(200)
      expect(own.rows.map(record.text), record.kind).toContain(record.created)
      for (const row of own.rows) expect(row.jobCardId, record.kind).toBe(cardA)

      /* The job beside it holds none of it. */
      const other = await scoped(record.path, owner, cardB)
      expect(other.rows.map(record.text), `${record.kind} on card B`).not.toContain(record.created)
      for (const row of other.rows) expect(row.jobCardId, record.kind).toBe(cardB)
    }
  })

  it('carries what the write sent: the code, the system, the riyals, the hours', async () => {
    const [finding] = (await scoped('diagnostics/findings', owner, cardA)).rows.filter((row) => row.finding === 'Cylinder 1 misfire under load')
    expect(finding).toMatchObject({ dtc: 'P0301', system: 'Engine', severity: 'critical', evidence: 'photo' })

    const [part] = (await scoped('diagnostics/parts', owner, cardA)).rows.filter((row) => row.desc === 'Brake pads — front (genuine)')
    /* 42000 halalas went in; the row presents riyals, as every money column does. */
    expect(part).toMatchObject({ part: 'BP-TC-2101', qty: 1, price: 420, stock: 'order', eta: '2 days' })

    const [labour] = (await scoped('diagnostics/labour', owner, cardA)).rows.filter((row) => row.task === 'Brake pads & rotors — front')
    expect(labour).toMatchObject({ hrs: 1.5, rate: 150 })
  })

  it('records what was not sent honestly: defaults, a key from the label, a time from the server', async () => {
    const finding = await write('findings', advisor, cardA, { finding: 'Scored rotors' })
    expect(finding.status, finding.text).toBe(201)
    /* No code, no system and no severity were given: the last is the least
     * urgent rung, and the other two are empty rather than invented. */
    expect(finding.body).toMatchObject({ finding: 'Scored rotors', severity: 'advisory', dtc: '', system: '', jobCardId: cardA })

    const part = await write('parts', advisor, cardA, { partSku: 'X-1', description: 'Wiper blade' })
    expect(part.body).toMatchObject({ qty: 1, price: 0, stock: 'in' })

    const stage = await write('stages', advisor, cardA, { role: 'frontdesk', label: 'Request parts pricing' })
    expect(stage.body.id).toBe('request-parts-pricing')
    expect(stage.body.role).toBe('frontdesk')
    expect(stage.body.at).toMatch(/^\d{1,2} [A-Z][a-z]{2} · \d{2}:\d{2}$/)

    const copy = await write('copies', advisor, cardA, { recipient: 'Parts store' })
    expect(copy.body).toMatchObject({ to: 'Parts store', state: 'saved', icon: 'Bell' })
    expect(copy.body.at).toMatch(/^\d{1,2} [A-Z][a-z]{2} · \d{2}:\d{2}$/)
  })

  it('refuses a blank record and writes nothing', async () => {
    const before = (await listed('diagnostics/findings', owner, `filter[jobCardId]=${cardA}`)).total
    const res = await write('findings', advisor, cardA, { finding: '   ' })
    expect(res.status).toBe(400)
    const after = (await listed('diagnostics/findings', owner, `filter[jobCardId]=${cardA}`)).total
    expect(after).toBe(before)
  })

  it('answers 404 for another tenant’s card and writes nothing, for either tenant', async () => {
    const res = await write('findings', neighbour, cardA, { finding: 'Linked across tenants' })
    expect(res.status).toBe(404)
    for (const bearer of [owner, neighbour]) {
      const found = await listed('diagnostics/findings', bearer, 'q=' + encodeURIComponent('Linked across tenants'))
      expect(found.total).toBe(0)
    }
  })

  it('refuses a technician who is not assigned the card, before writing', async () => {
    const technician = await harness.token('technician')
    const res = await write('findings', technician, cardA, { finding: 'Not my job' })
    /* The card is read under the technician's own scope: a job that is not
     * theirs does not exist to them, so there is nothing to record against. */
    expect(res.status).toBe(404)
    const found = await listed('diagnostics/findings', owner, 'q=' + encodeURIComponent('Not my job'))
    expect(found.total).toBe(0)
  })

  it('refuses a role that cannot edit job cards', async () => {
    const outsider = await harness.token('procurement')
    const res = await write('findings', outsider, cardA, { finding: 'Not mine to write' })
    expect(res.status).toBe(403)
  })

  it('audits every create under its own entity', async () => {
    const counts = await harness.handle.db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
      const rows = await tx.execute(
        sql`select entity, count(*)::int as n from audit_log
            where org_id = ${SEED.orgId} and action = 'create'
              and entity in ('diag_stage', 'diag_finding', 'diag_part', 'diag_labour', 'diag_copy')
            group by entity`,
      )
      return [...(rows as unknown as Iterable<{ entity: string; n: number }>)]
    })
    const byEntity = Object.fromEntries(counts.map((row) => [row.entity, row.n]))
    for (const entity of ['diag_stage', 'diag_finding', 'diag_part', 'diag_labour', 'diag_copy']) {
      expect(byEntity[entity], entity).toBeGreaterThan(0)
    }
  })
})
