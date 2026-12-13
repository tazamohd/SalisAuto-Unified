import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DiagnosticRecordForm } from '@/screens/workshop/DiagnosticRecordForm'
import { DiagnosticReport } from '@/screens/workshop/DiagnosticReport'
import { repository } from '@/data/repository'
import { setWorkshopAccessTokenProvider } from '@/screens/workshop/api'
import { setViewportWidth } from '@/test-setup'
import { arabic, renderWithProviders } from '../helpers/render'

/** The Diagnostic Report's write path, on the screen (D-DiagnosticReport).
 *
 *  The server's half — the five routes, who may call them, that a record lands
 *  on its own card only — is `server/tests/diagnostics-write.test.ts`. This
 *  suite pins what the screen owns:
 *
 *    1. **The control appears only where a record can be written.** A report
 *       about one job card, in a build with an API, for a user who may edit
 *       job cards — and nowhere else.
 *    2. **Save stays off until the record is one the server will take.** The
 *       form validates with the contract's own body, so a blank finding is
 *       refused here, before any request.
 *    3. **What is sent is what was typed.** Text trimmed, blanks left out so
 *       the route's defaults apply, riyals sent as integer halalas.
 *    4. **A saved record is handed back to the report**, which refetches that
 *       section; a refused one adds nothing and says why.
 *
 *  `isLive` and `API_URL` are module constants, so this file supplies the
 *  repository module rather than the variable (the trick `workshop-api.test.ts`
 *  uses). Reads still come from the fixture repository; only the write goes
 *  through `fetch`, which is captured here. */

vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, API_URL: 'https://api.test/api/v1', isLive: true }
})

/* In a live build the session exposes the default role until somebody signs
 * in, whatever role the harness seeds — so "a user who may not edit job cards"
 * cannot be reached through `{ role }` here. For that one case the permission
 * check itself is replaced; every other case gets the real session. */
const permissionOverride: { can: null | ((module: string, action: string) => boolean) } = { can: null }
vi.mock('@/providers/SessionProvider', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/providers/SessionProvider')>()
  return {
    ...actual,
    useSession: () => {
      const session = actual.useSession()
      return permissionOverride.can ? { ...session, can: permissionOverride.can } : session
    },
  }
})

/** Every write this test made: where it went and what it carried. */
let sent: { url: string; body: Record<string, unknown> }[] = []

function captureWrite(status = 201, body: unknown = { id: '01X' }) {
  sent = []
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string | URL | Request, init?: RequestInit) => {
      sent.push({ url: String(url), body: JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown> })
      return Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }))
    }),
  )
}

beforeEach(() => {
  setViewportWidth(1280)
  setWorkshopAccessTokenProvider(() => 'token-abc')
  captureWrite()
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  setWorkshopAccessTokenProvider(() => null)
  permissionOverride.can = null
})

const SAVE = () => screen.getByRole('button', { name: 'Save' })

