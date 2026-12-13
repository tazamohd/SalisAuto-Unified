/** Payroll periods are real calendar months — item 6 of the MVP fix list
 *  ("a run is labelled 2026-13").
 *
 *  The cause was twofold: the contract's `payrollPeriod` accepted any two
 *  digits as a month, and `hr.test.ts` minted `2026-1${random 0–8}` for its
 *  draft runs. This file pins the fix at each layer:
 *
 *   - `periodInZone` — the period a moment falls in by the org's calendar,
 *     across the December → January boundary, where UTC files the first hours
 *     of a Riyadh new year under the old one;
 *   - the contract — `payrollPeriod` refuses month 00 and 13+;
 *   - the API — creating or re-labelling a run with such a period is a 400,
 *     while December and the following January are both accepted;
 *   - the database — `payroll_runs_period_month_chk` (drizzle/0179) refuses
 *     the row even from a writer that skips the contract;
 *   - the migration — 0179 soft-deletes a draft run with a bad period and its
 *     lines, leaves a posted one frozen, and leaves good rows alone.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import postgres from 'postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { payrollPeriod } from '@salis/contract'
import { periodInZone } from '../src/payroll-period'
import { SEED, startHarness, type Harness } from './harness'

let harness: Harness

const json = (token: string, body?: unknown) => ({
  headers: {
    authorization: `Bearer ${token}`,
    ...(body === undefined ? {} : { 'content-type': 'application/json' }),
  },
  ...(body === undefined ? {} : { payload: body as object }),
})

beforeAll(async () => {
  harness = await startHarness()
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

/* ------------------------------------------------------- periodInZone */

describe('periodInZone across the year end', () => {
  it('files the first hours of a Riyadh new year under January, not December', () => {
    /* 22:30 UTC on 31 Dec is 01:30 on 1 Jan in Riyadh (UTC+3). */
    const newYearInRiyadh = new Date('2026-12-31T22:30:00Z')
    expect(periodInZone(newYearInRiyadh, 'Asia/Riyadh')).toBe('2027-01')
    expect(periodInZone(newYearInRiyadh, 'UTC')).toBe('2026-12')
  })

  it('keeps the last minute of December in December', () => {
    /* 20:59 UTC on 31 Dec is 23:59 in Riyadh. */
    expect(periodInZone(new Date('2026-12-31T20:59:00Z'), 'Asia/Riyadh')).toBe('2026-12')
    expect(periodInZone(new Date('2026-12-31T21:00:00Z'), 'Asia/Riyadh')).toBe('2027-01')
  })

  it('handles the other month boundaries and a zone behind UTC', () => {
    expect(periodInZone(new Date('2027-01-31T21:00:00Z'), 'Asia/Riyadh')).toBe('2027-02')
    expect(periodInZone(new Date('2027-01-01T03:00:00Z'), 'America/New_York')).toBe('2026-12')
  })

  it('only ever produces a month from 01 to 12', () => {
    for (let month = 0; month < 12; month += 1) {
      const period = periodInZone(new Date(Date.UTC(2026, month, 15)), 'Asia/Riyadh')
      expect(period).toBe(`2026-${String(month + 1).padStart(2, '0')}`)
      expect(payrollPeriod.safeParse(period).success).toBe(true)
    }
  })
})

/* ---------------------------------------------------------- contract */

describe('the payrollPeriod contract', () => {
  it('accepts December and the January after it', () => {
    expect(payrollPeriod.safeParse('2026-12').success).toBe(true)
    expect(payrollPeriod.safeParse('2027-01').success).toBe(true)
  })

  it('refuses a month outside 01 to 12 and malformed periods', () => {
    for (const bad of ['2026-13', '2026-00', '2026-18', '2026-1', '2026-012', '26-12', '2026/12']) {
      expect(payrollPeriod.safeParse(bad).success, bad).toBe(false)
    }
  })
})

/* --------------------------------------------------------------- API */

describe('creating payroll runs through the API', () => {
  it('refuses 2026-13 and 2026-00 with a 400', async () => {
    const hr = await harness.token('hr')
    for (const period of ['2026-13', '2026-00']) {
      const res = await harness.app.inject({ method: 'POST', url: '/api/v1/payroll/runs', ...json(hr, { period }) })
      expect(res.statusCode, `${period}: ${res.body}`).toBe(400)
    }
  })

  it('accepts a December run and the next January run as two different periods', async () => {
    const hr = await harness.token('hr')
    const created: string[] = []
    for (const period of ['2033-12', '2034-01']) {
      const res = await harness.app.inject({ method: 'POST', url: '/api/v1/payroll/runs', ...json(hr, { period }) })
      expect(res.statusCode, res.body).toBe(201)
      created.push((res.json() as { period: string }).period)
    }
    expect(created).toEqual(['2033-12', '2034-01'])
  })

  it('refuses re-labelling a draft run to month 13', async () => {
    const hr = await harness.token('hr')
    const res = await harness.app.inject({ method: 'POST', url: '/api/v1/payroll/runs', ...json(hr, { period: '2035-11' }) })
    expect(res.statusCode, res.body).toBe(201)
    const { _id } = res.json() as { _id: string }
    const patch = await harness.app.inject({
      method: 'PATCH',
      url: `/api/v1/payroll/runs/${_id}`,
      ...json(hr, { period: '2035-13' }),
    })
    expect(patch.statusCode, patch.body).toBe(400)
  })
})

