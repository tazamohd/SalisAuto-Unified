import { beforeAll, describe, expect, it } from 'vitest'
import userEvent from '@testing-library/user-event'
import { screen, waitFor } from '@testing-library/react'
import { NotificationCenter } from '@/screens/admin/NotificationCenter'
import { repository, type NotificationRow } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'
import { forEachLanguage } from './_helpers/renderScreen'

/** D-NotificationCenter — the figures are the server's counts, and the feed is
 *  a page of the server's list.
 *
 *  The centre used to read one page of notifications and count them in the
 *  browser: "Unread" was the unread rows on page 1, and "Total" was the rows
 *  on page 1. A tenant with two hundred unread alerts saw the number of a
 *  single page, and the screen said nothing that would tell the reader.
 *
 *  This suite seeds MORE ROWS THAN ONE PAGE HOLDS and asserts that the
 *  figures are the server's counts over the whole set while the table holds
 *  one page — so the two cannot be the same thing. */

const PAGE = 25
const SEEDED = 30

beforeAll(() => {
  seedFixtureRows(
    repository.notifications,
    Array.from({ length: SEEDED }, (_, i) => ({
      category: 'system',
      severity: 'info',
      read: false,
      readAt: null,
      link: null,
      title: `Seeded notification ${String(i).padStart(2, '0')}`,
      message: 'A seeded notification for the count.',
    } as NotificationRow)),
  )
})

/** The figure on a stat card — the mono number inside the card that carries
 *  the label. */
async function figureOf(label: string): Promise<string> {
  const cards = await screen.findAllByRole('group', { name: label })
  const value = cards[0].querySelector('span[dir="ltr"]')
  return (value?.textContent ?? '').trim()
}

/** How many of the seeded notifications the table is showing. */
function rowsOnScreen(): number {
  return screen.queryAllByText(/^Seeded notification \d\d$/).length
}

describe('NotificationCenter — the figures are the server\'s counts', () => {
  it('counts every unread notification and every notification, not the page the browser holds', async () => {
    renderWithProviders(<NotificationCenter />, { role: 'advisor' })

    await waitFor(() => expect(figureOf('Unread')).resolves.toBe(String(SEEDED)))
    expect(await figureOf('Total Notifications')).toBe(String(SEEDED))
    // The table holds one page; the figures do not.
    expect(rowsOnScreen()).toBe(PAGE)
    expect(Number(await figureOf('Unread'))).toBeGreaterThan(PAGE)
  })

  it('pages through the server\'s list and says how many records it holds', async () => {
    const user = userEvent.setup()
    renderWithProviders(<NotificationCenter />, { role: 'advisor' })

    await screen.findByText('Seeded notification 00')
    expect(rowsOnScreen()).toBe(PAGE)
    // The pager reads the server's total, not the rows on screen.
    expect(screen.getByTestId('data-table-summary').textContent).toContain(String(SEEDED))

    await user.click(screen.getByRole('button', { name: 'Next page' }))
    await screen.findByText('Seeded notification 25')
    expect(rowsOnScreen()).toBe(SEEDED - PAGE)
  })

  it('shows the same figures in Arabic as in English', async () => {
    await forEachLanguage(
      NotificationCenter,
      async ({ t }) => {
        await waitFor(() => expect(figureOf(t('Unread'))).resolves.toBe(String(SEEDED)))
        expect(await figureOf(t('Total Notifications'))).toBe(String(SEEDED))
      },
      { role: 'advisor' },
    )
  })
})
