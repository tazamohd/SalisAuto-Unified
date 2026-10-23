import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from './helpers/render'

/** The document verification panel on a **fixture build** (GV-02).
 *
 *  `documentVerificationApi` is null when no API URL is configured, and that is
 *  the case this file pins: with no server there is no way to know which
 *  documents a vehicle has, and no way to know whether an official source is
 *  reachable. The panel says so. It does not list a document, and it does not
 *  render an official-check button in either state — a disabled button here
 *  would be a claim about government access made by a build that cannot know.
 *
 *  Its own file rather than a case in the live suite: the accessor is read at
 *  module load, so re-mocking it mid-file would re-import React alongside it
 *  and hand the panel a different context than the render helper's.
 */
vi.mock('@/data/repository', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/data/repository')>()
  return { ...actual, isLive: false, documentVerificationApi: null }
})

const { VehicleDriverDocumentsPanel } = await import(
  '@/screens/workshop/VehicleDriverDocumentsPanel'
)

describe('vehicle and driver documents without a server', () => {
  it('says the API is needed rather than inventing documents', async () => {
    renderWithProviders(
      <VehicleDriverDocumentsPanel vehicleId="01VEH000000000000000000001" />,
      { role: 'owner' },
    )

    expect(await screen.findByText('Documents need the API')).toBeInTheDocument()
    expect(screen.queryByText('Vehicle registration')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /Verify with official source/ }),
    ).not.toBeInTheDocument()
  })
})
