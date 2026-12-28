import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'
import { TechnicianPortalParts } from '@/screens/portals/technician/TechnicianPortalParts'

/** GL-05: a technician requests more parts from the job; an approver the
 *  organization names (D-096) decides; the storekeeper issues from stock.
 *
 *  The technician side is `TechnicianPortalParts` (via `portalApi`); the staff
 *  side is `PartRequestsPanel` on Inventory (via `partRequestsApi`).
 *  These pin: the form sends the chosen job, quantity and reason and nothing
 *  else; the technician's requests show their state and no prices; an unset
 *  D-096 is named and offers no decision; decisions and issues call the
 *  server and say why they failed when they do. */

const live = vi.hoisted(() => ({
  portal: null as Record<string, (...args: unknown[]) => Promise<unknown>> | null,
  requests: null as Record<string, (...args: unknown[]) => Promise<unknown>> | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get portalApi() {
      return live.portal
    },
    get partRequestsApi() {
      return live.requests
    },
  }
})

beforeEach(() => {
  live.portal = null
  live.requests = null
})

function request(overrides: Record<string, unknown> = {}) {
  return {
    id: 'r1', code: 'JPR-AAAAAA', status: 'requested', jobCardId: 'j1', jobCode: 'A3F8B2C1', vehicle: 'Toyota Camry 2022',
    technicianName: 'Saeed Al-Zahrani', requestedBy: 'u-tech', description: 'Brake pads — rear', partSku: 'BP-RR-220', partId: null, qty: 2,
    reason: 'Worn below limit', decidedBy: null, decidedAt: null, decisionNote: null, issuedBy: null, issuedAt: null,
    issuedPartSku: null, createdAt: '2026-10-20T08:00:00.000Z',
    ...overrides,
  }
}

