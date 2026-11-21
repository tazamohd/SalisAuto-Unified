/** Control Room · tickets group screens, mounted in the app's provider stack
 *  over the demo store (`VITE_API_URL` is unset under vitest).
 *
 *  What is pinned: each screen reads its rows and renders the design's
 *  content; a line's action turns into its outcome and the toast's Undo turns
 *  it back; a ticket line links into the ticket by id; the detail screen
 *  resolves with a reply and says so for a ticket that does not exist; the
 *  screens render in Arabic. The store is one module instance shared by the
 *  tests below, so every test that writes also undoes.
 */
import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { renderWithProviders } from './helpers/render'
import { CRTickets } from '@/screens/control-room/CRTickets'
import { CRTicket } from '@/screens/control-room/CRTicket'
import { CRComms } from '@/screens/control-room/CRComms'
import { CRWhatsApp } from '@/screens/control-room/CRWhatsApp'
import { controlRoomApi } from '@/data/repository/apis-control-room'

const ticketRoute = (id: string) =>
  renderWithProviders(
    <Routes>
      <Route path="/control-room/tickets/:id" element={<CRTicket />} />
    </Routes>,
    { route: `/control-room/tickets/${id}` },
  )

describe('CRTickets', () => {
  it('lists the tenant tickets, each code linking into its ticket', async () => {
    /* Every test below writes to this store and relies on it being the demo one. */
    expect(controlRoomApi.mode).toBe('demo')
    renderWithProviders(<CRTickets />)
    const links = await screen.findAllByRole('link', { name: /TCK-26-1842/ })
    expect(links.some((a) => a.getAttribute('href') === '/control-room/tickets/tck-26-1842')).toBe(true)
    expect(screen.getByRole('heading', { level: 1, name: 'Tickets' })).toBeInTheDocument()
    expect(screen.getByText(/5 tickets have no owner/)).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Tenants', selected: true })).toBeInTheDocument()
  })

  it('takes a line’s step in place, and Undo puts the button back', async () => {
    const user = userEvent.setup()
    renderWithProviders(<CRTickets />)
    await user.click(await screen.findByRole('button', { name: 'Link to incident' }))
    expect(await screen.findByText('Linked · automatic reply sent', { selector: '[role="status"]' })).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Undo' }))
    expect(await screen.findByRole('button', { name: 'Link to incident' })).toBeInTheDocument()
  })

  it('shows the individuals under their own tab', async () => {
    const user = userEvent.setup()
    renderWithProviders(<CRTickets />)
    await user.click(await screen.findByRole('tab', { name: 'Individuals' }))
    expect(await screen.findByRole('link', { name: /TCK-26-1832 · Sarah Al-Mutairi/ })).toBeInTheDocument()
  })

  it('renders in Arabic', async () => {
    renderWithProviders(<CRTickets />, { language: 'ar' })
    expect(await screen.findByRole('heading', { level: 1, name: 'التذاكر' })).toBeInTheDocument()
    /* The override shards arrive lazily; the board's own words are there. */
    expect(await screen.findByRole('tab', { name: 'الأفراد' })).toBeInTheDocument()
    expect(await screen.findByText('التوزيع التلقائي')).toBeInTheDocument()
  })
})

describe('CRTicket', () => {
  it('shows the conversation, the ticket and the incident suggestion', async () => {
    ticketRoute('tck-26-1842')
    expect(await screen.findByRole('heading', { level: 1, name: 'TCK-26-1842' })).toBeInTheDocument()
    expect(screen.getByText('تمام، وصلت 40 منها. شكراً.')).toBeInTheDocument()
    expect(screen.getByText(/This ticket is part of incident INC-26-031/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Tickets/ })).toHaveAttribute('href', '/control-room/tickets')
  })

  it('sends a reply that resolves the ticket, and Undo reopens it', async () => {
    const user = userEvent.setup()
    ticketRoute('tck-26-1842')
    await user.type(await screen.findByRole('textbox', { name: 'Reply text' }), 'All 64 invoices have reached ZATCA.')
    await user.click(screen.getByRole('button', { name: 'Send and resolve' }))
    expect(await screen.findByText('TCK-26-1842 resolved · reply added')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Send and resolve' })).not.toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(await screen.findByRole('button', { name: 'Send and resolve' })).toBeInTheDocument()
    expect(screen.queryByText('All 64 invoices have reached ZATCA.')).not.toBeInTheDocument()
  })

  it('refuses an empty reply in place', async () => {
    const user = userEvent.setup()
    ticketRoute('tck-26-1842')
    /* The incident ticket opens with the prepared draft; clear it first. */
    await user.clear(await screen.findByRole('textbox', { name: 'Reply text' }))
    await user.click(screen.getByRole('button', { name: 'Send and keep open' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Write the reply first.')
  })

  it('says so for a ticket that does not exist', async () => {
    ticketRoute('tck-missing')
    expect(await screen.findByText('This ticket was not found')).toBeInTheDocument()
  })
})

describe('CRComms', () => {
  it('publishes a status-page update from its tab, and Undo clears the outcome', async () => {
    const user = userEvent.setup()
    renderWithProviders(<CRComms />)
    expect(await screen.findByText('جديد: هوية الورشة وقوالب المستندات')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Status page' }))
    await user.click(await screen.findByRole('button', { name: 'Publish update' }))
    expect(await screen.findByText(/Status page updated · 612 subscribers/, { selector: '[role="status"]' })).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Undo' }))
    expect(await screen.findByRole('button', { name: 'Publish update' })).toBeInTheDocument()
  })

  it('switches a channel off from its toggle', async () => {
    const user = userEvent.setup()
    renderWithProviders(<CRComms />)
    const toggle = await screen.findByRole('switch', { name: 'Mail' })
    expect(toggle).toHaveAttribute('aria-checked', 'true')
    await user.click(toggle)
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Mail' })).toHaveAttribute('aria-checked', 'false'))
    await user.click(await screen.findByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(screen.getByRole('switch', { name: 'Mail' })).toHaveAttribute('aria-checked', 'true'))
  })
})

describe('CRWhatsApp', () => {
  it('counts the templates by review state and previews one filled with the sample', async () => {
    renderWithProviders(<CRWhatsApp />)
    const filters = await screen.findByRole('group', { name: 'Filter' })
    expect(within(filters).getByRole('button', { name: /Templates\s*14/ })).toBeInTheDocument()
    expect(within(filters).getByRole('button', { name: /Rejected\s*1/ })).toBeInTheDocument()
    expect(screen.getByText(/سيارتك كامري RUH 4821 جاهزة للاستلام. الإجمالي 1,546.75/)).toBeInTheDocument()
  })

  it('opens a rejected template for resubmission', async () => {
    const user = userEvent.setup()
    renderWithProviders(<CRWhatsApp />)
    await user.click(await screen.findByRole('button', { name: 'Edit and resubmit' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByDisplayValue('summer_discount')).toBeInTheDocument()
  })
})
