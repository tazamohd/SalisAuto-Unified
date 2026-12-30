import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation } from 'react-router'
import { JobCardDetail } from '@/screens/workshop/JobCardDetail'
import { JOBS } from '@/data/generated/tables'
import { repository, type InspectionMediaRow, type JobRow } from '@/data/repository'
import { removeFixtureRows, seedFixtureRows } from '@/data/repository/mock'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'

const FIRST = JOBS[0]

/** Reads the MemoryRouter's location back out, so a `navigate()` a button
 *  makes is observable rather than merely not throwing. */
function LocationProbe() {
  const location = useLocation()
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>
}

/** `JobCardDetail.dc.html` + `JobCardDetail.Mobile.dc.html`.
 *
 *  These assert the two things a designed detail screen can get wrong and still
 *  look finished: that it renders the record it was asked for rather than the
 *  design's demo row, and that the phone gets the mobile composition rather
 *  than the desktop one at a narrower width. */
describe('JobCardDetail — desktop', () => {
  it('renders the job card named in the query string, not the first row', async () => {
    const second = JOBS[1]
    renderWithProviders(<JobCardDetail />, { route: `/job-card-detail?id=${second.id}` })

    expect(await screen.findByRole('heading', { level: 1, name: second.id })).toBeInTheDocument()
    // Named twice by design: in the header line and in the customer panel.
    expect(screen.getAllByText(second.cust).length).toBeGreaterThan(0)
    expect(screen.queryByRole('heading', { level: 1, name: FIRST.id })).not.toBeInTheDocument()
  })

  it('shows the six-stage rail with the record’s own stage marked', async () => {
    renderWithProviders(<JobCardDetail />, { route: '/job-card-detail' })
    await screen.findByRole('heading', { level: 1, name: FIRST.id })

    const steps = screen.getAllByRole('listitem')
    expect(steps.length).toBeGreaterThanOrEqual(6)
    // Fixture rows carry no stage, so the rail sits at Check-In — the honest
    // reading, and the one the API will overwrite the moment it serves a row.
    const current = document.querySelector('[aria-current="step"]')
    expect(current).toHaveTextContent('Check-In')
  })

  it('says the job card is not invoiced instead of showing a total it never got', async () => {
    renderWithProviders(<JobCardDetail />, { route: '/job-card-detail' })
    expect(await screen.findByText('Not invoiced yet')).toBeInTheDocument()
    // The design's 1,546.75 SAR was a constant. Nothing may render it from air.
    expect(screen.queryByText(/1,546\.75/)).not.toBeInTheDocument()
  })

  /* P0-3: an uninvoiced card has to offer the draft that invoices it. This is
   *  the screen every job-card link in the product opens, so when the offer was
   *  only on «/job-detail» there was no way to raise an invoice from a card —
   *  e2e/live/journey.full.spec.ts hung here for the full test timeout waiting
   *  on a button that is never rendered. */
  it('offers the invoice draft to a role the server will accept, carrying the card', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <>
        <JobCardDetail />
        <LocationProbe />
      </>,
      { route: '/job-card-detail', role: 'accountant' },
    )
    await screen.findByRole('heading', { level: 1, name: FIRST.id })

    await user.click(screen.getByRole('button', { name: 'Create invoice' }))
    expect(screen.getByTestId('location')).toHaveTextContent(
      `/invoice-create?job=${FIRST.id}`,
    )
  })

  it('withholds the invoice draft from a role without the grant', async () => {
    renderWithProviders(<JobCardDetail />, { route: '/job-card-detail', role: 'technician' })
    await screen.findByRole('heading', { level: 1, name: FIRST.id })

    expect(screen.queryByRole('button', { name: 'Create invoice' })).not.toBeInTheDocument()
  })

  it('offers a route back when the id matches no record', async () => {
    renderWithProviders(<JobCardDetail />, { route: '/job-card-detail?id=NOPE-0000' })
    expect(await screen.findByText('Job card not found')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Job Cards' })).toHaveAttribute(
      'href',
      '/job-cards'
    )
  })

  it('offers the accountant a way to raise the invoice from this card', async () => {
    /* The card the workshop flow lands on has to carry the way off the
     * "not invoiced yet" empty state: the accountant bills the card, and
     * without this the only route to an invoice was some other screen the
     * accountant had to find first. */
    renderWithProviders(<JobCardDetail />, { route: '/job-card-detail', role: 'accountant' })
    await screen.findByRole('heading', { level: 1, name: FIRST.id })

    const button = screen.getByRole('button', { name: 'Create invoice' })
    expect(button).toBeInTheDocument()
  })

  it('withholds that action from a role the server would refuse', async () => {
    /* The technician holds no `invoices:c`, so the server would refuse the
     * write. The control mirrors the server rather than offering a button
     * that answers with a refusal. */
    renderWithProviders(<JobCardDetail />, { route: '/job-card-detail', role: 'technician' })
    await screen.findByRole('heading', { level: 1, name: FIRST.id })

    expect(screen.queryByRole('button', { name: 'Create invoice' })).not.toBeInTheDocument()
  })

  it('redacts the customer’s contact line for a role that may not see it', async () => {
    // FIELD_RULES hides "Customer contact details" from technicians.
    renderWithProviders(<JobCardDetail />, { route: '/job-card-detail', role: 'technician' })
    await screen.findByRole('heading', { level: 1, name: FIRST.id })
    expect(screen.getByTitle('Hidden for your role')).toBeInTheDocument()
  })
})

