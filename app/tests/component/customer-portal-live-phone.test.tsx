import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '../helpers/render'
import { setViewportWidth } from '@/test-setup'
/* Static named imports so the registry's component-test detector credits this
 * suite for the screens below (build-registry.mjs reads this exact form). */
import { ClientPortalNotificationPreferences } from '@/screens/portals/client/ClientPortalNotificationPreferences'
import { ClientPortalPrivacyRequests } from '@/screens/portals/client/ClientPortalPrivacyRequests'
import { ClientPortalProfile } from '@/screens/portals/client/ClientPortalProfile'
import { ClientPortalReminders } from '@/screens/portals/client/ClientPortalReminders'
import { ClientPortalReviewChat } from '@/screens/portals/client/ClientPortalReviewChat'
import { PortalCommunications } from '@/screens/portals/misc/PortalCommunications'
import { PortalDashboard } from '@/screens/portals/misc/PortalDashboard'

/** Section 1 — the live-only customer portal screens at phone width (390 px).
 *
 *  These read `portalApi`, `customerNotificationPreferencesApi` and
 *  `customerPrivacyRequestsApi`, which are the HTTP client or nothing, so each
 *  case stands one in with the shape the server sends. `setViewportWidth`
 *  drives the real `(max-width: 860px)` query, so what renders is the phone
 *  branch: the compact header, content stacked as cards, and the primary
 *  action spanning the card where a thumb lands. */

type Api = Record<string, (...args: unknown[]) => Promise<unknown>>
const live = vi.hoisted(() => ({
  portal: null as Api | null,
  prefs: null as Api | null,
  privacy: null as Api | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get portalApi() {
      return live.portal
    },
    get customerNotificationPreferencesApi() {
      return live.prefs
    },
    get customerPrivacyRequestsApi() {
      return live.privacy
    },
  }
})

beforeEach(() => {
  live.portal = null
  live.prefs = null
  live.privacy = null
  setViewportWidth(390)
})

afterEach(() => {
  setViewportWidth(1280)
})

function expectPhoneHeader() {
  expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
  expect(screen.queryByTestId('page-header')).toBeNull()
}

const prefs = { recorded: true, phone: null, preferredLanguage: 'ar', notifySms: true, notifyEmail: false, notifyWhatsapp: false }
const summary = {
  counts: { activeJobs: 1, readyJobs: 0, estimatesAwaiting: 0, estimatesAwaitingHalalas: 0, invoicesOutstanding: 2, outstandingHalalas: 123456, upcomingAppointments: 0 },
  jobs: [{ id: 'j1', code: 'A3F8B2C1', vehicle: 'Toyota Camry 2022', status: 'in_progress', stage: 'repair', updatedAt: null }],
  nextAppointment: null,
  latestReplies: [],
}

describe('ClientPortalProfile — phone', () => {
  it('stacks the form and spans the save action across it', async () => {
    live.portal = {
      customerProfile: async () => ({
        customer: { id: 'c1', name: 'Ahmed Al-Rashid', phone: '+966 50 000 0000', email: 'ahmed@example.sa' },
        prefs,
      }),
      updateCustomerProfile: async () => ({}),
    }
    renderWithProviders(<ClientPortalProfile />, { role: 'customer' })
    expect(await screen.findByText('Ahmed Al-Rashid')).toBeInTheDocument()
    expectPhoneHeader()
    expect(screen.getByRole('button', { name: 'Save changes' }).className).toContain('w-full')
  })
})

describe('ClientPortalReminders — phone', () => {
  it('shows each reminder as a stacked card with its due date', async () => {
    live.portal = {
      customerReminders: async () => ({
        intervalDays: 90,
        decision: 'D-050',
        mileageTracked: false,
        appointments: [{ id: 'a1', date: '2099-01-15', time: '10:00 AM', service: 'Oil Change', vehicle: 'Toyota Camry', plate: 'ABC 1234', status: 'confirmed' }],
        vehicles: [{ id: 'v1', plate: 'ABC 1234', makeModel: 'Toyota Camry', lastServiceOn: '2026-03-01', dueOn: '2026-05-30', state: 'overdue' }],
      }),
    }
    renderWithProviders(<ClientPortalReminders />, { role: 'customer' })
    const due = await screen.findByText('2026-05-30')
    expectPhoneHeader()
    expect(due.closest('li')!.className).toContain('flex-col')
    expect(screen.getByText('Oil Change').closest('li')!.className).toContain('flex-col')
  })
})

