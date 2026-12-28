/** The Saudi plate format on the API (audit C6): a plate that is new or changed
 *  is an ordinary Saudi one, or the caller says it is another kind. Pinned here:
 *  both spellings of a plate are one car, a car already on file is never turned
 *  away, an unchanged plate is not re-judged, and imports are left alone. The
 *  format itself is pinned in `packages/contract/test/plates.test.ts`. */
import { sql } from 'drizzle-orm'
import { ulid } from 'ulid'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { PLATE_FORMAT_REFUSAL, PLATE_FORMAT_REFUSAL_AR } from '@salis/contract/rules'
import { asPlatform, call, SEED, startKit, type Kit } from './crm-loyalty-kit'

let kit: Kit
let advisor: string

beforeAll(async () => {
  kit = await startKit()
  advisor = await kit.token('advisor')
}, 120_000)

afterAll(async () => {
  await kit?.close()
})

/** A car saved before the format was asked for, however it was written. */
async function savedCar(plate: string, orgId: string = SEED.orgId, branchId: string = SEED.mainBranchId): Promise<string> {
  const id = ulid()
  await asPlatform(
    kit,
    sql`insert into vehicles (id, org_id, branch_id, plate, make_model)
        values (${id}, ${orgId}, ${branchId}, ${plate}, 'Toyota Camry')`,
  )
  return id
}

const addCar = (plate: string, more: Record<string, unknown> = {}) =>
  call(kit.app, 'POST', '/vehicles', advisor, { plate, makeModel: 'Toyota Camry', ...more })

let hour = 6
const book = (plate: string, more: Record<string, unknown> = {}) => {
  hour += 1
  return call(kit.app, 'POST', '/appointments', advisor, {
    scheduledDate: new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10),
    timeLabel: `${hour > 12 ? hour - 12 : hour}:00 ${hour >= 12 ? 'PM' : 'AM'}`,
    startMinute: hour * 60,
    durationMins: 30,
    customerName: 'Plate Test',
    vehicleLabel: 'Toyota Camry',
    plate,
    serviceLabel: 'Oil change',
    bay: 'Plate Bay',
    ...more,
  })
}

const openCard = (vehiclePlate: string, more: Record<string, unknown> = {}) =>
  call(kit.app, 'POST', '/jobs', advisor, {
    customerName: 'Plate Test',
    vehicleLabel: 'Toyota Camry',
    service: 'repair',
    odometerKm: 1000,
    vehiclePlate,
    ...more,
  })

const refused = (field: string) => ({
  error: {
    code: 'bad_request',
    field,
    message: PLATE_FORMAT_REFUSAL,
    messages: { en: PLATE_FORMAT_REFUSAL, ar: PLATE_FORMAT_REFUSAL_AR },
  },
})

const vehicleOf = async (jobId: string) =>
  (await asPlatform<{ vehicle_id: string | null }>(kit, sql`select vehicle_id from job_cards where id = ${jobId}`))[0]?.vehicle_id

describe('a new plate', () => {
  it('that is not a Saudi one is refused with the reason, on the box it was typed in', async () => {
    const car = await addCar('AUDITTEST 99999')
    expect(car.status).toBe(400)
    expect(car.body).toMatchObject(refused('plate'))
    const booking = await book('ABC 1234')
    expect(booking.status).toBe(400)
    expect(booking.body).toMatchObject(refused('plate'))
    const card = await openCard('ABJ 12345')
    expect(card.status).toBe(400)
    expect(card.body).toMatchObject(refused('vehiclePlate'))
  })

  it('is taken as it is written when the caller says it is another kind, and the choice is not kept', async () => {
    const car = await addCar('DXB A 54321', { plateOther: true })
    expect(car.status, car.raw).toBe(201)
    expect(car.body).toMatchObject({ plate: 'DXB A 54321' })
    expect(car.body).not.toHaveProperty('plateOther')
    expect((await book('CD 12 345', { plateOther: true })).status).toBe(201)
    expect((await openCard('TEMP 778899', { plateOther: true })).status).toBe(201)
    expect((await addCar('AB', { plateOther: true })).status).toBe(400)
  })

  it('is one car in both alphabets and both orders', async () => {
    const first = await addCar('ابح ١٢٣٤')
    expect(first.status, first.raw).toBe(201)
    expect(first.body).toMatchObject({ plate: 'ABJ 1234' })
    for (const again of ['ABJ 1234', '1234 abj', '١٢٣٤ أبح']) {
      const second = await addCar(again)
      expect(second.status).toBe(409)
      expect(second.body).toMatchObject({ error: { code: 'conflict', field: 'plate' } })
    }
    const card = await openCard('١٢٣٤ ا ب ح')
    expect(card.status, card.raw).toBe(201)
    expect(await vehicleOf(card.body._id)).toBe(first.body._id)
  })

  it('is found in the lists whichever way it is typed', async () => {
    const latin = await addCar('HNU 6101')
    const arabic = await savedCar('ه ن و ٦١٠٢')
    const ids = async (path: string, q: string) =>
      ((await call(kit.app, 'GET', `${path}?q=${encodeURIComponent(q)}`, advisor)).body.rows as { _id: string }[]).map((row) => row._id)
    expect(await ids('/vehicles', 'هنو ٦١٠١')).toEqual([latin.body._id])
    expect(await ids('/vehicles', 'HNU 6102')).toEqual([arabic])
    const booking = await book('هنو ٦١٠١')
    expect(await ids('/appointments', 'هنو 6101')).toEqual([booking.body._id])
  })

  it('belongs to one organization: the neighbour’s same plate does not block it', async () => {
    await savedCar('KSA 7001', SEED.otherOrgId, SEED.otherBranchId)
    expect((await addCar('KSA 7001')).status).toBe(201)
  })
})

