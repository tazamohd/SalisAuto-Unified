import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BoardPage } from '@/components/shell/BoardPage'
import { NotAvailable } from '@/components/shell/NotAvailable'
import { Unavailable } from '@/components/ui/Unavailable'
import { ApprovalInbox } from '@/screens/workshop/ApprovalInbox'
import { RolesPermissions } from '@/screens/admin/RolesPermissions'
import { arabic, renderWithProviders } from '../helpers/render'

/** The Approvals and SettingsRoles boards, and the shared «not available yet»
 *  note both lean on where a board draws a region nothing backs. */

describe('NotAvailable — a nested region', () => {
  it('draws the canonical region: labelled, saying so, with no figure', () => {
    renderWithProviders(<NotAvailable level={3} title="Quiet hours" reason="Not stored." />)
    const region = screen.getByRole('group', { name: 'Quiet hours · Not available yet' })
    expect(within(region).getByRole('heading', { level: 3, name: /Quiet hours/ })).toBeInTheDocument()
    expect(within(region).getByText('Not available yet')).toBeInTheDocument()
    expect(within(region).getByText('Not stored.')).toBeInTheDocument()
    expect(region.textContent).not.toMatch(/\d/)
  })

  it('translates its fixed phrase', () => {
    renderWithProviders(<NotAvailable title="x" />, { language: 'ar' })
    expect(screen.getByRole('group').textContent).toContain(arabic('Not available yet'))
  })
})

describe('NotAvailable — the canonical region', () => {
  it('translates its title and reason inside, once', () => {
    renderWithProviders(
      <NotAvailable title="Suggestions" reason="There is no source for suggestions yet." />,
      { language: 'ar' },
    )
    const region = screen.getByRole('group', { name: `${arabic('Suggestions')} · ${arabic('Not available yet')}` })
    expect(within(region).getByRole('heading', { level: 2, name: arabic('Suggestions') })).toBeInTheDocument()
    expect(within(region).getByText(arabic('There is no source for suggestions yet.'))).toBeInTheDocument()
  })

  it('takes a nested heading level', () => {
    renderWithProviders(<NotAvailable level={3} title="Suggestions" />)
    expect(screen.getByRole('heading', { level: 3, name: 'Suggestions' })).toBeInTheDocument()
  })
})

describe('Unavailable — one value slot', () => {
  it('translates its label and reason inside', () => {
    renderWithProviders(<Unavailable label="Gross margin" reason="The server holds no cost figures to work a margin from." />, {
      language: 'ar',
    })
    const slot = screen.getByRole('group', { name: arabic('Gross margin') })
    expect(slot.textContent).toContain(arabic('Not available yet'))
    expect(slot.textContent).toContain(arabic('The server holds no cost figures to work a margin from.'))
  })
})

describe('BoardPage — the canonical frame', () => {
  const crumbs = [{ label: 'Dashboard', to: '/dashboard' }]

  it('translates the title and draws its English pair under it in Arabic', () => {
    renderWithProviders(
      <BoardPage crumbs={crumbs} title="Approvals" subtitle="Everything waiting on your signature" backTo="/dashboard">
        <p>body</p>
      </BoardPage>,
      { language: 'ar' },
    )
    expect(screen.getByRole('heading', { level: 1, name: arabic('Approvals') })).toBeInTheDocument()
    const english = screen.getByText('Approvals', { selector: '[lang="en"]' })
    expect(english).toBeInTheDocument()
    expect(english.parentElement?.textContent).toBe(`Approvals · ${arabic('Everything waiting on your signature')}`)
    const trail = screen.getByRole('navigation', { name: arabic('Breadcrumb') })
    expect(within(trail).getByRole('link', { name: arabic('Dashboard') })).toHaveAttribute('href', '/dashboard')
  })

  it('draws no English pair under a record title', () => {
    renderWithProviders(
      <BoardPage crumbs={crumbs} title="Rakan Al-Harbi" recordTitle backTo="/dashboard">
        <p>body</p>
      </BoardPage>,
      { language: 'ar' },
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Rakan Al-Harbi' })).toBeInTheDocument()
    expect(screen.queryByText('Rakan Al-Harbi', { selector: '[lang="en"]' })).toBeNull()
  })
})

describe('ApprovalInbox — reject needs a reason', () => {
  it('keeps Reject disabled until a reason is typed, then enables it', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ApprovalInbox />, { role: 'owner' })
    /* The queue holds a draft and a sent estimate (SAL-D2), each with its own
     * Reject; the rule is checked on the sent one's. */
    let card: HTMLElement | null = await screen.findByText('EST-0230')
    while (card && within(card).queryAllByRole('button', { name: /^Reject$/ }).length === 0) card = card.parentElement
    if (!card) throw new Error('no card holds EST-0230 and a Reject button')
    const row = within(card)
    expect(row.getByRole('button', { name: /^Reject$/ })).toBeDisabled()
    await user.type(row.getByRole('textbox', { name: 'Reason for rejecting' }), 'Price is wrong')
    expect(row.getByRole('button', { name: /^Reject$/ })).toBeEnabled()
  })

  it('says what it does not have instead of drawing invented rules or suggestions', async () => {
    renderWithProviders(<ApprovalInbox />, { role: 'owner' })
    await screen.findByText('EST-0230')
    const regions = screen.getAllByRole('group', { name: /Not available yet/ }).map((n) => n.getAttribute('aria-label'))
    expect(regions).toEqual(['Rules per workshop · Not available yet', 'Suggestions · Not available yet'])
  })

  it('is titled Approvals, as the board names it', async () => {
    renderWithProviders(<ApprovalInbox />, { role: 'owner' })
    expect(await screen.findByRole('heading', { level: 1, name: 'Approvals' })).toBeInTheDocument()
  })
})

describe('RolesPermissions — the board over real data', () => {
  it('draws the matrix and the role list, and edits the matrix rather than calling it unavailable', () => {
    renderWithProviders(<RolesPermissions />, { role: 'owner' })
    expect(screen.getByText('Permission Matrix')).toBeInTheDocument()
    expect(screen.getByRole('radiogroup', { name: 'Role' })).toBeInTheDocument()
    /* The editing region is a real editor now (CAP-PLATFORM): the module rows
     * are drawn, so the «not available» note that stood here is gone. */
    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Module' })).toBeInTheDocument()
    expect(screen.queryByText('Editing permissions')).toBeNull()
    /* The board's «New role» button became a grant form — a role is the
     * shipped set, a grant is the server's cell. In this build there is no
     * server, so the form draws nothing; the live behaviour is covered by
     * tests/admin-roles-permissions-matrix.test.tsx. */
    expect(screen.queryByText('New role')).toBeNull()
    /* A build with no server says which matrix it is showing instead of
     * pretending it can be changed. */
    expect(
      screen.getByText(
        'This build has no API configured, so the matrix shown is the shipped one and cannot be changed.',
      ),
    ).toBeInTheDocument()
  })

  it('shows no staff count without a live staff list, rather than a zero', () => {
    renderWithProviders(<RolesPermissions />, { role: 'owner' })
    const roles = within(screen.getByRole('radiogroup', { name: 'Role' }))
    expect(roles.queryByText(/\d+ Users/)).toBeNull()
  })
})
