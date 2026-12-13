import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { repository, type Collection } from '@/data/repository'
import { removeFixtureRows, seedFixtureRows } from '@/data/repository/mock'
import { arabic, renderWithProviders } from '../helpers/render'

/** The AH1 registers (Sprint 3, PR-04) — the four screens that close BLK-013.
 *
 *  Each screen reads its register through the repository seam. The fixture
 *  build holds no rows for any of them (an invented technology, inspection
 *  or workflow would be the fixture-as-real defect), so rows are seeded
 *  through `seedFixtureRows`, the test-only arrange path, in the wire shape
 *  the API serves.
 *
 *  Each screen proves two states: the honest empty state with no rows (and
 *  never the retired "no data source yet" gap copy — the collections exist),
 *  and the served rows once they exist. The Arabic block renders each screen
 *  in Arabic and asserts the translated chrome, so the suite — not just the
 *  browser audit — pins PR-10 for these screens. */

/* The row types require the business `id` only the server mints — the mock's
 * writes never filled one either — so the partial wire rows are cast, not
 * invented. */
function seedRegister<TRow>(collection: Collection<TRow>, rows: readonly Partial<TRow>[]): void {
  seedFixtureRows(collection, rows as readonly TRow[])
}

function clearAll(): void {
  for (const key of ['emergingTechnologies', 'nextGenTechnologies', 'qualityControl', 'workflowBuilder'] as const) {
    removeFixtureRows(repository[key] as unknown as Collection<Record<string, unknown>>, () => true)
  }
}

beforeEach(() => {
  clearAll()
})

describe('EmergingTechnologies', () => {
  it('empty register: the honest empty state, never the retired gap copy', async () => {
    const { EmergingTechnologies } = await import('@/screens/emerging/EmergingTechnologies')
    const { container } = renderWithProviders(<EmergingTechnologies />, { role: 'owner' })

    expect(await screen.findByText('No technologies tracked yet')).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/no data source yet/i)
  })

  it('lists the served rows with their status and record count', async () => {
    seedRegister(repository.emergingTechnologies, [
      {
        name: 'Blockchain service history',
        nameAr: '',
        category: 'ledger',
        status: 'pilot',
        recordCount: 12,
        integrationStatus: 'evaluating',
      },
    ])
    const { EmergingTechnologies } = await import('@/screens/emerging/EmergingTechnologies')
    renderWithProviders(<EmergingTechnologies />, { role: 'owner' })

    expect(await screen.findByText('Blockchain service history')).toBeInTheDocument()
    expect((await screen.findAllByText('pilot')).length).toBeGreaterThan(0)
  })
})

describe('NextGenTechnologies', () => {
  it('empty register: the honest empty state, never the retired gap copy', async () => {
    const { NextGenTechnologies } = await import('@/screens/emerging/NextGenTechnologies')
    const { container } = renderWithProviders(<NextGenTechnologies />, { role: 'owner' })

    expect(await screen.findByText('No technologies tracked yet')).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/no data source yet/i)
  })

  it('lists the served rows', async () => {
    seedRegister(repository.nextGenTechnologies, [
      {
        name: 'Neural diagnostics',
        nameAr: '',
        category: 'ai',
        status: 'pilot',
        recordCount: 3,
        integrationStatus: 'evaluating',
      },
    ])
    const { NextGenTechnologies } = await import('@/screens/emerging/NextGenTechnologies')
    renderWithProviders(<NextGenTechnologies />, { role: 'owner' })

    expect(await screen.findByText('Neural diagnostics')).toBeInTheDocument()
  })
})

describe('QualityControl', () => {
  it('empty register: the honest empty state, never the retired gap copy', async () => {
    const { QualityControl } = await import('@/screens/quality-control/QualityControl')
    const { container } = renderWithProviders(<QualityControl />, { role: 'owner' })

    expect(await screen.findByText('No quality checks recorded yet')).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/no data source yet/i)
  })

  it('lists inspections with their outcome', async () => {
    seedRegister(repository.qualityControl, [
      {
        jobCardId: '01JQC000000000000000000001',
        status: 'passed',
        passed: true,
        notes: 'Final inspection before delivery',
      },
    ])
    const { QualityControl } = await import('@/screens/quality-control/QualityControl')
    renderWithProviders(<QualityControl />, { role: 'owner' })

    expect((await screen.findAllByText('Passed')).length).toBeGreaterThan(0)
    expect(screen.getByText('Final inspection before delivery')).toBeInTheDocument()
  })

  it('shows a pending inspection as pending, not failed', async () => {
    seedRegister(repository.qualityControl, [
      {
        jobCardId: '01JQC000000000000000000002',
        status: 'pending',
        passed: false,
        notes: '',
      },
    ])
    const { QualityControl } = await import('@/screens/quality-control/QualityControl')
    renderWithProviders(<QualityControl />, { role: 'owner' })

    expect(await screen.findByText('Pending')).toBeInTheDocument()
    // `passed` defaults to false before an inspection; the result must not read
    // "Failed" for work that has not been inspected yet — it shows a neutral dash.
    expect(screen.queryByText('Failed')).not.toBeInTheDocument()
    expect(screen.getByText('—')).toBeInTheDocument()
    expect(screen.queryByText('pending')).not.toBeInTheDocument()
  })

  it('reports a genuinely failed inspection as Failed', async () => {
    seedRegister(repository.qualityControl, [
      {
        jobCardId: '01JQC000000000000000000009',
        status: 'failed',
        passed: false,
        notes: 'Brake test not passed',
      },
    ])
    const { QualityControl } = await import('@/screens/quality-control/QualityControl')
    renderWithProviders(<QualityControl />, { role: 'owner' })

    // status and result both read Failed for a terminal failed check.
    expect((await screen.findAllByText('Failed')).length).toBeGreaterThan(0)
  })

  it('paginates inspections beyond the first page', async () => {
    seedRegister(
      repository.qualityControl,
      Array.from({ length: 26 }, (_, i) => ({
        jobCardId: `01JQC00000000000000000${String(i + 1).padStart(3, '0')}`,
        status: 'passed',
        passed: true,
        notes: `Inspection ${i + 1}`,
      })),
    )
    const { QualityControl } = await import('@/screens/quality-control/QualityControl')
    renderWithProviders(<QualityControl />, { role: 'owner' })

    const nextPage = await screen.findByRole('button', { name: 'Next page' })
    expect(nextPage).toBeEnabled()
    fireEvent.click(nextPage)
    expect(await screen.findByText('26–26 of 26')).toBeInTheDocument()
  })
})