describe('a plate already on file', () => {
  it('in Arabic letters is the same car as its Latin form', async () => {
    const id = await savedCar('د ر س ٤٥٦٧')
    expect((await addCar('DRS 4567')).status).toBe(409)
    const card = await openCard('DRS 4567')
    expect(card.status, card.raw).toBe(201)
    expect(await vehicleOf(card.body._id)).toBe(id)
  })

  it('that does not follow the format still books in and opens a job card', async () => {
    const id = await savedCar('AUDIT 0001')
    expect((await book('AUDIT 0001')).status).toBe(201)
    const card = await openCard('audit-0001')
    expect(card.status, card.raw).toBe(201)
    expect(await vehicleOf(card.body._id)).toBe(id)
  })

  it('is left alone while it is unchanged, and judged when it changes', async () => {
    const id = await savedCar('AUDIT 0003')
    const edit = await call(kit.app, 'PATCH', `/vehicles/${id}`, advisor, { plate: 'AUDIT 0003', mileageKm: 1200 })
    expect(edit.status, edit.raw).toBe(200)
    expect(edit.body).toMatchObject({ plate: 'AUDIT 0003' })
    const changed = await call(kit.app, 'PATCH', `/vehicles/${id}`, advisor, { plate: 'AUDIT 0004' })
    expect(changed.status).toBe(400)
    expect(changed.body).toMatchObject(refused('plate'))
    const corrected = await call(kit.app, 'PATCH', `/vehicles/${id}`, advisor, { plate: '3003 kls' })
    expect(corrected.status, corrected.raw).toBe(200)
    expect(corrected.body).toMatchObject({ plate: 'KLS 3003' })
  })

  it('on a booking does not stop the booking being changed', async () => {
    const made = await book('OLD STYLE 1', { plateOther: true })
    const edit = await call(kit.app, 'PATCH', `/appointments/${made.body._id}`, advisor, { plate: 'OLD STYLE 1', notes: 'Call first' })
    expect(edit.status, edit.raw).toBe(200)
  })
})

