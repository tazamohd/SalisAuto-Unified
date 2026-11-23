import { describe, expect, it } from 'vitest'
import { INTEGRATION_CATALOG, integrationStatusFor } from '../src/entities/integration-center'

describe('unconfigured accounting integration boundary', () => {
  it('has no selected ERP adapter or speculative credential fields', () => {
    const entries = INTEGRATION_CATALOG.filter((row) => row.category === 'accounting')
    expect(entries.map((row) => row.key)).toEqual(['accounting_ledger', 'erp_suite', 'payroll_service'])
    for (const entry of entries) {
      expect(entry.hasAdapter).toBe(false)
      expect(entry.credentialKeys).toEqual([])
    }
  })
  it('cannot report a connection from stale evidence when no adapter exists', () => {
    expect(integrationStatusFor({
      hasAdapter: false, credentialsPresent: true, missingCredentialKeys: [],
      health: { ok: true, mode: 'live' },
    })).toBe('not_connected')
  })
})
