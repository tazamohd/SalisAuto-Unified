/** The whole life of a record in a writable collection, run against one
 *  collection at a time: created, read, edited, edited in bulk, exported,
 *  audited and — where the collection allows it — deleted.
 *
 *  `collection-contract.ts` starts from rows the seed carries. Most of the
 *  collections here have none, so this runner creates its own two, which also
 *  lets it read the audit trail from its first entry.
 *
 *  Route patterns are passed in by the caller, as literals, so each suite
 *  names the endpoints it covers. */
import { expect } from 'vitest'
import type { RoleId } from '@salis/contract'
import { OTHER } from './endpoint-fixtures'
import { client, expectStatus } from './route-client'

export interface RecordSpec {
  name: string
  list: string
  one: string
  history: string
  bulkUpdate: string
  export: string
  /** Absent where the collection refuses deletion and is archived instead. */
  bulkDelete?: string
  /** Holds every letter the lifecycle needs but export. */
  writer: RoleId
  /** Holds view, but neither create nor edit. */
  reader: RoleId
  /** Fields the reader is sent as null, because the role may not see them. */
  hiddenFromReader?: readonly string[]
  /** Holds no view grant on the module. */
  outsider: RoleId
  /** Holds view but not delete. */
  cannotDelete: RoleId
  exporter: RoleId
  /** Holds view but not export. */
  cannotExport: RoleId
  /** Two bodies that can stand beside each other. */
  bodies: () => Promise<[Record<string, unknown>, Record<string, unknown>]>
  patch: Record<string, unknown>
}

type Row = Record<string, unknown> & { _id: string; _version: number }
type Api = ReturnType<typeof client>

export async function runRecordContract(api: Api, spec: RecordSpec): Promise<void> {
  const writer = api(spec.writer)
  const [first, second] = await spec.bodies()

  /* Created by the role that may, refused to the one that may only read. */
  expectStatus(await api(spec.reader).post(spec.list, undefined, first), 403)
  const a = expectStatus(await writer.post(spec.list, undefined, first), 201) as Row
  const b = expectStatus(await writer.post(spec.list, undefined, second), 201) as Row
  const ids = [a._id, b._id]

  /* The detail route serves the row the create returned, and the list has both. */
  const hidden = Object.fromEntries((spec.hiddenFromReader ?? []).map((field) => [field, null]))
  expect(expectStatus(await writer.get(spec.one, { id: a._id }), 200), `${spec.name}: detail`).toEqual(a)
  expect(expectStatus(await api(spec.reader).get(spec.one, { id: a._id }), 200), `${spec.name}: detail`).toEqual({
    ...a,
    ...hidden,
  })
  const listed = expectStatus(await writer.get(spec.list, undefined, { query: { pageSize: 200 } }), 200).rows as Row[]
  expect(listed.map((row) => row._id), `${spec.name}: list`).toEqual(expect.arrayContaining(ids))
  expectStatus(await api(spec.outsider).get(spec.one, { id: a._id }), 403)

  await editOne(api, spec, a)
  await editBoth(api, spec, ids)
  await readTrail(api, spec, a._id)
  await exportAll(api, spec)
  if (spec.bulkDelete) await deleteBoth(api, spec, spec.bulkDelete, ids)
}

/** One edit: refused without the grant, hidden from another tenant, refused on
 *  a stale version, and otherwise applied to the named fields only. */
async function editOne(api: Api, spec: RecordSpec, before: Row): Promise<void> {
  const id = before._id
  expectStatus(await api(spec.reader).patch(spec.one, { id }, spec.patch), 403)
  expectStatus(await api(spec.writer, OTHER).patch(spec.one, { id }, spec.patch), 404)
  const after = expectStatus(await api(spec.writer).patch(spec.one, { id }, spec.patch), 200) as Row
  expect(after, `${spec.name}: patched`).toMatchObject(spec.patch)
  expect(after._version).toBeGreaterThan(before._version)
  const stale = { headers: { 'if-match-version': String(before._version) } }
  expectStatus(await api(spec.writer).patch(spec.one, { id }, spec.patch, stale), 409)
}

async function editBoth(api: Api, spec: RecordSpec, ids: string[]): Promise<void> {
  const body = { ids, patch: spec.patch }
  expectStatus(await api(spec.reader).post(spec.bulkUpdate, undefined, body), 403)
  expectStatus(await api(spec.writer, OTHER).post(spec.bulkUpdate, undefined, body), 404)
  const rows = expectStatus(await api(spec.writer).post(spec.bulkUpdate, undefined, body), 200).rows as Row[]
  expect(rows.map((row) => row._id)).toEqual(ids)
  for (const row of rows) expect(row, `${spec.name}: bulk patched`).toMatchObject(spec.patch)
}

/** Every write above is in the record’s own history, oldest first. */
async function readTrail(api: Api, spec: RecordSpec, id: string): Promise<void> {
  const trail = expectStatus(await api(spec.reader).get(spec.history, { id }), 200)
  expect(trail.entityId).toBe(id)
  expect((trail.entries as { action: string }[]).map((entry) => entry.action), `${spec.name}: history`).toEqual([
    'create',
    'update',
    'bulk_update',
  ])
  expectStatus(await api(spec.outsider).get(spec.history, { id }), 403)
  expectStatus(await api(spec.reader, OTHER).get(spec.history, { id }), 404)
}

/** The CSV carries every row in scope, for the roles that hold export. */
async function exportAll(api: Api, spec: RecordSpec): Promise<void> {
  expectStatus(await api(spec.cannotExport).get(spec.export), 403)
  const total = expectStatus(await api(spec.exporter).get(spec.list), 200).page.total as number
  const csv = await api(spec.exporter).get(spec.export)
  expect(csv.status, `${spec.name}: ${csv.text}`).toBe(200)
  expect(String(csv.headers['content-type'])).toContain('text/csv')
  expect(csv.text.split('\r\n').filter((line) => line.length > 0).length - 1, `${spec.name}: export rows`).toBe(total)
}

/** Deleted one at a time, then in bulk: gone from the detail route and the list. */
async function deleteBoth(api: Api, spec: RecordSpec, bulkDelete: string, ids: string[]): Promise<void> {
  const [id, other] = ids as [string, string]
  const writer = api(spec.writer)
  expectStatus(await api(spec.cannotDelete).delete(spec.one, { id }), 403)
  expectStatus(await api(spec.writer, OTHER).delete(spec.one, { id }), 404)
  expectStatus(await writer.delete(spec.one, { id }), 204)
  expectStatus(await writer.get(spec.one, { id }), 404)
  expectStatus(await writer.delete(spec.one, { id }), 404)

  expectStatus(await api(spec.cannotDelete).post(bulkDelete, undefined, { ids: [other] }), 403)
  expect(expectStatus(await writer.post(bulkDelete, undefined, { ids: [other] }), 200)).toEqual({ deleted: 1 })
  const left = expectStatus(await writer.get(spec.list, undefined, { query: { pageSize: 200 } }), 200).rows as Row[]
  for (const gone of ids) expect(left.map((row) => row._id), `${spec.name}: after delete`).not.toContain(gone)
}
