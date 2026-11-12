import { describe, expect, it } from 'vitest'
import {
  INTEGRATION_HEALTH_UNKNOWN_LABEL,
  INTEGRATION_STATUS_LABEL,
  isIntegrationUsable,
} from '@/components/ui/IntegrationStatusBadge'
import { OEM_TOOLS, SYS_INTEGRATIONS } from '@/data/generated/tables'

/** One integration, one status (SAL-10).
 *
 *  Three screens counted integrations and answered three different things:
 *  OEM Integrations counted the manufacturer tools the workshop holds a
 *  **licence** for and called them "connected"; the CRM list counted the
 *  **runtime health** the server decides; the Integration Center asks the
 *  server and says so. A licence is not a connection, and a build with no
 *  API may not report a health it did not check.
 *
 *  These pin the vocabulary that keeps them apart. */

describe('the integration status vocabulary', () => {
  it('carries the four words the Integration Center decides', () => {
    expect(Object.keys(INTEGRATION_STATUS_LABEL).sort()).toEqual([
      'live',
      'needs_credentials',
      'not_connected',
      'sandbox',
    ])
  })

  it('has a fifth word for a health this build cannot establish', () => {
    expect(INTEGRATION_HEALTH_UNKNOWN_LABEL).toBe('Health unknown')
    /* It is not "Not connected": that would be a claim about a server the
     * build never asked. */
    expect(INTEGRATION_HEALTH_UNKNOWN_LABEL).not.toBe(INTEGRATION_STATUS_LABEL.not_connected)
  })

  it('calls only live and sandbox usable', () => {
    expect(isIntegrationUsable('live')).toBe(true)
    expect(isIntegrationUsable('sandbox')).toBe(true)
    for (const status of ['not_connected', 'needs_credentials', 'unknown', '']) {
      expect(isIntegrationUsable(status), status).toBe(false)
    }
  })
})

describe('the fixture datasets (SAL-10)', () => {
  it('gives the OEM dataset a licence meaning, not a connection one', () => {
    /* The dataset's own word is `connected`, and every row that carries it
     * also carries an active licence. That is what the screen now counts —
     * and names — as a licence. */
    const paired = OEM_TOOLS.filter((tool) => tool.status === 'connected')
    expect(paired.length).toBeGreaterThan(0)
    for (const tool of paired) {
      expect(tool.licence, tool.brand).not.toBe('Not set')
    }
  })

  it('leaves the catalog dataset in the Integration Center’s own vocabulary', () => {
    const statuses = new Set(SYS_INTEGRATIONS.map((row) => row.status))
    for (const status of statuses) {
      expect(Object.keys(INTEGRATION_STATUS_LABEL), status).toContain(status)
    }
  })
})
