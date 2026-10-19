/** V5-05: the pure rules behind vehicle party roles — no database.
 *
 *  `pickResponsiblePayer` is what the job card and the invoice read through
 *  the server, and what a screen may run itself; the window helpers are what
 *  the writer's overlap refusal is built on. */
import { describe, expect, it } from 'vitest'
import {
  isVehiclePartyCurrent,
  pickResponsiblePayer,
  vehiclePartyCreate,
  vehiclePartyUpdate,
  vehiclePartyWindowsOverlap,
  VEHICLE_PARTY_ROLES,
} from '@salis/contract'

const ON = '2026-10-19'
const VEHICLE = '01JV5050000000000000000001'
const PARTY = '01JV5050000000000000000002'

function party(role: string, extra: Partial<{ id: string; isActive: boolean; startsOn: string | null; endsOn: string | null }> = {}) {
  return { id: extra.id ?? role, role, isActive: extra.isActive ?? true, startsOn: extra.startsOn ?? null, endsOn: extra.endsOn ?? null }
}

describe('the role vocabulary', () => {
  it('carries the nine roles the brief names, and nothing else', () => {
    expect([...VEHICLE_PARTY_ROLES].sort()).toEqual(
      [
        'approval_authority',
        'authorized_driver',
        'beneficiary',
        'company',
        'insurance_provider',
        'legal_owner',
        'registered_operator',
        'responsible_payer',
        'warranty_provider',
      ].sort(),
    )
  })

  it('accepts every role with every party kind — no role is tied to a kind', () => {
    for (const role of VEHICLE_PARTY_ROLES) {
      for (const partyKind of ['customer', 'fleet', 'insurance_provider', 'supplier', 'driver']) {
        const parsed = vehiclePartyCreate.safeParse({ vehicleId: VEHICLE, role, partyKind, partyId: PARTY })
        expect(parsed.success, `${role} × ${partyKind}`).toBe(true)
      }
    }
  })

  it('refuses a role outside the vocabulary', () => {
    const parsed = vehiclePartyCreate.safeParse({ vehicleId: VEHICLE, role: 'owner', partyKind: 'customer', partyId: PARTY })
    expect(parsed.success).toBe(false)
  })

  it('refuses a window that ends before it starts, on create and on a partial update', () => {
    const body = { vehicleId: VEHICLE, role: 'legal_owner', partyKind: 'customer', partyId: PARTY, startsOn: '2026-05-01', endsOn: '2026-04-30' }
    const created = vehiclePartyCreate.safeParse(body)
    expect(created.success).toBe(false)
    if (!created.success) expect(created.error.issues[0]?.path).toEqual(['endsOn'])
    expect(vehiclePartyUpdate.safeParse({ startsOn: '2026-05-01', endsOn: '2026-04-30' }).success).toBe(false)
    expect(vehiclePartyUpdate.safeParse({ endsOn: '2026-04-30' }).success).toBe(true)
  })

  it('does not take the party name from the body', () => {
    const parsed = vehiclePartyCreate.parse({
      vehicleId: VEHICLE,
      role: 'legal_owner',
      partyKind: 'customer',
      partyId: PARTY,
      partyName: 'Somebody Else',
    })
    expect(parsed).not.toHaveProperty('partyName')
  })

  it('leaves isActive alone on a partial update that does not name it', () => {
    expect(vehiclePartyUpdate.parse({ notes: 'x' })).not.toHaveProperty('isActive')
    expect(vehiclePartyCreate.parse({ vehicleId: VEHICLE, role: 'beneficiary', partyKind: 'customer', partyId: PARTY }).isActive).toBe(true)
  })
})

describe('isVehiclePartyCurrent', () => {
  it('holds inside the window, and with open bounds', () => {
    expect(isVehiclePartyCurrent(party('legal_owner'), ON)).toBe(true)
    expect(isVehiclePartyCurrent(party('legal_owner', { startsOn: ON, endsOn: ON }), ON)).toBe(true)
  })

  it('does not hold before it starts, after it ends, or when deactivated', () => {
    expect(isVehiclePartyCurrent(party('legal_owner', { startsOn: '2026-10-20' }), ON)).toBe(false)
    expect(isVehiclePartyCurrent(party('legal_owner', { endsOn: '2026-10-18' }), ON)).toBe(false)
    expect(isVehiclePartyCurrent(party('legal_owner', { isActive: false }), ON)).toBe(false)
  })
})

describe('vehiclePartyWindowsOverlap', () => {
  it('treats a shared day as an overlap and adjacent windows as none', () => {
    expect(vehiclePartyWindowsOverlap({ startsOn: '2026-01-01', endsOn: '2026-06-30' }, { startsOn: '2026-06-30', endsOn: null })).toBe(true)
    expect(vehiclePartyWindowsOverlap({ startsOn: '2026-01-01', endsOn: '2026-06-29' }, { startsOn: '2026-06-30', endsOn: null })).toBe(false)
    expect(vehiclePartyWindowsOverlap({ startsOn: '2026-07-01', endsOn: null }, { startsOn: null, endsOn: '2026-06-30' })).toBe(false)
  })

  it('treats two open windows as overlapping', () => {
    expect(vehiclePartyWindowsOverlap({ startsOn: null, endsOn: null }, { startsOn: '2030-01-01', endsOn: null })).toBe(true)
  })
})

describe('pickResponsiblePayer', () => {
  it('prefers the current responsible payer over the legal owner', () => {
    const picked = pickResponsiblePayer([party('legal_owner'), party('responsible_payer'), party('authorized_driver')], ON)
    expect(picked).toEqual({ party: expect.objectContaining({ role: 'responsible_payer' }), source: 'responsible_payer' })
  })

  it('falls back to the legal owner when no payer holds on the day', () => {
    const picked = pickResponsiblePayer(
      [party('legal_owner'), party('responsible_payer', { endsOn: '2026-10-01' }), party('responsible_payer', { id: 'off', isActive: false })],
      ON,
    )
    expect(picked?.source).toBe('legal_owner')
  })

  it('answers for the day asked: a payer that ended is still the payer on a day inside its window', () => {
    const parties = [party('legal_owner'), party('responsible_payer', { startsOn: '2026-01-01', endsOn: '2026-06-30' })]
    expect(pickResponsiblePayer(parties, '2026-03-01')?.source).toBe('responsible_payer')
    expect(pickResponsiblePayer(parties, ON)?.source).toBe('legal_owner')
  })

  it('never takes a driver, operator or beneficiary as the payer', () => {
    const others = ['authorized_driver', 'registered_operator', 'beneficiary', 'company', 'approval_authority', 'warranty_provider', 'insurance_provider']
    expect(pickResponsiblePayer(others.map((role) => party(role)), ON)).toBeNull()
  })

  it('chooses the co-owner whose role started most recently, and is stable on a tie', () => {
    const older = party('legal_owner', { id: 'older', startsOn: '2020-01-01' })
    const newer = party('legal_owner', { id: 'newer', startsOn: '2024-01-01' })
    expect(pickResponsiblePayer([older, newer], ON)?.party.id).toBe('newer')
    const first = party('legal_owner', { id: 'first' })
    const second = party('legal_owner', { id: 'second' })
    expect(pickResponsiblePayer([first, second], ON)?.party.id).toBe('first')
  })
})
