import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { JobCardDetail } from '@/screens/workshop/JobCardDetail'
import { JOBS } from '@/data/generated/tables'
import { setViewportWidth } from '@/test-setup'
import { renderWithProviders } from '../helpers/render'

const FIRST = JOBS[0]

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
    expect(screen.getByText(second.cust)).toBeInTheDocument()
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
    // The design's SAR 1,546.75 was a constant. Nothing may render it from air.
    expect(screen.queryByText(/1,546\.75/)).not.toBeInTheDocument()
  })

  it('offers a route back when the id matches no record', async () => {
    renderWithProviders(<JobCardDetail />, { route: '/job-card-detail?id=NOPE-0000' })
    expect(await screen.findByText('Job card not found')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Job Cards' })).toHaveAttribute(
      'href',
      '/job-cards'
    )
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

  it('titles the panels in Arabic, from the design’s own wording', async () => {
    renderWithProviders(<JobCardDetail />, { route: '/job-card-detail', language: 'ar' })
    // The reskin took its sections from `JobCardDetail.dc.html`, which titles
    // them itself in both scripts — so these are still the design's own
    // wording, just a different set of panels. "العميل والمركبة" and
    // "التعيين والجدول" were the pre-port screen's own headings; the board
    // puts the vehicle's identifiers in the hero's `dl` and has no
    // assignment panel, so neither heading exists any more.
    //
    // "بنود العمل" is the board's own wording, added to `ar-supplement`.
    // "العميل" and "النشاط" come from the dictionaries the app already had —
    // P6's rule, which resolves a chrome label from the existing Arabic rather
    // than retyping the artboard's. The board writes Activity as "السجل"; the
    // app's established term is "النشاط" and it is used on every other screen,
    // so that is what renders.
    expect(await screen.findByText('بنود العمل')).toBeInTheDocument()
    expect(screen.getByText('العميل')).toBeInTheDocument()
    expect(screen.getByText('النشاط')).toBeInTheDocument()
  })
})

describe('JobCardDetail — mobile at 390', () => {
  it('replaces the desktop rail with the board’s six-segment bar', async () => {
    setViewportWidth(390)
    renderWithProviders(<JobCardDetail />, { route: '/job-card-detail' })
    await screen.findByRole('heading', { level: 1, name: FIRST.id })

    // The mobile composition drops the desktop's Print control and its 28px
    // mono header for a navy sub-header — a different layout, not a narrower
    // one.
    await waitFor(() => expect(screen.queryByRole('button', { name: /Print/ })).toBeNull())

    // `JobCardDetail.Mobile.dc.html` draws the stage as six bars with the
    // stage named beside them in words, not as the scrolling strip of dots
    // this screen used before the port. The bars are `aria-hidden` and the
    // sentence carries the meaning, which is the board's arrangement and the
    // better one — so the assertion is on the sentence, and the bars are
    // checked only for being six and decorative.
    expect(screen.getByText(/Check-In/)).toBeInTheDocument()
    const bar = document.querySelector('[aria-hidden="true"].grid-cols-6')
    expect(bar).not.toBeNull()
    expect(bar?.children).toHaveLength(6)
  })

  it('gives the customer’s phone a tel: link a thumb can use', async () => {
    setViewportWidth(390)
    renderWithProviders(<JobCardDetail />, { route: '/job-card-detail' })
    const link = await screen.findByRole('link', { name: /\+966/ })
    expect(link.getAttribute('href')).toMatch(/^tel:\+966/)
  })
})
