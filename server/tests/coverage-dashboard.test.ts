/** Endpoint coverage — the `dashboard` module's generic routes for widget
 *  preferences and notifications.
 *
 *  Both are collections in `routes/collections.ts` gated on `dashboard`: every
 *  operating role holds `ved` on it, `owner`/`manager`/`accountant`/
 *  `superadmin` add `x`, and `supplier`/`customer` hold nothing.
 *
 *  - `dashboard-widgets` is read-only through the generic router (writes are
 *    the upsert in `routes/dashboard-widgets.ts`), so its detail read and its
 *    export are what this file pins.
 *  - `notifications` is writable; the bulk update and bulk delete had no test.
 *    `read` is a boolean the writer translates into a server-stamped `readAt`,
 *    never a timestamp a client may set — asserted here too.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { SEED, startHarness, type Harness } from './harness'
import { auditFor, client, expectStatus } from './route-client'

let harness: Harness
let api: ReturnType<typeof client>
const OTHER = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }

type Row = Record<string, unknown> & { _id: string; _version: number }

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

/* ======================================================= dashboard widgets */

describe('dashboard widget preferences — detail and export', () => {
  async function prefFor(widgetKey: string, enabled: boolean, position: number): Promise<Row> {
    const reply = await harness.app.inject({
      method: 'PUT',
      url: `/api/v1/dashboard-widgets/${widgetKey}`,
      headers: { authorization: `Bearer ${await harness.token('advisor')}`, 'content-type': 'application/json' },
      payload: { enabled, position },
    })
    expect([200, 201], reply.body).toContain(reply.statusCode)
    return reply.json() as Row
  }

  it('GET /dashboard-widgets/:id serves the stored preference; supplier 403; cross-tenant 404', async () => {
    const pref = await prefFor('invoice-aging', false, 4)
    const read = expectStatus(await api('technician').get('/api/v1/dashboard-widgets/:id', { id: pref._id }), 200) as Row
    expect(read._id).toBe(pref._id)
    expect(read.widgetKey).toBe('invoice-aging')
    expect(read.enabled).toBe(false)
    expect(read.position).toBe(4)
    /* The detail is the row the list serves. */
    const listed = expectStatus(await api('owner').get('/api/v1/dashboard-widgets'), 200) as { rows: Row[] }
    expect(listed.rows).toContainEqual(read)

    expectStatus(await api('supplier').get('/api/v1/dashboard-widgets/:id', { id: pref._id }), 403)
    expectStatus(await api('customer').get('/api/v1/dashboard-widgets/:id', { id: pref._id }), 403)
    expectStatus(await api('owner', OTHER).get('/api/v1/dashboard-widgets/:id', { id: pref._id }), 404)
    expectStatus(await api('owner').get('/api/v1/dashboard-widgets/:id', { id: '01JZZZZZZZZZZZZZZZZZZZZZZZ' }), 404)
  })

  it('GET /dashboard-widgets/export ships every preference as CSV for owner and audits it; advisor (ved, no x) 403', async () => {
    await prefFor('active-jobs', true, 1)
    const total = (expectStatus(await api('owner').get('/api/v1/dashboard-widgets'), 200) as { page: { total: number } }).page.total
    expect(total).toBeGreaterThanOrEqual(2)
    const csv = await api('owner').get('/api/v1/dashboard-widgets/export')
    expect(csv.status, csv.text).toBe(200)
    expect(String(csv.headers['content-type'])).toContain('text/csv')
    expect(String(csv.headers['content-disposition'])).toContain('dashboard_widget_pref-')
    const lines = csv.text.split('\r\n').filter((line) => line.length > 0)
    expect(lines.length - 1).toBe(total)
    expect(lines[0]).toContain('widgetKey')
    expect(csv.text).toContain('active-jobs')

    const audit = await api('owner').get('/api/v1/audit-log', undefined, { query: { limit: 200, q: 'export' } })
    expect(audit.status, audit.text).toBe(200)
    expect(
      (audit.body.entries as { action: string; entity: string }[]).some(
        (entry) => entry.action === 'export' && entry.entity === 'dashboard_widget_pref',
      ),
    ).toBe(true)

    expectStatus(await api('advisor').get('/api/v1/dashboard-widgets/export'), 403)
    expectStatus(await api('supplier').get('/api/v1/dashboard-widgets/export'), 403)
  })
})

/* =========================================================== notifications */

