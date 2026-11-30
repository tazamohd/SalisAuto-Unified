import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { CustomerApproval } from '@/screens/workshop/CustomerApproval'
import { removeFixtureRows, repository, seedFixtureRows } from '@/data/repository'
import { setViewportWidth } from '@/test-setup'
import { arabic, renderWithProviders } from '../helpers/render'

/** CustomerApproval on the fixture build (no `VITE_API_URL`, so `estimateOtp`
 *  is null), with an estimate link. Nothing can be signed without a server, so
 *  the step must say so — a disabled button and an explicit note — and must not
 *  so much as attempt the OTP endpoints. The live half is in
 *  workshop-live-wiring.test.tsx. No repository mock here: this is the real
 *  demo build; the one test that needs a record the design bundle does not
 *  ship seeds it through `seedFixtureRows`, the fixture's own arrange path. */

let fetchSpy: ReturnType<typeof vi.fn>

/* A reference no design row carries, so a seeded record can never be
 * mistaken for one of the bundle's. */
const SEEDED_REFERENCE = 'EST-9042'

beforeEach(() => {
  fetchSpy = vi.fn(() => Promise.reject(new Error('no network in the demo build')))
  vi.stubGlobal('fetch', fetchSpy)
})

afterEach(() => {
  vi.unstubAllGlobals()
  removeFixtureRows(repository.estimates, (row) => row.id === SEEDED_REFERENCE)
})

