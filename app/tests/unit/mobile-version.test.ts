import { describe, expect, it } from 'vitest'
import { committedDefaults, mobileVersion } from '../../scripts/mobile-version.mjs'

/** How a CI mobile build is versioned (`scripts/mobile-version.mjs`, MB1). */
const defaults = { name: '1.0', code: 1 }

describe('mobile build version', () => {
  it('reads the committed defaults from build.gradle', () => {
    expect(committedDefaults()).toEqual(defaults)
  })

  it('takes the version from a tag, with or without the v', () => {
    expect(mobileVersion({ refType: 'tag', refName: 'v1.4.2', runNumber: '57', defaults })).toEqual({
      name: '1.4.2',
      code: 57,
    })
    expect(mobileVersion({ refType: 'tag', refName: '2.0', runNumber: '58', defaults }).name).toBe('2.0')
  })

  it('keeps the committed version on a branch, and still numbers the build', () => {
    expect(mobileVersion({ refType: 'branch', refName: 'main', runNumber: '59', defaults })).toEqual({
      name: '1.0',
      code: 59,
    })
  })

  it('falls back to the committed build number outside CI', () => {
    expect(mobileVersion({ defaults })).toEqual(defaults)
  })

  it('refuses a tag the App Store would reject', () => {
    for (const tag of ['v1.2.3-rc.1', 'release-5', 'v1.2.3.4']) {
      expect(() => mobileVersion({ refType: 'tag', refName: tag, runNumber: '1', defaults }), tag).toThrow(
        /not a store version/
      )
    }
  })

  it('refuses a build number no store would accept', () => {
    expect(() => mobileVersion({ refType: 'branch', runNumber: '0', defaults })).toThrow()
    expect(() => mobileVersion({ refType: 'branch', runNumber: 'abc', defaults })).toThrow()
  })
})
