import { describe, expect, it } from 'vitest'
import { StageHeader } from '@/screens/workshop/StageFrame'
import type { JobRow } from '@/screens/workshop/stages'
import { renderWithProviders } from '../helpers/render'

/** 4.4.2 (RQ4) — the stepper shows the JOB CARD's real stage.
 *
 *  The rail is read as the card's place in the flow. Marking the screen's own
 *  stage instead told the reader the card was at quality check when the
 *  record said it was at repair. */
const CARD = {
  id: 'JC-STG-01',
  cust: 'Ahmed Al-Rashid',
  veh: 'Toyota Camry 2022',
  stage: 'repair',
} as JobRow

function currentStep(): Element | null {
  return document.querySelector('[aria-current="step"]')
}

describe('the stage rail', () => {
  it('marks the stage the card is really at, not the screen it is on', () => {
    renderWithProviders(
      <StageHeader
        stage="Quality Check"
        title="Quality Check"
        titleEn="Quality Check"
        job={CARD}
        showPlate={false}
      />,
    )

    const current = currentStep()
    expect(current).not.toBeNull()
    expect(current).toHaveTextContent('Repair')
    expect(current).not.toHaveTextContent('Quality Check')
  })

  it("falls back to the screen stage when the card records none", () => {
    renderWithProviders(
      <StageHeader
        stage="Quality Check"
        title="Quality Check"
        titleEn="Quality Check"
        job={{ ...CARD, stage: undefined }}
        showPlate={false}
      />,
    )

    expect(currentStep()).toHaveTextContent('Quality Check')
  })
})