describe('technician: requesting parts', () => {
  it('sends the chosen job, the part, the quantity and the reason', async () => {
    const createPartRequest = vi.fn(async (body: unknown) => request({ ...(body as object), code: 'JPR-NEW001' }))
    live.portal = {
      technicianParts: async () => ({ lines: [], networkRequests: [], partRequests: [] }),
      createPartRequest,
    }
    const { TechnicianPortalParts } = await import('@/screens/portals/technician/TechnicianPortalParts')
    renderWithProviders(<TechnicianPortalParts />, { role: 'technician' })

    const job = (await screen.findByLabelText('Job')) as HTMLSelectElement
    const option = within(job).getByText(/A3F8B2C1/) as HTMLOptionElement
    fireEvent.change(job, { target: { value: option.value } })
    fireEvent.change(screen.getByLabelText('Part needed'), { target: { value: 'Brake pads — rear' } })
    fireEvent.change(screen.getByLabelText('Qty'), { target: { value: '2' } })

    const send = screen.getByRole('button', { name: /Send request/ })
    expect(send).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Worn below limit' } })
    expect(send).toBeEnabled()
    fireEvent.click(send)

    await waitFor(() => expect(createPartRequest).toHaveBeenCalledTimes(1))
    expect(createPartRequest.mock.calls[0]![0]).toEqual({
      jobCardId: option.value,
      description: 'Brake pads — rear',
      qty: 2,
      reason: 'Worn below limit',
    })
    expect(await screen.findByRole('status')).toHaveTextContent('JPR-NEW001')
  })

  it('picks the part from the catalogue rather than typing a SKU', async () => {
    const createPartRequest = vi.fn(async (body: unknown) => request({ ...(body as object), code: 'JPR-NEW002' }))
    live.portal = {
      technicianParts: async () => ({ lines: [], networkRequests: [], partRequests: [] }),
      createPartRequest,
    }
    const { TechnicianPortalParts } = await import('@/screens/portals/technician/TechnicianPortalParts')
    renderWithProviders(<TechnicianPortalParts />, { role: 'technician' })

    /* The part is chosen from the organization's own catalogue, so the SKU
     * the server resolves is one it knows — and the free-text SKU is gone. */
    expect(screen.queryByLabelText('SKU (if known)')).toBeNull()
    const picker = (await screen.findByLabelText('Part')) as HTMLSelectElement
    const option = within(picker).getAllByRole('option')[1]! as HTMLOptionElement
    expect(option.value).not.toBe('')

    const job = (await screen.findByLabelText('Job')) as HTMLSelectElement
    fireEvent.change(job, { target: { value: (within(job).getByText(/A3F8B2C1/) as HTMLOptionElement).value } })
    fireEvent.change(picker, { target: { value: option.value } })
    /* Picking a part fills an empty description with the catalogue's own name. */
    expect(screen.getByLabelText('Part needed')).toHaveValue(option.textContent!.split(' · ').slice(1).join(' · '))
    fireEvent.change(screen.getByLabelText('Part needed'), { target: { value: 'Brake pads — rear' } })
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Worn below limit' } })
    fireEvent.click(screen.getByRole('button', { name: /Send request/ }))

    await waitFor(() => expect(createPartRequest).toHaveBeenCalledTimes(1))
    expect(createPartRequest.mock.calls[0]![0]).toMatchObject({ partSku: option.value })
  })

  it('shows the server’s refusal instead of a success', async () => {
    live.portal = {
      technicianParts: async () => ({ lines: [], networkRequests: [], partRequests: [] }),
      createPartRequest: async () => {
        throw new Error('Job card not found.')
      },
    }
    const { TechnicianPortalParts } = await import('@/screens/portals/technician/TechnicianPortalParts')
    renderWithProviders(<TechnicianPortalParts />, { role: 'technician' })
    const job = (await screen.findByLabelText('Job')) as HTMLSelectElement
    fireEvent.change(job, { target: { value: (within(job).getByText(/A3F8B2C1/) as HTMLOptionElement).value } })
    fireEvent.change(screen.getByLabelText('Part needed'), { target: { value: 'Oil filter' } })
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Service' } })
    fireEvent.click(screen.getByRole('button', { name: /Send request/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Job card not found.')
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('lists requested, approved, declined and issued parts with the decision note, and no prices', async () => {
    live.portal = {
      technicianParts: async () => ({
        lines: [],
        networkRequests: [],
        partRequests: [
          request({ id: 'a', code: 'JPR-REQ001', status: 'requested' }),
          request({ id: 'b', code: 'JPR-APP001', status: 'approved' }),
          request({ id: 'c', code: 'JPR-DEC001', status: 'declined', decisionNote: 'Replaced last month' }),
          request({ id: 'd', code: 'JPR-ISS001', status: 'issued' }),
        ],
      }),
    }
    const { TechnicianPortalParts } = await import('@/screens/portals/technician/TechnicianPortalParts')
    const { container } = renderWithProviders(<TechnicianPortalParts />, { role: 'technician' })
    expect((await screen.findAllByText('Awaiting approval')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Approved — awaiting issue').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Declined').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Issued').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Replaced last month').length).toBeGreaterThan(0)
    expect(container.textContent).not.toContain('SAR')
  })
})

describe('staff: approving and issuing', () => {
  const queue = (
    overrides: { configured?: boolean; canDecide?: boolean; canIssue?: boolean; rows?: unknown[]; warnings?: unknown } = {},
  ) => ({
    warnings: overrides.warnings,
    rows: overrides.rows ?? [request()],
    approval: {
      decision: 'D-096',
      key: 'inventory.partRequestApproverRoles',
      configured: overrides.configured ?? true,
      roles: overrides.configured === false ? [] : ['manager'],
      canDecide: overrides.canDecide ?? true,
    },
    canIssue: overrides.canIssue ?? false,
  })

  it('names the open decision and offers no approval while D-096 is unset', async () => {
    live.requests = { list: async () => queue({ configured: false, canDecide: false }) }
    const { PartRequestsPanel } = await import('@/screens/inventory/PartRequestsPanel')
    renderWithProviders(<PartRequestsPanel />, { role: 'manager' })
    expect(await screen.findByText('D-096')).toBeInTheDocument()
    expect(screen.getByText('Brake pads — rear')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Approve/ })).toBeNull()
  })

  it('approves through the server', async () => {
    const approve = vi.fn(async () => request({ status: 'approved' }))
    live.requests = { list: async () => queue(), approve }
    const { PartRequestsPanel } = await import('@/screens/inventory/PartRequestsPanel')
    renderWithProviders(<PartRequestsPanel />, { role: 'manager' })
    fireEvent.click(await screen.findByRole('button', { name: /Approve/ }))
    await waitFor(() => expect(approve).toHaveBeenCalledWith('r1'))
  })

  it('declines only with a reason', async () => {
    const decline = vi.fn(async () => request({ status: 'declined' }))
    live.requests = { list: async () => queue(), decline }
    const { PartRequestsPanel } = await import('@/screens/inventory/PartRequestsPanel')
    renderWithProviders(<PartRequestsPanel />, { role: 'manager' })
    fireEvent.click(await screen.findByRole('button', { name: /^Decline$/ }))
    const dialog = await screen.findByRole('dialog')
    const confirm = within(dialog).getByRole('button', { name: /^Decline$/ })
    expect(confirm).toBeDisabled()
    fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value: 'Not needed' } })
    fireEvent.click(confirm)
    await waitFor(() => expect(decline).toHaveBeenCalledWith('r1', 'Not needed'))
  })

  it('declines an approved request that can no longer be issued', async () => {
    const decline = vi.fn(async () => request({ status: 'declined' }))
    live.requests = { list: async () => queue({ rows: [request({ status: 'approved' })] }), decline }
    const { PartRequestsPanel } = await import('@/screens/inventory/PartRequestsPanel')
    renderWithProviders(<PartRequestsPanel />, { role: 'manager' })
    fireEvent.click(await screen.findByRole('button', { name: /^Decline$/ }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value: 'Wrong part' } })
    fireEvent.click(within(dialog).getByRole('button', { name: /^Decline$/ }))
    await waitFor(() => expect(decline).toHaveBeenCalledWith('r1', 'Wrong part'))
  })

  it('offers no decline on an approved request to a role that may not decide', async () => {
    live.requests = {
      list: async () => queue({ canDecide: false, canIssue: true, rows: [request({ status: 'approved' })] }),
    }
    const { PartRequestsPanel } = await import('@/screens/inventory/PartRequestsPanel')
    renderWithProviders(<PartRequestsPanel />, { role: 'parts' })
    await screen.findByRole('button', { name: /Issue from stock/ })
    expect(screen.queryByRole('button', { name: /^Decline$/ })).toBeNull()
  })

  it('warns about a job with no approved estimate and about a repeated part, and still allows both', async () => {
    const approve = vi.fn(async () => request({ status: 'approved' }))
    live.requests = {
      list: async () => queue({ warnings: { r1: { noApprovedEstimate: true, duplicateCodes: ['JPR-OTHER1'] } } }),
      approve,
    }
    const { PartRequestsPanel } = await import('@/screens/inventory/PartRequestsPanel')
    renderWithProviders(<PartRequestsPanel />, { role: 'manager' })
    expect(await screen.findByText(/no approved estimate, so this part may go unbilled/)).toBeInTheDocument()
    expect(screen.getByText(/JPR-OTHER1/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Approve/ }))
    await waitFor(() => expect(approve).toHaveBeenCalledWith('r1'))
  })

  it('issues an approved request from stock with its SKU, and shows a stock refusal', async () => {
    const issue = vi.fn(async () => {
      throw new Error('Not enough stock on hand.')
    })
    live.requests = { list: async () => queue({ canIssue: true, rows: [request({ status: 'approved' })] }), issue }
    const { PartRequestsPanel } = await import('@/screens/inventory/PartRequestsPanel')
    renderWithProviders(<PartRequestsPanel />, { role: 'parts' })
    fireEvent.click(await screen.findByRole('button', { name: /Issue from stock/ }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByLabelText('Part SKU')).toHaveValue('BP-RR-220')
    fireEvent.click(within(dialog).getByRole('button', { name: /Issue from stock/ }))
    await waitFor(() => expect(issue).toHaveBeenCalledWith('r1', 'BP-RR-220'))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Not enough stock on hand.')
  })

  it('fixes the SKU of a named request, and refuses to issue one whose wording names another part', async () => {
    const issue = vi.fn(async () => request({ status: 'issued' }))
    /* The catalogue carries BP-FR-220 as "Brake Pads (Front)"; a request that
     * says "Air filter" while carrying that SKU is the RP10 row. */
    live.requests = {
      list: async () =>
        queue({
          canIssue: true,
          rows: [request({ status: 'approved', description: 'Air filter', partSku: 'BP-FR-220' })],
        }),
      issue,
    }
    const { PartRequestsPanel } = await import('@/screens/inventory/PartRequestsPanel')
    renderWithProviders(<PartRequestsPanel />, { role: 'parts' })

    /* The queue already marks the row as disagreeing with the catalogue. */
    expect(await screen.findByText('Description and SKU disagree')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Issue from stock/ }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByLabelText('Part SKU')).toHaveValue('BP-FR-220')
    expect(within(dialog).getByLabelText('Part SKU')).toHaveAttribute('readonly')
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/describes a different part/)
    const confirm = within(dialog).getByRole('button', { name: /Issue from stock/ })
    expect(confirm).toBeDisabled()
    fireEvent.click(confirm)
    expect(issue).not.toHaveBeenCalled()
  })

  it('issues the named part for a request whose wording matches the catalogue', async () => {
    const issue = vi.fn(async () => request({ status: 'issued' }))
    live.requests = {
      list: async () =>
        queue({
          canIssue: true,
          rows: [request({ status: 'approved', description: 'Brake Pads (Front)', partSku: 'BP-FR-220' })],
        }),
      issue,
    }
    const { PartRequestsPanel } = await import('@/screens/inventory/PartRequestsPanel')
    renderWithProviders(<PartRequestsPanel />, { role: 'parts' })
    fireEvent.click(await screen.findByRole('button', { name: /Issue from stock/ }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).queryByRole('alert')).toBeNull()
    fireEvent.click(within(dialog).getByRole('button', { name: /Issue from stock/ }))
    await waitFor(() => expect(issue).toHaveBeenCalledWith('r1', 'BP-FR-220'))
  })

  it('follows the recorded part through a rename: no disagreement, and it is issued by its id', async () => {
    const { repository } = await import('@/data/repository')
    const catalogue = await repository.parts.list({ pageSize: 200 })
    /* The sample catalogue has no ids; the server's rows always do. */
    const pads = { ...catalogue.rows.find((row) => row.sku === 'BP-FR-220')!, _id: '01PART0001' }
    const list = vi.spyOn(repository.parts, 'list').mockResolvedValue({ ...catalogue, rows: [pads] })
    const issue = vi.fn(async () => request({ status: 'issued' }))
    live.requests = {
      list: async () =>
        queue({
          canIssue: true,
          /* Raised when the part had another name and another SKU. */
          rows: [request({ status: 'approved', description: 'Old pad name', partSku: 'OLD-SKU', partId: pads._id })],
        }),
      issue,
    }
    const { PartRequestsPanel } = await import('@/screens/inventory/PartRequestsPanel')
    renderWithProviders(<PartRequestsPanel />, { role: 'parts' })
    fireEvent.click(await screen.findByRole('button', { name: /Issue from stock/ }))
    const dialog = await screen.findByRole('dialog')
    await waitFor(() => expect(within(dialog).getByLabelText('Part SKU')).toHaveValue('BP-FR-220'))
    expect(within(dialog).getByText(pads.name)).toBeInTheDocument()
    expect(within(dialog).queryByRole('alert')).toBeNull()
    /* Only the summary card's own label: no line is marked with it. */
    expect(screen.getAllByText('Description and SKU disagree')).toHaveLength(1)
    fireEvent.click(within(dialog).getByRole('button', { name: /Issue from stock/ }))
    await waitFor(() => expect(issue).toHaveBeenCalledWith('r1', pads._id))
    list.mockRestore()
  })

  it('lets the approver decline an approved request that has not been issued, and not approve it twice', async () => {
    const decline = vi.fn(async () => request({ status: 'declined' }))
    live.requests = { list: async () => queue({ rows: [request({ status: 'approved' })] }), decline }
    const { PartRequestsPanel } = await import('@/screens/inventory/PartRequestsPanel')
    renderWithProviders(<PartRequestsPanel />, { role: 'manager' })
    fireEvent.click(await screen.findByRole('button', { name: /^Decline$/ }))
    expect(screen.queryByRole('button', { name: /^Approve$/ })).toBeNull()
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value: 'Raise it again' } })
    fireEvent.click(within(dialog).getByRole('button', { name: /^Decline$/ }))
    await waitFor(() => expect(decline).toHaveBeenCalledWith('r1', 'Raise it again'))
  })

  it('says the queue needs a live server on the fixture build', async () => {
    const { PartRequestsPanel } = await import('@/screens/inventory/PartRequestsPanel')
    renderWithProviders(<PartRequestsPanel />, { role: 'manager' })
    expect(screen.getByText('Part requests need a live server')).toBeInTheDocument()
  })
})

