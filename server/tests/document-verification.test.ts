/** GV-02: vehicle and driver documents, and the verification hook.
 *
 *  The behaviour these tests pin down, in one line each:
 *
 *  - a document that nobody has checked is **unverified**, with no source
 *    behind it;
 *  - a staff member's own check marks it `verified` or `failed`, and cannot
 *    do so without saying why;
 *  - that check is **audited** — the act, the actor and the reason land in the
 *    same transaction as the change;
 *  - the official check is **refused, explicitly**: 503, the contract's
 *    `external_dependency_unavailable`, a reason in both languages, and the
 *    document left exactly as it was;
 *  - a document from another tenant is a 404, and a document of the wrong kind
 *    for its subject is refused.
 *
 *  The vehicle and the driver record are inserted directly, the way
 *  `vehicle-health.test.ts` inserts its fixtures — this route reads records
 *  other features own.
 */
import { describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { auditLog, vehicleDriverDocuments } from '../src/db/schema'
import { startHarness, SEED, type Harness } from './harness'
import { asPlatform, requester } from './workshop-ops-b-helpers'

/** A vehicle to file documents against. */
async function aVehicle(harness: Harness, plate = 'GV02-TEST'): Promise<string> {
  const id = ulid()
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into vehicles (id, org_id, branch_id, plate, make_model)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${plate}, 'GV-02 Fixture')
    `),
  )
  return id
}

/** A person to file driver documents against. */
async function aDriver(harness: Harness, name = 'GV-02 Driver'): Promise<string> {
  const id = ulid()
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into customers (id, org_id, branch_id, name, phone)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${name}, ${`9${ulid().slice(-9)}`})
    `),
  )
  return id
}

