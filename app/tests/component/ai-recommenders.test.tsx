import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import {
  AIScheduling,
  PredictiveDiagnostics,
  PredictiveMaintenance,
  SmartPartsRecommendations,
} from '@/screens/ai/Recommenders'
import { arabic, renderWithProviders } from '../helpers/render'

/** The four AI2 screens the fixture-gap table in `ai-platform-fixture.test.tsx`
 *  does not name: AI Scheduling, Predictive Maintenance, Predictive
 *  Diagnostics and the parts recommender under its first name. On a fixture
 *  build `aiApi` is null, so every one of them must say so through
 *  `AiApiGap` — and, like the three the other suite pins, none of them may
 *  show a figure a model never produced. */
describe.each([
  ['Smart Parts Recommendations', SmartPartsRecommendations, 'Parts your past estimates for the same work used'],
  ['AI Scheduling', AIScheduling, 'The earliest free bay windows for a booking'],
  ['Predictive Maintenance', PredictiveMaintenance, 'When a vehicle is next likely to need service'],
  ['Predictive Diagnostics', PredictiveDiagnostics, 'Fault codes this vehicle and its peers tend to show'],
])('%s on a build with no API', (_name, Screen, subtitle) => {
  it('shows the honest gap and nothing invented', async () => {
    renderWithProviders(<Screen />, { role: 'owner' })
    expect(await screen.findByText('This screen needs the live API')).toBeInTheDocument()
    expect(screen.queryByText('AI-generated')).toBeNull()
    // The subtitle names what the screen would compute, so the gap card is
    // answerable: the user knows what they are not getting.
    expect(screen.getByText(subtitle)).toBeInTheDocument()
  })

  it('carries its gap and subtitle in Arabic too', async () => {
    renderWithProviders(<Screen />, { role: 'owner', language: 'ar' })
    expect(await screen.findByText(arabic('This screen needs the live API'))).toBeInTheDocument()
    expect(screen.getByText(arabic(subtitle))).toBeInTheDocument()
  })
})
