import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderScreen } from './helpers/render'

/** P1-3: the bookings list is chronological — date first, then time within
 *  that date, whatever order the API or a fixture happens to return. */
const h = vi.hoisted(() => ({ apptList: vi.fn(), bayList: vi.fn() }))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    isLive: true,
    repository: {
      ...actual.repository,
      appointments: { ...actual.repository.appointments, list: h.apptList },
      serviceBays: { ...actual.repository.serviceBays, list: h.bayList },
    },
  }
})

const appointment = (
  id: string,
  cust: string,
  scheduledDate: string | null,
  time: string,
  startMinute: number,
) => ({
  _id: id,
  time,
  startMinute,
  cust,
  veh: 'Toyota Camry 2022',
  plate: 'RUH 4821',
  svc: 'Oil Change',
  status: 'confirmed',
  bay: 'Bay 1',
  tech: '',
  mins: 60,
  scheduledDate,
})

/* Deliberately out of order: later date first, evening before morning, and
 * one booking with no day at all. */
const ROWS = [
  appointment('01A', 'Second Day Afternoon', '2032-03-02', '2:00 PM', 840),
  appointment('01B', 'Second Day Morning', '2032-03-02', '9:00 AM', 540),
  appointment('01C', 'First Day Evening', '2032-03-01', '5:00 PM', 1020),
  appointment('01D', 'First Day Morning', '2032-03-01', '8:00 AM', 480),
  appointment('01E', 'No Day', null, '9:00 AM', 540),
  appointment('01F', 'Second Day Late Morning', '2032-03-02', '10:00 AM', 600),
]
const EXPECTED = [
  'First Day Morning',
  'First Day Evening',
  'Second Day Morning',
  'Second Day Late Morning',
  'Second Day Afternoon',
  'No Day',
]

const page = (rows: unknown[]) => ({
  rows: [...rows],
  page: { page: 1, pageSize: 25, total: rows.length, totalPages: 1 },
})

beforeEach(() => {
  h.apptList.mockReset().mockResolvedValue(page(ROWS))
  h.bayList.mockReset().mockResolvedValue(page([]))
})

describe('Appointments list order', () => {
  it('sorts by date, then by start time, with an undated booking last', async () => {
    const { Appointments } = await import('@/screens/registry/Appointments')
    renderScreen(Appointments, { role: 'owner' })
    await screen.findByText('First Day Morning')

    const rows = screen.getAllByTestId('data-table-row')
    const order = rows.map((row) => ROWS.find((r) => row.textContent?.includes(r.cust))?.cust)
    expect(order).toEqual(EXPECTED)
  })
})
