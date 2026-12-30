/** The Diagnostic Report's five collections, scoped to one job card (0174).
 *
 *  `diag_stages`, `diag_findings`, `diag_parts`, `diag_labour` and
 *  `diag_copies` each carry `job_card_id`, and it is a filterable column, so
 *  the report asks for `?filter[jobCardId]=…` and the database returns that
 *  card's rows alone. Before the link, the screen fetched every row the
 *  organization holds and filtered page one in the browser.
 *
 *  Two job cards in one organization and one in a second, each with its own
 *  records, plus records from before the link existed:
 *
 *    - a card's report holds that card's records and nothing else — including
 *      a record that sits past the first page of the unfiltered list, which a
 *      browser-side filter could never have reached;
 *    - an unlinked historical record appears on no card's report, however
 *      much it resembles that card's records, and is still on file;
 *    - another tenant sees none of it, by card id or by filter, and cannot
 *      link a record to this tenant's card — the composite foreign key
 *      refuses it at the database, whatever scope the writer runs under;
 *    - a role without the module grant is refused the read.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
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
type Org = { orgId: string; branchId: string }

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

const get = (url: string, bearer: string) => call('GET', url, bearer)

/** Each collection: its route, and how the presented row's text is read back. */
const COLLECTIONS = [
  { key: 'diagStages', path: 'diagnostics/stages', text: (row: Json) => row.label },
  { key: 'diagFindings', path: 'diagnostics/findings', text: (row: Json) => row.finding },
  { key: 'diagParts', path: 'diagnostics/parts', text: (row: Json) => row.desc },
  { key: 'diagLabour', path: 'diagnostics/labour', text: (row: Json) => row.task },
  { key: 'diagCopies', path: 'diagnostics/copies', text: (row: Json) => row.to },
] as const
type CollectionKey = (typeof COLLECTIONS)[number]['key']

/** One row of one collection, carrying every not-null column the table has.
 *  `text` fills each, so nothing but the job-card link tells two sets apart. */
function insertRow(key: CollectionKey, id: string, org: Org, jobCardId: string | null, text: string) {
  switch (key) {
    case 'diagStages':
      return sql`insert into diag_stages (id, org_id, branch_id, job_card_id, stage_key, label)
        values (${id}, ${org.orgId}, ${org.branchId}, ${jobCardId}, ${text}, ${text})`
    case 'diagFindings':
      return sql`insert into diag_findings (id, org_id, branch_id, job_card_id, finding)
        values (${id}, ${org.orgId}, ${org.branchId}, ${jobCardId}, ${text})`
    case 'diagParts':
      return sql`insert into diag_parts (id, org_id, branch_id, job_card_id, part_sku, description)
        values (${id}, ${org.orgId}, ${org.branchId}, ${jobCardId}, ${text}, ${text})`
    case 'diagLabour':
      return sql`insert into diag_labour (id, org_id, branch_id, job_card_id, task)
        values (${id}, ${org.orgId}, ${org.branchId}, ${jobCardId}, ${text})`
    default:
      return sql`insert into diag_copies (id, org_id, branch_id, job_card_id, recipient)
        values (${id}, ${org.orgId}, ${org.branchId}, ${jobCardId}, ${text})`
  }
}

/** A job card in an organization, by its owner. */
async function card(bearer: string, label: string): Promise<string> {
  const res = await call('POST', '/jobs', bearer, {
    customerName: 'Diagnostic Scope',
    vehiclePlate: testPlate(), vehicleLabel: 'Toyota Camry 2022',
    service: 'diagnostic',
    complaint: label,
  })
  expect(res.status, res.text).toBe(201)
  return res.body._id as string
}

/** Diagnostic rows written under the organization's own context — there is no
 *  product write path for these tables yet, so these rows are the fixture the
 *  report reads. A null `jobCardId` makes an unlinked row. */
async function rows(org: Org, jobCardId: string | null, from: number, to: number) {
  await harness.handle.db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.org_id', ${org.orgId}, true), set_config('app.scope', 'all', true), set_config('app.user_id', ${SEED.systemUserId}, true)`,
    )
    for (const c of COLLECTIONS) {
      for (let n = from; n <= to; n += 1) {
        await tx.execute(insertRow(c.key, ulid(), org, jobCardId, `${c.key} row ${n}`))
      }
    }
  })
}

/** The rows a collection returns, and the server's total. */
async function listed(path: string, bearer: string, query = ''): Promise<{ rows: Json[]; total: number; status: number; text: string }> {
  const res = await get(`/${path}${query ? `?${query}` : ''}`, bearer)
  return { rows: res.body.rows ?? [], total: res.body.page?.total ?? 0, status: res.status, text: res.text }
}

const scoped = (path: string, bearer: string, id: string) => listed(path, bearer, `filter[jobCardId]=${id}&pageSize=200`)

const ORG: Org = { orgId: SEED.orgId, branchId: SEED.mainBranchId }
const NEIGHBOUR: Org = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }

describe('a job card’s diagnostic report', () => {
  let owner: string
  let neighbour: string
  let cardA: string
  let cardB: string
  let cardC: string

  beforeAll(async () => {
    owner = await harness.token('owner')
    neighbour = await harness.token('owner', { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId })
    cardA = await card(owner, 'card A')
    cardB = await card(owner, 'card B')
    cardC = await card(neighbour, 'card C')
    /* Thirty rows on card A — more than one default page — and three of
     * everything else, so each collection is proven on its own. */
    await rows(ORG, cardA, 1, 30)
    await rows(ORG, cardB, 1, 3)
    await rows(NEIGHBOUR, cardC, 1, 3)
    /* Records from before the link: none names a card, and every one carries
     * the same text as card A's first three — a report that guessed by
     * description would claim them. */
    await rows(ORG, null, 1, 3)
  })

  it.each(COLLECTIONS)('$key: holds the card’s own records and no other card’s', async (c) => {
    const a = await scoped(c.path, owner, cardA)
    expect(a.status, a.text).toBe(200)
    expect(a.total).toBe(30)
    expect(a.rows).toHaveLength(30)
    for (const row of a.rows) expect(row.jobCardId).toBe(cardA)

    const b = await scoped(c.path, owner, cardB)
    expect(b.total).toBe(3)
    for (const row of b.rows) expect(row.jobCardId).toBe(cardB)
  })

  it('finds a record that sits past the first page of the unfiltered list', async () => {
    const findings = COLLECTIONS[1]
    /* Unfiltered, page one holds 25 of the organization's findings — the
     * browser-side filter the screen used to run never saw the rest. */
    const unscoped = await listed(findings.path, owner)
    expect(unscoped.rows).toHaveLength(25)
    expect(unscoped.total).toBeGreaterThan(25)

    /* Scoped, the server's whole set for the card is 30: 25 on page one and
     * the other 5 — including row 30 — on page two. */
    const first = await listed(findings.path, owner, `filter[jobCardId]=${cardA}`)
    expect(first.total).toBe(30)
    expect(first.rows).toHaveLength(25)
    const second = await listed(findings.path, owner, `filter[jobCardId]=${cardA}&page=2`)
    expect(second.rows).toHaveLength(5)
    const seen = [...first.rows, ...second.rows].map(findings.text)
    expect(seen).toContain('diagFindings row 30')
    expect(new Set(seen).size).toBe(30)
    for (const row of [...first.rows, ...second.rows]) expect(row.jobCardId).toBe(cardA)
  })

  it('never shows an unlinked historical record as a card’s, however much it resembles one', async () => {
    for (const c of COLLECTIONS) {
      const everything = await listed(c.path, owner, 'pageSize=200')
      const orphans = everything.rows.filter((row: Json) => row.jobCardId === null)
      /* The unlinked rows are on file — beside the seed's own unlinked rows —
       * and carry card A's own text. */
      expect(orphans.map(c.text)).toEqual(expect.arrayContaining([1, 2, 3].map((n) => `${c.key} row ${n}`)))

      /* …and not one of them is on card A's report, nor on card B's. */
      for (const id of [cardA, cardB]) {
        const report = await scoped(c.path, owner, id)
        expect(report.rows.some((row: Json) => row.jobCardId === null), `${c.key} ${id}`).toBe(false)
        expect(report.total, `${c.key} ${id}`).toBe(id === cardA ? 30 : 3)
      }
    }
  })

  it('holds only this tenant’s records, and another tenant holds only its own', async () => {
    for (const c of COLLECTIONS) {
      /* This tenant cannot reach the neighbour's card by its id. */
      const foreign = await scoped(c.path, owner, cardC)
      expect(foreign.status, c.key).toBe(200)
      expect(foreign.rows, c.key).toEqual([])
      expect(foreign.total, c.key).toBe(0)

      /* And the neighbour's own report holds the neighbour's three and none
       * of this tenant's — by either card id. */
      const own = await scoped(c.path, neighbour, cardC)
      expect(own.total, c.key).toBe(3)
      for (const row of own.rows) expect(row.jobCardId).toBe(cardC)
      for (const id of [cardA, cardB]) {
        expect((await scoped(c.path, neighbour, id)).total, `${c.key} ${id}`).toBe(0)
      }
    }
  })

  it('refuses a diagnostic row that names another tenant’s card, at the database', async () => {
    /* Written on the platform scope, where row-level security would otherwise
     * let the row through: the composite foreign key is what refuses it. */
    const attempt = () =>
      harness.handle.db.transaction(async (tx) => {
        await tx.execute(sql`select set_config('app.scope', 'platform', true)`)
        await tx.execute(
          sql`insert into diag_findings (id, org_id, branch_id, job_card_id, finding)
              values (${ulid()}, ${ORG.orgId}, ${ORG.branchId}, ${cardC}, 'A finding linked across tenants')`,
        )
      })
    /* The driver wraps the database's own refusal; the code underneath is the
     * foreign-key violation (23503). */
    await expect(attempt()).rejects.toMatchObject({ cause: { code: '23503' } })
    /* Nothing was written: this tenant's findings do not include it. */
    const all = await listed('diagnostics/findings', owner, 'pageSize=200')
    expect(all.text).not.toContain('linked across tenants')
  })

  it('is refused to a role without the module grant', async () => {
    const outsider = await harness.token('procurement')
    for (const c of COLLECTIONS) {
      const res = await get(`/${c.path}?filter[jobCardId]=${cardA}`, outsider)
      expect(res.status, c.key).toBe(403)
      expect(res.text).not.toContain('row 1')
    }
  })
})
