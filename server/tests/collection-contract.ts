/** The generic collection contract, run against one collection at a time.
 *
 *  `routes/collections.ts` gives every writable collection the same record,
 *  bulk-update and bulk-delete routes; this is the behaviour each must show,
 *  stated once so a table in the calling suite can name the collection, the
 *  roles either side of its grants and a patch that is meaningful for it:
 *
 *  - a role without edit/delete is refused with 403 and nothing moves;
 *  - a bulk update applies the patch to every named row, bumps each version,
 *    writes one `bulk_update` audit row per record — and leaves every other
 *    presented field exactly as it was (a partial patch must not reset a
 *    defaulted column such as a money value to its default);
 *  - another tenant's id is 404, never 403, and poisons the whole batch;
 *  - a bulk delete is soft: the rows leave detail reads and the list.
 *
 *  Route patterns are passed in by the caller, as literals, so each suite
 *  names the endpoints it covers.
 */
import { expect } from 'vitest'
import type { RoleId } from '@salis/contract'
import { SEED } from './harness'
import { auditFor, client, expectStatus } from './route-client'

export interface CollectionSpec {
  name: string
  list: string
  one: string
  bulkUpdate: string
  bulkDelete: string
  export: string
  editor: RoleId
  /** Holds view (or nothing) on the module but not edit. */
  cannotEdit: RoleId
  deleter: RoleId
  /** Holds view (or edit) but not delete. */
  cannotDelete: RoleId
  exporter: RoleId
  /** Holds view but not export. */
  cannotExport: RoleId
  patch: Record<string, unknown>
  /** Presented fields the patch must produce. */
  expected: Record<string, unknown>
  /** Presented fields the patch may legitimately move besides `expected`
   *  (derived timestamps, the formatted twin of a patched number). */
  alsoChanges?: string[]
  /** Rows to use, when the list's first two are not suitable. */
  pick?: (rows: Row[]) => Row[]
}

type Row = Record<string, unknown> & { _id: string; _version: number }

const OTHER = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }
const PLUMBING = new Set(['_version', '_updatedAt'])

export async function runCollectionContract(api: ReturnType<typeof client>, spec: CollectionSpec): Promise<void> {
  const listed = expectStatus(await api(spec.editor).get(spec.list, undefined, { query: { pageSize: 50 } }), 200)
    .rows as Row[]
  /* Export first, while the seed is untouched: gated on export, and complete. */
  const total = (expectStatus(await api(spec.exporter).get(spec.list), 200) as { page: { total: number } }).page.total
  const csv = await api(spec.exporter).get(spec.export)
  expect(csv.status, `${spec.name}: ${csv.text}`).toBe(200)
  expect(csv.text.split('\r\n').filter((line) => line.length > 0).length - 1, `${spec.name}: export rows`).toBe(total)
  expectStatus(await api(spec.cannotExport).get(spec.export), 403)

  const [a, b] = spec.pick ? spec.pick(listed) : listed
  expect(a && b, `${spec.name}: the seed must carry two rows to operate on`).toBeTruthy()
  const ids = [a!._id, b!._id]
  const before = await Promise.all(ids.map(async (id) => expectStatus(await api(spec.editor).get(spec.one, { id }), 200) as Row))

  /* Refused without the grant, and nothing moved. */
  expectStatus(await api(spec.cannotEdit).post(spec.bulkUpdate, undefined, { ids, patch: spec.patch }), 403)
  expect((expectStatus(await api(spec.editor).get(spec.one, { id: ids[0]! }), 200) as Row)._version).toBe(before[0]!._version)

  /* Another tenant — the same role, so the grant is not what refuses it —
   * cannot see these rows: 404, never 403. */
  expectStatus(await api(spec.editor, OTHER).get(spec.one, { id: ids[0]! }), 404)
  expectStatus(await api(spec.editor, OTHER).post(spec.bulkUpdate, undefined, { ids, patch: spec.patch }), 404)

  /* The update itself. */
  const updated = expectStatus(await api(spec.editor).post(spec.bulkUpdate, undefined, { ids, patch: spec.patch }), 200)
    .rows as Row[]
  expect(updated.map((row) => row._id)).toEqual(ids)
  const moved = new Set([...Object.keys(spec.expected), ...(spec.alsoChanges ?? []), ...PLUMBING])
  for (const [index, row] of updated.entries()) {
    const prior = before[index]!
    expect(row, `${spec.name}: patched fields`).toMatchObject(spec.expected)
    expect(row._version, `${spec.name}: version`).toBeGreaterThan(prior._version)
    for (const [key, value] of Object.entries(prior)) {
      if (moved.has(key)) continue
      expect(row[key], `${spec.name}: "${key}" must survive a patch that does not name it`).toEqual(value)
    }
    /* Persisted, not just echoed. */
    const reread = expectStatus(await api(spec.editor).get(spec.one, { id: row._id }), 200) as Row
    expect(reread).toMatchObject(spec.expected)
    expect(reread._version).toBe(row._version)
    expect(await auditFor(api('owner'), row._id, 'bulk_update')).toHaveLength(1)
  }

  /* Delete: refused without the grant, then soft for the role that holds it. */
  expectStatus(await api(spec.cannotDelete).post(spec.bulkDelete, undefined, { ids: [ids[1]!] }), 403)
  expect(expectStatus(await api(spec.deleter).post(spec.bulkDelete, undefined, { ids: [ids[1]!] }), 200)).toEqual({
    deleted: 1,
  })
  expectStatus(await api(spec.editor).get(spec.one, { id: ids[1]! }), 404)
  const after = expectStatus(await api(spec.editor).get(spec.list, undefined, { query: { pageSize: 200 } }), 200)
    .rows as Row[]
  expect(after.map((row) => row._id)).not.toContain(ids[1])
  expect(after.map((row) => row._id)).toContain(ids[0])
  expect(await auditFor(api('owner'), ids[1]!, 'bulk_delete')).toHaveLength(1)
}