describe('ClientPortalReviewChat — phone', () => {
  it('gives each star a full touch target and spans the submit action', async () => {
    live.portal = {
      customerReviews: async () => ({
        reviews: [],
        reviewable: [{ id: 'j2', code: 'PORTAL-A1', vehicle: 'Nissan Patrol 2021', status: 'completed' }],
      }),
      customerMessages: async () => ({ messages: [], truncated: false }),
      createReview: async () => ({ id: 'f2' }),
    }
    renderWithProviders(<ClientPortalReviewChat />, { role: 'customer' })
    const star = (await screen.findAllByRole('radio', { name: '5 / 5' }))[0]!
    expectPhoneHeader()
    expect(star.className).toContain('min-h-11')
    expect(screen.getByRole('button', { name: 'Submit review' }).className).toContain('w-full')
  })
})

describe('PortalDashboard — phone', () => {
  it('shows the server balance and ends in the way to write to the workshop', async () => {
    live.portal = { customerSummary: async () => summary }
    renderWithProviders(<PortalDashboard />, { role: 'customer' })
    expect(await screen.findByText('1,234.56 SAR')).toBeInTheDocument()
    expectPhoneHeader()
    expect(screen.getByRole('button', { name: 'Write to the workshop' }).className).toContain('w-full')
  })
})

describe('PortalCommunications — phone', () => {
  it('spans the send action across the composer', async () => {
    live.portal = {
      customerMessages: async () => ({ messages: [], truncated: false }),
      customerSummary: async () => summary,
      sendMessage: async () => ({ id: 'm2' }),
    }
    renderWithProviders(<PortalCommunications />, { role: 'customer' })
    expect(await screen.findByText('No messages yet')).toBeInTheDocument()
    expectPhoneHeader()
    expect(screen.getByRole('button', { name: 'Send message' }).className).toContain('w-full')
  })
})

const grid = () => ({
  rows: [
    ...['service', 'estimate', 'invoice', 'appointment', 'message'].flatMap((event) =>
      ['sms', 'email', 'whatsapp'].map((channel) => ({ channel, event, enabled: true, defaultEnabled: true, updatedAt: null })),
    ),
    ...['sms', 'email', 'whatsapp'].map((channel) => ({ channel, event: 'marketing', enabled: false, defaultEnabled: false, updatedAt: null })),
  ],
  consent: ['sms', 'email', 'whatsapp'].map((channel) => ({ channel, granted: false, decidedAt: null, policyVersion: null, source: null })),
  policyVersion: '2026-01',
  marketingRequiresConsent: true,
  unconfigured: ['sms', 'email', 'whatsapp'],
  linked: true,
})

describe('ClientPortalNotificationPreferences — phone', () => {
  it('lays the switches out as one card per message, never the wide grid', async () => {
    live.prefs = { read: async () => grid(), set: async () => ({}), consent: async () => ({}) }
    renderWithProviders(<ClientPortalNotificationPreferences />, { role: 'customer' })
    expect(await screen.findByRole('switch', { name: 'Invoices by SMS' })).toHaveAttribute('aria-checked', 'true')
    expectPhoneHeader()
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.getByRole('switch', { name: 'Appointments by WhatsApp' })).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'Allow marketing by SMS' })).toHaveAttribute('aria-checked', 'false')
  })
})

describe('ClientPortalPrivacyRequests — phone', () => {
  it('folds the erasure note away and spans the send and withdraw actions', async () => {
    live.privacy = {
      read: async () => ({
        responseDays: 30,
        rows: [
          { _id: 'r1', type: 'access', status: 'received', receivedAt: '2026-11-01T00:00:00.000Z', dueOn: null, detail: null, outcomeNote: null },
        ],
      }),
      submit: async () => ({}),
      withdraw: async () => ({}),
    }
    renderWithProviders(<ClientPortalPrivacyRequests />, { role: 'customer' })
    const withdraw = await screen.findByRole('button', { name: /Withdraw this request/ })
    expectPhoneHeader()
    expect(withdraw.className).toContain('w-full')
    expect(screen.getByRole('button', { name: 'Send Request' }).className).toContain('w-full')
    expect(screen.getByText('Asking to be erased').closest('details')).not.toBeNull()
  })
})