describe('JobCardDetail — Arabic', () => {
  it('keeps the job code and the plate pinned LTR under an RTL page', async () => {
    renderWithProviders(<JobCardDetail />, { route: '/job-card-detail', language: 'ar' })
    const heading = await screen.findByRole('heading', { level: 1, name: FIRST.id })
    expect(heading).toHaveAttribute('dir', 'ltr')
  })

  it('titles the panels in both languages, Arabic leading an RTL session', async () => {
    renderWithProviders(<JobCardDetail />, { route: '/job-card-detail', language: 'ar' })
    // The Workshop Flow decision: every label carries both languages, the
    // session's on top. The panel titles are the joined form, from the
    // design's own Arabic.
    expect(await screen.findByText('العميل والمركبة · Customer & Vehicle')).toBeInTheDocument()
    expect(screen.getByText('التعيين والجدول · Assignment & Schedule')).toBeInTheDocument()
  })
})

describe('JobCardDetail — mobile at 390', () => {
  it('replaces the desktop rail with the six-segment stage bar', async () => {
    setViewportWidth(390)
    renderWithProviders(<JobCardDetail />, { route: '/job-card-detail' })
    await screen.findByRole('heading', { level: 1, name: FIRST.id })

    // The mobile composition drops the desktop's Print control and the
    // 26px header for a 17px bar — it is a different layout, not a narrower one.
    await waitFor(() => expect(screen.queryByRole('button', { name: /Print/ })).toBeNull())
    // The phone's rail is the six-segment progress bar under the app bar
    // (MASTER §10), one fact — "n of 6" — instead of six labelled steps.
    const bar = screen.getByRole('progressbar', { name: 'Job stage' })
    expect(bar).toHaveAttribute('aria-valuemax', '6')
    expect(bar.querySelectorAll('[data-state]')).toHaveLength(6)
    expect(bar).toHaveAttribute('aria-valuenow', '1')
  })

  it('gives the customer’s phone a tel: link a thumb can use', async () => {
    setViewportWidth(390)
    renderWithProviders(<JobCardDetail />, { route: '/job-card-detail' })
    const link = await screen.findByRole('link', { name: /\+966/ })
    expect(link.getAttribute('href')).toMatch(/^tel:\+966/)
  })
})

/** The finish estimate the board draws in blue, on the API's own clock.
 *
 *  The board's Est. Completion cell spent the first port as a documented gap —
 *  no column in `job_cards` held one. CC-08 gave the row a server-owned
 *  `etaAt`, withdrawn while `etaPaused` is true, so the cell renders the
 *  server's estimate and says the work is paused rather than a time the
 *  server has retracted. */
