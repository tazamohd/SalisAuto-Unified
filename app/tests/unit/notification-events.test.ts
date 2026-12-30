import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { NOTIFICATION_EVENT_TITLES } from '@/data/notification-events'
import { loadArOverrides } from '@/data/ar-overrides'
import { AR_SUPPLEMENT } from '@/data/ar-supplement'

const AR_OVERRIDES = await loadArOverrides()

/** The server's `EVENT_TITLES`, read from source rather than imported: the app
 *  does not build against server code. */
function serverTitles(): string[] {
  const source = readFileSync(resolve(__dirname, '../../../server/src/notifications/events.ts'), 'utf8')
  const block = source.slice(source.indexOf('export const EVENT_TITLES'), source.indexOf('} as const'))
  return [...block.matchAll(/:\s*'([^']+)'/g)].map((m) => m[1]!)
}

describe('notification event titles', () => {
  it('are the titles the server files events under', () => {
    expect([...NOTIFICATION_EVENT_TITLES].sort()).toEqual(serverTitles().sort())
  })

  it('each has Arabic, so an Arabic reader never sees an English title', () => {
    for (const title of NOTIFICATION_EVENT_TITLES) {
      expect(AR_SUPPLEMENT[title] ?? AR_OVERRIDES[title], title).toMatch(/[؀-ۿ]/)
    }
  })
})
