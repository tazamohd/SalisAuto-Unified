import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import { VehicleInspections } from '@/screens/workshop/VehicleInspections'
import { repository, type CollectionKey, type Collection } from '@/data/repository'
import { seedFixtureRows } from '@/data/repository/mock'
import { renderWithProviders } from '../helpers/render'

/** Vehicle Inspections (BLK-013). Previously an honest GAP state (BLK-004
 *  bucket C) because nothing was believed to serve it. `inspectionFindings`
 *  is real and already used by `WorkshopInspection.tsx`'s per-job checklist —
 *  this screen reads the same collection unfiltered as a fleet-wide log,
 *  joined against the real `jobs` collection for the vehicle a finding
 *  belongs to. */
async function seedFinding(patch: Partial<Record<string, unknown>>): Promise<{ _id?: string }> {
  return seedFixtureRows((repository as unknown as Record<CollectionKey, Collection<Record<string, unknown>>>).inspectionFindings, [patch])[0] as { _id?: string }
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

  describe('Vehicles Inspected tile', () => {
    afterEach(() => vi.restoreAllMocks())

    it('counts a vehicle once however many findings it has, across the whole log', async () => {
      const finding = (n: number, jobCardId: string) => ({
        _id: `F${n}`,
        jobCardId,
        category: 'Brakes',
        categoryAr: null,
        item: `Item ${n}`,
        itemAr: null,
        severity: 'ok',
        reviewStatus: 'recorded',
        createdAt: `2026-01-0${n}T00:00:00Z`,
      })
      const all = [finding(1, 'JOB1'), finding(2, 'JOB1'), finding(3, 'JOB2')]
      const job = (id: string, veh: string) => ({ _id: id, id, veh })
      vi.spyOn(repository.inspectionFindings, 'list').mockImplementation(async (query = {}) => {
        const rows = all.filter((r) => Object.entries(query.filter ?? {}).every(([k, v]) => String((r as Record<string, unknown>)[k]) === String(v)))
        const size = query.pageSize ?? rows.length
        return { rows: rows.slice(0, size) as never[], page: { page: 1, pageSize: size, total: rows.length, totalPages: 1 } }
      })
      vi.spyOn(repository.jobs, 'list').mockImplementation(async () => {
        const rows = [job('JOB1', 'Camry'), job('JOB2', 'Hilux')]
        return { rows: rows as never[], page: { page: 1, pageSize: 25, total: 2, totalPages: 1 } }
      })

      renderWithProviders(<VehicleInspections />, { role: 'technician' })

      /* Three findings on two vehicles: the tile reads 2, not 3 and not the
       * page's job count. */
      const tile = await screen.findByRole('group', { name: 'Vehicles Inspected' })
      await waitFor(() => expect(within(tile).getByText('2')).toBeInTheDocument())
    })
  })
})
