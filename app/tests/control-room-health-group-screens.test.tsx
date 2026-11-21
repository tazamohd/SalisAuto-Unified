/** The Control Room health group's screens over the demo store: CRHealth,
 *  CRIncident, CRAnalytics, CRReleases.
 *
 *  Each is mounted bare, as its barrel entry is (the shell is attached by the
 *  router). Every action a test takes is undone through the toast, so the
 *  shared demo store is left as each next test expects to find it.
 */
import { describe, expect, it } from 'vitest'
import { Route, Routes } from 'react-router'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithProviders } from './helpers/render'
import { CRHealth } from '@/screens/control-room/CRHealth'
import { CRIncident } from '@/screens/control-room/CRIncident'
import { CRAnalytics } from '@/screens/control-room/CRAnalytics'
import { CRReleases } from '@/screens/control-room/CRReleases'

const incidentAt = (id: string) =>
  renderWithProviders(
    <Routes>
      <Route path="/control-room/incidents/:id" element={<CRIncident />} />
    </Routes>,
    { route: `/control-room/incidents/${id}` },
  )

/** Press Undo on the toast and wait for the line to come back. */
async function undoAndWaitFor(text: string) {
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }))
  await screen.findByRole('button', { name: text })
}

describe('CRHealth', () => {
  it('shows the services, the filter cards and the side panels', async () => {
    renderWithProviders(<CRHealth />)
    expect(await screen.findByText('Workshop app · web')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Platform health' })).toBeInTheDocument()
    const filter = screen.getByRole('group', { name: 'Filter' })
    expect(within(filter).getByRole('button', { name: /Services\s*14/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('heading', { name: 'Resources' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /INC-26-031/ })).toHaveAttribute('href', '/control-room/incidents/inc-26-031')
  })

  it('narrows the tab to the lines with an open alert', async () => {
    renderWithProviders(<CRHealth />)
    await screen.findByText('Workshop app · web')
    fireEvent.click(within(screen.getByRole('group', { name: 'Filter' })).getByRole('button', { name: /Open alerts/ }))
    expect(screen.queryByText('Workshop app · web')).not.toBeInTheDocument()
    expect(screen.getByText('1,240 messages delayed by retries')).toBeInTheDocument()
  })

  it('opens the e-invoicing incident from its line', async () => {
    renderWithProviders(<CRHealth />)
    await screen.findByText('Workshop app · web')
    fireEvent.click(screen.getByRole('tab', { name: 'External links' }))
    expect(screen.getByText('Fatoora · ZATCA')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open the incident' })).toBeInTheDocument()
  })

  it('renews the certificate in place, and Undo brings the action back', async () => {
    renderWithProviders(<CRHealth />)
    await screen.findByText('Workshop app · web')
    fireEvent.click(screen.getByRole('tab', { name: 'Alerts' }))
    fireEvent.click(screen.getByRole('button', { name: 'Renew' }))
    expect(await screen.findByText('Renewed · one year', { selector: '[role="status"]' })).toBeInTheDocument()
    await undoAndWaitFor('Renew')
  })

  it('reads in Arabic', async () => {
    renderWithProviders(<CRHealth />, { language: 'ar' })
    expect(await screen.findByText('تطبيق الورش · ويب')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'صحة المنصة' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'الربط الخارجي' })).toBeInTheDocument()
  })
})

describe('CRIncident', () => {
  it('opens the incident by its id, with its stage and people', async () => {
    incidentAt('inc-26-031')
    expect(await screen.findByRole('heading', { level: 1, name: 'Incident INC-26-031' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Platform health/ })).toHaveAttribute('href', '/control-room/health')
    expect(screen.getByText('Contain').closest('li')).toHaveAttribute('aria-current', 'step')
    expect(screen.getByText('No invoice is lost')).toBeInTheDocument()
  })

  it('approves the planned deploy, and Undo puts the step back', async () => {
    incidentAt('inc-26-031')
    fireEvent.click(await screen.findByRole('button', { name: 'Approve the deploy' }))
    expect(await screen.findByText('Deploy approved', { selector: '[role="status"]' })).toBeInTheDocument()
    await undoAndWaitFor('Approve the deploy')
  })

  it('sends update 3 from the drawer, and Undo withdraws it', async () => {
    incidentAt('inc-26-031')
    fireEvent.click((await screen.findAllByRole('button', { name: 'Update the affected' }))[0])
    const drawer = await screen.findByRole('dialog', { name: 'Update to the affected · 17 tenants' })
    expect(within(drawer).getByRole('textbox')).toHaveValue(
      'Update 3: 812 invoices have been sent. The permanent fix goes out tonight at 11 pm and needs nothing from you.',
    )
    expect(within(drawer).getByRole('switch', { name: 'Attach to the linked tickets' })).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(within(drawer).getByRole('button', { name: 'Send the update' }))
    expect(await screen.findByText(/Update 3 sent · 17 tenants/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: 'Communication' }))
    expect(await screen.findByText(/^Update 3 · /)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(screen.queryByText(/^Update 3 · /)).not.toBeInTheDocument())
  })

  it('says so when no incident has the number', async () => {
    incidentAt('INC-99-999')
    expect(await screen.findByText('No incident with this number')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to platform health' })).toHaveAttribute('href', '/control-room/health')
  })

  it('offers no update for a resolved incident', async () => {
    incidentAt('inc-26-030')
    expect(await screen.findByRole('heading', { level: 1, name: 'Incident INC-26-030' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Update the affected' })).not.toBeInTheDocument()
  })
})

describe('CRAnalytics', () => {
  it('marks the largest drop and sends the help message from it, with Undo', async () => {
    renderWithProviders(<CRAnalytics />)
    expect(await screen.findByText('Stall')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Platform analytics' })).toBeInTheDocument()
    expect(screen.getByText(/The biggest drop is here/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Help message' }))
    expect(await screen.findByText('Sent the «first card» video to 11 workshops', { selector: '[role="status"]' })).toBeInTheDocument()
    await undoAndWaitFor('Help message')
  })

  it('shows feature use and retention on their tabs', async () => {
    renderWithProviders(<CRAnalytics />)
    await screen.findByText('Signed up', { selector: 'span.text-sm' })
    fireEvent.click(screen.getByRole('tab', { name: 'Feature use' }))
    expect(screen.getByText('Job cards')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: 'Retention rate' }))
    expect(screen.getByText('After 3 months')).toBeInTheDocument()
    expect(screen.getByText('Top reason for cancelling')).toBeInTheDocument()
  })
})

describe('CRReleases', () => {
  it('lists the releases with the rules switched on', async () => {
    renderWithProviders(<CRReleases />)
    expect(await screen.findByText('2.14 · ZATCA link fix')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Releases and features' })).toBeInTheDocument()
    for (const name of ['Gradual rollout is required', 'No release in peak hours', 'A second approval for major releases']) {
      expect(screen.getByRole('switch', { name })).toHaveAttribute('aria-checked', 'true')
    }
  })

  it('approves the scheduled release, and Undo returns it to scheduled', async () => {
    renderWithProviders(<CRReleases />)
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }))
    expect(await screen.findByText('Deploy approved', { selector: '[role="status"]' })).toBeInTheDocument()
    await undoAndWaitFor('Approve')
  })

  it('refuses an all-at-once release while gradual rollout is required', async () => {
    renderWithProviders(<CRReleases />)
    fireEvent.click((await screen.findAllByRole('button', { name: 'New release' }))[0])
    const drawer = await screen.findByRole('dialog', { name: 'New release' })
    expect(within(drawer).getByRole('textbox', { name: 'Version' })).toHaveValue('2.15')
    fireEvent.change(within(drawer).getByRole('textbox', { name: 'What changed' }), { target: { value: 'Faster inventory screen' } })
    fireEvent.click(within(drawer).getByRole('radio', { name: 'Everyone' }))
    fireEvent.click(within(drawer).getByRole('button', { name: 'Schedule' }))
    expect(await within(drawer).findByRole('alert')).toHaveTextContent('Gradual rollout is required')
  })

  it('previews a draft announcement', async () => {
    renderWithProviders(<CRReleases />)
    await screen.findByText('2.14 · ZATCA link fix')
    fireEvent.click(screen.getByRole('tab', { name: "What's new" }))
    fireEvent.click(screen.getByRole('button', { name: 'Preview' }))
    expect(await screen.findByRole('dialog', { name: 'Ask the customer to sign from WhatsApp' })).toBeInTheDocument()
  })
})
