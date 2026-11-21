import { test, expect } from '@playwright/test'
import { seedRole, gotoReady, bodyText } from './helpers'

test.describe('Call Center (Golden Path 22)', () => {
  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('call center page loads', async ({ page }) => {
    await gotoReady(page, '/call-center')
    const text = await bodyText(page)
    expect(text.length).toBeGreaterThan(0)
  })

  test('call center logs page loads', async ({ page }) => {
    await gotoReady(page, '/call-center/logs')
    const text = await bodyText(page)
    expect(text.length).toBeGreaterThan(0)
  })
})

test.describe('Call center lifecycle', () => {
  test('call center → call logs', async ({ context, page }) => {
    test.setTimeout(90_000)
    await seedRole(context, 'owner')

    await gotoReady(page, '/call-center')
    expect((await bodyText(page)).length).toBeGreaterThan(0)

    await gotoReady(page, '/call-center/logs')
    expect((await bodyText(page)).length).toBeGreaterThan(0)
  })
})

/** Ported from the retired `scripts/journeys/portals.mjs`, and rewritten for
 *  BLK-013 pack R.
 *
 *  This used to continue into a queue golden path, and then — once the queue
 *  turned out to be invented fixture data (BLK-004) — asserted the console's
 *  honest "no data source yet" state. The console is wired now: it records
 *  the calls agents log (`/call-logs`) and works the follow-up queue
 *  (`/call-center/follow-ups`). What it still does not have is a telephony
 *  feed, so there is still no live queue and no answer controls to test.
 *
 *  The e2e build has no API, so this pins the demo-mode honesty: the form is
 *  there, disabled, with a note saying nothing is recorded — never an invented
 *  caller and never the old gap text. */
test.describe('Call centre — agent console without a telephony feed', () => {
  test.beforeEach(async ({ context }) => {
    await seedRole(context, 'owner')
  })

  test('the console offers call logging honestly and invents no queue', async ({ page }) => {
    await gotoReady(page, '/call-center')
    await expect(page.getByRole('heading', { level: 1, name: /^(Call Center|Incoming call)$/ })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Log a call' })).toBeVisible()
    await expect(
      page.getByText(
        "Calls are recorded on the workshop's server, which this build is not connected to. This demo build records nothing.",
      ),
    ).toBeVisible()
    expect(await page.getByText('Call-center console has no data source yet').count()).toBe(0)
    expect(await page.getByRole('button', { name: /^Answer call from / }).count()).toBe(0)
  })
})
