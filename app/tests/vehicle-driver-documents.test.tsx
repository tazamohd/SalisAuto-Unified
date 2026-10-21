import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { renderWithProviders, arabic } from './helpers/render'

/** The vehicle and driver document verification panel (GV-02, N01/N03) on a
 *  live build. The fixture build — no server, so no document and no claim
 *  about an official source — is its sibling file
 *  `vehicle-driver-documents-fixture.test.tsx`; it needs its own file because
 *  the accessor is chosen at module load, and re-mocking it mid-file would
 *  hand the panel a different React context than the render helper's.
 *
 *  What these assertions are for: the task's whole value is that the official
 *  check is **visibly and explicably unavailable** rather than quietly broken
 *  or quietly faked. So the cases below pin, in order:
 *
 *   - "unverified" renders as unverified, never as a pass;
 *   - the official button is disabled, and the server's reason is on screen;
 *   - the reason the screen shows is the server's own, in the reader's
 *     language — not a string the frontend keeps its own copy of;
 *   - a manual check cannot be submitted without a note;
 *
 *  The API accessor is mocked, so the panel is proven against the contract's
 *  shape without a server. The server's own refusal (503,
 *  `external_dependency_unavailable`) is pinned in
 *  `server/tests/document-verification.test.ts`.
 */

const docsApi = vi.hoisted(() => ({
  list: vi.fn(),
  verifyManually: vi.fn(),
  verifyOfficially: vi.fn(),
}))

/** The wording the server sends, in both languages, exactly as
 *  `GOV_ACCESS_NOT_CONFIGURED_MESSAGE` defines it in the contract. The panel
 *  must render this rather than a copy of its own. */
const REFUSAL = {
  en: 'Official verification needs government access, which this workshop does not have yet. A staff member can mark the document verified or failed with a note instead.',
  ar: 'التوثيق الرسمي يحتاج إلى وصول حكومي لم يُمنح بعد. يمكن لموظف تحديد المستند كموثّق أو غير موثّق مع ملاحظة بدلًا من ذلك.',
}

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: true, documentVerificationApi: docsApi }
})

const { VehicleDriverDocumentsPanel } = await import(
  '@/screens/workshop/VehicleDriverDocumentsPanel'
)

function aDocument(over: Record<string, unknown> = {}) {
  return {
    _id: '01DOC000000000000000000001',
    _version: 1,
    _createdAt: '2026-10-01T08:00:00.000Z',
    _updatedAt: '2026-10-01T08:00:00.000Z',
    subject: 'vehicle',
    subjectId: '01VEH000000000000000000001',
    subjectLabel: 'ABC 1234',
    documentType: 'registration',
    referenceNumber: 'REG-99881',
    issuedOn: '2025-02-01',
    expiresOn: '2027-02-01',
    verificationStatus: 'unverified',
    verificationSource: null,
    verifiedAt: null,
    verifiedBy: null,
    verificationNote: null,
    notes: null,
    ...over,
  }
}

/** The list answer, with the official check unavailable — which is the only
 *  answer the server can give today. */
function aList(over: Record<string, unknown> = {}) {
  return {
    subject: 'vehicle',
    subjectId: '01VEH000000000000000000001',
    documents: [aDocument()],
    byStatus: { unverified: 1, verified: 0, failed: 0 },
    officialVerification: {
      available: false,
      port: 'DocumentVerifier',
      integration: 'vehicle_driver_documents',
      code: 'external_dependency_unavailable',
      message: REFUSAL,
      doc: 'docs/gov-access/vehicle-driver-documents.md',
    },
    ...over,
  }
}

function renderPanel(options: { language?: 'en' | 'ar' } = {}) {
  return renderWithProviders(
    <VehicleDriverDocumentsPanel vehicleId="01VEH000000000000000000001" vehicleLabel="ABC 1234" />,
    { role: 'owner', language: options.language ?? 'en' },
  )
}

