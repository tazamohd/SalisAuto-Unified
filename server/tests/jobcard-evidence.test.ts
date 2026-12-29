/** The job card's evidence and its moves: inspection findings and their media,
 *  the customer's delivery sign-off, the health-check report built from them,
 *  and the transition / assignment / appointment-conversion actions.
 *
 *  Evidence is the thing a customer dispute turns on, so each piece is checked
 *  for what was stored (bytes streamed back unchanged, severity and notes as
 *  written), who may change or remove it (technician edits, cannot delete),
 *  and that another tenant cannot reach it even by id.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { SEED, startHarness, type Harness } from './harness'
import { recordBefore } from './stage-records'
import { auditFor, client, expectStatus, fill } from './route-client'
import { testPlate } from './plates'

let harness: Harness
let api: ReturnType<typeof client>

const OTHER = { orgId: SEED.otherOrgId, branchId: SEED.otherBranchId }
const BOUNDARY = '----gv1EvidenceBoundary'
/* A real 1×1 PNG, so a byte-for-byte comparison means something. */
const PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8cfc0f01f0005000201a5f3d3a90000000049454e44ae426082',
  'hex',
)

beforeAll(async () => {
  harness = await startHarness()
  api = client(harness)
}, 120_000)

afterAll(async () => {
  await harness?.close()
})

async function upload(
  pattern: string,
  params: Record<string, string>,
  role: 'manager' | 'technician' | 'owner',
  mime: string,
  query = '',
  overrides = {},
) {
  const url = `${fill(pattern, params)}${query}`
  const token = await harness.token(role, overrides)
  const payload = Buffer.concat([
    Buffer.from(
      `--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="evidence.png"\r\nContent-Type: ${mime}\r\n\r\n`,
    ),
    PNG,
    Buffer.from(`\r\n--${BOUNDARY}--\r\n`),
  ])
  const response = await harness.app.inject({
    method: 'POST',
    url,
    headers: { authorization: `Bearer ${token}`, 'content-type': `multipart/form-data; boundary=${BOUNDARY}` },
    payload,
  })
  return { status: response.statusCode, body: response.json() as Record<string, unknown> & { _id: string }, text: response.body }
}

async function newJob(customerName = 'Evidence Customer') {
  return expectStatus(
    await api('manager').post('/api/v1/jobs', undefined, {
      customerName,
      vehiclePlate: testPlate(), vehicleLabel: 'Kia Sportage 2021',
      service: 'inspection',
    }),
    201,
  ) as { _id: string; id: string; stage: string }
}

async function finding(jobId: string, item: string, severity = 'monitor') {
  return expectStatus(
    await api('manager').post('/api/v1/job-cards/:id/inspection-findings', { id: jobId }, {
      category: 'Brakes',
      item,
      severity,
      internalNote: 'Measured 3mm',
      customerNote: 'Pads are wearing',
    }),
    201,
  ) as { _id: string; severity: string }
}

describe('inspection findings', () => {
  it('reads, bulk-escalates and bulk-removes findings; advisor edits but cannot delete', async () => {
    const job = await newJob()
    const a = await finding(job._id, 'Front pads')
    const b = await finding(job._id, 'Rear pads')
    const read = await api('advisor').get('/api/v1/inspection-findings/:id', { id: a._id })
    expect(expectStatus(read, 200)).toMatchObject({ jobCardId: job._id, severity: 'monitor', item: 'Front pads' })
    /* A technician's scope is their own assigned jobs: this one is not theirs. */
    expectStatus(await api('technician').get('/api/v1/inspection-findings/:id', { id: a._id }), 404)

    const escalated = await api('advisor').post('/api/v1/inspection-findings/bulk-update', undefined, {
      ids: [a._id, b._id],
      patch: { severity: 'urgent', internalNote: 'Re-measured 1.5mm', jobCardId: '01JZZZZZZZZZZZZZZZZZZZZZZZ' },
    })
    const rows = expectStatus(escalated, 200).rows as { severity: string; internalNote: string; jobCardId: string }[]
    expect(rows.map((row) => [row.severity, row.internalNote, row.jobCardId])).toEqual([
      ['urgent', 'Re-measured 1.5mm', job._id],
      ['urgent', 'Re-measured 1.5mm', job._id],
    ])

    expectStatus(await api('advisor').post('/api/v1/inspection-findings/bulk-delete', undefined, { ids: [b._id] }), 403)
    expect(expectStatus(await api('manager').post('/api/v1/inspection-findings/bulk-delete', undefined, { ids: [b._id] }), 200))
      .toEqual({ deleted: 1 })
    expectStatus(await api('manager').get('/api/v1/inspection-findings/:id', { id: b._id }), 404)
    expectStatus(await api('owner', OTHER).get('/api/v1/inspection-findings/:id', { id: a._id }), 404)
  })

  it('builds the health-check report from the live findings only', async () => {
    const job = await newJob('Report Customer')
    const keep = await finding(job._id, 'Tyres', 'attention')
    const gone = await finding(job._id, 'Wipers', 'ok')
    expectStatus(await api('manager').post('/api/v1/inspection-findings/bulk-delete', undefined, { ids: [gone._id] }), 200)

    const report = expectStatus(await api('manager').get('/api/v1/jobs/:id/health-check-report', { id: job.id }), 200)
    const serialised = JSON.stringify(report)
    expect(serialised).toContain(keep._id)
    expect(serialised).not.toContain(gone._id)
    /* The report is for the customer: the shop-only note stays out of it. */
    expect(serialised).not.toContain('Measured 3mm')
    expectStatus(await api('owner', OTHER).get('/api/v1/jobs/:id/health-check-report', { id: job._id }), 404)
  })
})