describe('plate equivalence is enforced by the database (0219)', () => {
  const canon = async (value: string) =>
    (await asPlatform<{ k: string | null }>(kit, sql`select public.salis_plate_canon(${value}) as k`))[0]?.k

  it('gives one canonical key to every spelling of an ordinary plate, and the plain key to anything else', async () => {
    for (const spelling of ['ABJ 1234', 'ابح ١٢٣٤', '1234 abj', '١٢٣٤ أبح', 'ABJ-1234', 'ABJ 1234\u200f']) {
      expect(await canon(spelling), spelling).toBe('ABJ1234')
    }
    expect(await canon('AUDIT 0001')).toBe('AUDIT0001')
    expect(await canon('TEMP 778899')).toBe('TEMP778899')
  })

  it('refuses the Latin spelling of a car held in Arabic in a branch the caller cannot see', async () => {
    /* A car saved before the one written form, in the second branch. An
     * advisor scoped to the main branch cannot see it, so the request's own
     * lookup misses it; the database guard is what refuses the second car. */
    const arabic = 'س ص ع ٥٤٠١'
    await savedCar(arabic, SEED.orgId, SEED.secondBranchId)
    const branchAdvisor = await kit.token('advisor', { branchId: SEED.mainBranchId })

    const car = await call(kit.app, 'POST', '/vehicles', branchAdvisor, { plate: 'SXE 5401', makeModel: 'Toyota Camry' })
    expect(car.status, car.raw).toBe(409)
    expect(car.body).toMatchObject({ error: { code: 'conflict', field: 'plate' } })
    const reversed = await call(kit.app, 'POST', '/vehicles', branchAdvisor, { plate: '5401 س ص ع', makeModel: 'Toyota Camry' })
    expect(reversed.status).toBe(409)

    /* A job card names the plate; the insert the card attempts is refused by
     * the guard, rolled back to its savepoint and the card opens unlinked. */
    const card = await call(kit.app, 'POST', '/jobs', branchAdvisor, {
      customerName: 'Plate Test',
      vehicleLabel: 'Toyota Camry',
      service: 'repair',
      odometerKm: 1000,
      vehiclePlate: 'SXE 5401',
    })
    expect(card.status, card.raw).toBe(201)
    expect(await vehicleOf(card.body._id)).toBeNull()

    const live = await asPlatform<{ n: number }>(
      kit,
      sql`select count(*)::int as n from vehicles
           where org_id = ${SEED.orgId} and deleted_at is null and duplicate_of_id is null
             and public.salis_plate_canon(plate) = 'SXE5401'`,
    )
    expect(live[0]?.n).toBe(1)
  })

  it('keeps the neighbour organization’s same plate free even when it is held in Arabic', async () => {
    await savedCar('ه ن و ٧٠٠٢', SEED.otherOrgId, SEED.otherBranchId)
    expect((await addCar('HNU 7002')).status).toBe(201)
  })

  it('preserves the typed spelling for an existing car and prefers the record stored under it', async () => {
    /* Two live rows of one equivalence class, as data saved before 0219 can
     * hold. The guard is lifted for this fixture only and put straight back. */
    const arabic = 'ابح ٧٧٠١'
    const latin = 'ABJ 7701'
    const arabicId = ulid()
    const latinId = ulid()
    await asPlatform(kit, sql`alter table vehicles disable trigger vehicles_plate_canon_guard`)
    try {
      await asPlatform(
        kit,
        sql`insert into vehicles (id, org_id, branch_id, plate, make_model) values
          (${arabicId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${arabic}, 'Toyota Camry'),
          (${latinId}, ${SEED.orgId}, ${SEED.mainBranchId}, ${latin}, 'Toyota Camry')`,
      )
    } finally {
      await asPlatform(kit, sql`alter table vehicles enable trigger vehicles_plate_canon_guard`)
    }

    /* The booking keeps the Arabic spelling the caller typed… */
    const booking = await book(arabic)
    expect(booking.status, booking.raw).toBe(201)
    const [stored] = (await asPlatform<{ plate: string }>(
      kit,
      sql`select plate from appointments where id = ${booking.body._id}`,
    )) as unknown as [{ plate: string }]
    expect(stored?.plate).toBe(arabic)

    /* …and the job card links the record stored under that spelling, not its
     * twin, while the Latin spelling links the Latin record. */
    const openedArabic = await openCard(arabic)
    expect(openedArabic.status, openedArabic.raw).toBe(201)
    expect(await vehicleOf(openedArabic.body._id)).toBe(arabicId)
    const openedLatin = await openCard(latin)
    expect(openedLatin.status, openedLatin.raw).toBe(201)
    expect(await vehicleOf(openedLatin.body._id)).toBe(latinId)

    /* The pair is grandfathered for edits, and a third car of that class is
     * refused by the database guard even when written through raw SQL. */
    const edited = await call(kit.app, 'PATCH', `/vehicles/${arabicId}`, advisor, { plate: arabic, makeModel: 'Toyota Camry 2023' })
    expect(edited.status, edited.raw).toBe(200)
    await expect(savedCar('١٢٣٤ ابح')).rejects.toThrow()
    const live = await asPlatform<{ n: number }>(
      kit,
      sql`select count(*)::int as n from vehicles
           where org_id = ${SEED.orgId} and deleted_at is null and duplicate_of_id is null
             and public.salis_plate_canon(plate) = 'ABJ7701'`,
    )
    expect(live[0]?.n).toBe(2)
  })
})

describe('an import', () => {
  it('takes the plates in the file as they are', async () => {
    const owner = await kit.token('owner')
    const res = await call(kit.app, 'POST', '/data-import/vehicles?dryRun=false', owner, {
      csv: 'plate,makeModel\nIMPORTED 77777,Toyota Camry\n',
    })
    expect(res.status, res.raw).toBeLessThan(300)
    const rows = await asPlatform(kit, sql`select plate from vehicles where org_id = ${SEED.orgId} and plate = 'IMPORTED 77777'`)
    expect(rows).toHaveLength(1)
  })
})