describe('DiagnosticRecordForm', () => {
  it('keeps Save off until the record is one the server will take', async () => {
    const user = userEvent.setup()
    renderWithProviders(<DiagnosticRecordForm kind="findings" jobRef="JOB-A" onSaved={vi.fn()} />, { role: 'advisor' })

    await user.click(screen.getByRole('button', { name: 'Add finding' }))
    expect(SAVE()).toBeDisabled()

    /* A finding of blanks is not a finding. */
    await user.type(screen.getByLabelText('Finding'), '   ')
    expect(SAVE()).toBeDisabled()
    expect(sent).toHaveLength(0)

    await user.clear(screen.getByLabelText('Finding'))
    await user.type(screen.getByLabelText('Finding'), 'Weak battery')
    expect(SAVE()).toBeEnabled()
  })

  it('sends what was typed — text trimmed, riyals as halalas — and hands the row back', async () => {
    const user = userEvent.setup()
    const onSaved = vi.fn()
    renderWithProviders(<DiagnosticRecordForm kind="parts" jobRef="JOB-A" onSaved={onSaved} />, { role: 'advisor' })

    await user.click(screen.getByRole('button', { name: 'Add part' }))
    await user.type(screen.getByLabelText('Part number'), ' BP-TC-2101 ')
    await user.type(screen.getByLabelText('Part'), 'Brake pads — front')
    await user.clear(screen.getByLabelText('Qty'))
    await user.type(screen.getByLabelText('Qty'), '2')
    await user.type(screen.getByLabelText('Unit price (SAR)'), '420.5')
    await user.click(SAVE())

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
    expect(sent).toHaveLength(1)
    expect(sent[0]?.url).toBe('https://api.test/api/v1/job-cards/JOB-A/diagnostic-parts')
    /* 420.5 riyals is 42050 halalas; a part with no stock chosen is in stock,
     * as the route's default says — not a value the screen made up. */
    expect(sent[0]?.body).toEqual({ partSku: 'BP-TC-2101', description: 'Brake pads — front', qty: 2, priceHalalas: 42050, stock: 'in' })
    /* The form closes on success: nothing is left to save twice. */
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
  })

  it('leaves out what nobody filled in, so the route’s defaults apply', async () => {
    const user = userEvent.setup()
    renderWithProviders(<DiagnosticRecordForm kind="findings" jobRef="JOB-A" onSaved={vi.fn()} />, { role: 'advisor' })

    await user.click(screen.getByRole('button', { name: 'Add finding' }))
    await user.type(screen.getByLabelText('Finding'), 'Scored rotors')
    /* Severity is the form's least urgent rung, shown as chosen; the Arabic
     * text, the code, the system and the evidence were left blank. */
    await user.click(SAVE())

    await waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]?.body).toEqual({ finding: 'Scored rotors', severity: 'advisory' })
  })

  it('shows the server’s refusal in its own words and adds nothing', async () => {
    const user = userEvent.setup()
    const onSaved = vi.fn()
    renderWithProviders(<DiagnosticRecordForm kind="copies" jobRef="JOB-A" onSaved={onSaved} />, { role: 'advisor' })

    await user.click(screen.getByRole('button', { name: 'Add copy' }))
    await user.type(screen.getByLabelText('Sent to'), 'Parts store')
    /* The card went out of the user's reach between the read and the write. */
    captureWrite(404, { error: { code: 'not_found', message: 'Job card not found' } })
    await user.click(SAVE())

    expect(await screen.findByText('Job card not found')).toBeInTheDocument()
    expect(screen.getByText('Could not add the record.')).toBeInTheDocument()
    expect(onSaved).not.toHaveBeenCalled()
    /* The form stays open with what was typed: the record was refused, not lost. */
    expect(screen.getByLabelText('Sent to')).toHaveValue('Parts store')
  })

  it('says it all in Arabic too', async () => {
    renderWithProviders(<DiagnosticRecordForm kind="labour" jobRef="JOB-A" onSaved={vi.fn()} />, { role: 'advisor', language: 'ar' })

    await userEvent.setup().click(screen.getByRole('button', { name: arabic('Add labour') }))
    expect(screen.getByLabelText(arabic('Task'))).toBeInTheDocument()
    expect(screen.getByLabelText(arabic('Rate (SAR per hour)'))).toBeInTheDocument()
  })
})

describe('DiagnosticReport — where a record can be written', () => {
  const ADDS = ['Add stage', 'Add finding', 'Add part', 'Add labour', 'Add copy']
  const addButtons = () => ADDS.map((name) => screen.queryAllByRole('button', { name }).length)

  it('offers an Add for each of the five kinds on a report about one job card', async () => {
    renderWithProviders(<DiagnosticReport />, { role: 'advisor', route: '/diagnostic-report?jobCardId=JOB-A' })
    await screen.findByText('Only records linked to the selected job card are shown in this report.')
    await waitFor(() => expect(addButtons()).toEqual([1, 1, 1, 1, 1]))
  })

  it('offers no way to write when the URL names no job card: a record must name its card', async () => {
    renderWithProviders(<DiagnosticReport />, { role: 'advisor', route: '/diagnostic-report' })
    await screen.findByText('This report is not scoped to a job card.')
    expect(addButtons()).toEqual([0, 0, 0, 0, 0])
  })

  it('offers no way to write to a user who may not edit job cards', async () => {
    permissionOverride.can = () => false
    renderWithProviders(<DiagnosticReport />, { role: 'advisor', route: '/diagnostic-report?jobCardId=JOB-A' })
    await screen.findByText('Only records linked to the selected job card are shown in this report.')
    expect(addButtons()).toEqual([0, 0, 0, 0, 0])
  })

  it('refetches that section once a record is saved, so the report shows it', async () => {
    const user = userEvent.setup()
    const list = vi.spyOn(repository.diagFindings, 'list')
    renderWithProviders(<DiagnosticReport />, { role: 'advisor', route: '/diagnostic-report?jobCardId=JOB-A' })
    await waitFor(() => expect(list).toHaveBeenCalled())
    const before = list.mock.calls.length

    await user.click(screen.getByRole('button', { name: 'Add finding' }))
    await user.type(screen.getByLabelText('Finding'), 'Worn front pads')
    await user.click(SAVE())

    await waitFor(() => expect(list.mock.calls.length).toBeGreaterThan(before))
    expect(sent[0]?.url).toBe('https://api.test/api/v1/job-cards/JOB-A/diagnostic-findings')
    /* The refetch is still scoped to the card: the row comes back on this
     * report, with the filter the server needs to hold it to this card. */
    const [query] = list.mock.calls[list.mock.calls.length - 1] as [{ filter?: Record<string, unknown> }]
    expect(query.filter).toEqual({ jobCardId: 'JOB-A' })
  })
})