describe('notifications — bulk routes', () => {
  async function twoNotifications(): Promise<Row[]> {
    const listed = expectStatus(await api('advisor').get('/api/v1/notifications', undefined, { query: { pageSize: 200 } }), 200) as {
      rows: Row[]
    }
    const unread = listed.rows.filter((row) => row.read === false)
    expect(unread.length, 'the seed carries unread notifications').toBeGreaterThanOrEqual(2)
    return unread
  }

  it('POST /notifications/bulk-update marks every row read with a server-stamped readAt; supplier 403; 404 cross-tenant; 400 on a bad patch', async () => {
    const [a, b] = await twoNotifications()
    const ids = [a!._id, b!._id]
    expectStatus(await api('supplier').post('/api/v1/notifications/bulk-update', undefined, { ids, patch: { read: true } }), 403)
    expectStatus(await api('owner', OTHER).post('/api/v1/notifications/bulk-update', undefined, { ids, patch: { read: true } }), 404)
    expectStatus(await api('advisor').post('/api/v1/notifications/bulk-update', undefined, { ids, patch: { severity: 'loud' } }), 400)
    expectStatus(await api('advisor').post('/api/v1/notifications/bulk-update', undefined, { ids, patch: { title: '' } }), 400)
    expectStatus(await api('advisor').post('/api/v1/notifications/bulk-update', undefined, { ids }), 400)
    /* Refused attempts moved nothing. */
    const still = expectStatus(await api('advisor').get('/api/v1/notifications/:id', { id: a!._id }), 200) as Row
    expect(still.read).toBe(false)
    expect(still._version).toBe(a!._version)

    const startedAt = Date.now() - 5_000
    const updated = expectStatus(
      await api('advisor').post('/api/v1/notifications/bulk-update', undefined, {
        ids,
        /* `readAt` is not input: the writer derives it from `read`. */
        patch: { read: true, readAt: '2000-01-01T00:00:00.000Z' },
      }),
      200,
    ) as { rows: Row[] }
    expect(updated.rows.map((r) => r._id)).toEqual(ids)
    for (const [index, row] of updated.rows.entries()) {
      const prior = index === 0 ? a! : b!
      expect(row.read).toBe(true)
      expect(new Date(String(row.readAt)).getTime()).toBeGreaterThanOrEqual(startedAt)
      expect(row.title).toBe(prior.title)
      expect(row.severity).toBe(prior.severity)
      expect(row._version).toBeGreaterThan(prior._version)
      const reread = expectStatus(await api('advisor').get('/api/v1/notifications/:id', { id: row._id }), 200) as Row
      expect(reread.read).toBe(true)
      expect(await auditFor(api('owner'), row._id, 'bulk_update')).toHaveLength(1)
    }

    /* And back to unread: readAt clears rather than going stale. */
    const unread = expectStatus(
      await api('advisor').post('/api/v1/notifications/bulk-update', undefined, { ids: [a!._id], patch: { read: false } }),
      200,
    ) as { rows: Row[] }
    expect(unread.rows[0]!.read).toBe(false)
    expect(unread.rows[0]!.readAt).toBeNull()
  })

  it('POST /notifications/bulk-delete dismisses rows for a role with dashboard:d; customer 403; 404 cross-tenant; 400 on a bad body', async () => {
    const [a, b] = await twoNotifications()
    expectStatus(await api('customer').post('/api/v1/notifications/bulk-delete', undefined, { ids: [a!._id] }), 403)
    expectStatus(await api('supplier').post('/api/v1/notifications/bulk-delete', undefined, { ids: [a!._id] }), 403)
    expectStatus(await api('owner', OTHER).post('/api/v1/notifications/bulk-delete', undefined, { ids: [a!._id] }), 404)
    expectStatus(await api('advisor').post('/api/v1/notifications/bulk-delete', undefined, { ids: [] }), 400)

    expect(expectStatus(await api('advisor').post('/api/v1/notifications/bulk-delete', undefined, { ids: [a!._id] }), 200)).toEqual({
      deleted: 1,
    })
    expectStatus(await api('advisor').get('/api/v1/notifications/:id', { id: a!._id }), 404)
    expectStatus(await api('advisor').get('/api/v1/notifications/:id', { id: b!._id }), 200)
    const listed = expectStatus(await api('advisor').get('/api/v1/notifications', undefined, { query: { pageSize: 200 } }), 200) as {
      rows: Row[]
    }
    expect(listed.rows.map((r) => r._id)).not.toContain(a!._id)
    expect(await auditFor(api('owner'), a!._id, 'bulk_delete')).toHaveLength(1)
    /* Already dismissed: a second delete finds nothing. */
    expectStatus(await api('advisor').post('/api/v1/notifications/bulk-delete', undefined, { ids: [a!._id] }), 404)
  })
})