export interface ReadSpec {
  name: string
  list: string
  one: string
  export: string
  reader: RoleId
  /** Holds no view grant on the module. */
  cannotView: RoleId
  exporter: RoleId
  /** Holds view but not export. */
  cannotExport: RoleId
  /** The record id, when the list does not present one (`services` rows are
   *  `[icon, label]` tuples). */
  idOf?: () => Promise<string>
}

/** The read half of the collection contract, for read-only collections:
 *
 *  - the detail route serves exactly the row the list serves;
 *  - a role without view is 403; the same reader in another tenant is 404;
 *  - the export is gated on export, not view, and carries every row in scope
 *    — as many data lines as the list's total — not just the first page. */
export async function runReadContract(api: ReturnType<typeof client>, spec: ReadSpec): Promise<void> {
  const listed = expectStatus(await api(spec.reader).get(spec.list), 200) as {
    rows: (Row | unknown[])[]
    page: { total: number }
  }
  expect(listed.rows.length, `${spec.name}: the seed must carry a row`).toBeGreaterThan(0)
  const first = listed.rows[0]!
  const id = spec.idOf ? await spec.idOf() : (first as Row)._id

  const body = expectStatus(await api(spec.reader).get(spec.one, { id }), 200)
  if (spec.idOf) {
    expect(listed.rows, `${spec.name}: the detail is one of the listed rows`).toContainEqual(body)
  } else {
    expect(body, `${spec.name}: detail and list present the same row`).toEqual(first)
  }

  expectStatus(await api(spec.cannotView).get(spec.one, { id }), 403)
  expectStatus(await api(spec.reader, OTHER).get(spec.one, { id }), 404)

  const csv = await api(spec.exporter).get(spec.export)
  expect(csv.status, `${spec.name}: ${csv.text}`).toBe(200)
  expect(String(csv.headers['content-type'])).toContain('text/csv')
  const lines = csv.text.split('\r\n').filter((line) => line.length > 0)
  expect(lines.length - 1, `${spec.name}: export rows = rows in scope`).toBe(listed.page.total)
  expectStatus(await api(spec.cannotExport).get(spec.export), 403)
}
