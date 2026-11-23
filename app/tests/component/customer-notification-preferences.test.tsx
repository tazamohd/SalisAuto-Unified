import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithProviders, arabic } from '../helpers/render'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form).
 * The dynamic `await import` forms in the tests return the same module
 * instances, and `vi.mock` is hoisted above all of them. */
import { ClientPortalNotificationPreferences } from '@/screens/portals/client/ClientPortalNotificationPreferences'

/** The customer's own notification preferences, per channel and per event (MM-08).
 *
 *  The server decides the rules; this pins that the screen shows the server's
 *  rules rather than its own, and — the point of the screen — that marketing is
 *  consented to rather than merely switched on. A screen that sent the
 *  marketing switch as a preference would let a marketing opt-in exist without
 *  the evidence row behind it, which is the one thing the server refuses to
 *  allow, so the two calls are kept apart here as well. */

const live = vi.hoisted(() => ({
  api: null as {
    read: () => Promise<unknown>
    set: (channel: string, event: string, enabled: boolean) => Promise<unknown>
    consent: (input: { channel: string; granted: boolean; locale: string }) => Promise<unknown>
  } | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get customerNotificationPreferencesApi() {
      return live.api
    },
  }
})

beforeEach(() => {
  live.api = null
})

const grid = (overrides: Record<string, unknown> = {}) => ({
  rows: [
    ...['service', 'estimate', 'invoice', 'appointment', 'message'].flatMap((event) =>
      ['sms', 'email', 'whatsapp'].map((channel) => ({
        channel,
        event,
        enabled: true,
        defaultEnabled: true,
        updatedAt: null,
      })),
    ),
    ...['sms', 'email', 'whatsapp'].map((channel) => ({
      channel,
      event: 'marketing',
      enabled: false,
      defaultEnabled: false,
      updatedAt: null,
    })),
  ],
  consent: ['sms', 'email', 'whatsapp'].map((channel) => ({
    channel,
    granted: false,
    decidedAt: null,
    policyVersion: null,
    source: null,
  })),
  policyVersion: '2026-01',
  marketingRequiresConsent: true,
  unconfigured: ['sms', 'email', 'whatsapp'],
  linked: true,
  ...overrides,
})

describe('the grid', () => {
  it('shows one switch per event and channel, with marketing off', async () => {
    live.api = {
      read: async () => grid(),
      set: async () => ({}),
      consent: async () => ({}),
    }
    const { ClientPortalNotificationPreferences } = await import(
      '@/screens/portals/client/ClientPortalNotificationPreferences'
    )
    renderWithProviders(<ClientPortalNotificationPreferences />, { role: 'customer' })

    /* The title is on every branch of the screen, so the wait is on a switch —
     * the title alone would match while the grid is still loading. */
    expect(await screen.findByRole('switch', { name: 'Invoices by SMS' })).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'Appointments by WhatsApp' })).toBeInTheDocument()
    /* And marketing, which starts off because it needs consent. */
    expect(screen.getByRole('switch', { name: 'Allow marketing by SMS' })).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByRole('switch', { name: 'Invoices by SMS' })).toHaveAttribute('aria-checked', 'true')
  })

  it('saves one switch without touching the others', async () => {
    const set = vi.fn(async (channel: string, event: string, enabled: boolean) => ({
      channel,
      event,
      enabled,
      defaultEnabled: true,
      updatedAt: '2026-10-19T10:00:00.000Z',
      changed: true,
    }))
    live.api = { read: async () => grid(), set, consent: async () => ({}) }
    const { ClientPortalNotificationPreferences } = await import(
      '@/screens/portals/client/ClientPortalNotificationPreferences'
    )
    renderWithProviders(<ClientPortalNotificationPreferences />, { role: 'customer' })

    fireEvent.click(await screen.findByRole('switch', { name: 'Invoices by SMS' }))
    await waitFor(() => expect(set).toHaveBeenCalled())
    /* Only this channel and this event — the rest of the grid is not in the
     * write, so a preference the customer changed elsewhere is not overwritten. */
    expect(set).toHaveBeenCalledTimes(1)
    expect(set).toHaveBeenCalledWith('sms', 'invoice', false)
    expect(await screen.findByText('Your preferences were saved.')).toBeInTheDocument()
  })
})

describe('marketing is consent, not a preference', () => {
  it('records a decision rather than writing a preference', async () => {
    const consent = vi.fn(async () => ({
      channel: 'sms',
      granted: true,
      decidedAt: '2026-10-19T10:00:00.000Z',
      policyVersion: '2026-01',
      source: 'portal_toggle',
    }))
    const set = vi.fn(async () => ({}))
    live.api = { read: async () => grid(), set, consent }
    const { ClientPortalNotificationPreferences } = await import(
      '@/screens/portals/client/ClientPortalNotificationPreferences'
    )
    renderWithProviders(<ClientPortalNotificationPreferences />, { role: 'customer' })

    fireEvent.click(await screen.findByRole('switch', { name: 'Allow marketing by SMS' }))
    await waitFor(() => expect(consent).toHaveBeenCalled())
    /* The consent endpoint, not the preference endpoint. */
    expect(consent).toHaveBeenCalledWith({ channel: 'sms', granted: true, locale: 'en' })
    expect(set).not.toHaveBeenCalled()
    expect(await screen.findByText('Your marketing consent was recorded.')).toBeInTheDocument()
  })

  it('records the language the notice was read in', async () => {
    const consent = vi.fn(async () => ({
      channel: 'sms',
      granted: true,
      decidedAt: '2026-10-19T10:00:00.000Z',
      policyVersion: '2026-01',
      source: 'portal_toggle',
    }))
    live.api = { read: async () => grid(), set: async () => ({}), consent }
    const { ClientPortalNotificationPreferences } = await import(
      '@/screens/portals/client/ClientPortalNotificationPreferences'
    )
    renderWithProviders(<ClientPortalNotificationPreferences />, { role: 'customer', language: 'ar' })

    /* The switch is named in Arabic now, because that is the language the
     * customer is reading the notice in. */
    fireEvent.click(await screen.findByRole('switch', { name: arabic('Allow marketing by SMS') }))
    await waitFor(() => expect(consent).toHaveBeenCalled())
    /* The evidence says which language the customer was reading it in, so the
     * record answers "consent, in which language" and not only "consent". */
    expect(consent).toHaveBeenCalledWith({ channel: 'sms', granted: true, locale: 'ar' })
  })
})

describe('an account with no customer record', () => {
  it('says so instead of offering switches that could save nowhere', async () => {
    live.api = {
      read: async () => grid({ linked: false }),
      set: async () => ({}),
      consent: async () => ({}),
    }
    const { ClientPortalNotificationPreferences } = await import(
      '@/screens/portals/client/ClientPortalNotificationPreferences'
    )
    renderWithProviders(<ClientPortalNotificationPreferences />, { role: 'customer' })

    expect(await screen.findByText('This account is not linked to a customer record')).toBeInTheDocument()
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
  })
})