describe('inspection media', () => {
  it('stores the photo, streams the same bytes back, and takes annotations', async () => {
    const job = await newJob()
    const f = await finding(job._id, 'Rotor scoring')
    const uploaded = await upload('/api/v1/inspection-findings/:id/media', { id: f._id }, 'technician', 'image/png', '?stage=after')
    /* The technician is not assigned to this job, so RLS hides the finding. */
    expect(uploaded.status, uploaded.text).toBe(404)
    const created = await upload('/api/v1/inspection-findings/:id/media', { id: f._id }, 'manager', 'image/png', '?stage=after')
    expect(created.status, created.text).toBe(201)
    const media = created.body
    expect(media).toMatchObject({ kind: 'photo', stage: 'after', findingId: f._id })

    const read = await api('manager').get('/api/v1/inspection-media/:id', { id: media._id })
    expect(expectStatus(read, 200)._id).toBe(media._id)
    const listed = expectStatus(
      await api('manager').get('/api/v1/inspection-media', undefined, { query: { 'filter[findingId]': f._id } }),
      200,
    ).rows as { _id: string }[]
    expect(listed.map((row) => row._id)).toContain(media._id)

    const file = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/inspection-media/${media._id}/file`,
      headers: { authorization: `Bearer ${await harness.token('manager')}` },
    })
    expect(file.statusCode).toBe(200)
    expect(file.headers['content-type']).toBe('image/png')
    expect(Buffer.compare(file.rawPayload, PNG)).toBe(0)
    expectStatus(await api('owner', OTHER).get('/api/v1/inspection-media/:id/file', { id: media._id }), 404)

    const annotated = await api('manager').post('/api/v1/inspection-media/bulk-update', undefined, {
      ids: [media._id],
      patch: { annotations: [{ type: 'arrow', x: 0.1, y: 0.2, x2: 0.5, y2: 0.5, color: 'blue' }] },
    })
    expect(expectStatus(annotated, 200).rows[0].annotations).toEqual([
      { type: 'arrow', x: 0.1, y: 0.2, x2: 0.5, y2: 0.5, color: 'blue' },
    ])
    /* Off-brand colours are not an annotation the contract accepts. */
    expectStatus(
      await api('manager').post('/api/v1/inspection-media/bulk-update', undefined, {
        ids: [media._id],
        patch: { annotations: [{ type: 'box', x: 0, y: 0, color: 'red' }] },
      }),
      400,
    )

    expect(expectStatus(await api('manager').post('/api/v1/inspection-media/bulk-delete', undefined, { ids: [media._id] }), 200))
      .toEqual({ deleted: 1 })
    expectStatus(await api('manager').get('/api/v1/inspection-media/:id/file', { id: media._id }), 404)
  })
})

describe('delivery sign-off', () => {
  it('captures one signature per job, streams it back, and edits only the checklist and odometer', async () => {
    const job = await newJob('Signing Customer')
    const wrongType = await upload('/api/v1/job-cards/:id/delivery-signoff', { id: job._id }, 'manager', 'image/jpeg')
    expect(wrongType.status, wrongType.text).toBe(400)

    const signed = await upload('/api/v1/job-cards/:id/delivery-signoff', { id: job._id }, 'manager', 'image/png')
    expect(signed.status, signed.text).toBe(201)
    expect(signed.body).toMatchObject({ jobCardId: job._id, signedByName: 'Signing Customer' })
    const twice = await upload('/api/v1/job-cards/:id/delivery-signoff', { id: job._id }, 'manager', 'image/png')
    expect(twice.status, twice.text).toBe(409)

    const read = await api('advisor').get('/api/v1/delivery-signoffs/:id', { id: signed.body._id })
    expect(expectStatus(read, 200).url).toBe(`delivery-signoffs/${signed.body._id}/signature`)
    const bytes = await harness.app.inject({
      method: 'GET',
      url: `/api/v1/delivery-signoffs/${signed.body._id}/signature`,
      headers: { authorization: `Bearer ${await harness.token('advisor')}` },
    })
    expect(Buffer.compare(bytes.rawPayload, PNG)).toBe(0)
    expectStatus(await api('owner', OTHER).get('/api/v1/delivery-signoffs/:id/signature', { id: signed.body._id }), 404)

    const edited = await api('manager').post('/api/v1/delivery-signoffs/bulk-update', undefined, {
      ids: [signed.body._id],
      patch: { odometerOut: 48_210, checklist: { keysReturned: true, cleaned: true }, signedByName: 'Someone Else' },
    })
    const [row] = expectStatus(edited, 200).rows as { odometerOut: number; signedByName: string; checklist: Record<string, boolean> }[]
    expect(row).toMatchObject({ odometerOut: 48_210, signedByName: 'Signing Customer' })
    expect(row!.checklist).toMatchObject({ keysReturned: true, cleaned: true })
    expect(await auditFor(api('owner'), signed.body._id, 'bulk_update')).toHaveLength(1)

    expectStatus(await api('technician').post('/api/v1/delivery-signoffs/bulk-delete', undefined, { ids: [signed.body._id] }), 403)
    expect(expectStatus(await api('manager').post('/api/v1/delivery-signoffs/bulk-delete', undefined, { ids: [signed.body._id] }), 200))
      .toEqual({ deleted: 1 })
    expectStatus(await api('advisor').get('/api/v1/delivery-signoffs/:id', { id: signed.body._id }), 404)
  })
})

describe('job card actions', () => {
  it('moves a job only along the stage machine and assigns it within the tenant', async () => {
    const job = await newJob()
    expectStatus(await api('manager').post('/api/v1/jobs/:id/transition', { id: job._id }, { to: 'repair' }), 422)
    const moved = await api('manager').post('/api/v1/jobs/:id/transition', { id: job._id }, {
      to: 'inspection',
      ...(await recordBefore(harness.app, await harness.token('manager'), String(job._id), 'inspection')),
    })
    expect(expectStatus(moved, 200).stage).toBe('inspection')
    expectStatus(await api('parts').post('/api/v1/jobs/:id/transition', { id: job._id }, { to: 'estimate' }), 403)

    const [tech] = expectStatus(await api('manager').get('/api/v1/technicians'), 200).rows as { _id: string }[]
    const assigned = await api('manager').post('/api/v1/jobs/:id/assign', { id: job._id }, { techId: tech!._id })
    expect(expectStatus(assigned, 200).assignedTechId).toBe(tech!._id)
    expectStatus(await api('manager').post('/api/v1/jobs/:id/assign', { id: job._id }, { techId: 'not-a-ulid' }), 400)

    const history = expectStatus(await api('manager').get('/api/v1/jobs/:id/history', { id: job._id }), 200)
    expect(history.entityId).toBe(job._id)
    expect((history.entries as unknown[]).length).toBeGreaterThanOrEqual(3)
  })

  it('turns an appointment into one job card, once', async () => {
    const [appointment] = expectStatus(await api('frontdesk').get('/api/v1/appointments'), 200).rows as {
      _id: string
      cust: string
    }[]
    const converted = await api('manager').post('/api/v1/appointments/:id/job-card', { id: appointment!._id }, {
      service: 'maintenance',
    })
    const job = expectStatus(converted, 201)
    expect(job).toMatchObject({ appointmentId: appointment!._id, cust: appointment!.cust, stage: 'checkin' })
    expectStatus(
      await api('manager').post('/api/v1/appointments/:id/job-card', { id: appointment!._id }, { service: 'maintenance' }),
      409,
    )
    /* Needs jobcards:c and appointments:e; qc holds neither. */
    expectStatus(
      await api('qc').post('/api/v1/appointments/:id/job-card', { id: appointment!._id }, { service: 'maintenance' }),
      403,
    )
  })

  it('exports job cards to accountant (view + export) but not to advisor', async () => {
    const ok = await api('accountant').get('/api/v1/jobs/export')
    expect(ok.status, ok.text).toBe(200)
    expectStatus(await api('advisor').get('/api/v1/jobs/export'), 403)
    for (const path of ['/api/v1/inspection-findings/export', '/api/v1/inspection-media/export', '/api/v1/delivery-signoffs/export']) {
      expect((await api('accountant').get(path)).status, path).toBe(200)
      expectStatus(await api('advisor').get(path), 403)
    }
  })
})
