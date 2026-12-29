import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen, within } from '@testing-library/react'
import { setViewportWidth } from '@/test-setup'
import { arabic, renderWithProviders } from '../helpers/render'

/** The customer lists show how many vehicles a customer has and when they last
 *  came in (audit C2 and RAC21).
 *
 *  The API sends the count as `vehicles` and the visit as the instant of the
 *  last job card. The screens print that instant as a date in the reader's
 *  language, on the workshop's calendar, and a dash when there was no visit.
 *
 *  The Customers page is main's own screen and reads these from the customer
 *  register; `customers-register.test.tsx` covers it there. */

const h = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[] }))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  const customers = {
    async list() {
      return { rows: h.rows, page: { page: 1, pageSize: 25, total: h.rows.length, totalPages: 1 } }
    },
  }
  return {
    ...actual,
    isLive: true,
    repository: new Proxy({}, {
      get: (_target, key: string) =>
        key === 'customers' ? customers : actual.repository[key as keyof typeof actual.repository],
    }),
  }
})

const { CustomersList } = await import('@/screens/crm/CustomersList')

/** Ten days ago at 22:30 UTC, which is 01:30 the NEXT day in Riyadh. */
const visit = new Date(Date.now() - 10 * 86_400_000)
visit.setUTCHours(22, 30, 0, 0)
const riyadhDay = new Date(visit.getTime() + 3 * 3_600_000)
const dateIn = (locale: string) =>
  new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(riyadhDay)
const VISIT = { en: dateIn('en-GB'), ar: dateIn('ar-SA-u-nu-latn-ca-gregory') }

beforeEach(() => {
  h.rows = [
    { _id: 'C1', name: 'Journey Customer', phone: '+966 55 000 0001', type: 'individual', vehicles: 3, totalSpentHalalas: 11500, lastVisitAt: visit.toISOString() },
    { _id: 'C2', name: 'First Timer', phone: '+966 55 000 0002', type: 'individual', vehicles: 0, totalSpentHalalas: 0, lastVisitAt: null },
  ]
})

const screens = [
  { name: 'CustomersList', Screen: CustomersList, route: '/customers-list' },
] as const

describe.each(screens)('$name shows the vehicles and the last visit', ({ Screen, route }) => {
  it.each([
    ['manager', 'en'],
    ['accountant', 'en'],
    ['manager', 'ar'],
    ['accountant', 'ar'],
  ] as const)('to the %s, in %s', async (role, language) => {
    act(() => setViewportWidth(1280))
    renderWithProviders(<Screen />, { role, language, route })
    const header = language === 'ar' ? arabic : (text: string) => text

    const came = (await screen.findByText('Journey Customer')).closest('tr') as HTMLElement
    const table = came.closest('table') as HTMLElement
    const column = (title: string) =>
      within(table).getAllByRole('columnheader').findIndex((cell) => cell.textContent?.includes(header(title)))
    const cell = (row: HTMLElement, title: string) => within(row).getAllByRole('cell')[column(title)]
    expect(cell(came, 'Vehicles')).toHaveTextContent(/^3$/)
    expect(cell(came, 'Last visit')).toHaveTextContent(VISIT[language])

    const never = screen.getByText('First Timer').closest('tr') as HTMLElement
    expect(cell(never, 'Vehicles')).toHaveTextContent(/^0$/)
    expect(cell(never, 'Last visit')).toHaveTextContent(/^—$/)
  })

  it.each(['en', 'ar'] as const)('on a phone, in %s', async (language) => {
    act(() => setViewportWidth(390))
    renderWithProviders(<Screen />, { role: 'manager', language, route })
    await screen.findByText('Journey Customer')
    expect(screen.queryByRole('table')).toBeNull()
    const label = language === 'ar' ? arabic('Last visit') : 'Last visit'
    const text = (document.body.textContent ?? '').replace(/\s+/g, ' ')
    expect(text).toMatch(new RegExp(`${label}:?\\s*${VISIT[language]}`))
    expect(text).toMatch(new RegExp(`${label}:?\\s*—`))
  })
})
