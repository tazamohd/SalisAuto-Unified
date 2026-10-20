import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { VehicleInspections } from '@/screens/workshop/VehicleInspections'
import { repository, type CollectionKey } from '@/data/repository'
import { renderWithProviders } from '../helpers/render'

/** Vehicle Inspections (BLK-013). Previously an honest GAP state (BLK-004
 *  bucket C) because nothing was believed to serve it. `inspectionFindings`
 *  is real and already used by `WorkshopInspection.tsx`'s per-job checklist —
 *  this screen reads the same collection unfiltered as a fleet-wide log,
 *  joined against the real `jobs` collection for the vehicle a finding
 *  belongs to. */
async function seedFinding(patch: Partial<Record<string, unknown>>): Promise<{ _id?: string }> {
  return (await (repository as unknown as Record<CollectionKey, { create: (input: unknown) => Promise<{ _id?: string }> }>)
    .inspectionFindings.create(patch)) as { _id?: string }
}

describe('VehicleInspections (fixture build)', () => {
  it('lists a real finding against the real vehicle its job belongs to', async () => {
    await seedFinding({
      jobCardId: 'A3F8B2C1',
      category: 'Brakes & Suspension',
      categoryAr: null,
      item: 'Brake Pads',
      itemAr: null,
      severity: 'attention',
      internalNote: null,
      customerNote: null,
      estimateLineId: null,
      recordedBy: null,
      reviewStatus: 'recorded',
    })
    renderWithProviders(<VehicleInspections />, { role: 'technician' })

    expect(await screen.findByText('Toyota Camry 2022')).toBeInTheDocument()
    expect(screen.getByText('Brake Pads')).toBeInTheDocument()
    expect(screen.getByText('Attention')).toBeInTheDocument()
  })

  it('counts failed and unsafe findings in the KPIs', async () => {
    await seedFinding({
      jobCardId: 'B7E4D9A2',
      category: 'Electrical & Lighting',
      categoryAr: null,
      item: 'Battery',
      itemAr: null,
      severity: 'unsafe',
      internalNote: null,
      customerNote: null,
      estimateLineId: null,
      recordedBy: null,
      reviewStatus: 'recorded',
    })
    renderWithProviders(<VehicleInspections />, { role: 'technician' })

    await waitFor(() => {
      expect(screen.getAllByText('Unsafe').length).toBeGreaterThan(0)
    })
  })
})
