/** The government-access boundary (GV-01) and the five ports built up to it
 *  (V5-22). No database: these ports touch nothing, and the test proves it —
 *  every call refuses with `GovAccessNotConfigured`, the status surface says
 *  `configured: false` and claims no keys, a route maps the refusal to the
 *  shared 503 envelope, and the register names every port. */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import Fastify from 'fastify'
import { describe, expect, it } from 'vitest'
import { GovAccessNotConfigured, govAccessUnavailable } from '../src/integrations/gov-access'
import {
  GOV_AUTHORITIES,
  govAccessStatuses,
  mojazPort,
  moroorPort,
  najmPort,
  tamPort,
  taqdeerPort,
} from '../src/integrations/gov'

const calls: [string, () => Promise<unknown>][] = [
  ['najm.lookupAccidentReport', () => najmPort.lookupAccidentReport({ reportReference: 'R-1' })],
  ['taqdeer.lookupDamageAssessment', () => taqdeerPort.lookupDamageAssessment({ assessmentReference: 'A-1' })],
  ['moroor.lookupVehicleRegistration', () => moroorPort.lookupVehicleRegistration({ plate: 'RUH 4821' })],
  ['tam.checkOwnership', () => tamPort.checkOwnership({ plate: 'RUH 4821' })],
  ['mojaz.lookupVehicleHistory', () => mojazPort.lookupVehicleHistory({ plate: 'RUH 4821' })],
]

describe('government-access ports refuse at the boundary', () => {
  for (const [name, call] of calls) {
    it(`${name} throws GovAccessNotConfigured`, async () => {
      const error = await call().then(
        () => null,
        (cause: unknown) => cause,
      )
      expect(error).toBeInstanceOf(GovAccessNotConfigured)
      const refused = error as GovAccessNotConfigured
      expect(refused.operation).toBe(name.split('.')[1])
      expect(refused.detail).toContain(refused.authority.doc)
    })
  }

  it('every authority is on the status surface as not configured, with no keys claimed', () => {
    const statuses = govAccessStatuses()
    expect(statuses.map((s) => s.id)).toEqual(['gov_najm', 'gov_taqdeer', 'gov_moroor', 'gov_tam', 'gov_mojaz'])
    for (const status of statuses) {
      expect(status.configured).toBe(false)
      expect(status.requires).toEqual([])
      expect(status.state).toMatch(/^not connected/)
      expect(status.state).toContain('docs/gov-access/')
    }
  })

  it('a route answers 503 external_dependency_unavailable with the authority named', async () => {
    const app = Fastify({ logger: false })
    app.get('/probe', async (request, reply) => {
      try {
        await najmPort.lookupAccidentReport({ plate: 'RUH 4821' })
        return { reached: true }
      } catch (error) {
        if (error instanceof GovAccessNotConfigured) return govAccessUnavailable(reply, request, error)
        throw error
      }
    })
    const response = await app.inject({ method: 'GET', url: '/probe' })
    expect(response.statusCode).toBe(503)
    const body = response.json() as { error: { code: string; message: string; requestId?: string } }
    expect(body.error.code).toBe('external_dependency_unavailable')
    expect(body.error.message).toContain('Najm')
    expect(body.error.message).toContain('docs/gov-access/najm.md')
    expect(body.error.requestId).toBeTruthy()
    await app.close()
  })

  it('the register and the docs name every port', () => {
    const root = resolve(__dirname, '../..')
    const register = readFileSync(resolve(root, 'docs/gov-access/REGISTER.md'), 'utf8')
    for (const authority of GOV_AUTHORITIES) {
      expect(register, `${authority.name} row`).toContain(authority.source)
      expect(register, `${authority.name} doc`).toContain(authority.doc)
      const doc = readFileSync(resolve(root, authority.doc), 'utf8')
      expect(doc).toMatch(/## Open questions/)
      expect(doc).toContain(authority.source)
    }
  })
})
