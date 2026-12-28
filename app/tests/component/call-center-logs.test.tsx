import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { repository, type CallLogRow } from '@/data/repository'
import { removeFixtureRows, seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'

/** The call log (BLK-013 pack R): server-searched, server-filtered, paged,
 *  with KPI tiles from server totals and a status select that offers only the
 *  moves the lifecycle allows.
 *
 *  The fixture repository holds no call logs — a seeded one would be an
 *  invented call — so rows are seeded through `seedFixtureRows`
 *  in the wire shape the API serves, exactly as the support dashboard's test
 *  seeds its tickets. `isLive` is swapped through a getter on the mocked
 *  module so the edit controls can be exercised. */

const live = vi.hoisted(() => ({ isLive: false }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get isLive() {
      return live.isLive
    },
  }
})

let n = 0
function seed(patch: Partial<CallLogRow>): CallLogRow {
  n += 1
  const code = `CALL-2026-${String(900 + n).padStart(4, '0')}`
  return seedFixtureRows(repository.callLogs, [
    {
      id: code,
      code,
      direction: 'inbound',
      phone: '0551234567',
      disposition: 'answered',
      status: 'logged',
      customerId: null,
      customerName: '',
      vehicleId: null,
      vehicleLabel: '',
      appointmentId: null,
      appointmentLabel: '',
      jobCardId: null,
      jobCode: '',
      agentId: '01JAGENT000000000000000001',
      agentName: 'Noura',
      startedAt: '2026-09-20T08:00:00.000Z',
      endedAt: null,
      durationSeconds: 185,
      notes: '',
      followUpDue: null,
      resolvedAt: null,
      ...patch,
    } as CallLogRow,
  ])[0]
}

function clear(): void {
  removeFixtureRows(repository.callLogs, () => true)
}

