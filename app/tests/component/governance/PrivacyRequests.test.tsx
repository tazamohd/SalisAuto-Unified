import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import type {
  ConsentRegisterView,
  DataSubjectRequestsView,
  PdplSettingsView,
} from '@/data/repository'
/* Static named import so the registry's component-test detector credits this
 * suite for the screen (build-registry.mjs reads this exact form). `vi.mock`
 * below is hoisted above it, so the screen sees the mocked accessor. */
import { PrivacyRequests } from '@/screens/compliance/PrivacyRequests'
import { forEachLanguage, headingText, OWNER } from '../_helpers/renderScreen'

/** OC-03 · N50 Privacy Requests. The PDPL consent register, the data-subject
 *  queue and the response period are all server registers read through
 *  `pdplAdminApi` — there is no fixture collection behind them by design,
 *  because a consent this product could forge is one it must not hold.
 *
 *  So the first test mocks that one accessor (the pattern the accounts-payable
 *  suite uses for its live build) and asserts on the rows the server returns:
 *  the subject, what they asked for, the status pill and the due date. The
 *  second test takes the accessor away again and asserts the screen's own
 *  position on a build with no API — the heading plus the «totals are computed
 *  by the server» note, and no invented queue. */

const live = vi.hoisted(() => ({
  api: null as Record<string, ReturnType<typeof vi.fn>> | null,
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get pdplAdminApi() {
      return live.api
    },
  }
})

const SETTINGS: PdplSettingsView = {
  responseDays: 30,
  updatedAt: '2026-02-01T09:00:00.000Z',
  counselConfirmationRequired: true,
}

const REQUESTS: DataSubjectRequestsView = {
  responseDays: 30,
  counselConfirmationRequired: true,
  rows: [
    {
      _id: 'DSR-2026-0007',
      _version: 1,
      _createdAt: '2026-03-01T08:00:00.000Z',
      _updatedAt: '2026-03-01T08:00:00.000Z',
      subjectKind: 'customer',
      subjectId: '01JCUSTOMERXXXXXXXXXXXXXX1',
      subjectLabel: 'Fatima Al-Zahrani',
      type: 'access',
      status: 'verifying',
      detail: 'Send me every record the workshop holds about my vehicle.',
      receivedAt: '2026-03-01T08:00:00.000Z',
      dueOn: '2026-03-31',
      handledBy: null,
      handledByName: null,
      outcomeNote: null,
    },
  ],
}

const REGISTER: ConsentRegisterView = {
  textVersion: 'pdpl-notice-v3',
  reusedPurposes: ['ai_processing', 'marketing'],
  counselConfirmationRequired: true,
  /* The organization's own AI opt-in, read from `ai_org_settings`. Kept
   * deliberately unlike the queued request above — the register and the queue
   * are two tables on one page, so a shared subject name would make a
   * `getByText` ambiguous about which one it found. */
  rows: [
    {
      subjectKind: 'organization',
      subjectId: null,
      subjectLabel: null,
      purpose: 'ai_processing',
      channel: 'platform',
      textVersion: 'pdpl-notice-v3',
      grantedAt: '2026-01-14T10:30:00.000Z',
      withdrawnAt: null,
      source: 'ai_settings',
      origin: 'ai_org_settings',
      active: true,
    },
  ],
}

beforeEach(() => {
  live.api = null
})

describe('PrivacyRequests', () => {
  it('renders the heading, the queued request and its due date, in English and Arabic', async () => {
    live.api = {
      settings: vi.fn(async () => SETTINGS),
      requests: vi.fn(async () => REQUESTS),
      register: vi.fn(async () => REGISTER),
    }

    await forEachLanguage(
      PrivacyRequests,
      async ({ dir, t, label }) => {
        expect(document.documentElement.dir, label).toBe(dir)

        /* The page's own heading, in the language under test. */
        expect(headingText(), label).toContain(t('Privacy Requests'))

        /* Data from the queue, anchored on the due date the tenant's own
         * response period produced — an ISO date pinned LTR, so it is the one
         * value on the row that reads identically in both languages. The
         * subject's name, what they asked for and where the request has got to
         * all come through the dictionary, so each is asserted with `t()`. */
        const row = (await screen.findByText('2026-03-31')).closest('tr, [data-row]')
        expect(row, label).not.toBeNull()
        expect(within(row as HTMLElement).getByText(t('Fatima Al-Zahrani')), label).toBeInTheDocument()
        expect(within(row as HTMLElement).getByText(t('Access')), label).toBeInTheDocument()
        expect(within(row as HTMLElement).getByText(t('Verifying identity')), label).toBeInTheDocument()

        /* The period is the tenant's figure, and the screen says counsel has
         * to confirm it rather than asserting a statutory deadline. */
        expect(screen.getByText(t('Confirm this period with legal counsel')), label).toBeInTheDocument()

        /* Nothing failed: no error state and no retry. */
        expect(screen.queryByRole('button', { name: new RegExp(t('Try again'), 'i') }), label).toBeNull()
        expect(screen.queryByText(t('No privacy requests yet')), label).toBeNull()
      },
      { role: OWNER },
    )
  })

  it('says the totals need the server when no API is configured, and shows no queue', async () => {
    /* `pdplAdminApi` is null here — the fixture build has no PDPL register by
     * design — so the screen keeps its heading and names the endpoint the
     * figures would come from instead of counting anything itself. */
    await forEachLanguage(
      PrivacyRequests,
      async ({ t, label }) => {
        expect(headingText(), label).toContain(t('Privacy Requests'))
        expect(await screen.findByText(t('Totals are computed by the server')), label).toBeInTheDocument()
        expect(screen.getByText('pdpl/requests'), label).toBeInTheDocument()
        expect(screen.queryByText(t('Consent register')), label).toBeNull()
        expect(screen.queryByRole('searchbox'), label).toBeNull()
      },
      { role: OWNER },
    )
  })
})