describe('CustomerApproval — demo build refuses to sign', () => {
  it('shows a disabled send button and the no-API note, and never calls the OTP endpoints', async () => {
    renderWithProviders(<CustomerApproval />, {
      role: 'advisor',
      route: '/customer-approval?estimate=EST-NO-SUCH',
    })
    expect(
      await screen.findByText(
        'This build has no API configured, so no one-time code can be sent and nothing can be signed. Set VITE_API_URL to sign for real.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Send one-time code/ })).toBeDisabled()
    expect(screen.queryByRole('button', { name: /Verify and sign/ })).toBeNull()
    const otpCalls = fetchSpy.mock.calls.filter(([url]) => String(url).includes('approval-otp'))
    expect(otpCalls).toEqual([])
  })

})

/** The phone half of the secure approval link. The shell's app bar is the top
 *  of the viewport on a phone, so the page keeps one visible heading of its
 *  own — the wide screen hides the same heading from sight — and the line
 *  items become a stack of cards. The summary, the approval step and the
 *  honest "no API" refusal are the same ones the wide screen shows. */
describe('CustomerApproval — phone layout', () => {
  it('shows the visible heading, the summary and the refusal at 390px', async () => {
    setViewportWidth(390)
    renderWithProviders(<CustomerApproval />, {
      role: 'advisor',
      route: '/customer-approval?estimate=EST-0231',
    })

    /* The phone frame: the title is the page's own heading, and there is
     * exactly one of them. */
    expect(await screen.findByTestId('page-header-title')).toHaveTextContent(
      'Estimate Approval',
    )
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)

    /* The real, server-computed total is shown — never derived here. It
     * arrives with the estimate, so the customer's name is here too. */
    expect(await screen.findByText('Total due')).toBeInTheDocument()
    expect(screen.getByText('1,250.00 SAR')).toBeInTheDocument()

    /* The brand block and the secure-link badge are still there. */
    expect(screen.getByText('SALIS AUTO')).toBeInTheDocument()
    expect(screen.getByText('Secure link')).toBeInTheDocument()
    expect(screen.getByText('Ahmed Al-Rashid · Toyota Camry 2022')).toBeInTheDocument()

    /* The line items are a list of cards on the wide screen and cards here;
     * with no API to serve them the phone says so, exactly as the wide
     * screen does. */
    expect(await screen.findByText('No line items to show')).toBeInTheDocument()
    expect(
      screen.getByText('Line items load from the API. Connect a live server to see them.'),
    ).toBeInTheDocument()

    /* The approval step is the same refusal on the phone: the step is shown,
     * disabled, with the reason — and no code is ever requested. */
    expect(screen.getByText('Authorise the work')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Send one-time code/ })).toBeDisabled()
    expect(screen.getByText(/no API configured/)).toBeInTheDocument()
    const otpCalls = fetchSpy.mock.calls.filter(([url]) => String(url).includes('approval-otp'))
    expect(otpCalls).toEqual([])
  })

  /* The reference. The wide screen has always drawn it under "What we found";
   * the phone composition has no such block, so until this the phone showed a
   * customer their estimate — the lines, the total, the authorisation step —
   * without ever saying which estimate it was.
   *
   *  Each test waits for the record to load before it looks for the reference:
   *  while the record is on its way the id the link carried stands in, as it
   *  does on the wide screen, so a reference found before then would prove
   *  nothing about the record. */
  it('names the estimate under the heading, from the record that loaded', async () => {
    setViewportWidth(390)
    renderWithProviders(<CustomerApproval />, {
      role: 'advisor',
      route: '/customer-approval?estimate=EST-0231',
    })

    expect(await screen.findByText('Ahmed Al-Rashid · Toyota Camry 2022')).toBeInTheDocument()
    const header = within(screen.getByTestId('page-header'))
    expect(header.getByText('EST-0231')).toBeInTheDocument()
    // The heading itself is unchanged: the reference is its caption.
    expect(header.getByTestId('page-header-title')).toHaveTextContent('Estimate Approval')
    // Drawn once. Nothing further down the page repeats it.
    expect(screen.getAllByText('EST-0231')).toHaveLength(1)
  })

  it('shows the reference of whichever estimate the link names', async () => {
    setViewportWidth(390)
    renderWithProviders(<CustomerApproval />, {
      role: 'advisor',
      route: '/customer-approval?estimate=EST-0230',
    })

    expect(await screen.findByText('Mohammed Hassan · Lexus ES 350 2020')).toBeInTheDocument()
    expect(within(screen.getByTestId('page-header')).getByText('EST-0230')).toBeInTheDocument()
    // Not the first row's reference, which every earlier fixture link used.
    expect(screen.queryByText('EST-0231')).toBeNull()
  })

  it('reads the reference off the record, not the id the link carried', async () => {
    setViewportWidth(390)
    /* The portal's approvals list opens an estimate by its ULID (`_id`), and
     * so may a link the advisor sends. What the customer is shown is the
     * reference on the record that loaded, which need not be what the URL
     * carries. */
    const [estimate] = seedFixtureRows(repository.estimates, [
      {
        id: SEEDED_REFERENCE,
        cust: 'Noura Al-Qahtani',
        veh: 'Kia Sportage 2021',
        amount: '920 SAR',
        status: 'sent',
      },
    ])
    renderWithProviders(<CustomerApproval />, {
      role: 'advisor',
      route: `/customer-approval?estimate=${encodeURIComponent(estimate._id as string)}`,
    })

    expect(await screen.findByText(SEEDED_REFERENCE)).toBeInTheDocument()
    expect(screen.getByText('Noura Al-Qahtani · Kia Sportage 2021')).toBeInTheDocument()
    expect(screen.queryByText(estimate._id as string)).toBeNull()
  })

  it('keeps the reference left-to-right and names it on an Arabic page', async () => {
    setViewportWidth(390)
    renderWithProviders(<CustomerApproval />, {
      role: 'advisor',
      language: 'ar',
      route: '/customer-approval?estimate=EST-0231',
    })

    expect(await screen.findByText('Ahmed Al-Rashid · Toyota Camry 2022')).toBeInTheDocument()
    const reference = screen.getByText('EST-0231')
    // Pinned LTR. Bare in a right-to-left paragraph, `EST-0231` would render
    // as `0231-EST`.
    expect(reference).toHaveAttribute('dir', 'ltr')
    // Not drawn, but named for a screen reader — in the page's language.
    const label = reference.previousSibling as HTMLElement
    expect(label).toHaveClass('sr-only')
    expect(label).toHaveTextContent(arabic('Reference'))
  })

  it('names no estimate when the link has none behind it', async () => {
    setViewportWidth(390)
    renderWithProviders(<CustomerApproval />, {
      role: 'advisor',
      route: '/customer-approval?estimate=EST-NO-SUCH',
    })

    // SAL-12: an unknown id is the same as no estimate — the missing-link
    // state, which has no heading to carry a reference.
    expect(await screen.findByText('No estimate attached')).toBeInTheDocument()
    expect(screen.queryByTestId('page-header')).toBeNull()
  })

  it('keeps the wide composition on a wide viewport', async () => {
    renderWithProviders(<CustomerApproval />, {
      role: 'advisor',
      route: '/customer-approval?estimate=EST-0231',
    })
    expect(await screen.findByText('Total due')).toBeInTheDocument()
    expect(screen.queryByTestId('page-header-title')).toBeNull()
    expect(
      screen.getByRole('heading', { level: 1, name: 'Estimate Approval' }),
    ).toBeInTheDocument()
  })
})