beforeEach(() => {
  live.isLive = false
  clear()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('CallCenterLogs', () => {
  it('demo build with no calls: the honest empty state, no invented rows', async () => {
    const { CallCenterLogs } = await import('@/screens/call-center/CallCenterLogs')
    const { container } = renderWithProviders(<CallCenterLogs />, { role: 'callcenter' })

    expect(await screen.findByText('No calls logged yet')).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/no data source yet/i)
    /* Export needs the live API and the x grant. */
    expect(screen.queryByRole('button', { name: 'Export CSV' })).not.toBeInTheDocument()
  })

  it('lists a logged call with its code, customer, agent and duration', async () => {
    await seed({ customerName: 'Faisal Al-Harbi', vehicleLabel: 'Toyota Camry · ABC 1234' })
    const { CallCenterLogs } = await import('@/screens/call-center/CallCenterLogs')
    renderWithProviders(<CallCenterLogs />, { role: 'callcenter' })

    expect((await screen.findAllByText('Faisal Al-Harbi')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Toyota Camry · ABC 1234').length).toBeGreaterThan(0)
    expect(screen.getAllByText('3:05').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Noura').length).toBeGreaterThan(0)
  })

  it('sends search and filters to the server and goes back to page 1', async () => {
    await seed({})
    const list = vi.spyOn(repository.callLogs, 'list')
    const user = userEvent.setup()
    const { CallCenterLogs } = await import('@/screens/call-center/CallCenterLogs')
    renderWithProviders(<CallCenterLogs />, { role: 'callcenter' })
    await screen.findAllByText('0551234567')

    await user.selectOptions(screen.getByLabelText('Direction'), 'outbound')
    await waitFor(() =>
      expect(list).toHaveBeenCalledWith(
        expect.objectContaining({ page: 1, pageSize: 25, sort: 'startedAt:desc', filter: { direction: 'outbound' } }),
      ),
    )
    await user.type(screen.getByLabelText('Search calls...'), 'zebra')
    await waitFor(() =>
      expect(list).toHaveBeenCalledWith(expect.objectContaining({ page: 1, q: 'zebra', filter: { direction: 'outbound' } })),
    )
    expect(await screen.findByText('No calls match these filters')).toBeInTheDocument()
  })

  it('offers only the legal status moves, and none from a resolved call', async () => {
    live.isLive = true
    await seed({ status: 'follow_up_required', followUpDue: '2031-01-01', phone: '0550000001' })
    await seed({ status: 'resolved', phone: '0550000002' })
    const { CallCenterLogs } = await import('@/screens/call-center/CallCenterLogs')
    renderWithProviders(<CallCenterLogs />, { role: 'callcenter' })

    const selects = await screen.findAllByRole('combobox', { name: /^Status: CALL-/ })
    /* One select per editable row (desktop table + mobile card may both render). */
    const open = selects.find((s) => (s as HTMLSelectElement).value === 'follow_up_required')!
    const offered = within(open).getAllByRole('option').map((o) => (o as HTMLOptionElement).value)
    expect(offered).toEqual(['follow_up_required', 'resolved'])
    /* The resolved call is shown as a badge, with nothing to move to. */
    expect(selects.every((s) => (s as HTMLSelectElement).value !== 'resolved')).toBe(true)
  })

  it('does not offer a logged call a follow-up it cannot set without a date', async () => {
    /* The writer 422s status=follow_up_required on a row with no followUpDue,
     * and this screen PATCHes status alone — so the move is not offered. */
    live.isLive = true
    const row = await seed({ status: 'logged', followUpDue: null, phone: '0550000005' })
    const { CallCenterLogs } = await import('@/screens/call-center/CallCenterLogs')
    renderWithProviders(<CallCenterLogs />, { role: 'callcenter' })

    const selects = await screen.findAllByRole('combobox', { name: `Status: ${row.code}` })
    for (const select of selects) {
      const offered = within(select).getAllByRole('option').map((o) => (o as HTMLOptionElement).value)
      expect(offered).toEqual(['logged', 'resolved'])
    }
  })

  it('moves a status through the collection update', async () => {
    live.isLive = true
    const row = await seed({ status: 'logged', phone: '0550000003' })
    const update = vi.spyOn(repository.callLogs, 'update')
    const user = userEvent.setup()
    const { CallCenterLogs } = await import('@/screens/call-center/CallCenterLogs')
    renderWithProviders(<CallCenterLogs />, { role: 'callcenter' })

    const [select] = await screen.findAllByRole('combobox', { name: `Status: ${row.code}` })
    await user.selectOptions(select!, 'resolved')
    await waitFor(() => expect(update).toHaveBeenCalledWith(row._id, { status: 'resolved' }, expect.anything()))
  })

  it('a view-only role sees statuses as badges, not selects', async () => {
    live.isLive = true
    await seed({ status: 'logged', phone: '0550000004' })
    const { CallCenterLogs } = await import('@/screens/call-center/CallCenterLogs')
    renderWithProviders(<CallCenterLogs />, { role: 'frontdesk' })

    expect((await screen.findAllByText('0550000004')).length).toBeGreaterThan(0)
    expect(screen.queryAllByRole('combobox', { name: /^Status: CALL-/ })).toHaveLength(0)
    expect(screen.queryByRole('button', { name: 'Export CSV' })).not.toBeInTheDocument()
  })

  it('a manager in a live build may export', async () => {
    live.isLive = true
    const { CallCenterLogs } = await import('@/screens/call-center/CallCenterLogs')
    renderWithProviders(<CallCenterLogs />, { role: 'manager' })
    expect(await screen.findByRole('button', { name: 'Export CSV' })).toBeInTheDocument()
  })

  it('a failed read is an error state with a retry', async () => {
    vi.spyOn(repository.callLogs, 'list').mockRejectedValue(new Error('boom'))
    const { CallCenterLogs } = await import('@/screens/call-center/CallCenterLogs')
    renderWithProviders(<CallCenterLogs />, { role: 'callcenter' })
    expect(await screen.findByText('Could not load the call log')).toBeInTheDocument()
  })

  it('keeps a resolved call’s follow-up date as history, not as due', async () => {
    await seed({ status: 'resolved', followUpDue: '2026-09-21', phone: '0550000009' })
    const { CallCenterLogs } = await import('@/screens/call-center/CallCenterLogs')
    renderWithProviders(<CallCenterLogs />, { role: 'callcenter' })
    const [phone] = await screen.findAllByText('0550000009')
    const row = phone!.closest('tr')!
    expect(row).toHaveTextContent('Was due 2026-09-21')
  })
})
