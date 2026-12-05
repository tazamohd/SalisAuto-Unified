import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { DiagnosticReport } from '@/screens/workshop/DiagnosticReport'
import { repository, type Collection } from '@/data/repository'
import { removeFixtureRows, seedFixtureRows } from '@/data/repository/mock'
import { setViewportWidth } from '@/test-setup'
import { arabic, renderWithProviders } from '../helpers/render'

/** The diagnostic report's scope (D-DiagnosticReport).
 *
 *  The five `diag_*` tables carry no job or vehicle key yet — the server
 *  migration that adds `job_card_id` to them is the open item — so a report
 *  read from them used to be the whole tenant's diagnostics wearing one
 *  car's name. This suite pins the two halves of the fix that the app can
 *  carry on its own:
 *
 *   1. **The read is scoped.** With a card named in the URL, the report asks
 *      for that card's records, and only those records are rendered.
 *   2. **The guard holds even when the server ignores the filter.** A server
 *      that has not been migrated returns everything; a row that names
 *      another card, or names none at all, is still never presented as the
 *      selected card's finding.
 *
 *  Nothing here calls a provider: the rows are seeded into the fixture
 *  repository, and the one stubbed read stands in for a server that has not
 *  been migrated. */

const diagRows = repository.diagFindings as unknown as Collection<Record<string, unknown>>

/** A finding that names the job card it belongs to. */
function finding(findingText: string, jobCardId?: string): Record<string, unknown> {
  return {
    dtc: 'P0100',
    finding: findingText,
    ar: '',
    system: 'Engine',
    ar_system: 'المحرك',
    severity: 'critical',
    evidence: 'reading',
    ...(jobCardId ? { jobCardId } : {}),
  }
}

beforeEach(() => {
  setViewportWidth(1280)
})

afterEach(() => {
  vi.restoreAllMocks()
  removeFixtureRows(diagRows, (row) => String(row.finding ?? '').startsWith('Scoped finding'))
})

describe('DiagnosticReport — the report is scoped to the job card the URL names', () => {
  it('shows the selected card\'s findings and no other card\'s', async () => {
    seedFixtureRows(diagRows, [
      finding('Scoped finding for JOB-A', 'JOB-A'),
      finding('Scoped finding for JOB-B', 'JOB-B'),
    ])

    renderWithProviders(<DiagnosticReport />, {
      role: 'advisor',
      route: '/diagnostic-report?jobCardId=JOB-A',
    })

    expect(await screen.findByText('Scoped finding for JOB-A')).toBeInTheDocument()
    expect(screen.queryByText('Scoped finding for JOB-B')).not.toBeInTheDocument()
    /* The card the report is about is named, so the reader knows whose car
     * these findings are. */
    expect(screen.getByText('JOB-A')).toBeInTheDocument()
    expect(
      screen.getByText('Only records linked to the selected job card are shown in this report.'),
    ).toBeInTheDocument()
  })

  it('keeps another card\'s finding and an unlinked one out, even when the server ignores the filter', async () => {
    /* A server that has not been migrated has no column to filter on and
     * answers with everything it has. The guard is what keeps that from
     * becoming another car's report. */
    const rows = [
      finding('Finding for JOB-A', 'JOB-A'),
      finding('Finding for JOB-B', 'JOB-B'),
      finding('Unlinked finding from before the migration'),
    ]
    vi.spyOn(repository.diagFindings, 'list').mockResolvedValue({
      rows,
      page: { page: 1, pageSize: 25, total: rows.length, totalPages: 1 },
    } as never)

    renderWithProviders(<DiagnosticReport />, {
      role: 'advisor',
      route: '/diagnostic-report?jobCardId=JOB-A',
    })

    expect(await screen.findByText('Finding for JOB-A')).toBeInTheDocument()
    expect(screen.queryByText('Finding for JOB-B')).not.toBeInTheDocument()
    expect(screen.queryByText('Unlinked finding from before the migration')).not.toBeInTheDocument()
  })

  it('sends no job-card filter, which the API would refuse with a 400', async () => {
    const list = vi.spyOn(repository.diagFindings, 'list')

    renderWithProviders(<DiagnosticReport />, {
      role: 'advisor',
      route: '/diagnostic-report?jobCardId=JOB-A',
    })

    await waitFor(() => expect(list).toHaveBeenCalled())
    for (const [query] of list.mock.calls) {
      expect((query as { filter?: Record<string, unknown> } | undefined)?.filter?.jobCardId).toBeUndefined()
    }
  })

  it('says so when no card is named, rather than reading as one job\'s report', async () => {
    seedFixtureRows(diagRows, [
      finding('Scoped finding for JOB-A', 'JOB-A'),
      finding('Scoped finding for JOB-B', 'JOB-B'),
    ])

    renderWithProviders(<DiagnosticReport />, { role: 'advisor', route: '/diagnostic-report' })

    expect(await screen.findByText('Scoped finding for JOB-A')).toBeInTheDocument()
    expect(screen.getByText('Scoped finding for JOB-B')).toBeInTheDocument()
    expect(screen.getByText('This report is not scoped to a job card.')).toBeInTheDocument()
  })

  it('names the scope in Arabic too', async () => {
    renderWithProviders(<DiagnosticReport />, {
      role: 'advisor',
      route: '/diagnostic-report',
      language: 'ar',
    })

    expect(
      await screen.findByText(arabic('This report is not scoped to a job card.')),
    ).toBeInTheDocument()
    expect(screen.queryByText('This report is not scoped to a job card.')).not.toBeInTheDocument()
  })
})
