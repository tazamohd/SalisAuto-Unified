/** MM-01 (N03): the driver master record.
 *
 *  The behaviour these tests pin down, in one line each:
 *
 *  - a driver is a **roster entry**, not an account: the table carries no
 *    credential of any kind, and that is asserted against the live schema
 *    rather than left to review;
 *  - the **licence is required**, because a driver whose expiry nobody
 *    recorded is a driver nobody can warn;
 *  - the **assigned vehicle is resolved by the server** from the vehicle
 *    register, and a vehicle that is not there is a 404 — the label and the
 *    plate are never taken from the body;
 *  - the **licence state is derived on read** — valid, expiring, expired — and
 *    it says what the recorded date says, nothing more;
 *  - a **duplicate licence in the same tenant is a 409**, on the licence
 *    field;
 *  - the collection is **gated on the `vehicles` module**: a role that may
 *    only read it cannot add a driver, and a customer-portal login (which
 *    holds `c` on `vehicles` for its own car) is refused by row-level
 *    security, because a roster entry is not a customer portal's business;
 *  - the **licence and iqama go only to roles that may change vehicles**: every
 *    other reader gets the roster without them, on every path;
 *  - one tenant's roster is **not another tenant's** to read.
 */
import { describe, expect, it } from 'vitest'
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { startHarness, SEED, type Harness } from './harness'
import { asPlatform, requester } from './workshop-ops-b-helpers'

/** A vehicle in the register, to assign a driver to. */
async function aVehicle(harness: Harness, plate = 'MM01-TEST'): Promise<string> {
  const id = ulid()
  await asPlatform(harness, (tx) =>
    tx.execute(sql`
      insert into vehicles (id, org_id, branch_id, plate, make_model)
      values (${id}, ${SEED.orgId}, ${SEED.mainBranchId}, ${plate}, 'MM-01 Fixture')
    `),
  )
  return id
}

/** A licence number no other test in this file uses. */
function aLicence(): string {
  return `D-${ulid().slice(-7)}`
}

