import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** The Campaigns board's composer and consent (G-07).
 *
 *  A send is allowed only on a consented count the server returned, above
 *  zero, for the campaign's own channel. Pinned: zero consented → the button is
 *  aria-disabled, says why, and a click sends nothing; positive → it sends with
 *  the chosen segment; no segment → nothing; and the screen never calls
 *  anything that could write the consent log (the mocked API has no such
 *  method, so a call would throw). */

const live = vi.hoisted(() => ({ api: null as Record<string, ReturnType<typeof vi.fn>> | null }))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get segmentsApi() {
      return live.api
    },
  }
})

const SEGMENT = {
  id: 'seg-1',
  name: 'Lapsed brake customers',
  criteria: { noVisitForDays: 180 },
  legacyRules: null,
  memberCount: 41,
  countedAt: null,
  version: 1,
  summary: null,
}
const CAMPAIGN = {
  name: 'Brake check offer',
  type: 'whatsapp',
  status: 'draft',
  reach: 10,
  opens: 5,
  clicks: 2,
  conversions: 1,
  spent: '0',
}

function api(reachable: { email: number; sms: number; whatsapp: number }) {
  return {
    list: vi.fn(async () => ({ rows: [SEGMENT] })),
    get: vi.fn(async () => ({ segment: SEGMENT, live: { count: 41, reachable, sample: [] } })),
  }
}

async function open(onSend = vi.fn()) {
  const { CampaignsBoard } = await import('@/screens/crm/campaigns-board')
  renderWithProviders(
    <CampaignsBoard campaigns={[CAMPAIGN]} loading={false} mayDispatch sending={false} onSend={onSend} />,
    { role: 'owner' },
  )
  const select = await screen.findByRole('combobox', { name: 'Audience' })
  await waitFor(() => expect(screen.getByRole('option', { name: SEGMENT.name })).toBeInTheDocument())
  await userEvent.selectOptions(select, SEGMENT.id)
  return onSend
}

beforeEach(() => {
  live.api = null
})

describe('Campaigns board — consent', () => {
  it('blocks the send when no one in the segment has consented on the channel', async () => {
    live.api = api({ email: 30, sms: 30, whatsapp: 0 })
    const onSend = await open()
    const send = await screen.findByRole('button', { name: /send now/i })
    await waitFor(() => expect(send).toHaveAttribute('aria-disabled', 'true'))
    // Blocked must also *look* blocked: the grey state, not the live orange one.
    expect(send.className).toContain('cursor-not-allowed')
    expect(screen.getByRole('status')).toHaveTextContent(/nothing will be sent/i)
    await userEvent.click(send)
    expect(onSend).not.toHaveBeenCalled()
  })

  it('reads the consented count for the campaign’s own channel, and sends with the segment', async () => {
    live.api = api({ email: 0, sms: 0, whatsapp: 12 })
    const onSend = await open()
    const send = await screen.findByRole('button', { name: /send now/i })
    await waitFor(() => expect(send).toHaveAttribute('aria-disabled', 'false'))
    expect(send.className).not.toContain('cursor-not-allowed')
    expect(screen.getByText('12')).toBeInTheDocument()
    await userEvent.click(send)
    expect(onSend).toHaveBeenCalledWith(expect.objectContaining({ name: CAMPAIGN.name }), {
      segmentId: SEGMENT.id,
      message: undefined,
    })
  })

  it('without an API there is no consent count, so there is no send', async () => {
    live.api = null
    const { CampaignsBoard } = await import('@/screens/crm/campaigns-board')
    const onSend = vi.fn()
    renderWithProviders(
      <CampaignsBoard campaigns={[CAMPAIGN]} loading={false} mayDispatch sending={false} onSend={onSend} />,
      { role: 'owner' },
    )
    const send = await screen.findByRole('button', { name: /send now/i })
    expect(send).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(send)
    expect(onSend).not.toHaveBeenCalled()
  })
})
