/** The Control Room's requests group, mounted: «الطلبات», «مراجعة طلب
 *  اشتراك» and «حالات غرفة التحكم» over the demo store.
 *
 *  What is pinned: a line's action turns into its outcome in place and the
 *  toast's Undo brings the action back; a tab switch filters the list; the
 *  review says the official registry check is not connected instead of
 *  «مطابق»; the decision drawer will not refuse without a reason; a state
 *  specimen's button says it is a preview; and the live server's "not
 *  served" answer is a state, not invented rows. */
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { Route, Routes } from 'react-router'
import { renderScreen, renderWithProviders } from './helpers/render'
import { CRRequests } from '@/screens/control-room/CRRequests'
import { CRReview } from '@/screens/control-room/CRReview'
import { CRStates } from '@/screens/control-room/CRStates'
import { controlRoomApi } from '@/data/repository/apis-control-room'
import { RepositoryError } from '@/data/repository'

/** The queue line whose title reads `title`. */
async function lineOf(title: string): Promise<HTMLElement> {
  const heading = await screen.findByText(title)
  const line = heading.closest('div.border-t')
  if (!(line instanceof HTMLElement)) throw new Error(`No queue line for ${title}`)
  return line
}

describe('CRRequests', () => {
  it('lists the sign-ups tab first, approves a line in place and undoes it from the toast', async () => {
    expect(controlRoomApi.mode).toBe('demo')
    renderScreen(CRRequests)

    const line = await lineOf('Al-Nokhba Auto Maintenance Centre · Jeddah')
    expect(within(line).getByText(/CR and VAT numbers pass the format checks/)).toBeInTheDocument()
    fireEvent.click(within(line).getByRole('button', { name: 'Approve' }))

    expect(await within(line).findByText('Approved · set-up link sent')).toBeInTheDocument()
    const toast = await screen.findByText('Al-Nokhba Auto Maintenance Centre · Jeddah · Approved · set-up link sent')
    fireEvent.click(within(toast.closest('[role="status"]') ?? document.body).getByRole('button', { name: 'Undo' }))

    await waitFor(() => expect(within(line).getByRole('button', { name: 'Approve' })).toBeInTheDocument())
  })

  it('switches tabs and filters by the cards', async () => {
    renderScreen(CRRequests)
    await screen.findByText('Al-Nokhba Auto Maintenance Centre · Jeddah')

    fireEvent.click(screen.getByRole('tab', { name: /^Partners · / }))
    expect(await screen.findByText('Aman Al-Mustaqbal Insurance · Insurance company')).toBeInTheDocument()
    expect(screen.queryByText('Al-Nokhba Auto Maintenance Centre · Jeddah')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /^Mine/ }))
    expect(screen.getByText('Al-Faisal Parts Est. · Supplier')).toBeInTheDocument()
    expect(screen.queryByText('Aman Al-Mustaqbal Insurance · Insurance company')).not.toBeInTheDocument()
  })

  it('says the server does not serve the queue yet instead of inventing requests', async () => {
    const spy = vi
      .spyOn(controlRoomApi, 'requests')
      .mockRejectedValue(new RepositoryError('unsupported', 'not served', { status: 501 }))
    renderScreen(CRRequests)
    expect(await screen.findByText('This server does not serve the requests queue yet')).toBeInTheDocument()
    expect(screen.queryByText('Al-Nokhba Auto Maintenance Centre · Jeddah')).not.toBeInTheDocument()
    spy.mockRestore()
  })
})

function renderReview(id: string) {
  return renderWithProviders(
    <Routes>
      <Route path="/control-room/requests/:id" element={<CRReview />} />
    </Routes>,
    { route: `/control-room/requests/${id}` },
  )
}

describe('CRReview', () => {
  it('reports the registry check as not connected, never as matched', async () => {
    renderReview('req-26-0412')
    const cr = await lineOf('Commercial registration')
    expect(within(cr).getByText('Format valid')).toBeInTheDocument()
    expect(within(cr).getByText(/4030556677 · Official check not connected \(G-05\)/)).toBeInTheDocument()
    expect(screen.queryByText(/matched/i)).not.toBeInTheDocument()
  })

  it('will not reject on the greeting alone', async () => {
    renderReview('req-26-0415')
    fireEvent.click((await screen.findAllByRole('button', { name: 'Decision' }))[0])
    const drawer = await screen.findByRole('dialog')
    fireEvent.click(within(drawer).getByRole('radio', { name: 'Reject' }))
    fireEvent.click(within(drawer).getByRole('button', { name: 'Confirm the decision' }))
    expect(await within(drawer).findByRole('alert')).toHaveTextContent('Write what is missing, or why the request is refused.')
  })

  it('approves from the drawer, closes it, and offers Undo', async () => {
    renderReview('req-26-0413')
    fireEvent.click((await screen.findAllByRole('button', { name: 'Decision' }))[0])
    const drawer = await screen.findByRole('dialog')
    fireEvent.click(within(drawer).getByRole('button', { name: 'Confirm the decision' }))

    const toast = await screen.findByText('Approved · Al-Mehwar Workshop is active and the set-up link was sent')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    fireEvent.click(within(toast.closest('[role="status"]') ?? document.body).getByRole('button', { name: 'Undo' }))
    expect((await screen.findAllByRole('button', { name: 'Decision' })).length).toBeGreaterThan(0)
  })

  it('says a request that is not a sign-up has no review', async () => {
    renderReview('req-26-0409')
    expect(await screen.findByText('This request has no sign-up review')).toBeInTheDocument()
  })
})

describe('CRStates', () => {
  it('shows the nine specimens, and a specimen button says it is a preview', async () => {
    renderScreen(CRStates)
    for (const title of ['No open tickets', 'Could not load platform health', 'You are offline', 'Your session ended']) {
      expect(screen.getByText(title)).toBeInTheDocument()
    }
    fireEvent.click(screen.getByRole('button', { name: 'Show resolved' }))
    expect(await screen.findByText('Preview only · «Show resolved» acts on Tickets')).toBeInTheDocument()
  })
})
