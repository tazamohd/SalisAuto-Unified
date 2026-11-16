/* Boots buildApp with an inert db proxy (no network, no .env) and dumps every
 * registered route. Read-only audit helper; lane02. */
import { writeFileSync } from 'node:fs'
const out = process.argv[2]!
const routes: { method: string; url: string }[] = []
const inert: any = new Proxy(function () {}, {
  get: (_t, p) => (p === 'then' ? undefined : inert),
  apply: () => { throw new Error('inert db: no database in audit boot') },
})
const { loadEnv } = await import('../../../server/src/env.ts')
const { buildApp } = await import('../../../server/src/app.ts')
const env = loadEnv({ NODE_ENV: 'test', DATABASE_URL: 'postgres://audit-inert/none', JWT_SECRET: 'audit-boot-only-not-a-secret', LOG_LEVEL: 'silent' } as any)
const app = await buildApp({ db: inert, env } as any)
await app.ready()
const text = app.printRoutes({ commonPrefix: false })
writeFileSync(out, text)
await app.close().catch(() => {})
process.exit(0)
