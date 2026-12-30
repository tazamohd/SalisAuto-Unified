/** Branches (admin) — adding a branch through the product.
 *
 *  The screen had an "Add Branch" button that was disabled and did nothing,
 *  because the API could not do it either: the generic collection router
 *  stamped the new row with the caller's own branch and gated creation on a
 *  grant no operating role holds, so the owner's POST was refused. The server
 *  answers that POST properly now (`server/src/routes/branches.ts`), and this
 *  file is the client's half of the round trip:
 *
 *  - the button appears for a role that holds `admin:c` and for nobody else
 *    (the server refuses the rest anyway; the screen does not offer a button
 *    that always ends in a 403);
 *  - the form asks the create mutation, and the payload carries only what a
 *    reader may decide — never `orgId`, `branchId` or `isMain`, which are
 *    the server's to decide and are refused with a 400 that names them.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderScreen } from './helpers/render'

const { list, create } = vi.hoisted(() => ({ list: vi.fn(), create: vi.fn() }))

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...actual,
    isLive: true,
    repository: {
      ...actual.repository,
      branches: { ...actual.repository.branches, list, create },
    },
  }
})

const { Branches } = await import('@/screens/admin/Branches')

const page = (rows: unknown[]) => ({
  rows,
  page: { page: 1, pageSize: 200, total: rows.length, totalPages: 1 },
})

function branch(over: Record<string, unknown> = {}) {
  return {
    _id: '01BRANCH000000000000000001',
    _version: 1,
    name: 'Riyadh Main',
    nameAr: 'الفرع الرئيسي',
    city: 'Riyadh',
    isMain: true,
    address: '',
    phone: '',
    latMicro: null,
    lngMicro: null,
    ...over,
  }
}

beforeEach(() => {
  list.mockReset()
  create.mockReset()
  list.mockResolvedValue(page([branch()]))
  create.mockResolvedValue(
    branch({ _id: '01BRANCH000000000000000002', name: 'Jubail Branch', city: 'Jubail', isMain: false }),
  )
})

/** The dialog's own button, not the form's visually hidden submit button.
 *
 *  The form carries a hidden submit control so that Enter in a text field
 *  submits it, and both answer to the same name — the visible one is the
 *  button in the footer, and it is the one a reader clicks. */
function footerButton(dialog: HTMLElement, name: RegExp): HTMLElement {
  const buttons = within(dialog).getAllByRole('button', { name })
  const visible = buttons.find((button) => button.getAttribute('type') !== 'submit')
  if (!visible) throw new Error(`no footer button matching ${name}`)
  return visible
}

describe('Branches — adding a branch', () => {
  it('offers the action to a role that may administer', async () => {
    renderScreen(Branches, { role: 'owner' })
    await screen.findByText('Riyadh Main')
    expect(screen.getByRole('button', { name: /Add Branch/ })).toBeInTheDocument()
  })

  it('does not offer it to a role that may not', async () => {
    /* The manager holds `admin:v` and no `admin:c`: a branch is an
     * organization-level fact, and the server refuses the create for a
     * branch-scoped role anyway. */
    renderScreen(Branches, { role: 'manager' })
    await screen.findByText('Riyadh Main')
    expect(screen.queryByRole('button', { name: /Add Branch/ })).toBeNull()
  })

  it('creates a branch through the create mutation', async () => {
    renderScreen(Branches, { role: 'owner' })
    await screen.findByText('Riyadh Main')

    fireEvent.click(screen.getByRole('button', { name: /Add Branch/ }))
    const dialog = await screen.findByRole('dialog')

    fireEvent.change(within(dialog).getByLabelText(/Branch Name/), { target: { value: 'Jubail Branch' } })
    fireEvent.change(within(dialog).getByLabelText(/City/), { target: { value: 'Jubail' } })
    fireEvent.click(footerButton(dialog, /Create Branch/))

    await waitFor(() => expect(create).toHaveBeenCalled())
    const payload = create.mock.calls[0]![0] as Record<string, unknown>
    expect(payload).toMatchObject({ name: 'Jubail Branch', city: 'Jubail' })
    /* The tenancy and the main flag are the server's to decide; the form
     * never sends them, because the server refuses a body that does. */
    expect(payload).not.toHaveProperty('orgId')
    expect(payload).not.toHaveProperty('branchId')
    expect(payload).not.toHaveProperty('isMain')
  })

  it('sends the pin only when both coordinates are there', async () => {
    renderScreen(Branches, { role: 'owner' })
    await screen.findByText('Riyadh Main')

    fireEvent.click(screen.getByRole('button', { name: /Add Branch/ }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText(/Branch Name/), { target: { value: 'Half Pin' } })
    fireEvent.change(within(dialog).getByLabelText(/Latitude/), { target: { value: '24.7136' } })
    fireEvent.click(footerButton(dialog, /Create Branch/))

    /* Half a pin is refused before the request is made — the contract says
     * both or neither, and so does the server. */
    await waitFor(() => expect(within(dialog).getByText(/both a latitude and a longitude/)).toBeInTheDocument())
    expect(create).not.toHaveBeenCalled()
  })
})