/** Section 2 — Parts on a phone (390x844).
 *
 *  Four stacked card lists is a page a technician has to scroll through to
 *  reach the one thing they came for, so the phone shows one section at a
 *  time on the design's pill rail, with the count of each on its pill. The
 *  request form stacks to one field per row and its primary action is a
 *  full-width 52px control. The wide layout keeps all four sections.
 */
describe('TechnicianPortalParts — the phone composition', () => {
  afterEach(() => setViewportWidth(1280))

  const parts = {
    lines: [
      {
        source: 'estimate',
        jobCode: 'A3F8B2C1',
        vehicle: 'Toyota Camry 2022',
        description: 'Brake pads — rear',
        partSku: 'BP-RR-220',
        qty: 2,
        documentCode: 'EST-1',
        documentStatus: 'approved',
      },
    ],
    networkRequests: [
      { code: 'PN-1', jobCode: 'A3F8B2C1', partName: 'Alternator', qty: 1, status: 'open' },
    ],
    partRequests: [request()],
  }

  it('shows one section at a time on a pill rail, with counts', async () => {
    live.portal = { technicianParts: async () => parts, createPartRequest: async () => request() }
    setViewportWidth(390)
    renderWithProviders(<TechnicianPortalParts />, { role: 'technician' })

    const rail = await screen.findByRole('tablist', { name: 'Parts sections' })
    expect(within(rail).getByRole('tab', { name: /Request/ })).toHaveAttribute('aria-selected', 'true')

    /* The request form is what the rail opens on, stacked and full width. */
    const send = screen.getByRole('button', { name: /Send request/ })
    expect(send.className).toMatch(/w-full/)
    /* The other sections are not on the page until their pill is pressed. */
    expect(screen.queryByText('Brake pads — rear')).not.toBeInTheDocument()

    fireEvent.click(within(rail).getByRole('tab', { name: /On your jobs/ }))
    expect((await screen.findAllByText('Brake pads — rear')).length).toBe(1)
    /* As a labelled card, not a table row. */
    expect(screen.getAllByText('Job Card').length).toBeGreaterThan(0)

    fireEvent.click(within(rail).getByRole('tab', { name: /Network/ }))
    expect(await screen.findByText('Alternator')).toBeInTheDocument()
  })

  it('keeps all four sections and the two-column form on a desktop', async () => {
    live.portal = { technicianParts: async () => parts, createPartRequest: async () => request() }
    renderWithProviders(<TechnicianPortalParts />, { role: 'technician' })

    /* Twice over: once as the technician's own request, once as the line on
     * the job — both sections are on the page at the same time. */
    expect((await screen.findAllByText('Brake pads — rear')).length).toBe(2)
    expect(screen.getByText('Alternator')).toBeInTheDocument()
    expect(screen.queryByRole('tablist', { name: 'Parts sections' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Send request/ }).className).not.toMatch(/w-full/)
  })

  it('keeps the loading, empty and no-API states on a phone', async () => {
    setViewportWidth(390)
    /* No API: the portal reads live records only, and says so. */
    const demo = renderWithProviders(<TechnicianPortalParts />, { role: 'technician' })
    expect(await screen.findByText('This portal reads live records only')).toBeInTheDocument()
    demo.unmount()

    live.portal = {
      technicianParts: async () => ({ lines: [], networkRequests: [], partRequests: [] }),
      createPartRequest: async () => request(),
    }
    renderWithProviders(<TechnicianPortalParts />, { role: 'technician' })
    const rail = await screen.findByRole('tablist', { name: 'Parts sections' })
    fireEvent.click(within(rail).getByRole('tab', { name: /Yours/ }))
    expect(await screen.findByText('No part requests yet')).toBeInTheDocument()
  })

  it('says so on a phone when the read fails', async () => {
    live.portal = {
      technicianParts: async () => {
        throw new Error('The parts service is unreachable.')
      },
      createPartRequest: async () => request(),
    }
    setViewportWidth(390)
    renderWithProviders(<TechnicianPortalParts />, { role: 'technician' })
    expect(await screen.findByText(/The parts service is unreachable/)).toBeInTheDocument()
  })
})
