/** The Vercel Function entry for the API.
 *
 *  `index.ts` is the long-running process: it builds the app and calls
 *  `listen`. On Vercel there is no port to listen on — the platform hands each
 *  HTTP request to an exported `(req, res)` handler — so this module builds the
 *  same app once per function instance and forwards Node's request and
 *  response objects to Fastify's own HTTP server, the pattern Fastify documents
 *  for serverless hosts. Everything that makes the API what it is (the plugins,
 *  the routes, the tenant guard, the boot refusal on a superuser DSN) is
 *  unchanged: `buildApp` and `assertNotSuperuser` are the ones `index.ts` uses.
 *
 *  What differs from the process deployment, and is documented in
 *  `docs/DEPLOYMENT.md` § Vercel (API):
 *  - the in-process schedulers (`src/jobs/*`) run only while an instance is
 *    warm, so the cron-driven scripts remain the reliable path for them;
 *  - the local storage driver writes to the function's read-only filesystem,
 *    so uploads need `STORAGE_DRIVER=s3`;
 *  - the connection pool is per instance, so `DATABASE_POOL_MAX` is kept small.
 *
 *  Bundled by `scripts/vercel-bundle.mjs` into `dist/vercel.mjs`, which
 *  `api/index.js` re-exports: Vercel's bundler does not follow the tsconfig
 *  `paths` that resolve `@salis/contract`, so the contract is inlined here.
 */
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { FastifyInstance } from 'fastify'
import { assertNotSuperuser, createDb } from './db/client'
import { env } from './env'
import { buildApp } from './app'

let booting: Promise<FastifyInstance> | undefined

/** The app, built once per instance. A failed boot is not cached: the next
 *  request tries again, so a transient database outage at cold start does not
 *  pin the instance to an error until it is recycled. */
export function getApp(): Promise<FastifyInstance> {
  if (!booting) {
    booting = boot().catch((error: unknown) => {
      booting = undefined
      throw error
    })
  }
  return booting
}

async function boot(): Promise<FastifyInstance> {
  const config = env()
  const handle = createDb(config.DATABASE_URL, config.DATABASE_POOL_MAX)
  await assertNotSuperuser(handle.db)
  const app = await buildApp({ db: handle.db, env: config })
  await app.ready()
  return app
}

/** A boot that fails — most often an environment variable the operator has
 *  not entered yet — answers 503 with the reason, instead of the platform's
 *  opaque FUNCTION_INVOCATION_FAILED page, so `/ready` says what is missing. */
export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  let app: FastifyInstance
  try {
    app = await getApp()
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error)
    console.error('api boot failed', message)
    res.statusCode = 503
    res.setHeader('content-type', 'application/json; charset=utf-8')
    res.setHeader('cache-control', 'no-store')
    res.end(JSON.stringify({ error: { code: 'api_not_booted', message } }))
    return
  }
  app.server.emit('request', req, res)
}
