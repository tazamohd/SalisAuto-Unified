import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ApprovalInbox } from '@/screens/workshop/ApprovalInbox'
import { renderWithProviders } from '../helpers/render'

/** Approvals.dc.html: a rejection carries the reason typed on the row, and the
 *  header offers the notification settings. The fixture build cannot POST a
 *  rejection, so the refusal is surfaced rather than faked into a cleared row. */
describe('ApprovalInbox — reject with a reason', () => {
  it('asks for a reason before a rejection can be sent', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ApprovalInbox />, { role: 'owner' })
    await screen.findByText('EST-0230')
    await user.click(screen.getAllByRole('button', { name: /^Reject$/ })[0] as HTMLElement)

    const reason = screen.getByRole('textbox', { name: 'Reason' })
    const confirm = within(reason.closest('div') as HTMLElement).getByRole('button', { name: /^Reject$/ })
    expect(confirm).toBeDisabled()
    await user.type(reason, 'Priced above the agreed rate')
    expect(confirm).toBeEnabled()

    await user.click(confirm)
    expect(await screen.findByText(/Rejection failed/)).toBeInTheDocument()
    expect(screen.getByText('EST-0230')).toBeInTheDocument()
  })

  it('links to the notification settings from the header', async () => {
    renderWithProviders(<ApprovalInbox />, { role: 'owner' })
    await screen.findByText('EST-0230')
    expect(screen.getByRole('link', { name: 'Notification settings' })).toHaveAttribute('href', '/notification-settings')
  })

  it('states the approver ceiling on each row and does not paint rules it cannot read', async () => {
    renderWithProviders(<ApprovalInbox />, { role: 'owner' })
    await screen.findByText('EST-0230')
    expect(screen.getAllByText(/My ceiling/).length).toBeGreaterThan(1)
    expect(screen.queryByText(/Suggestion only/)).toBeNull()
  })
})
