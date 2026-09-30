/** Probes the running app's real route table via fastify.printRoutes().
 *
 *  Purpose: settle the question the docs extractor cannot — which documented
 *  endpoints exist at runtime, and which are phantom expansions (the
 *  `/:id/history` template expanded for all N collections in the docs while
 *  `registerHistoryRoutes` registers only two). Run with:
 *
 *    cd server && npx tsx scripts/route-probe.ts
 *
 *  against a running PostgreSQL, then diff the output against
 *  project-control/API_REGISTRY.json.
 */
import postgres from 'postgres'
import { buildApp } from '../src/app'
import { loadEnv } from '../src/env'

async function main() {
  const env = loadEnv()
  const url = env.DATABASE_URL
  // Any reachable database works — the app is built but no request is served.
  const probe = postgres(url, { max: 1, connect_timeout: 3, onnotice: () => {} })
  try {
    await probe`select 1`
  } catch (cause) {
    console.error('postgres unreachable — start it first:', cause instanceof Error ? cause.message : cause)
    process.exit(2)
  } finally {
    await probe.end({ timeout: 2 })
  }
  const handle = await import('../src/db/client')
  const db = handle.createDb(url, 1)
  const app = await buildApp({ db: db.db, env })
  await app.ready()
  const routes = app.printRoutes({ commonPrefix: false })
  console.log(routes)
  await app.close()
  await db.close()
}

main()