describe('vehicle and driver documents (GV-02)', () => {
  it('shows a document nobody has checked as unverified, not as a pass', async () => {
    docsApi.list.mockResolvedValue(aList())
    renderPanel()

    expect(await screen.findByText('Vehicle registration')).toBeInTheDocument()
    expect(screen.getByText('Unverified')).toBeInTheDocument()
    expect(screen.getByText('Nobody has checked this document yet.')).toBeInTheDocument()
    /* The word that must never appear against an unchecked document. */
    expect(screen.queryByText('Verified')).not.toBeInTheDocument()
  })

  it('disables the official check and says why, in the server’s own words', async () => {
    docsApi.list.mockResolvedValue(aList())
    renderPanel()

    const button = await screen.findByRole('button', {
      name: /Verify with official source/,
    })
    expect(button).toBeDisabled()

    /* A disabled control with no explanation reads as a bug. The reason is on
     * screen, it is the server's own wording, and the button points at it. */
    expect(screen.getByText(REFUSAL.en)).toBeInTheDocument()
    expect(button).toHaveAttribute('title', REFUSAL.en)
    const describedBy = button.getAttribute('aria-describedby')
    expect(describedBy).toBeTruthy()
    expect(document.getElementById(describedBy!)).toHaveTextContent(REFUSAL.en)

    /* And it is inert: no request is made for a check that cannot happen. */
    expect(docsApi.verifyOfficially).not.toHaveBeenCalled()
  })

  it('stays inert while unavailable, even if the button is clicked anyway', async () => {
    docsApi.list.mockResolvedValue(aList())
    renderPanel()

    const button = await screen.findByRole('button', { name: /Verify with official source/ })
    /* `disabled` is a hint; the refusal has to hold without it. A click that
     * got through must not reach the route and must not fabricate a result. */
    button.click()
    await waitFor(() => expect(docsApi.list).toHaveBeenCalled())
    expect(docsApi.verifyOfficially).not.toHaveBeenCalled()
    expect(screen.getByText('Unverified')).toBeInTheDocument()
  })

  it('works unchanged the day the server says an official source is reachable', async () => {
    /* The claim the task makes: an adapter is registered server-side, the
     * server answers `available: true`, and this screen needs no edit. Nothing
     * in this repository makes that answer today — the suite supplies it. */
    docsApi.list.mockResolvedValue(
      aList({
        officialVerification: {
          available: true,
          port: 'DocumentVerifier',
          integration: 'vehicle_driver_documents',
          code: 'external_dependency_unavailable',
          message: REFUSAL,
          doc: 'docs/gov-access/vehicle-driver-documents.md',
        },
      }),
    )
    docsApi.verifyOfficially.mockResolvedValue(
      aDocument({
        verificationStatus: 'verified',
        verificationSource: 'gov_api',
        verifiedAt: '2026-10-19T09:00:00.000Z',
        verificationNote: 'Confirmed by the registry.',
      }),
    )
    renderPanel()

    const button = await screen.findByRole('button', { name: /Verify with official source/ })
    expect(button).not.toBeDisabled()
    /* And with it available, the reason is gone — it explained a refusal that
     * is no longer happening. */
    expect(screen.queryByText(REFUSAL.en)).not.toBeInTheDocument()

    button.click()
    await waitFor(() => expect(docsApi.verifyOfficially).toHaveBeenCalledWith(
      '01DOC000000000000000000001',
    ))
  })

  it('renders the refusal in Arabic for an Arabic reader', async () => {
    docsApi.list.mockResolvedValue(aList())
    renderPanel({ language: 'ar' })

    expect(await screen.findByText(REFUSAL.ar)).toBeInTheDocument()
    /* The badge is translated too, through the catalog rather than inline. */
    expect(screen.getByText(arabic('Unverified'))).toBeInTheDocument()
    expect(screen.queryByText(REFUSAL.en)).not.toBeInTheDocument()
  })

  it('will not submit a manual check without a reason', async () => {
    docsApi.list.mockResolvedValue(aList())
    const { container } = renderPanel()

    const open = await screen.findByRole('button', { name: /Record a check by hand/ })
    open.click()

    const markVerified = await screen.findByRole('button', { name: /Mark verified/ })
    expect(markVerified).toBeDisabled()
    markVerified.click()
    expect(docsApi.verifyManually).not.toHaveBeenCalled()

    /* With a reason typed, the same button becomes available and sends it. */
    const note = container.querySelector('textarea')
    expect(note).not.toBeNull()
    const nativeSetter = Object.getOwnPropertyDescriptor(
      window.HTMLTextAreaElement.prototype,
      'value',
    )!.set!
    nativeSetter.call(note!, 'Registration card seen, plate and number match the record.')
    note!.dispatchEvent(new Event('input', { bubbles: true }))

    docsApi.verifyManually.mockResolvedValue(
      aDocument({
        verificationStatus: 'verified',
        verificationSource: 'manual',
        verifiedAt: '2026-10-19T09:00:00.000Z',
        verificationNote: 'Registration card seen, plate and number match the record.',
      }),
    )

    const enabled = await screen.findByRole('button', { name: /Mark verified/ })
    await waitFor(() => expect(enabled).not.toBeDisabled())
    enabled.click()

    await waitFor(() => expect(docsApi.verifyManually).toHaveBeenCalledTimes(1))
    const [, body] = docsApi.verifyManually.mock.calls[0]
    expect(body).toMatchObject({
      outcome: 'verified',
      note: 'Registration card seen, plate and number match the record.',
    })
    /* `manual` is the only source a staff member can produce. The screen never
     * names `gov_api`, because nothing may claim an authority answered. */
    expect(JSON.stringify(body)).not.toContain('gov_api')
  })

  it('shows a recorded check with its source and reason', async () => {
    docsApi.list.mockResolvedValue(
      aList({
        documents: [
          aDocument({
            verificationStatus: 'verified',
            verificationSource: 'manual',
            verifiedAt: '2026-10-19T09:00:00.000Z',
            verificationNote: 'Card seen, number matches.',
          }),
        ],
        byStatus: { unverified: 0, verified: 1, failed: 0 },
      }),
    )
    renderPanel()

    expect(await screen.findByText('Verified')).toBeInTheDocument()
    expect(screen.getByText(/Checked by a staff member/)).toBeInTheDocument()
    expect(screen.getByText(/Card seen, number matches\./)).toBeInTheDocument()
    /* Never presented as an official answer. */
    expect(screen.queryByText(/Checked against an official source/)).not.toBeInTheDocument()
  })

  it('renders a failed check as a recorded failure, not as an error', async () => {
    docsApi.list.mockResolvedValue(
      aList({
        documents: [
          aDocument({
            verificationStatus: 'failed',
            verificationSource: 'manual',
            verifiedAt: '2026-10-19T09:00:00.000Z',
            verificationNote: 'Policy lapsed last month.',
          }),
        ],
        byStatus: { unverified: 0, verified: 0, failed: 1 },
      }),
    )
    renderPanel()

    expect(await screen.findByText('Check failed')).toBeInTheDocument()
    expect(screen.getByText(/Policy lapsed last month\./)).toBeInTheDocument()
    /* The panel still works: a failure is the answer the workshop most needs. */
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
