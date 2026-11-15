/** Database failure is an unhealthy status snapshot, not a second query and a
 *  generic 500. This suite deliberately needs no PostgreSQL server. */
import { afterEach, describe, expect, it } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'
import { systemStatus } from '@salis/contract'
import type { Database } from '../src/db/client'
import type { Principal } from '../src/db/tenant'
import { registerSystemStatusRoutes } from '../src/routes/system-status'

const apps: FastifyInstance[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()))
})

describe('GET /system/status database failure', () => {
  it('returns ready:false and does not continue into tenant reads', async () => {
    const app = Fastify({ logger: false })
    apps.push(app)
    app.addHook('preHandler', async (request) => {
      const principal: Principal = {
        userId: '01JSYSSTATUSUSER000000001',
        orgId: '01JSYSSTATUSORG0000000001',
        branchId: null,
        role: 'owner',
        scope: 'all',
      }
      request.principal = principal
    })
    const db = {
      execute: async () => {
        throw new Error('injected database outage')
      },
    } as unknown as Database
    registerSystemStatusRoutes(app, { db })

    const response = await app.inject({ method: 'GET', url: '/system/status' })

    expect(response.statusCode, response.body).toBe(200)
    const parsed = systemStatus.parse(response.json())
    expect(parsed.database).toEqual({ ready: false })
    expect(parsed.health).toBeNull()
    expect(parsed.retention).toBeNull()
    expect(parsed.backupDrill).toBeNull()
    expect(parsed.integrations).toEqual({ total: 0, healthy: 0, failing: 0, unchecked: 0 })
  })
})