describe('vehicle and driver documents (GV-02)', () => {
  it('records a document unverified, because nobody has checked it yet', async () => {
    const harness = await startHarness()
    const api = requester(harness.app)
    const token = await harness.token('advisor')
    const vehicleId = await aVehicle(harness)

    const created = await api.post('/vehicle-driver-documents', token, {
      subject: 'vehicle',
      subjectId: vehicleId,
      documentType: 'registration',
      referenceNumber: 'REG-9911',
    })
    expect(created.statusCode, created.body).toBe(201)

    const res = await api.get(`/vehicle-driver-documents?vehicleId=${vehicleId}`, token)
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.documents).toHaveLength(1)
    const doc = body.documents[0]
    expect(doc.subject).toBe('vehicle')
    expect(doc.documentType).toBe('registration')
    expect(doc.referenceNumber).toBe('REG-9911')
    expect(doc.subjectLabel).toBe('GV02-TEST')
    /* The heart of it: unverified, and nothing behind it. */
    expect(doc.verificationStatus).toBe('unverified')
    expect(doc.verificationSource).toBeNull()
    expect(doc.verifiedAt).toBeNull()
    expect(doc.verifiedBy).toBeNull()
    expect(doc.verificationNote).toBeNull()
    expect(body.byStatus).toEqual({ unverified: 1, verified: 0, failed: 0 })

    /* The list also says the official check cannot be run, and why. */
    expect(body.officialVerification.available).toBe(false)
    expect(body.officialVerification.code).toBe('external_dependency_unavailable')
    expect(body.officialVerification.port).toBe('DocumentVerifier')
    expect(body.officialVerification.message.en).toBeTruthy()
    expect(body.officialVerification.message.ar).toBeTruthy()

    await harness.close()
  })

  it('marks a document verified by hand, with the reason, and audits it', async () => {
    const harness = await startHarness()
    const api = requester(harness.app)
    const token = await harness.token('advisor')
    const vehicleId = await aVehicle(harness)

    const created = await api.post('/vehicle-driver-documents', token, {
      subject: 'vehicle',
      subjectId: vehicleId,
      documentType: 'insurance',
      referenceNumber: 'POL-4477',
    })
    expect(created.statusCode).toBe(201)
    const docId = created.json()._id
    expect(created.json().verificationStatus).toBe('unverified')

    const verified = await api.post(`/vehicle-driver-documents/${docId}/verify`, token, {
      outcome: 'verified',
      note: 'Original policy card seen, cover valid to the expiry printed on it.',
    })
    expect(verified.statusCode, verified.body).toBe(200)
    const doc = verified.json()
    expect(doc.verificationStatus).toBe('verified')
    expect(doc.verificationSource).toBe('manual')
    expect(doc.verifiedAt).toBeTruthy()
    expect(doc.verifiedBy).toBeTruthy()
    expect(doc.verificationNote).toBe('Original policy card seen, cover valid to the expiry printed on it.')
    expect(doc.referenceNumber).toBe('POL-4477')

    /* The audit trail: the act, with the reason, in the same transaction. */
    const trail = await asPlatform(harness, (tx) =>
      tx.select().from(auditLog).where(sql`entity_id = ${docId}`),
    )
    const entry = trail.find((row) => row.entity === 'vehicle_driver_document' && row.action === 'update')
    expect(entry).toBeTruthy()
    expect(entry?.reason).toBe('Original policy card seen, cover valid to the expiry printed on it.')

    await harness.close()
  })

  it('will not mark a document verified without saying why', async () => {
    const harness = await startHarness()
    const api = requester(harness.app)
    const token = await harness.token('advisor')
    const vehicleId = await aVehicle(harness)

    const created = await api.post('/vehicle-driver-documents', token, {
      subject: 'vehicle',
      subjectId: vehicleId,
      documentType: 'inspection',
    })
    const docId = created.json()._id

    const res = await api.post(`/vehicle-driver-documents/${docId}/verify`, token, {
      outcome: 'verified',
    })
    expect(res.statusCode).toBe(400)
    expect(res.json().error.code).toBe('bad_request')

    /* And the document is still unverified: a refused check changes nothing. */
    const list = await api.get(`/vehicle-driver-documents?vehicleId=${vehicleId}`, token)
    const doc = list.json().documents.find((row: { _id: string }) => row._id === docId)
    expect(doc.verificationStatus).toBe('unverified')
    expect(doc.verificationSource).toBeNull()

    await harness.close()
  })

  it('records a failed check as a failure, not as an error', async () => {
    const harness = await startHarness()
    const api = requester(harness.app)
    const token = await harness.token('advisor')
    const vehicleId = await aVehicle(harness)

    const created = await api.post('/vehicle-driver-documents', token, {
      subject: 'vehicle',
      subjectId: vehicleId,
      documentType: 'registration',
    })
    const docId = created.json()._id

    const res = await api.post(`/vehicle-driver-documents/${docId}/verify`, token, {
      outcome: 'failed',
      note: 'Registration card expired two months ago; the number does not match the vehicle.',
    })
    expect(res.statusCode, res.body).toBe(200)
    expect(res.json().verificationStatus).toBe('failed')
    expect(res.json().verificationSource).toBe('manual')
    expect(res.json().verifiedAt).toBeTruthy()

    await harness.close()
  })

  it('files a driver document against the person, and lists it beside the car', async () => {
    const harness = await startHarness()
    const api = requester(harness.app)
    const token = await harness.token('advisor')
    const driverId = await aDriver(harness, 'Salem Al-Harbi')

    const created = await api.post('/vehicle-driver-documents', token, {
      subject: 'driver',
      subjectId: driverId,
      documentType: 'iqama',
      referenceNumber: 'IQ-7788',
    })
    expect(created.statusCode, created.body).toBe(201)
    expect(created.json().subjectLabel).toBe('Salem Al-Harbi')

    const list = await api.get(`/vehicle-driver-documents?customerId=${driverId}`, token)
    expect(list.statusCode).toBe(200)
    expect(list.json().documents).toHaveLength(1)
    expect(list.json().documents[0].documentType).toBe('iqama')
    expect(list.json().documents[0].verificationStatus).toBe('unverified')

    await harness.close()
  })

  it("keeps a driver's papers to roles that may change vehicles", async () => {
    const harness = await startHarness()
    const api = requester(harness.app)
    const advisor = await harness.token('advisor')
    const driverId = await aDriver(harness)
    const filed = await api.post('/vehicle-driver-documents', advisor, {
      subject: 'driver',
      subjectId: driverId,
      documentType: 'driving_licence',
      referenceNumber: 'DL-PRIVATE-1',
    })
    expect(filed.statusCode, filed.body).toBe(201)

    for (const role of ['technician', 'qc', 'accountant', 'callcenter'] as const) {
      const token = await harness.token(role)
      expect((await api.get(`/vehicle-driver-documents?customerId=${driverId}`, token)).statusCode, role).toBe(403)
      const all = await api.get('/vehicle-driver-documents', token)
      expect(all.statusCode, role).toBe(200)
      expect(all.json().documents.filter((d: { subject: string }) => d.subject === 'driver'), role).toEqual([])
      expect(all.body, role).not.toContain('DL-PRIVATE-1')
    }
    expect((await api.get('/vehicle-driver-documents', advisor)).body).toContain('DL-PRIVATE-1')

    await harness.close()
  })

  it('refuses the official check explicitly, and invents nothing', async () => {
    const harness = await startHarness()
    const api = requester(harness.app)
    const token = await harness.token('advisor')
    const vehicleId = await aVehicle(harness)

    const created = await api.post('/vehicle-driver-documents', token, {
      subject: 'vehicle',
      subjectId: vehicleId,
      documentType: 'registration',
    })
    const docId = created.json()._id

    const res = await api.post(`/vehicle-driver-documents/${docId}/verify-official`, token, {})
    expect(res.statusCode).toBe(503)
    const error = res.json().error
    expect(error.code).toBe('external_dependency_unavailable')
    expect(error.messages?.en).toBeTruthy()
    expect(error.messages?.ar).toBeTruthy()

    /* Nothing was written: no source, no time, no note. */
    const list = await api.get(`/vehicle-driver-documents?vehicleId=${vehicleId}`, token)
    const doc = list.json().documents.find((row: { _id: string }) => row._id === docId)
    expect(doc.verificationStatus).toBe('unverified')
    expect(doc.verificationSource).toBeNull()
    expect(doc.verifiedAt).toBeNull()

    /* And no audit row claims an authority was asked. */
    const trail = await asPlatform(harness, (tx) =>
      tx.select().from(auditLog).where(sql`entity_id = ${docId}`),
    )
    expect(trail.filter((row) => row.action === 'update')).toHaveLength(0)

    await harness.close()
  })

  it('refuses a document that does not belong to the subject it was filed against', async () => {
    const harness = await startHarness()
    const api = requester(harness.app)
    const token = await harness.token('advisor')
    const vehicleId = await aVehicle(harness)
    const driverId = await aDriver(harness)

    /* A driving licence is a person's paper, not a car's. */
    const wrong = await api.post('/vehicle-driver-documents', token, {
      subject: 'vehicle',
      subjectId: vehicleId,
      documentType: 'driving_licence',
    })
    expect(wrong.statusCode).toBe(400)
    expect(wrong.json().error.code).toBe('bad_request')

    /* And a registration card is not a person's paper. */
    const alsoWrong = await api.post('/vehicle-driver-documents', token, {
      subject: 'driver',
      subjectId: driverId,
      documentType: 'registration',
    })
    expect(alsoWrong.statusCode).toBe(400)

    await harness.close()
  })

  it('refuses a subject that does not exist, and a second document of the same kind', async () => {
    const harness = await startHarness()
    const api = requester(harness.app)
    const token = await harness.token('advisor')
    const vehicleId = await aVehicle(harness)

    /* A well-formed ULID (first character 0–7) that names nothing: a malformed
     * id would be refused 400 at the schema before existence is ever asked. */
    const missing = await api.post('/vehicle-driver-documents', token, {
      subject: 'vehicle',
      subjectId: '01ZZZZZZZZZZZZZZZZZZZZZZZZ',
      documentType: 'registration',
    })
    expect(missing.statusCode).toBe(404)

    const ok = await api.post('/vehicle-driver-documents', token, {
      subject: 'vehicle',
      subjectId: vehicleId,
      documentType: 'insurance',
    })
    expect(ok.statusCode).toBe(201)

    const again = await api.post('/vehicle-driver-documents', token, {
      subject: 'vehicle',
      subjectId: vehicleId,
      documentType: 'insurance',
    })
    expect(again.statusCode).toBe(409)

    await harness.close()
  })

  it("keeps another tenant's document out of reach", async () => {
    const harness = await startHarness()
    const api = requester(harness.app)
    const token = await harness.token('advisor')
    const vehicleId = await aVehicle(harness)

    /* A document that belongs to a different organisation. */
    const other = await asPlatform(harness, async (tx) => {
      const [row] = await tx
        .insert(vehicleDriverDocuments)
        .values({
          id: 'docOtherTenant0000000001',
          orgId: SEED.otherOrgId,
          subject: 'vehicle',
          subjectId: vehicleId,
          documentType: 'registration',
        })
        .returning()
      return row
    })
    expect(other.orgId).not.toBe(SEED.orgId)

    const res = await api.post(`/vehicle-driver-documents/${other.id}/verify`, token, {
      outcome: 'verified',
      note: 'Should not be reachable from another tenant.',
    })
    expect(res.statusCode).toBe(404)

    const list = await api.get(`/vehicle-driver-documents?vehicleId=${vehicleId}`, token)
    expect(list.json().documents).toHaveLength(0)

    await harness.close()
  })

  it('refuses a role that has no business reading documents', async () => {
    const harness = await startHarness()
    const api = requester(harness.app)

    const res = await api.get('/vehicle-driver-documents', await harness.token('parts'))
    expect(res.statusCode).toBe(403)

    await harness.close()
  })
})
