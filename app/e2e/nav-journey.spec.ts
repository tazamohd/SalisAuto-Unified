/** The sidebar, as rendered.
 *
 *  `tests/unit/design-nav.test.ts` pins the data; this pins what a user sees:
 *  the groups and links in the design's order, a folded group staying folded
 *  while the user moves around, the menu search narrowing the tree, and a
 *  technician never seeing the Finance group: they have their own menu. */
import { test, expect, type Page } from '@playwright/test'
import { DESIGN_NAV } from '../src/data/design-nav'
import { seedRole, gotoReady } from './helpers'

const sidebar = (page: Page) => page.locator('[data-shell-nav="sidebar"]')
/** A group's list of links. It leaves the page while the group is folded. */
const list = (page: Page, key: string) => sidebar(page).locator(`#nav-group-${key}`)
/** The heading that folds the group. */
const heading = (page: Page, key: string) => sidebar(page).locator(`button[aria-controls="nav-group-${key}"]`)

/** Each group on screen with where its links go, top to bottom. */
const drawnTree = (page: Page) =>
  sidebar(page)
    .locator('[id^="nav-group-"]')
    .evaluateAll((lists) =>
      lists.map((node) => ({
        key: node.id.replace('nav-group-', ''),
        routes: [...node.querySelectorAll('a')].map((a) => a.getAttribute('href')),
      }))
    )

test.describe('sidebar', () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) < 860, 'desktop project only')

  test('owner sees every group and link in the design order, all open', async ({ page, context }) => {
    await seedRole(context, 'owner')
    await gotoReady(page, '/dashboard')
    expect(await drawnTree(page)).toEqual(
      DESIGN_NAV.map((group) => ({ key: group.key, routes: group.items.map((item) => item.route) }))
    )
    // The dashboard's group has no heading; every other one names itself.
    for (const group of DESIGN_NAV.filter((g) => g.en)) {
      await expect(heading(page, group.key)).toContainText(group.en)
      await expect(heading(page, group.key)).toHaveAttribute('aria-expanded', 'true')
    }
  })

  test('technician has their own menu, and no Finance group or link', async ({ page, context }) => {
    await seedRole(context, 'technician')
    await gotoReady(page, '/dashboard')
    // A technician has one menu: the staff sidebar is not drawn for them at all.
    await expect(page).toHaveURL(/\/technician-portal$/)
    const menu = page.locator('[data-shell-nav="rail"]')
    // The menu is there and filled, so the absences below mean something.
    await expect(menu).toBeVisible()
    expect(await menu.getByRole('link').count()).toBeGreaterThan(0)
    await expect(sidebar(page)).toHaveCount(0)

    const finance = DESIGN_NAV.find((group) => group.key === 'finance')!
    const denied = finance.items.flatMap((item) => [item.route, ...(item.tabs ?? []).map((tab) => tab.route)])
    const drawn = await menu.getByRole('link').evaluateAll((links) => links.map((a) => a.getAttribute('href')))
    expect(drawn.filter((route) => denied.includes(route ?? ''))).toEqual([])
  })

  test('a folded group stays folded while the user moves around, its own page included', async ({ page, context }) => {
    await seedRole(context, 'owner')
    await gotoReady(page, '/invoices')
    await expect(list(page, 'finance').getByRole('link', { name: 'Invoices & payments' })).toHaveAttribute(
      'aria-current',
      'page'
    )

    await heading(page, 'finance').click()
    await expect(heading(page, 'finance')).toHaveAttribute('aria-expanded', 'false')
    await expect(list(page, 'finance')).toHaveCount(0)

    await list(page, 'workshop').getByRole('link', { name: 'Job cards' }).click()
    await expect(page).toHaveURL(/\/job-cards$/)
    await expect(list(page, 'workshop').getByRole('link', { name: 'Job cards' })).toHaveAttribute('aria-current', 'page')
    await expect(heading(page, 'finance')).toHaveAttribute('aria-expanded', 'false')

    // Arriving on one of the group's own pages does not undo the choice.
    await page.goBack()
    await expect(page).toHaveURL(/\/invoices$/)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(heading(page, 'finance')).toHaveAttribute('aria-expanded', 'false')

    await heading(page, 'finance').click()
    await expect(heading(page, 'finance')).toHaveAttribute('aria-expanded', 'true')
    await expect(list(page, 'finance').getByRole('link')).toHaveCount(
      DESIGN_NAV.find((group) => group.key === 'finance')!.items.length
    )
  })

  test('the menu search narrows the tree, opens a folded group and gives it back', async ({ page, context }) => {
    await seedRole(context, 'owner')
    await gotoReady(page, '/dashboard')
    await heading(page, 'finance').click()
    await expect(list(page, 'finance')).toHaveCount(0)

    const search = sidebar(page).getByRole('searchbox', { name: 'Search the menu' })
    await search.fill('invoice')
    await expect(list(page, 'finance').getByRole('link')).toHaveText(['Invoices & payments'])
    await expect(list(page, 'workshop')).toHaveCount(0)

    // A page folded into a link as a tab is found by its own name.
    await search.fill('quotations')
    await expect(list(page, 'workshop').getByRole('link', { name: 'Job cards' })).toBeVisible()
    await expect(list(page, 'finance')).toHaveCount(0)

    await search.fill('zzzz')
    await expect(sidebar(page).getByRole('status')).toHaveText('No menu items match')

    await search.fill('')
    await expect(heading(page, 'finance')).toHaveAttribute('aria-expanded', 'false')
    await expect(list(page, 'workshop')).toBeVisible()
  })
})
