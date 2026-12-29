import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation } from 'react-router'
import { renderWithProviders } from '../helpers/render'

/** FIX-006 · Job Cards has one stage filter.
 *
 *  A merge left two strips competing above the list: the stage pipeline and a
 *  row of board-status tabs. The pipeline counted every card whatever else was
 *  chosen, so a stage could read "2" and open on an empty list. Now the
 *  pipeline strip is the one stage filter (`?stage=`), board status is a field
 *  filter (`?status=`), and every stage count reads the list with every other
 *  filter applied. */
const { whole, collection } = vi.hoisted(() => ({ whole: vi.fn(), collection: vi.fn() }))

vi.mock('@/data/useCollection', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/useCollection')>()
  return { ...actual, useWholeCollection: whole, useCollection: collection }
})

const { JobCards } = await import('@/screens/workshop/JobCards')

const job = (id: string, stage: string, extra: Record<string, unknown> = {}) => ({
  id,
  _id: `01${id.replace(/\W/g, '').padEnd(24, '0')}`,
  cust: 'Ahmed Al-Rashid',
  veh: 'Toyota Camry 2022',
  svc: 'maintenance',
  pr: 'medium',
  stage,
  ...extra,
})

/* Two in repair (one of them Faisal's), one at check-in, one delivered and
 * one cancelled while still at check-in. */
const ROWS = [
  job('JC-1', 'repair', { cust: 'Faisal Al-Harbi' }),
  job('JC-2', 'repair'),
  job('JC-3', 'checkin'),
  job('JC-4', 'delivery', { st: 'delivered' }),
  job('JC-5', 'checkin', { st: 'cancelled' }),
]

const idle = { isLoading: false, isError: false, error: null, refetch: vi.fn() }

function Where() {
  const location = useLocation()
  return <output data-testid="where">{location.search}</output>
}

function render(route = '/job-cards') {
  return renderWithProviders(
    <>
      <JobCards />
      <Where />
    </>,
    { role: 'owner', route },
  )
}

const strip = () => screen.getByTestId('pipeline-strip')
const tile = (label: RegExp) => within(strip()).getByRole('button', { name: label })
const shownIds = () =>
  screen
    .getAllByRole('row')
    .map((row) => row.textContent ?? '')
    .flatMap((text) => text.match(/JC-\d/g) ?? [])

beforeEach(() => {
  vi.clearAllMocks()
  whole.mockReturnValue({ ...idle, data: ROWS })
  collection.mockReturnValue({ ...idle, data: [] })
})

describe('one stage filter above the list', () => {
  it('draws the pipeline strip and no second strip of status tabs', () => {
    render()
    expect(strip()).toBeInTheDocument()
    expect(screen.queryByRole('tablist', { name: 'Filter by status' })).not.toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Status' })).toBeInTheDocument()
  })

  it('reads the stage from the URL and shows only that stage', () => {
    render('/job-cards?stage=repair')
    expect(tile(/Repair/)).toHaveAttribute('aria-pressed', 'true')
    expect(shownIds().sort()).toEqual(['JC-1', 'JC-2'])
  })

  it('writes the stage to the URL when chosen, and clears it when chosen again', async () => {
    render()
    await userEvent.click(tile(/Check-In/))
    expect(screen.getByTestId('where')).toHaveTextContent('stage=checkin')
    // JC-5 is cancelled: it is at no stage, as the server counts it.
    expect(shownIds()).toEqual(['JC-3'])

    await userEvent.click(tile(/Check-In/))
    expect(screen.getByTestId('where')).not.toHaveTextContent('stage=')
    expect(shownIds()).toHaveLength(ROWS.length)
  })
})

describe('the counts are the rows each stage shows', () => {
  it('counts every card but the cancelled one when nothing else is chosen', () => {
    render()
    expect(tile(/Repair/)).toHaveTextContent('2')
    expect(tile(/Check-In/)).toHaveTextContent('1')
  })

  it('counts through the board status filter, which stays in the URL', async () => {
    render()
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Status' }), 'cancelled')
    expect(screen.getByTestId('where')).toHaveTextContent('status=cancelled')
    expect(tile(/Check-In/)).toHaveTextContent('0')
    expect(tile(/Repair/)).toHaveTextContent('0')
    expect(shownIds()).toEqual(['JC-5'])
  })

  it('counts through the search, so a stage never promises rows it will not show', async () => {
    render()
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search job cards' }), 'Faisal')
    expect(tile(/Repair/)).toHaveTextContent('1')
    expect(tile(/Check-In/)).toHaveTextContent('0')

    await userEvent.click(tile(/Repair/))
    expect(shownIds()).toEqual(['JC-1'])
  })

  it('combines a stage and a status from the URL', () => {
    render('/job-cards?stage=checkin&status=pending')
    expect(shownIds()).toEqual(['JC-3'])
    expect(tile(/Check-In/)).toHaveTextContent('1')
  })
})