describe('JobCardDetail — finish estimate', () => {
  /* Thirty days out, never a fixed day: the row's own creation stamp shows
   * today, so on the day a literal date arrives the two read the same and these
   * tests fail. Noon UTC keeps the calendar day stable across time zones. */
  const etaDate = new Date()
  etaDate.setUTCDate(etaDate.getUTCDate() + 30)
  etaDate.setUTCHours(12, 0, 0, 0)
  const ETA_AT = etaDate.toISOString()
  const ETA_DAY = etaDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const ETA_YEAR = etaDate.getFullYear()

  /* The mock refuses every write (D1), so the rows arrive through
   * `seedFixtureRows`, the test-only arrange path. */
  const SEEDED: JobRow[] = []
  const seedJob = (row: Record<string, unknown>): void => {
    SEEDED.push(...seedFixtureRows(repository.jobs, [row as JobRow]))
  }

  afterEach(() => {
    removeFixtureRows(repository.jobs, (row) => SEEDED.some((s) => s.id === row.id))
    SEEDED.length = 0
  })

  it('shows the server’s live estimate in the Est. Completion cell', async () => {
    seedJob({
      id: 'JC-ETA-01',
      cust: 'Ahmed Al-Rashid',
      veh: 'Toyota Camry 2022',
      svc: 'maintenance',
      st: 'in_progress',
      pr: 'medium',
      stage: 'repair',
      etaAt: ETA_AT,
      etaPaused: false,
    })

    renderWithProviders(<JobCardDetail />, { role: 'owner', route: '/job-card-detail?id=JC-ETA-01' })
    await screen.findByRole('heading', { level: 1, name: 'JC-ETA-01' })

    expect(screen.getByText('Est. Completion')).toBeInTheDocument()
    // en-US, `DATE_TIME`; a day the row's own creation stamp can never show, so
    // the match can only be the estimate. Timezone-stable at 12:00Z.
    expect(screen.getByText(new RegExp(`\\b${ETA_DAY}, ${ETA_YEAR}\\b`))).toBeInTheDocument()
  })

  it('says the work is paused instead of a time the server has withdrawn', async () => {
    seedJob({
      id: 'JC-ETA-02',
      cust: 'Ahmed Al-Rashid',
      veh: 'Toyota Camry 2022',
      svc: 'maintenance',
      st: 'in_progress',
      pr: 'medium',
      stage: 'repair',
      etaAt: ETA_AT,
      etaPaused: true,
    })

    renderWithProviders(<JobCardDetail />, { role: 'owner', route: '/job-card-detail?id=JC-ETA-02' })
    await screen.findByRole('heading', { level: 1, name: 'JC-ETA-02' })

    // Both readers of the server's estimate say so: the hero's Expected done
    // figure (the board's) and the assignment block's Est. Completion cell.
    expect(screen.getAllByText('Paused')).toHaveLength(2)
    // Neither reader leaks the withdrawn time, with or without its year.
    expect(screen.queryByText(new RegExp(`\\b${ETA_DAY}\\b`))).not.toBeInTheDocument()
  })
})

/** 4.1.3 — what the retired `JobDetail` screen held now lives on the card:
 *  the edit action (`jobcards:e`) and the inspection evidence panel. The
 *  duplicate screen is gone; these say the capabilities did not go with it. */
describe('JobCardDetail — edit and inspection evidence', () => {
  const SEEDED_MEDIA: InspectionMediaRow[] = []

  afterEach(() => {
    removeFixtureRows(repository.inspectionMedia, (row) => SEEDED_MEDIA.some((s) => s._id === row._id))
    SEEDED_MEDIA.length = 0
  })

  it('offers Edit to a role holding jobcards:e and opens the card form', async () => {
    const user = userEvent.setup()
    renderWithProviders(<JobCardDetail />, { route: '/job-card-detail', role: 'owner' })
    await screen.findByRole('heading', { level: 1, name: FIRST.id })

    await user.click(screen.getByRole('button', { name: 'Edit' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Edit Job Card')).toBeInTheDocument()
  })

  it('offers Edit to the technician, and withholds it from parts', async () => {
    renderWithProviders(<JobCardDetail />, { route: '/job-card-detail', role: 'technician' })
    await screen.findByRole('heading', { level: 1, name: FIRST.id })
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument()

    cleanup()
    renderWithProviders(<JobCardDetail />, { route: '/job-card-detail', role: 'parts' })
    await screen.findByRole('heading', { level: 1, name: FIRST.id })
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull()
  })

  it('shows the inspection evidence panel with its honest empty state', async () => {
    renderWithProviders(<JobCardDetail />, { route: '/job-card-detail' })
    await screen.findByRole('heading', { level: 1, name: FIRST.id })

    expect(screen.getByText('Inspection evidence')).toBeInTheDocument()
    expect(screen.getByText('No photos or videos were recorded at check-in or inspection.')).toBeInTheDocument()
  })

  it('lists the card’s own inspection photos with their before/after label', async () => {
    SEEDED_MEDIA.push(
      ...seedFixtureRows(repository.inspectionMedia, [
        {
          findingId: 'F1',
          jobCardId: FIRST.id,
          kind: 'photo',
          stage: 'before',
          mimeType: 'image/png',
          sizeBytes: 2048,
          annotations: [],
          uploadedBy: null,
          url: 'https://example.test/photo.png',
        } as unknown as InspectionMediaRow,
      ]),
    )

    renderWithProviders(<JobCardDetail />, { route: '/job-card-detail' })
    await screen.findByRole('heading', { level: 1, name: FIRST.id })

    expect(await screen.findByText('Photo · Before')).toBeInTheDocument()
    expect(screen.getByText(/2 KB/)).toBeInTheDocument()
  })

  it('carries Edit and the evidence panel onto the phone layout', async () => {
    setViewportWidth(390)
    renderWithProviders(<JobCardDetail />, { route: '/job-card-detail', role: 'owner' })
    await screen.findByRole('heading', { level: 1, name: FIRST.id })

    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument()
    expect(screen.getByText('Inspection evidence')).toBeInTheDocument()
  })
})
