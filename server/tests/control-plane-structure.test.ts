/** Static fences for the small platform-scope surface, runnable without a DB. */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import type { Database } from '../src/db/client'
import { withControlPlane } from '../src/db/control-plane'

const srcRoot = fileURLToPath(new URL('../src', import.meta.url))
const read = (relativePath: string) => readFileSync(join(srcRoot, relativePath), 'utf8')

function sourceFiles(dir: string): string[] {
  const files: string[] = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) files.push(...sourceFiles(full))
    else if (entry.endsWith('.ts')) files.push(full)
  }
  return files
}

describe('the control plane stays narrow', () => {
  it('sets platform scope before invoking any caller work', async () => {
    const calls: string[] = []
    const db = {
      transaction: async <T>(work: (tx: unknown) => Promise<T>): Promise<T> =>
        work({ execute: async () => calls.push('scope') }),
    } as unknown as Database

    const result = await withControlPlane(db, async () => {
      calls.push('work')
      return 42
    })

    expect(result).toBe(42)
    expect(calls).toEqual(['scope', 'work'])
  })

  it('is imported only by the reviewed integration boundaries', () => {
    const importers = sourceFiles(srcRoot)
      .filter((file) => /from\s+['"][^'"]*control-plane['"]/.test(readFileSync(file, 'utf8')))
      .map((file) => relative(srcRoot, file).replace(/\\/g, '/'))
      .sort()

    expect(importers).toEqual([
      'ai/automation.ts',
      'gov/identity-callbacks.ts',
      'integrations/messaging.ts',
      'routes/messaging.ts',
      'routes/payments.ts',
    ])
  })

  it('keeps the payment event claim and tenant capture atomic', () => {
    const source = read('routes/payments.ts')
    const claim = source.indexOf("record(tx, 'processed')")
    const tenant = source.indexOf('applyTenantContext(tx, probe)', claim)
    const capture = source.indexOf('applyGatewayView(', tenant)
    const boundary = source.lastIndexOf('withControlPlane(deps.db', claim)

    expect(boundary).toBeGreaterThan(-1)
    expect(claim).toBeGreaterThan(boundary)
    expect(tenant).toBeGreaterThan(claim)
    expect(capture).toBeGreaterThan(tenant)
  })

  it('authorizes the campaign in tenant scope before its control-plane read', () => {
    const source = read('routes/messaging.ts')
    const route = source.indexOf("app.get('/crm/campaigns/:id/deliveries'")
    const tenantLookup = source.indexOf('withTenant(deps.db, principal', route)
    const deliveryRead = source.indexOf('withControlPlane(deps.db', tenantLookup)

    expect(route).toBeGreaterThan(-1)
    expect(tenantLookup).toBeGreaterThan(route)
    expect(deliveryRead).toBeGreaterThan(tenantLookup)
  })
})

describe('migration 0156 and the application grants', () => {
  const migration = readFileSync(fileURLToPath(new URL('../drizzle/0156_platform_table_rls.sql', import.meta.url)), 'utf8')
  const tables = [
    'plans',
    'supplier_applications',
    'system_health',
    'otp_challenges',
    'auth_challenges',
    'webhook_events',
    'message_deliveries',
  ]

  it('names every newly covered table', () => {
    for (const table of tables) expect(migration).toMatch(new RegExp(`['"]${table}['"]`))
    expect(migration.match(/ENABLE ROW LEVEL SECURITY/g)).toHaveLength(3)
    expect(migration.match(/FORCE ROW LEVEL SECURITY/g)).toHaveLength(3)
    expect(migration).toContain("'ALTER TABLE %I ENABLE ROW LEVEL SECURITY'")
    expect(migration).toContain("'ALTER TABLE %I FORCE ROW LEVEL SECURITY'")
  })

  it('retains staff reads only for plans and health', () => {
    for (const table of ['plans', 'system_health']) {
      expect(migration).toContain(`CREATE POLICY p_read ON "${table}" AS PERMISSIVE FOR SELECT`)
    }
    expect(migration.match(/CREATE POLICY p_read/g)).toHaveLength(2)
  })

  it('preserves the OTP column grant while revoking table-wide writes', () => {
    const script = readFileSync(fileURLToPath(new URL('../scripts/migrate.ts', import.meta.url)), 'utf8')
    expect(script).toContain("revokeOnTables(db, role, 'update, delete', ['otp_challenges'])")
    expect(script).toContain('grant update (attempts, verified_at) on otp_challenges')
  })
})