/* ---------------------------------------------------------- database */

const MIGRATION = fileURLToPath(new URL('../drizzle/0179_payroll_period_month.sql', import.meta.url))

describe('the payroll_runs_period_month_chk constraint and its migration', () => {
  let admin: postgres.Sql

  beforeAll(() => {
    admin = postgres(harness.env.DATABASE_ADMIN_URL ?? harness.env.DATABASE_URL, { max: 1, onnotice: () => {} })
  })

  afterAll(async () => {
    await admin?.end({ timeout: 5 })
  })

  it('is present and validated on a database that never stored a bad period', async () => {
    const [row] = await admin<{ convalidated: boolean }[]>`
      select convalidated from pg_constraint
      where conname = 'payroll_runs_period_month_chk' and conrelid = 'payroll_runs'::regclass`
    expect(row?.convalidated).toBe(true)
  })

  it('refuses a raw insert of 2026-13 that bypasses the contract', async () => {
    await expect(
      admin.begin(async (tx) => {
        await tx`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true)`
        await tx`insert into payroll_runs (id, org_id, period) values ('01JPERIODCHECK00000000013A', ${SEED.orgId}, '2026-13')`
      }),
    ).rejects.toMatchObject({ code: '23514' })
  })

  it('soft-deletes bad draft runs and their lines, keeps a posted one frozen, and leaves good rows alone', async () => {
    const ids = {
      badDraft: '01JPERIODMIG0000000DRAFT13',
      badPosted: '01JPERIODMIG000000POSTED13',
      goodDraft: '01JPERIODMIG00000000GOOD12',
      line: '01JPERIODMIG000000000LINE1',
    }
    const sentinel = new Error('rollback')
    let observed:
      | {
          runs: { id: string; deleted: boolean }[]
          lineDeleted: boolean
          convalidated: boolean
          forced: boolean[]
        }
      | undefined

    await admin
      .begin(async (tx) => {
        /* Recreate the pre-0179 state: no constraint, then the rows it let in. */
        await tx`alter table payroll_runs drop constraint payroll_runs_period_month_chk`
        await tx`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true)`
        const [employee] = await tx<{ id: string; name: string }[]>`
          select id, name from employees where org_id = ${SEED.orgId} and deleted_at is null limit 1`
        await tx`insert into payroll_runs (id, org_id, period, status) values
          (${ids.badDraft}, ${SEED.orgId}, '2026-13', 'draft'),
          (${ids.badPosted}, ${SEED.orgId}, '2026-14', 'posted'),
          (${ids.goodDraft}, ${SEED.orgId}, '2036-12', 'draft')`
        await tx`insert into payroll_lines (id, org_id, payroll_run_id, employee_id, employee_name, gross_halalas, net_halalas)
          values (${ids.line}, ${SEED.orgId}, ${ids.badDraft}, ${employee!.id}, ${employee!.name}, 1000, 1000)`
        /* Clear the tenant context so the migration runs the way migrate.ts
         * runs it: as the owner, with no org set. */
        await tx`select set_config('app.org_id', '', true), set_config('app.scope', '', true)`

        for (const statement of readFileSync(MIGRATION, 'utf8').split('--> statement-breakpoint')) {
          await tx.unsafe(statement)
        }

        await tx`select set_config('app.org_id', ${SEED.orgId}, true), set_config('app.scope', 'all', true)`
        const runs = await tx<{ id: string; deleted: boolean }[]>`
          select id, deleted_at is not null as deleted from payroll_runs
          where id in (${ids.badDraft}, ${ids.badPosted}, ${ids.goodDraft}) order by id`
        const [line] = await tx<{ deleted: boolean }[]>`
          select deleted_at is not null as deleted from payroll_lines where id = ${ids.line}`
        const [constraint] = await tx<{ convalidated: boolean }[]>`
          select convalidated from pg_constraint
          where conname = 'payroll_runs_period_month_chk' and conrelid = 'payroll_runs'::regclass`
        const forced = await tx<{ relforcerowsecurity: boolean }[]>`
          select relforcerowsecurity from pg_class where relname in ('payroll_runs', 'payroll_lines')`
        observed = {
          runs: [...runs],
          lineDeleted: line?.deleted ?? false,
          convalidated: constraint?.convalidated ?? true,
          forced: forced.map((f) => f.relforcerowsecurity),
        }
        throw sentinel
      })
      .catch((error: unknown) => {
        if (error !== sentinel) throw error
      })

    expect(observed).toBeDefined()
    const byId = Object.fromEntries(observed!.runs.map((r) => [r.id, r.deleted]))
    expect(byId[ids.badDraft]).toBe(true)
    expect(byId[ids.badPosted]).toBe(false)
    expect(byId[ids.goodDraft]).toBe(false)
    expect(observed!.lineDeleted).toBe(true)
    /* A posted bad run remains, so the constraint stays NOT VALID — still
     * enforced on every new write. */
    expect(observed!.convalidated).toBe(false)
    /* FORCE row security is back on both tables. */
    expect(observed!.forced).toEqual([true, true])
  })

  it('left nothing behind: the constraint is back and validated', async () => {
    const [row] = await admin<{ convalidated: boolean }[]>`
      select convalidated from pg_constraint
      where conname = 'payroll_runs_period_month_chk' and conrelid = 'payroll_runs'::regclass`
    expect(row?.convalidated).toBe(true)
  })
})
