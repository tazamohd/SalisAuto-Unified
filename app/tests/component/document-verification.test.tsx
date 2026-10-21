import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../helpers/render'

/** The document verification panel (GV-02).
 *
 *  What is worth pinning here is not the layout but the honesty:
 *
 *  - a document nobody has checked reads **Not checked**, never a pass;
 *  - the official check's button is **disabled and says why** — the reason is
 *    the server's own words, in the reader's language, and the button points
 *    at it;
 *  - a staff member's own check cannot be recorded without a note, because an
 *    unexplained verification is the one row nobody can audit;
 *  - the button is never silently hidden: a missing capability that is visible
 *    is a gap to close, and one that is invisible looks like a feature nobody
 *    built.
 */

const live = vi.hoisted(() => ({
  api: null as null | {
    list: ReturnType<typeof vi.fn>
    verifyManually: ReturnType<typeof vi.fn>
    verifyOfficially: ReturnType<typeof vi.fn>
  },
}))

vi.mock('@/data/repository', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@/data/repository')>()
  return {
    ...mod,
    get documentVerificationApi() {
      return live.api
    },
  }
})

const { DocumentVerificationPanel } = await import('@/screens/registry/DocumentVerificationPanel')

const OFFICIAL_MESSAGE = {
  en: 'Official verification needs government access, which this workshop does not have yet.',
  ar: 'التوثيق الرسمي يحتاج إلى وصول حكومي لم يُمنح بعد.',
}

const LIST = {
  subject: 'vehicle' as const,
  subjectId: '01JVEHICLE00000000000001',
  documents: [
    {
      _id: '01JDOCREGISTRATION00000001',
      _version: 1,
      _createdAt: '2026-09-20T08:00:00.000Z',
      _updatedAt: '2026-09-20T08:00:00.000Z',
      subject: 'vehicle' as const,
      subjectId: '01JVEHICLE00000000000001',
      subjectLabel: 'ABC-1234',
      documentType: 'registration' as const,
      referenceNumber: null,
      issuedOn: null,
      expiresOn: null,
      verificationStatus: 'unverified' as const,
      verificationSource: null,
      verifiedAt: null,
      verifiedBy: null,
      verificationNote: null,
      notes: null,
    },
    {
      _id: '01JVERIFICATION0000000001',
      _version: 1,
      _createdAt: '2026-10-01T08:00:00.000Z',
      _updatedAt: '2026-10-01T08:00:00.000Z',
      subject: 'vehicle' as const,
      subjectId: '01JVEHICLE00000000000001',
      subjectLabel: 'ABC-1234',
      documentType: 'insurance' as const,
      referenceNumber: 'POL-4477',
      issuedOn: '2026-01-01',
      expiresOn: '2027-01-01',
      verificationStatus: 'verified' as const,
      verificationSource: 'manual' as const,
      verifiedAt: '2026-10-01T08:00:00.000Z',
      verifiedBy: '01JUSER0000000000000000001',
      verificationNote: 'Original policy card seen.',
      notes: null,
    },
  ],
  byStatus: { unverified: 1, verified: 1, failed: 0 },
  officialVerification: {
    available: false,
    port: 'DocumentVerifier' as const,
    integration: 'vehicle_driver_documents',
    code: 'external_dependency_unavailable' as const,
    message: OFFICIAL_MESSAGE,
    doc: 'docs/gov-access/vehicle-driver-documents.md',
  },
}

beforeEach(() => {
  live.api = {
    list: vi.fn().mockResolvedValue(LIST),
    verifyManually: vi.fn().mockResolvedValue(LIST.documents[1]),
    verifyOfficially: vi.fn(),
  }
})

describe('DocumentVerificationPanel', () => {
  it('says a document nobody checked is not checked, and one that was checked is verified', async () => {
    renderWithProviders(
      <DocumentVerificationPanel subjectKind="vehicle" subjectId="01JVEHICLE00000000000001" />,
      { role: 'advisor' },
    )
    expect(await screen.findByText('Registration')).toBeInTheDocument()
    expect(screen.getByText('Not checked')).toBeInTheDocument()
    expect(screen.getByText('Verified')).toBeInTheDocument()
    expect(screen.getByText('Original policy card seen.')).toBeInTheDocument()
  })

  it('keeps the official check disabled and says why, in the reader’s language', async () => {
    renderWithProviders(
      <DocumentVerificationPanel subjectKind="vehicle" subjectId="01JVEHICLE00000000000001" />,
      { role: 'advisor' },
    )
    const buttons = await screen.findAllByRole('button', { name: /Verify with official source/ })
    expect(buttons.length).toBeGreaterThan(0)
    for (const button of buttons) {
      expect(button).toBeDisabled()
      /* The reason is not a title alone: the button points at the sentence the
       * server sent, so a screen reader reads it out with the control. */
      const describedBy = button.getAttribute('aria-describedby')
      expect(describedBy).toBe('official-verification-reason')
      const reason = document.getElementById(describedBy!)
      expect(reason).not.toBeNull()
      expect(reason!.textContent).toContain('government access')
    }
  })

  it('shows the official reason in Arabic when the app is in Arabic', async () => {
    renderWithProviders(
      <DocumentVerificationPanel subjectKind="vehicle" subjectId="01JVEHICLE00000000000001" />,
      { role: 'advisor', language: 'ar' },
    )
    await screen.findAllByRole('button', { name: /التحقق من المصدر الرسمي/ })
    const reason = document.getElementById('official-verification-reason')
    expect(reason?.textContent).toContain('وصول حكومي')
  })

  it('does not call the official source: the button is disabled', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <DocumentVerificationPanel subjectKind="vehicle" subjectId="01JVEHICLE00000000000001" />,
      { role: 'advisor' },
    )
    const button = (await screen.findAllByRole('button', { name: /Verify with official source/ }))[0]
    await user.click(button)
    expect(live.api!.verifyOfficially).not.toHaveBeenCalled()
  })

  it('will not record a check without a note', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <DocumentVerificationPanel subjectKind="vehicle" subjectId="01JVEHICLE00000000000001" />,
      { role: 'advisor' },
    )
    const checkButtons = await screen.findAllByRole('button', { name: /Check by hand/ })
    await user.click(checkButtons[0])
    const mark = screen.getAllByRole('button', { name: 'Mark verified' })[0]
    expect(mark).toBeDisabled()

    await user.type(screen.getByLabelText('What was checked, and what you saw'), 'Card seen, matches.')
    await waitFor(() => expect(mark).not.toBeDisabled())
    await user.click(mark)
    await waitFor(() =>
      expect(live.api!.verifyManually).toHaveBeenCalledWith('01JDOCREGISTRATION00000001', {
        outcome: 'verified',
        note: 'Card seen, matches.',
      }),
    )
  })

  it('says so on a build with no API, rather than showing an unchecked document as verified', async () => {
    live.api = null
    renderWithProviders(
      <DocumentVerificationPanel subjectKind="vehicle" subjectId="01JVEHICLE00000000000001" />,
      { role: 'advisor' },
    )
    expect(await screen.findByText('Verification is recorded by the server')).toBeInTheDocument()
    expect(screen.queryByText('Verified')).toBeNull()
    expect(screen.queryByRole('button', { name: /Verify with official source/ })).toBeNull()
  })
})
