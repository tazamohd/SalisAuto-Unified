import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes, useLocation } from 'react-router'
import { renderWithProviders } from './helpers/render'
import { canScreen } from '@/data/rbac'
import { StageRail } from '@/screens/workshop/StageFrame'
import { JOB_STAGES, STAGE_SCREEN, stageScreenFor } from '@/screens/workshop/stages'

/** The job card names its next step (Phase 1 of the workshop flow).
 *
 *  Before this, the job card showed the stepper but its only button was Print,
 *  so nothing led from a card to the screen where its stage is worked. The
 *  stage itself still moves only on that stage screen, through the server.
 */
const { JobCardDetail } = await import('@/screens/workshop/JobCardDetail')

function Where() {
  const location = useLocation()
  return <p>at {location.pathname + location.search}</p>
}

describe('stageScreenFor', () => {
  it('sends every floor stage to its stage screen, with the card on the link', () => {
    expect(stageScreenFor({ id: 'JC-1', stage: 'checkin' })?.href).toBe('/workshop-check-in?id=JC-1')
    expect(stageScreenFor({ id: 'JC-1', stage: 'inspection' })?.href).toBe('/workshop-inspection?id=JC-1')
    expect(stageScreenFor({ id: 'JC-1', stage: 'estimate' })?.href).toBe('/workshop-estimate?id=JC-1')
    expect(stageScreenFor({ id: 'JC-1', stage: 'repair' })?.href).toBe('/workshop-qc?id=JC-1')
    expect(stageScreenFor({ id: 'JC-1', stage: 'qc' })?.href).toBe('/workshop-qc?id=JC-1')
    expect(stageScreenFor({ id: 'JC-1', stage: 'delivery' })?.href).toBe('/workshop-delivery?id=JC-1')
  })

  it('has no stage screen past delivery, and reads a card with no stage as check-in', () => {
    expect(stageScreenFor({ id: 'JC-1', stage: 'invoiced' })).toBeNull()
    expect(stageScreenFor({ id: 'JC-1', stage: 'closed' })).toBeNull()
    expect(stageScreenFor({ id: 'JC-1' })?.href).toBe('/workshop-check-in?id=JC-1')
    expect(Object.keys(STAGE_SCREEN).sort()).toEqual([...JOB_STAGES].sort())
  })
})

describe('a stage the role may not open', () => {
  it('has no stage screen for that role', () => {
    const qc = (name: string) => canScreen(name, 'qc')
    expect(stageScreenFor({ id: 'JC-1', stage: 'estimate' }, qc)).toBeNull()
    expect(stageScreenFor({ id: 'JC-1', stage: 'qc' }, qc)?.href).toBe('/workshop-qc?id=JC-1')
  })

  it('draws a passed stage as a link only for a role that may open it', () => {
    const job = { id: 'JC-1', stage: 'qc' } as never
    const { unmount } = renderWithProviders(<StageRail job={job} current="Quality Check" />, { role: 'qc' })
    expect(screen.queryByRole('link', { name: /Estimate/ })).toBeNull()
    expect(screen.getByRole('link', { name: /Repair/ })).toBeInTheDocument()
    unmount()
    renderWithProviders(<StageRail job={job} current="Quality Check" />, { role: 'manager' })
    expect(screen.getByRole('link', { name: /Estimate/ })).toHaveAttribute('href', '/workshop-estimate?id=JC-1')
  })
})

describe('JobCardDetail next step', () => {
  it('opens the stage screen for this card', async () => {
    renderWithProviders(
      <Routes>
        <Route path="/job-card-detail" element={<JobCardDetail />} />
        <Route path="*" element={<Where />} />
      </Routes>,
      { route: '/job-card-detail?id=A3F8B2C1', role: 'manager' },
    )

    // The action is the board's primary CTA now and sits in the hero rather
    // than in a "Next step" card of its own — `JobCardDetail.dc.html` puts it
    // opposite the job code, and the phone puts it in the action bar. The
    // label is still the stage's own, from `STAGE_SCREEN`, so what this test
    // is really about — a card leads to the screen where its stage is worked —
    // is asserted on the button and the navigation, not on the old wrapper's
    // heading.
    await userEvent.click(await screen.findByRole('button', { name: /Continue check-in/ }))
    expect(await screen.findByText('at /workshop-check-in?id=A3F8B2C1')).toBeInTheDocument()
  })
})
