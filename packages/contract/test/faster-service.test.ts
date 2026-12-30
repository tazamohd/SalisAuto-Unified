import { describe, expect, it } from 'vitest'
import { fasterService } from '../src/rules/technician-kpis'

const timing = (service: string, jobs: number, expectedMinutes: number, netMinutes: number) => ({
  service,
  jobs,
  expectedMinutes,
  netMinutes,
})

describe('fasterService', () => {
  it('names the service with the widest margin', () => {
    expect(fasterService([timing('repair', 12, 1000, 880), timing('oil_change', 10, 1000, 820)])).toEqual({
      service: 'oil_change',
      jobs: 10,
      fasterBps: 1800,
    })
  })

  it.each([
    ['fewer than ten jobs', timing('repair', 9, 1000, 500)],
    ['less than a tenth under', timing('repair', 20, 1000, 901)],
    ['slower than expected', timing('repair', 20, 1000, 1400)],
    ['no expected time', timing('repair', 20, 0, 400)],
  ])('says nothing for %s', (_name, row) => {
    expect(fasterService([row])).toBeNull()
  })
})
