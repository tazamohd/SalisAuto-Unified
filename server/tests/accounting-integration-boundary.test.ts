import { describe, expect, it } from 'vitest'
import { INTEGRATION_CATALOG } from '@salis/contract'
import { present } from '../src/integrations/center/service'

describe('accounting adapter boundary', () => {
  it('ignores stale successful health and sync evidence for an adapter that does not ship', () => {
    const entry = INTEGRATION_CATALOG.find((row) => row.key === 'erp_suite')!
    const row = present(entry, {
      id: '01JERPBOUNDARYXXXXXXXXXXXXX', providerKey: 'erp_suite', status: 'live',
      credentialsDigest: 'restored-evidence', credentialsUpdatedAt: new Date(), credentialKeys: [],
      healthOk: true, healthMode: 'live', healthCheckedAt: new Date(),
      healthDetail: 'An obsolete adapter claimed success', healthDetailAr: 'حالة قديمة',
      syncEnabled: true, lastSyncAt: new Date(), lastSyncOutcome: 'ok',
    })
    expect(row.status).toBe('not_connected')
    expect(row.health).toBeNull()
    expect(row.syncEnabled).toBe(false)
    expect(row.lastSyncAt).toBeNull()
    expect(row.lastSyncOutcome).toBeNull()
    expect(row.unavailableReason?.en).toBeTruthy()
    expect(row.unavailableReason?.ar).toBeTruthy()
  })
})