describe('the driver master record (MM-01)', () => {
  it('holds no credential: the table has no password, token or sign-in column', async () => {
    const harness = await startHarness()
    const columns = await asPlatform(harness, async (tx) => {
      const result = (await tx.execute(sql`
        select column_name from information_schema.columns
        where table_schema = 'public' and table_name = 'drivers'
      `)) as unknown as { column_name: string }[]
      return result.map((row) => String(row.column_name))
    })
    expect(columns.length).toBeGreaterThan(0)
    /* A driver is a person on the roster. Anything that could let that person
     * sign in, or be signed in, does not belong on this table — and the
     * assertion is against the live schema so a later "just add a password
     * column" fails here rather than in review. */
    for (const forbidden of [
      'password',
      'password_hash',
      'passwordHash',
      'token',
      'email',
      'username',
      'otp',
      'mfa_secret',
      'last_login',
    ]) {
      expect(columns, `drivers.${forbidden} must not exist`).not.toContain(forbidden)
    }
    await harness.close()
  })

  it('adds a driver and reads it back', async () => {
    const harness = await startHarness()
    const api = requester(harness.app)
    const token = await harness.token('advisor')
    const licence = aLicence()

    const created = await api.post('/drivers', token, {
      name: 'Ahmed Al-Rashid',
      licenceNumber: licence,
      licenceExpiresOn: '2030-06-30',
      phone: '+966500000001',
    })
    expect(created.statusCode, created.body).toBe(201)
    const driver = created.json()
    expect(driver.name).toBe('Ahmed Al-Rashid')
    expect(driver.licenceNumber).toBe(licence)
    expect(driver.licenceExpiresOn).toBe('2030-06-30')
    expect(driver.status).toBe('active')
    /* The label and the plate are the server's to fill; a driver added with no
     * vehicle has neither. */
    expect(driver.vehicleLabel).toBeNull()
    expect(driver.vehiclePlate).toBeNull()

    const list = await api.get('/drivers', token)
    expect(list.statusCode).toBe(200)
    expect(list.json().rows.map((r: { licenceNumber: string }) => r.licenceNumber)).toContain(licence)

    const one = await api.get(`/drivers/${driver._id}`, token)
    expect(one.statusCode).toBe(200)
    expect(one.json().licenceNumber).toBe(licence)

    await harness.close()
  })

  it('refuses a driver with no licence expiry, because nobody could warn them', async () => {
    const harness = await startHarness()
    const api = requester(harness.app)
    const token = await harness.token('advisor')

    const created = await api.post('/drivers', token, {
      name: 'Ahmed Al-Rashid',
      licenceNumber: aLicence(),
    })
    /* 400, not 422: the body never matched the schema, so no domain rule was
     * consulted — the convention `docs/api.md` draws. */
    expect(created.statusCode).toBe(400)
    expect(created.json().error.field).toBe('licenceExpiresOn')

    await harness.close()
  })

  it('resolves the assigned vehicle from the register, and refuses one that is not there', async () => {
    const harness = await startHarness()
    const api = requester(harness.app)
    const token = await harness.token('advisor')
    const vehicleId = await aVehicle(harness)

    const created = await api.post('/drivers', token, {
      name: 'Omar Al-Ghamdi',
      licenceNumber: aLicence(),
      licenceExpiresOn: '2030-01-31',
      vehicleId,
    })
    expect(created.statusCode, created.body).toBe(201)
    /* Read from the vehicle row, never from the body. */
    expect(created.json().vehicleLabel).toBe('MM-01 Fixture · MM01-TEST')
    expect(created.json().vehiclePlate).toBe('MM01-TEST')

    const missing = await api.post('/drivers', token, {
      name: 'Omar Al-Ghamdi',
      licenceNumber: aLicence(),
      licenceExpiresOn: '2030-01-31',
      vehicleId: ulid(),
    })
    expect(missing.statusCode).toBe(404)

    await harness.close()
  })

  it('derives the licence state from the date, on read', async () => {
    const harness = await startHarness()
    const api = requester(harness.app)
    const token = await harness.token('advisor')

    const soon = new Date()
    soon.setUTCDate(soon.getUTCDate() + 5)
    const expired = new Date()
    expired.setUTCDate(expired.getUTCDate() - 5)

    const expiring = await api.post('/drivers', token, {
      name: 'Sara Al-Mutairi',
      licenceNumber: aLicence(),
      licenceExpiresOn: soon.toISOString().slice(0, 10),
    })
    expect(expiring.statusCode, expiring.body).toBe(201)
    expect(expiring.json().licenceState).toBe('expiring')
    expect(expiring.json().licenceDaysRemaining).toBe(5)

    const lapsed = await api.post('/drivers', token, {
      name: 'Nasser Al-Dosari',
      licenceNumber: aLicence(),
      licenceExpiresOn: expired.toISOString().slice(0, 10),
    })
    expect(lapsed.statusCode, lapsed.body).toBe(201)
    expect(lapsed.json().licenceState).toBe('expired')
    expect(lapsed.json().licenceDaysRemaining).toBe(-5)

    /* The expiry day itself is still inside the term: a licence that runs out
     * today has not run out today. */
    const today = await api.post('/drivers', token, {
      name: 'Fatima Al-Zahrani',
      licenceNumber: aLicence(),
      licenceExpiresOn: new Date().toISOString().slice(0, 10),
    })
    expect(today.json().licenceState).toBe('expiring')
    expect(today.json().licenceDaysRemaining).toBe(0)

    await harness.close()
  })

  it('refuses the same licence twice in one tenant, on the licence field', async () => {
    const harness = await startHarness()
    const api = requester(harness.app)
    const token = await harness.token('advisor')
    const licence = aLicence()

    const first = await api.post('/drivers', token, {
      name: 'Ahmed Al-Rashid',
      licenceNumber: licence,
      licenceExpiresOn: '2030-06-30',
    })
    expect(first.statusCode).toBe(201)

    const second = await api.post('/drivers', token, {
      name: 'Someone Else',
      licenceNumber: licence,
      licenceExpiresOn: '2030-06-30',
    })
    expect(second.statusCode).toBe(409)
    expect(second.json().error.field).toBe('licenceNumber')

    await harness.close()
  })

  it('gates the roster on the vehicles module', async () => {
    const harness = await startHarness()
    const api = requester(harness.app)
    /* A technician may read the fleet, and may not write to it. */
    const technician = await harness.token('technician')

    const refused = await api.post('/drivers', technician, {
      name: 'Ahmed Al-Rashid',
      licenceNumber: aLicence(),
      licenceExpiresOn: '2030-06-30',
    })
    expect(refused.statusCode).toBe(403)

    /* And a customer-portal login — which holds `c` on `vehicles` for its own
     * car — is refused by row-level security: a roster entry is not the
     * portal's business, and the `self` scope may not touch this table. */
    const customer = await harness.token('customer')
    const customerWrite = await api.post('/drivers', customer, {
      name: 'Portal User',
      licenceNumber: aLicence(),
      licenceExpiresOn: '2030-06-30',
    })
    expect(customerWrite.statusCode).toBe(403)

    await harness.close()
  })

  it('gives the licence and iqama only to the staff who keep them', async () => {
    const harness = await startHarness()
    const api = requester(harness.app)
    const licence = aLicence()
    const iqama = `IQ-${ulid().slice(-8)}`
    const name = `Papers ${ulid().slice(-6)}`
    const expiry = new Date(Date.now() + 400 * 86_400_000).toISOString().slice(0, 10)
    const created = await api.post('/drivers', await harness.token('advisor'), {
      name,
      licenceNumber: licence,
      licenceExpiresOn: expiry,
      iqamaNumber: iqama,
      iqamaExpiresOn: expiry,
    })
    expect(created.statusCode, created.body).toBe(201)
    const id = created.json()._id as string
    const search = (q: string) => `/drivers?q=${encodeURIComponent(q)}`

    for (const role of ['owner', 'manager', 'advisor', 'frontdesk'] as const) {
      const token = await harness.token(role)
      const one = (await api.get(`/drivers/${id}`, token)).json()
      expect(one, role).toMatchObject({ licenceNumber: licence, iqamaNumber: iqama, licenceState: 'valid' })
      expect((await api.get(search(licence), token)).json().rows, role).toHaveLength(1)
      expect((await api.get('/drivers?sort=licenceExpiresOn:asc', token)).statusCode, role).toBe(200)
    }

    for (const role of ['technician', 'qc', 'accountant', 'callcenter'] as const) {
      const token = await harness.token(role)
      const one = await api.get(`/drivers/${id}`, token)
      expect(one.statusCode, role).toBe(200)
      expect(one.json(), role).toMatchObject({
        name,
        licenceNumber: null,
        licenceExpiresOn: null,
        licenceState: null,
        licenceDaysRemaining: null,
        iqamaNumber: null,
        iqamaExpiresOn: null,
        iqamaState: null,
        iqamaDaysRemaining: null,
      })
      const list = await api.get(search(name), token)
      expect(list.json().rows, role).toHaveLength(1)
      const history = await api.get(`/drivers/${id}/history`, token)
      const exported = await api.get(`/drivers/export?q=${encodeURIComponent(name)}`, token)
      for (const answer of [one, list, history, exported]) {
        expect(answer.body, role).not.toContain(licence)
        expect(answer.body, role).not.toContain(iqama)
        expect(answer.body, role).not.toContain(expiry)
      }
      /* Neither a search nor an order may confirm what is not shown. */
      expect((await api.get(search(licence), token)).json().rows, role).toHaveLength(0)
      expect((await api.get('/drivers?sort=licenceExpiresOn:asc', token)).statusCode, role).toBe(403)
    }

    await harness.close()
  })

  it('keeps one tenant\'s roster out of another tenant\'s', async () => {
    const harness = await startHarness()
    const api = requester(harness.app)
    const advisor = await harness.token('advisor')
    const licence = aLicence()

    const created = await api.post('/drivers', advisor, {
      name: 'Ahmed Al-Rashid',
      licenceNumber: licence,
      licenceExpiresOn: '2030-06-30',
    })
    expect(created.statusCode).toBe(201)

    const otherOrg = await harness.token('advisor', { orgId: ulid(), branchId: null })
    const list = await api.get('/drivers', otherOrg)
    expect(list.statusCode).toBe(200)
    expect(list.json().rows).toHaveLength(0)

    const one = await api.get(`/drivers/${created.json()._id}`, otherOrg)
    expect(one.statusCode).toBe(404)

    await harness.close()
  })
})
