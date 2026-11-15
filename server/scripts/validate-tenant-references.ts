/** Report and then validate every reviewed composite tenant foreign key.
 *
 *   npm run db:validate-references
 *
 * Uses the owner/admin connection because VALIDATE CONSTRAINT is DDL. Any
 * orphan is printed as actionable JSON and exits non-zero before validation. */
import { createDb } from '../src/db/client'
import {
  TenantReferenceOrphanError,
  validateTenantReferences,
} from '../src/db/tenant-reference-validation'
import { loadEnv } from '../src/env'

const config = loadEnv()
const handle = createDb(config.DATABASE_ADMIN_URL ?? config.DATABASE_URL, 1)
try {
  const report = await validateTenantReferences(handle.db)
  process.stdout.write(`${JSON.stringify({ ok: true, ...report })}\n`)
} catch (error) {
  if (error instanceof TenantReferenceOrphanError) {
    process.stderr.write(`${JSON.stringify({ ok: false, ...error.report }, null, 2)}\n`)
    process.exitCode = 1
  } else {
    throw error
  }
} finally {
  await handle.close()
}
