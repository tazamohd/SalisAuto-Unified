import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import type { Database } from '../src/db/client'
import { TENANT_REFERENCE_CONSTRAINTS } from '../src/db/tenant-references'
import {
  TenantReferenceOrphanError,
  reportTenantReferenceOrphans,
  validateTenantReferences,
} from '../src/db/tenant-reference-validation'

const catalog = TENANT_REFERENCE_CONSTRAINTS.map((conname) => ({
  conname,
  convalidated: false,
  source_schema: 'public',
  source_table: 'source_table',
  target_schema: 'public',
  target_table: 'target_table',
  source_columns: ['org_id', 'reference_id'],
  target_columns: ['org_id', 'id'],
}))

function fakeDb(execute: (call: number) => Promise<unknown> | unknown) {
  let calls = 0
  const spy = vi.fn(() => execute(++calls))
  return { db: { execute: spy } as unknown as Database, execute: spy }
}

describe('tenant reference operational validation', () => {
  it('covers the complete reviewed integration-test inventory', () => {
    const source = readFileSync(new URL('./fk-tenant-references.test.ts', import.meta.url), 'utf8')
    const reviewed = [...source.matchAll(/conname: '([^']+)'/g)].map((match) => match[1])
    expect([...TENANT_REFERENCE_CONSTRAINTS]).toEqual(reviewed)
  })

  it('stops before every VALIDATE statement when an orphan exists', async () => {
    const { db, execute } = fakeDb((call) => {
      if (call === 1) return catalog
      if (call > 2) return []
      return [{
        row_id: 'orphan-row',
        org_id: 'orphan-org',
        reference_id: 'missing-reference',
        total_count: 1,
      }]
    })

    const rejection = await validateTenantReferences(db).catch((error: unknown) => error)
    expect(rejection).toBeInstanceOf(TenantReferenceOrphanError)
    expect((rejection as TenantReferenceOrphanError).report.orphans).toEqual([{
      constraint: TENANT_REFERENCE_CONSTRAINTS[0],
      table: 'source_table',
      rowId: 'orphan-row',
      orgId: 'orphan-org',
      referenceId: 'missing-reference',
      total: 1,
    }])
    // One catalog read plus one report query per key; no second catalog read or DDL follows an orphan.
    expect(execute).toHaveBeenCalledTimes(1 + TENANT_REFERENCE_CONSTRAINTS.length)
  })

  it('validates the full inventory only after every orphan report is empty', async () => {
    const { db, execute } = fakeDb((call) => (call === 1 || call === TENANT_REFERENCE_CONSTRAINTS.length + 2 ? catalog : []))
    const report = await validateTenantReferences(db)
    expect(report).toEqual({ constraints: 50, alreadyValidated: 0, orphans: [] })
    expect(execute).toHaveBeenCalledTimes(2 + TENANT_REFERENCE_CONSTRAINTS.length * 2)
  })

  it('refuses a mis-shaped key before reading or validating rows', async () => {
    const malformed = catalog.map((row, index) => index === 0 ? { ...row, source_columns: ['reference_id', 'org_id'] } : row)
    const { db, execute } = fakeDb(() => malformed)
    await expect(reportTenantReferenceOrphans(db)).rejects.toThrow('not the reviewed composite')
    expect(execute).toHaveBeenCalledOnce()
  })
})