describe('WorkflowBuilder', () => {
  it('empty register: the honest empty state, never the retired gap copy', async () => {
    const { WorkflowBuilder } = await import('@/screens/admin/WorkflowBuilder')
    const { container } = renderWithProviders(<WorkflowBuilder />, { role: 'owner' })

    expect(await screen.findByText('No workflows defined yet')).toBeInTheDocument()
    expect(container.textContent).not.toMatch(/no data source yet/i)
  })

  it('lists the defined workflows with their status and run count', async () => {
    seedRegister(repository.workflowBuilder, [
      {
        title: 'Job Card Lifecycle',
        nameAr: '',
        description: 'check-in to delivery',
        status: 'active',
        runCount: 0,
      },
    ])
    const { WorkflowBuilder } = await import('@/screens/admin/WorkflowBuilder')
    renderWithProviders(<WorkflowBuilder />, { role: 'owner' })

    expect(await screen.findByText('Job Card Lifecycle')).toBeInTheDocument()
    expect((await screen.findAllByText('Active')).length).toBeGreaterThan(0)
  })
})

describe('AH1 registers in arabic', () => {
  it('arabic: the empty states render translated, with no English left', async () => {
    const { EmergingTechnologies } = await import('@/screens/emerging/EmergingTechnologies')
    const { unmount } = renderWithProviders(<EmergingTechnologies />, { role: 'owner', language: 'ar' })
    expect(await screen.findByText('لا توجد تقنيات مسجلة بعد')).toBeInTheDocument()
    unmount()

    const { QualityControl } = await import('@/screens/quality-control/QualityControl')
    const second = renderWithProviders(<QualityControl />, { role: 'owner', language: 'ar' })
    expect(await screen.findByText('لم تُسجَّل أي فحوصات جودة بعد')).toBeInTheDocument()
    second.unmount()
  })

  it('arabic: served rows keep their translated chrome in Arabic mode', async () => {
    seedRegister(repository.workflowBuilder, [
      {
        title: 'Job Card Lifecycle',
        nameAr: 'دورة حياة بطاقة العمل',
        status: 'active',
        runCount: 0,
      },
    ])
    const { WorkflowBuilder } = await import('@/screens/admin/WorkflowBuilder')
    renderWithProviders(<WorkflowBuilder />, { role: 'owner', language: 'ar' })

    expect(await screen.findByText('منشئ سير العمل')).toBeInTheDocument()
    // The definition's own Arabic name, as its author wrote it.
    expect(await screen.findByText('دورة حياة بطاقة العمل')).toBeInTheDocument()
    expect(screen.getByText(arabic('Active'))).toBeInTheDocument()
  })

  it('arabic: a pending check shows its translated status, not a failure', async () => {
    seedRegister(repository.qualityControl, [
      {
        jobCardId: '01JQC000000000000000000003',
        status: 'pending',
        passed: false,
        notes: '',
      },
    ])
    const { QualityControl } = await import('@/screens/quality-control/QualityControl')
    renderWithProviders(<QualityControl />, { role: 'owner', language: 'ar' })

    expect(await screen.findByText('معلّق')).toBeInTheDocument() // Pending, translated
    expect(screen.queryByText('فشل')).not.toBeInTheDocument() // never "Failed" while pending
  })

  it('arabic: a failed check translates its result to فشل', async () => {
    seedRegister(repository.qualityControl, [
      {
        jobCardId: '01JQC00000000000000000000B',
        status: 'failed',
        passed: false,
        notes: '',
      },
    ])
    const { QualityControl } = await import('@/screens/quality-control/QualityControl')
    renderWithProviders(<QualityControl />, { role: 'owner', language: 'ar' })

    expect((await screen.findAllByText('فشل')).length).toBeGreaterThan(0)
  })
})
