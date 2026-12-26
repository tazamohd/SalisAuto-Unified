/** The packaged apps call the API cross-origin, from `capacitor://localhost`
 *  (iOS) and `https://localhost` (Android). Nothing in the server names them:
 *  an environment grants them by listing both in `CORS_ORIGINS`, and one that
 *  does not grants neither. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../src/app'
import { createDb, type DbHandle } from '../src/db/client'
import { resetDatabase } from './harness'

const NATIVE = ['capacitor://localhost', 'https://localhost']

let handle: DbHandle
let listed: FastifyInstance
let unlisted: FastifyInstance

beforeAll(async () => {
  const env = await resetDatabase()
  handle = createDb(env.DATABASE_URL, 2)
  listed = await buildApp({ db: handle.db, env: { ...env, corsOrigins: NATIVE } })
  unlisted = await buildApp({ db: handle.db, env: { ...env, corsOrigins: ['https://app.example.test'] } })
  await Promise.all([listed.ready(), unlisted.ready()])
})

afterAll(async () => {
  await listed?.close()
  await unlisted?.close()
  await handle?.close()
})

const preflight = (app: FastifyInstance, origin: string, method: string) =>
  app.inject({
    method: 'OPTIONS',
    url: '/api/v1/auth/login',
    headers: {
      origin,
      'access-control-request-method': method,
      'access-control-request-headers': 'authorization,content-type',
    },
  })

describe('CORS for the packaged apps', () => {
  it.each(NATIVE)('grants %s the methods and headers the app sends, when listed', async (origin) => {
    for (const method of ['POST', 'PATCH', 'PUT', 'DELETE']) {
      const res = await preflight(listed, origin, method)
      expect(res.headers['access-control-allow-origin']).toBe(origin)
      expect(res.headers['access-control-allow-methods']).toContain(method)
      expect(res.headers['access-control-allow-headers']).toContain('authorization')
    }
  })

  it.each(NATIVE)('grants %s nothing when it is not listed', async (origin) => {
    const res = await preflight(unlisted, origin, 'POST')
    expect(res.headers['access-control-allow-origin']).toBeUndefined()
  })
})
