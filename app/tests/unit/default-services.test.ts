import { describe, expect, it } from 'vitest'
import { DEFAULT_GARAGE_SERVICES, ORGANIZATION_KINDS, defaultServicesFor, jobService } from '@contract'
import { SERVICES } from '@/data/generated/tables'

/** The services a newly registered garage opens with are the design's own
 *  service picker — the list the demo seed carries and this build's fixtures
 *  render — so a garage registered today and the demo garage offer the same
 *  eight, and the job card's service enum has a booking label to match. */
describe('a new garage’s default services', () => {
  it('are the design’s service picker, icon for icon', () => {
    expect(DEFAULT_GARAGE_SERVICES.map((service) => [service.icon, service.label])).toEqual(
      SERVICES.map(([icon, label]) => [icon, label]),
    )
  })

  it('cover every job-card service once', () => {
    expect(DEFAULT_GARAGE_SERVICES).toHaveLength(jobService.options.length)
    expect(new Set(DEFAULT_GARAGE_SERVICES.map((service) => service.label)).size).toBe(jobService.options.length)
  })

  it('go to a garage and to no other kind of business', () => {
    for (const kind of ORGANIZATION_KINDS) {
      expect(defaultServicesFor(kind)).toEqual(kind === 'garage' ? DEFAULT_GARAGE_SERVICES : [])
    }
  })
})
